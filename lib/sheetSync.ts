import "server-only";
import { after } from "next/server";
import { ensureSchema, sql } from "@/lib/db";
import type { SubmissionRow } from "@/lib/staffData";
import { sortByLevel } from "@/lib/exportWorkbook";
import { SHEET_FORMAT, sheetQuestions, sheetRow, sheetTabs } from "@/lib/sheetRows";

// lưu phiếu sang Excel online (Google Sheets) qua Apps Script (code + cách cài ở google-sheets/)
// cần 2 biến trên Vercel: SHEET_WEBHOOK_URL (link Web app) và SHEET_WEBHOOK_SECRET (trùng SECRET trong script)
// chưa có 2 biến thì bỏ qua, web vẫn chạy bình thường. DB Neon vẫn là bản chính, Sheets chỉ là bản chép

export const sheetEnabled = () => !!(process.env.SHEET_WEBHOOK_URL && process.env.SHEET_WEBHOOK_SECRET);

// code để trang CV hiện đúng lời nhắn
export type SheetCode = "ok" | "chua-cai" | "ban-cu" | "sai-ma" | "cham" | "mat-ket-noi" | "can-luu-lai" | "loi";
export type SheetResult = { ok: boolean; count?: number; code: SheetCode; error?: string };

async function post(body: Record<string, unknown>, timeoutMs: number): Promise<SheetResult> {
  const url = process.env.SHEET_WEBHOOK_URL;
  const secret = process.env.SHEET_WEBHOOK_SECRET;
  if (!url || !secret) return { ok: false, code: "chua-cai" };
  try {
    // Apps Script trả 302 sang trang kết quả, fetch tự đi theo
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...body, secret, v: SHEET_FORMAT, tabs: sheetTabs() }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    const text = await res.text();
    let out: { ok?: boolean; count?: number; error?: string; v?: number; stale?: boolean };
    try {
      out = JSON.parse(text);
    } catch {
      console.error("[sheet] Apps Script trả về ko phải JSON, HTTP", res.status);
      return { ok: false, code: "loi", error: `HTTP ${res.status}` };
    }
    if (out.error === "Sai mã bí mật") return { ok: false, code: "sai-ma", error: out.error };
    // script cũ ko trả v, hoặc đọc dữ liệu mới bị lỗi
    if (out.v !== SHEET_FORMAT) return { ok: false, code: "ban-cu", error: out.error };
    if (out.stale) return { ok: false, code: "can-luu-lai" };
    if (!out.ok) {
      console.error("[sheet] Lỗi:", out.error);
      return { ok: false, code: "loi", error: out.error };
    }
    return { ok: true, code: "ok", count: out.count ?? 0 };
  } catch (err) {
    // quá giờ chờ: Apps Script vẫn đang ghi tiếp bên Google, chỉ là web ko đợi nữa
    if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
      console.error("[sheet] Google ghi lâu quá, web ko đợi nữa");
      return { ok: false, code: "cham" };
    }
    console.error("[sheet] Không gửi được:", err);
    return { ok: false, code: "mat-ket-noi" };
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
    ORDER BY ss.created_at DESC
    LIMIT 5000`) as SubmissionRow[];
}

// chép 1 phiếu (mới gửi, sửa, thêm/xóa liên lạc, đổi trạng thái). Phiếu ko còn trong DB thì xóa khỏi Sheets
export async function syncSubmission(id: string): Promise<SheetResult> {
  if (!sheetEnabled()) return { ok: false, code: "chua-cai" };
  const [row] = await loadRows(id);
  if (!row) return post({ action: "delete", ids: [id] }, 30_000);
  const res = await post({ action: "upsert", rows: [sheetRow(row)] }, 30_000);
  // trang tính còn mẫu cũ (vừa cập nhật code, đổi câu hỏi…) -> ghi lại toàn bộ cho khớp
  return res.code === "can-luu-lai" ? syncAll() : res;
}

export async function removeFromSheet(id: string): Promise<SheetResult> {
  if (!sheetEnabled()) return { ok: false, code: "chua-cai" };
  return post({ action: "delete", ids: [id] }, 30_000);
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

// nút "Lưu vào Excel online": xóa các trang rồi ghi lại hết từ DB (tối đa 5000 phiếu mới nhất)
// phiếu khẩn cấp, có nguy cơ lên đầu giống file Excel
export async function syncAll(): Promise<SheetResult> {
  if (!sheetEnabled()) return { ok: false, code: "chua-cai" };
  const rows = sortByLevel(await loadRows());
  return post({ action: "full", rows: rows.map(sheetRow), questions: sheetQuestions() }, 55_000);
}
