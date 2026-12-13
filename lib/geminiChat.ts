import "server-only";

// Chatbot dùng Gemini (Google) khi web chưa có khóa Claude (ANTHROPIC_API_KEY).
// Khóa: GEMINI_API_KEY. Model: GEMINI_CHAT_MODEL (mặc định gemini-flash-lite-latest, trả lời nhanh nhất).
// Lưu ý: với gói Gemini miễn phí, Google có thể dùng nội dung gửi lên để cải thiện sản phẩm và nhân viên của họ có
// thể đọc. Nên bật trả phí (billing) cho project Gemini trước khi cho học sinh dùng thật.

const API = "https://generativelanguage.googleapis.com/v1beta/models";

export type ChatTurn = { role: "user" | "assistant"; content: string };

// Câu trả lời bị bộ lọc an toàn của Gemini chặn (thường gặp khi học sinh nhắc chuyện tự hại).
export class GeminiBlocked extends Error {}

// Nới bộ lọc vừa phải để Gemini vẫn trả lời được những tâm sự nặng nề (nhưng vẫn chặn nội dung nguy hiểm rõ ràng).
const SAFETY = [
  "HARM_CATEGORY_HARASSMENT",
  "HARM_CATEGORY_HATE_SPEECH",
  "HARM_CATEGORY_SEXUALLY_EXPLICIT",
  "HARM_CATEGORY_DANGEROUS_CONTENT",
].map((category) => ({ category, threshold: "BLOCK_ONLY_HIGH" }));

const BLOCK_REASONS = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION", "OTHER"]);

type SseChunk = {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
};

// Trả về từng đoạn chữ của câu trả lời. Ném GeminiBlocked nếu bị bộ lọc chặn.
export async function* streamGeminiChat(system: string, turns: ChatTurn[], signal: AbortSignal): AsyncGenerator<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Chưa có GEMINI_API_KEY");
  const model = process.env.GEMINI_CHAT_MODEL || "gemini-flash-lite-latest";

  const res = await fetch(`${API}/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: turns.map((t) => ({ role: t.role === "assistant" ? "model" : "user", parts: [{ text: t.content }] })),
      safetySettings: SAFETY,
      generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
    }),
    signal,
  });
  if (!res.ok || !res.body) {
    throw new Error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let blocked = false;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line.startsWith("data:")) continue;
      let chunk: SseChunk;
      try {
        chunk = JSON.parse(line.slice(5));
      } catch {
        continue;
      }
      if (chunk.promptFeedback?.blockReason) blocked = true;
      const cand = chunk.candidates?.[0];
      const text = (cand?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
      if (text) yield text;
      if (cand?.finishReason && BLOCK_REASONS.has(cand.finishReason)) blocked = true;
    }
  }
  if (blocked) throw new GeminiBlocked();
}
