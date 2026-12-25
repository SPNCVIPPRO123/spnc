import "server-only";
import { ensureSchema, sql } from "@/lib/db";
import { cleanQuestion, isEditable, originalText, QUESTION_MAX, type QuestionTexts } from "@/lib/questionText";

// đọc / lưu câu hỏi CV đã sửa (bảng question_texts). Ko có DB hay lỗi thì dùng câu gốc, ko làm hỏng phiếu

export async function getQuestionTexts(): Promise<QuestionTexts> {
  if (!sql) return {};
  try {
    await ensureSchema();
    const rows = (await sql`SELECT id, text FROM question_texts`) as { id: string; text: string }[];
    return Object.fromEntries(rows.filter((r) => isEditable(r.id)).map((r) => [r.id, r.text]));
  } catch (err) {
    console.error("[cau-hoi] Không đọc được câu đã sửa:", err);
    return {};
  }
}

export type SaveResult = { saved: number; empty: string[]; tooLong: string[] };

// changes: mã câu -> câu mới. Trùng câu gốc thì xóa bản sửa (quay về câu gốc)
// có câu trống hoặc quá dài thì ko lưu gì cả
export async function saveQuestionTexts(changes: Record<string, string>): Promise<SaveResult> {
  const empty: string[] = [];
  const tooLong: string[] = [];
  const clean: [string, string][] = [];
  for (const [id, raw] of Object.entries(changes)) {
    if (!isEditable(id)) continue;
    const text = cleanQuestion(raw);
    if (!text) empty.push(id);
    else if (text.length > QUESTION_MAX) tooLong.push(id);
    else clean.push([id, text]);
  }
  if (empty.length || tooLong.length || !sql) return { saved: 0, empty, tooLong };

  await ensureSchema();
  const current = await getQuestionTexts();
  let saved = 0;
  for (const [id, text] of clean) {
    const before = current[id] ?? originalText(id);
    if (text === before) continue;
    if (text === originalText(id)) await sql`DELETE FROM question_texts WHERE id = ${id}`;
    else
      await sql`
        INSERT INTO question_texts (id, text, updated_at) VALUES (${id}, ${text}, now())
        ON CONFLICT (id) DO UPDATE SET text = EXCLUDED.text, updated_at = now()`;
    saved++;
  }
  return { saved, empty, tooLong };
}

export async function resetQuestion(id: string): Promise<boolean> {
  if (!sql || !isEditable(id)) return false;
  await ensureSchema();
  const rows = (await sql`DELETE FROM question_texts WHERE id = ${id} RETURNING id`) as unknown[];
  return rows.length > 0;
}
