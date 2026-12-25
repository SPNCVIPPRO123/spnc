import { GAME_FILTER, PILLARS, type Pillar, type PillarKey } from "@/lib/pillars";

// câu hỏi CV sửa trên web (trang /chuyen-vien/cau-hoi), lưu trong DB, đè lên câu trong lib/pillars.ts
// chỉ đổi câu chữ: mã câu, câu đảo, đáp án, cách tính điểm giữ nguyên nên phiếu cũ vẫn đọc được
// phần an toàn (AT1–AT5) ko cho sửa trên web: bộ câu ASQ đã được kiểm chứng, đổi chữ có thể làm sàng lọc kém chính xác

export type QuestionTexts = Record<string, string>; // mã câu -> câu đã sửa (chỉ có câu đã sửa)

export const qText = (id: string, original: string, texts?: QuestionTexts): string => texts?.[id] ?? original;

export const QUESTION_MAX = 300;

export type EditableQuestion = {
  id: string;
  pillar: PillarKey;
  original: string;
  notes: string[]; // câu đảo, chỉ THPT, đáp án…
};

export type EditableGroup = { key: PillarKey; name: string; prefix?: string; scale: string; items: EditableQuestion[] };

function scaleOf(p: Pillar): string {
  if (p.kind === "truefalse") return "Đúng / Sai / Em chưa chắc";
  return "1 Không bao giờ … 5 Luôn luôn";
}

export const EDITABLE_GROUPS: EditableGroup[] = PILLARS.map((p) => {
  const items: EditableQuestion[] = p.items.map((it) => ({
    id: it.id,
    pillar: p.key,
    original: it.text,
    notes: [
      it.reverse ? "câu đảo (tính ngược điểm)" : "",
      it.thptOnly ? "chỉ hỏi THPT" : "",
      it.key ? `đáp án: ${it.key === "d" ? "Đúng" : "Sai"}` : "",
    ].filter(Boolean),
  }));
  if (p.key === "H")
    items.splice(6, 0, {
      id: GAME_FILTER.id,
      pillar: "H",
      original: GAME_FILTER.text,
      notes: ["câu lọc: trả lời Có / Không, chọn Không thì bỏ qua H7–H10"],
    });
  return { key: p.key, name: p.name, prefix: p.prefix, scale: scaleOf(p), items };
});

const ORIGINAL = new Map(EDITABLE_GROUPS.flatMap((g) => g.items.map((q) => [q.id, q.original] as const)));

export const isEditable = (id: string) => ORIGINAL.has(id);
export const originalText = (id: string) => ORIGINAL.get(id);

// dọn câu CV gõ: bỏ ký tự lạ, gộp khoảng trắng
export function cleanQuestion(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .normalize("NFC");
}
