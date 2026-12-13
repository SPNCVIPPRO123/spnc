import "server-only";
import { MOODS } from "@/lib/moods";
import { ARTICLE_MAX, CARD_MAX, CARD_MIN, cleanCards, type QuickCard } from "@/lib/quickRead";

// Gọi Gemini (Google) để viết nháp thẻ "Đọc nhanh" từ một bài tin tức CÔNG KHAI của Bộ GD&ĐT.
// Chỉ dùng cho nội dung công khai: không bao giờ gửi tin nhắn, phiếu khảo sát hay thông tin của học sinh qua đây
// (với gói miễn phí, Google có thể dùng dữ liệu gửi lên và nhân viên của họ có thể đọc).
// Khóa đặt ở biến môi trường GEMINI_API_KEY trên Vercel; GEMINI_MODEL để đổi model (mặc định gemini-flash-latest).

const API = "https://generativelanguage.googleapis.com/v1beta/models";

export function hasGemini(): boolean {
  return !!process.env.GEMINI_API_KEY;
}

const INSTRUCTIONS = `Bạn là biên tập viên của một website tâm lý học đường dành cho học sinh THCS và THPT ở Việt Nam.
Nhiệm vụ: chuyển một bài báo thành ${CARD_MIN} đến ${CARD_MAX} thẻ "Đọc nhanh" (thường là 4 thẻ) để học sinh đọc trong khoảng một phút.

Cách viết:
- Thẻ đầu nói bài này nói về chuyện gì và vì sao học sinh nên quan tâm.
- Các thẻ giữa nêu những ý quan trọng nhất của bài (dấu hiệu, nguyên nhân, điều cần biết).
- Thẻ cuối có tiêu đề kiểu "Bạn có thể làm gì?" với vài việc cụ thể học sinh tự làm được, và nhắc rằng có thể tìm chuyên viên tâm lý của trường.
- Tiêu đề thẻ tối đa 8 từ. Nội dung thẻ 1 đến 3 câu ngắn, tối đa khoảng 45 từ.
- Xưng "bạn". Giọng gần gũi, tự nhiên như một anh chị khóa trên đang kể lại, không giảng đạo lý.
- Dùng từ dễ hiểu. Gặp thuật ngữ chuyên môn thì giải thích bằng lời thường.
- Không chẩn đoán, không gợi ý thuốc.
- Chỉ dùng thông tin có trong bài. Không thêm số liệu, tên người hay nguồn không có trong bài.
- Tránh văn phong máy móc: không mở đầu bằng "Trong cuộc sống hiện đại" hay "Bạn có biết", không dùng emoji, không dùng dấu gạch ngang dài, không liệt kê kiểu "Thứ nhất, thứ hai".
- Với mỗi thẻ, chọn "mood" là cảm xúc của nhân vật Mochi minh họa cho thẻ đó.

Nếu bài là văn bản hành chính (công văn, quyết định, tài liệu tập huấn, tin hội nghị) chủ yếu dành cho thầy cô hoặc nhà quản lý, đặt for_students = false; ngược lại đặt true. Dù thế nào vẫn viết thẻ.`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    for_students: { type: "BOOLEAN" },
    cards: {
      type: "ARRAY",
      minItems: CARD_MIN,
      maxItems: CARD_MAX,
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          text: { type: "STRING" },
          mood: { type: "STRING", enum: MOODS.map((m) => m.key) },
        },
        required: ["title", "text", "mood"],
        propertyOrdering: ["title", "text", "mood"],
      },
    },
  },
  required: ["for_students", "cards"],
  propertyOrdering: ["for_students", "cards"],
};

export class QuickReadError extends Error {}

export async function draftQuickRead(title: string, article: string): Promise<{ cards: QuickCard[]; forStudents: boolean }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new QuickReadError("Chưa đặt GEMINI_API_KEY trên Vercel.");
  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";

  const res = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: INSTRUCTIONS }] },
      contents: [{ role: "user", parts: [{ text: `Tiêu đề: ${title}\n\nNội dung bài:\n${article.slice(0, ARTICLE_MAX)}` }] }],
      generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0.6 },
    }),
    signal: AbortSignal.timeout(60_000),
  });

  if (res.status === 429) throw new QuickReadError("Gemini đang báo hết lượt dùng. Bạn thử lại sau ít phút nhé.");
  if (!res.ok) {
    console.error("[doc-nhanh] Gemini lỗi", res.status, (await res.text()).slice(0, 500));
    throw new QuickReadError(`Gemini báo lỗi (mã ${res.status}). Kiểm tra lại GEMINI_API_KEY hoặc thử lại sau.`);
  }

  const data = await res.json();
  const text: string | undefined = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
  let parsed: { for_students?: unknown; cards?: unknown };
  try {
    parsed = JSON.parse(text ?? "");
  } catch {
    throw new QuickReadError("Gemini trả về nội dung không đọc được. Bấm tạo lại nhé.");
  }
  const cards = cleanCards(parsed.cards);
  if (!cards) throw new QuickReadError("Gemini viết thẻ chưa đúng yêu cầu (quá dài hoặc thiếu). Bấm tạo lại nhé.");
  return { cards, forStudents: parsed.for_students !== false };
}
