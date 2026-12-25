import "server-only";
import { after } from "next/server";
import { ensureSchema, sql } from "@/lib/db";
import type { SubmissionRow } from "@/lib/staffData";
import { TEXT_COLS, sheetHeaders, sheetQuestions, sheetRow } from "@/lib/sheetRows";

// chép phiếu sang Google Sheets qua Apps Script (code + cách cài ở google-sheets/)
// cần 2 biến trên Vercel: SHEET_WEBHOOK_URL (link Web app) và SHEET_WEBHOOK_SECRET (trùng SECRET trong script)
// chưa có 2 biến thì bỏ qua, web vẫn chạy bình thường. DB Neon vẫn là bản chính, Sheets chỉ là bản chép

export const sheetEnabled = () => !!(process.env.SHEET_WEBHOOK_URL && process.env.SHEET_WEBHOOK_SECRET);

type Result = { ok: boolean; count?: number; error?: string };

async function post(body: Record<string, unknown>, timeoutMs: number): Promise<Result> {
  const url = process.env.SHEET_WEBHOOK_URL;
  const secret = process.env.SHEET_WEBHOOK_SECRET;
  if (!url || !secret) return { ok: false, error: "Chưa cài Google Sheets" };
  try {
    // Apps Script trả 302 sang trang kết quả, fetch tự đi theo
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...body, secret, headers: sheetHeaders(), textCols: TEXT_COLS }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    const text = await res.text();
    let out: Result;
    try {
      out = JSON.parse(text) as Result;
    } catch {
      out = { ok: false, error: `Apps Script trả về ko phải JSON (HTTP ${res.status})` };
    }
    if (!out.ok) console.error("[sheet] Lỗi:", out.error);
    return out;
  } catch (err) {
    console.error("[sheet] Không gửi được:", err);
    return { ok: false, error: "Không kết nối được tới Google Sheets" };
  }
}

async function loadRows(id?: string): Promise<SubmissionRow[]> {
  if (!sql) return [];
  await ensureSchema();
  return (await sql`
    SELECT ss.id, ss.created_at, ss.updated_at, ss.answers, ss.contact, ss.contact_later, ss.contact_at, ss.urgent,
           ss.safety, ss.protection, ss.status, st.nickname
    FROM survey_submissions ss LEFT JOIN students st ON st.id = ss.student_id
    WHERE (${id ?? null}::text IS NULL OR ss.id = ${id ?? null})
    ORDER BY ss.urgent DESC, (ss.safety OR ss.protection) DESC, ss.created_at DESC
    LIMIT 5000`) as SubmissionRow[];
}

// chép 1 phiếu (mới gửi, sửa, thêm/xóa liên lạc, đổi trạng thái). Phiếu ko còn trong DB thì xóa khỏi Sheets
export async function syncSubmission(id: string): Promise<Result> {
  if (!sheetEnabled()) return { ok: false, error: "Chưa cài Google Sheets" };
  const [row] = await loadRows(id);
  if (!row) return post({ action: "delete", ids: [id] }, 15_000);
  return post({ action: "upsert", rows: [sheetRow(row)] }, 15_000);
}

export async function removeFromSheet(id: string): Promise<Result> {
  if (!sheetEnabled()) return { ok: false, error: "Chưa cài Google Sheets" };
  return post({ action: "delete", ids: [id] }, 15_000);
}

// chạy sau khi đã trả kết quả cho HS, Sheets chậm hay lỗi cũng ko làm HS phải chờ
export function syncLater(id: string) {
  if (!sheetEnabled()) return;
  after(() => syncSubmission(id).then(() => undefined));
}

export function removeLater(id: string) {
  if (!sheetEnabled()) return;
  after(() => removeFromSheet(id).then(() => undefined));
}

// CV bấm "Chép lại toàn bộ": xóa 2 trang rồi ghi lại hết từ DB (tối đa 5000 phiếu mới nhất)
export async function syncAll(): Promise<Result> {
  if (!sheetEnabled()) return { ok: false, error: "Chưa cài Google Sheets" };
  const rows = await loadRows();
  return post({ action: "full", rows: rows.map(sheetRow), questions: sheetQuestions() }, 55_000);
}
