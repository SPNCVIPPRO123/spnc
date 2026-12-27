import Anthropic from "@anthropic-ai/sdk";
import { GeminiBlocked, streamGeminiChat, type ChatTurn } from "@/lib/geminiChat";
import { detectCrisis } from "@/lib/safety";
import { SYSTEM_PROMPT } from "@/lib/systemPrompt";

export const runtime = "nodejs";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

// giới hạn chống spam (gọi AI lần nào cũng tốn tiền)
const MAX_HISTORY = 20; // số tin gần nhất gửi cho AI
const MAX_CHARS = 2000; // độ dài tối đa 1 tin
const RATE_LIMIT = 15; // tối đa bao nhiêu tin...
const RATE_WINDOW_MS = 60_000; // ...mỗi phút, mỗi IP

// mỗi dòng (\n) hiện thành 1 tin nhắn riêng trong khung chat
const ERROR_TEXT =
  "Huhu, mình đang trục trặc xíu nên chưa trả lời được 😥\nBạn thử lại sau ít phút nha.\nNếu đang cần hỗ trợ gấp, gọi 111 (miễn phí, 24/7) hoặc tìm thầy cô, chuyên viên tâm lý của trường nha.";
// đang trả lời thì bị ngắt (mạng rớt, lỗi giữa chừng)
const CUT_TEXT = "Ơ, mình bị ngắt giữa chừng mất rồi 😅\nBạn gửi lại tin vừa rồi giúp mình nha.";
// Gemini tự chặn khi đã trả lời được 1 đoạn (tin bình thường): nói tiếp cho tự nhiên, ko nối câu từ chối vào
const BLOCKED_MID_TEXT = "Ơ, mình bị lag xíu nên chưa nói hết 😅\nBạn kể tiếp cho mình nghe nha?";
const REFUSAL_TEXT =
  "Câu này mình chưa trả lời được rồi 🥲\nNếu bạn đang có chuyện khó nói, chuyên viên tâm lý của trường luôn sẵn sàng nghe, ẩn danh cũng được nha: /tham-van";

// Gemini chặn câu trả lời cho tin có dấu hiệu khủng hoảng -> vẫn động viên + đưa số khẩn cấp
const CRISIS_FALLBACK =
  "Mình rất tiếc vì bạn đang phải chịu cảm giác nặng nề như vậy.\nBạn không phải chịu đựng một mình đâu.\nNếu bạn đang nghĩ đến việc làm hại bản thân hoặc đang gặp nguy hiểm, gọi ngay 111 (miễn phí, 24/7) hoặc 115 nha.\nVà nói ngay với một người lớn bạn tin ở gần bạn, hoặc chuyên viên tâm lý của trường.\nMình vẫn ở đây, bạn muốn kể thêm cho mình nghe không?";

// nhắc thêm cho AI khi tin nhắn có dấu hiệu khủng hoảng
const CRISIS_REMINDER =
  "Tin nhắn vừa rồi có thể chứa dấu hiệu khủng hoảng (tự hại, tự tử, bạo hành hoặc nguy hiểm). Hãy áp dụng mục 'Khi có nguy cơ' trong hướng dẫn: lượt này bắt buộc có một tin ghi rõ số 111 (miễn phí, 24/7), không teen code, không emoji vui.";

// có ANTHROPIC_API_KEY thì dùng Claude, ko thì Gemini
// muốn ép dùng Gemini thì đặt CHAT_PROVIDER=gemini
function chatProvider(): "claude" | "gemini" | null {
  const hasClaude = !!process.env.ANTHROPIC_API_KEY;
  const hasGemini = !!process.env.GEMINI_API_KEY;
  if (process.env.CHAT_PROVIDER === "gemini" && hasGemini) return "gemini";
  if (hasClaude) return "claude";
  return hasGemini ? "gemini" : null;
}

// SDK tự đọc ANTHROPIC_API_KEY, chỉ tạo khi dùng Claude
let anthropic: Anthropic | null = null;

// đếm trong RAM cho đơn giản, sau này chạy nhiều server thì chuyển sang Redis
const requestLog = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  if (requestLog.size > 5000) {
    for (const [key, times] of requestLog) {
      if (now - times[times.length - 1] >= RATE_WINDOW_MS) requestLog.delete(key);
    }
  }
  const recent = (requestLog.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  requestLog.set(ip, recent);
  return recent.length > RATE_LIMIT;
}

// lọc dữ liệu client gửi lên, chỉ giữ tin hợp lệ
function parseMessages(body: unknown): ChatTurn[] | null {
  if (typeof body !== "object" || body === null) return null;
  const raw = (body as { messages?: unknown }).messages;
  if (!Array.isArray(raw) || raw.length === 0) return null;

  const messages: ChatTurn[] = [];
  for (const m of raw.slice(-MAX_HISTORY)) {
    const role = (m as { role?: unknown })?.role;
    const content = (m as { content?: unknown })?.content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    const text = content.trim();
    if (!text || text.length > MAX_CHARS) return null;
    messages.push({ role, content: text });
  }

  // API bắt tin đầu + tin cuối đều phải là của user
  while (messages.length > 0 && messages[0].role !== "user") messages.shift();
  if (messages.length === 0 || messages[messages.length - 1].role !== "user") return null;
  return messages;
}

export async function POST(req: Request) {
  const provider = chatProvider();
  if (!provider) {
    console.error("[chat] Chưa có ANTHROPIC_API_KEY hay GEMINI_API_KEY. Thêm một trong hai trên Vercel rồi Redeploy.");
    return new Response(ERROR_TEXT, { status: 500 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (isRateLimited(ip)) {
    return new Response("Từ từ thôi bạn ơi, mình đọc hổng kịp 😆\nĐợi xíu rồi nhắn lại nha.", { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response("Dữ liệu không hợp lệ.", { status: 400 });
  }
  const messages = parseMessages(body);
  if (!messages) {
    return new Response(`Tin nhắn không hợp lệ hoặc dài quá ${MAX_CHARS} ký tự.`, { status: 400 });
  }

  const crisis = detectCrisis(messages[messages.length - 1].content);
  if (provider === "gemini") return geminiResponse(messages, crisis);

  const claudeMessages: Anthropic.Beta.BetaMessageParam[] = messages.map((m) => ({ role: m.role, content: m.content }));
  if (crisis) {
    claudeMessages.push({ role: "system", content: CRISIS_REMINDER });
  }

  anthropic ??= new Anthropic();
  const stream = anthropic.beta.messages.stream({
    model: MODEL,
    max_tokens: 16000,
    system: SYSTEM_PROMPT,
    messages: claudeMessages,
    output_config: { effort: "medium" },
    cache_control: { type: "ephemeral" },
    // bị bộ lọc an toàn chặn thì thử lại bằng model dự phòng
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });

  // stream về client từng đoạn cho chữ hiện dần
  const encoder = new TextEncoder();
  const responseBody = new ReadableStream<Uint8Array>({
    async start(controller) {
      let sentText = false;
      const send = (text: string) => {
        controller.enqueue(encoder.encode(text));
        sentText = true;
      };
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            send(event.delta.text);
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
          send(sentText ? `\n\n${REFUSAL_TEXT}` : REFUSAL_TEXT);
        }
      } catch (err) {
        // HS đóng trang/bấm dừng thì thôi
        if (err instanceof Anthropic.APIUserAbortError) return;

        if (err instanceof Anthropic.AuthenticationError) {
          console.error("[chat] Sai hoặc thiếu ANTHROPIC_API_KEY (xem file .env.example).");
        } else if (err instanceof Anthropic.RateLimitError) {
          console.error("[chat] Vượt giới hạn gọi API của Anthropic.");
        } else if (err instanceof Anthropic.APIError) {
          console.error(`[chat] Lỗi API ${err.status}: ${err.message}`);
        } else {
          console.error("[chat] Lỗi không xác định:", err);
        }
        send(sentText ? `\n${CUT_TEXT}` : ERROR_TEXT);
      }
      controller.close();
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(responseBody, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

const STREAM_HEADERS = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" };

// trả lời bằng Gemini, stream giống bên Claude
function geminiResponse(messages: ChatTurn[], crisis: boolean): Response {
  const system = crisis ? `${SYSTEM_PROMPT}\n\n${CRISIS_REMINDER}` : SYSTEM_PROMPT;
  const abort = new AbortController();
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let sentText = false;
      const send = (text: string) => {
        controller.enqueue(encoder.encode(text));
        sentText = true;
      };
      try {
        for await (const text of streamGeminiChat(system, messages, abort.signal)) send(text);
        if (!sentText) send(crisis ? CRISIS_FALLBACK : REFUSAL_TEXT);
      } catch (err) {
        if (abort.signal.aborted) return;
        if (err instanceof GeminiBlocked) {
          console.warn("[chat] Gemini chặn câu trả lời:", err.message);
          if (crisis) send(sentText ? `\n${CRISIS_FALLBACK}` : CRISIS_FALLBACK);
          else send(sentText ? `\n${BLOCKED_MID_TEXT}` : REFUSAL_TEXT);
        } else {
          console.error("[chat] Lỗi Gemini:", err);
          send(sentText ? `\n${CUT_TEXT}` : ERROR_TEXT);
        }
      }
      controller.close();
    },
    cancel() {
      abort.abort();
    },
  });
  return new Response(body, { headers: STREAM_HEADERS });
}
