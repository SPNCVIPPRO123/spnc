import "server-only";

// chatbot chạy bằng Gemini khi ko có ANTHROPIC_API_KEY
// key: GEMINI_API_KEY, model: GEMINI_CHAT_MODEL (mặc định gemini-flash-lite-latest cho nhanh)
// gói free thì Google được dùng nội dung gửi lên -> dùng thật thì nên bật billing

const API = "https://generativelanguage.googleapis.com/v1beta/models";

export type ChatTurn = { role: "user" | "assistant"; content: string };

// bị bộ lọc an toàn của Gemini chặn (hay gặp khi HS nhắc chuyện tự hại)
export class GeminiBlocked extends Error {}

// nới bộ lọc 1 chút để vẫn trả lời được mấy tâm sự nặng, nội dung nguy hiểm rõ ràng thì vẫn chặn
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

// trả về từng đoạn chữ, bị chặn thì ném GeminiBlocked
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
  let blocked = "";
  let finished = false; // Gemini luôn gửi finishReason ở đoạn cuối, ko thấy là bị ngắt giữa chừng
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
      if (chunk.promptFeedback?.blockReason) blocked = chunk.promptFeedback.blockReason;
      const cand = chunk.candidates?.[0];
      const text = (cand?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
      if (text) yield text;
      if (cand?.finishReason) finished = true;
      if (cand?.finishReason && BLOCK_REASONS.has(cand.finishReason)) blocked = cand.finishReason;
    }
  }
  if (blocked) throw new GeminiBlocked(blocked); // lý do (SAFETY, RECITATION…) để ghi log
  // mạng rớt giữa chừng mà ko báo lỗi -> coi như lỗi để báo cho HS gửi lại, khỏi để câu cụt
  if (!finished) throw new Error("Gemini dừng giữa chừng, chưa trả lời xong");
}
