import "server-only";
import { after } from "next/server";
import { ensureSchema, sql } from "@/lib/db";
import type { SubmissionRow } from "@/lib/staffData";
import { sortByLevel } from "@/lib/exportWorkbook";
import { checkWebhookUrl, classifyHtml, type SheetResult } from "@/lib/sheetMessages";
import { SHEET_FORMAT, sheetQuestions, sheetRow, sheetTabs } from "@/lib/sheetRows";

// lưu phiếu sang Excel online (Google Sheets) qua Apps Script (code + cách cài ở google-sheets/)
// cần 2 biến trên Vercel: SHEET_WEBHOOK_URL (link Web app) và SHEET_WEBHOOK_SECRET (trùng SECRET trong script)
// chưa có 2 biến thì bỏ qua, web vẫn chạy bình thường. DB Neon vẫn là bản chính, Sheets chỉ là bản chép

export const sheetEnabled = () => !!(process.env.SHEET_WEBHOOK_URL?.trim() && process.env.SHEET_WEBHOOK_SECRET?.trim());

export type { SheetCode, SheetResult } from "@/lib/sheetMessages";

async function post(body: Record<string, unknown>, timeoutMs: number): Promise<SheetResult> {
  const url = process.env.SHEET_WEBHOOK_URL?.trim();
  const secret = process.env.SHEET_WEBHOOK_SECRET?.trim();
  if (!url || !secret) return { ok: false, code: "chua-cai" };
  const badUrl = checkWebhookUrl(url);
  if (badUrl) return badUrl;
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
      // Google trả trang HTML: bắt đăng nhập, chưa triển khai, sai link…
      const r = classifyHtml(res.status, res.url, text);
      console.error("[sheet]", r.code, r.error);
      return r;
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
    return { ok: false, code: "mat-ket-noi", error: err instanceof Error ? err.message : undefined };
  }
}

// ghi lại lần lưu gần nhất để trang CV báo (lỗi lúc tự lưu phiếu mới cũng thấy được)
export type SheetStatus = {
  at: string;
  ok: boolean;
  code: string;
  detail: string | null;
  kind: string;
  count: number | null;
  last_ok_at: string | null;
};

async function record(kind: "tu-dong" | "nut", res: SheetResult): Promise<SheetResult> {
  if (!sql || res.code === "chua-cai" || res.code === "can-luu-lai") return res;
  try {
    await ensureSchema();
    const detail = res.error ? res.error.slice(0, 300) : null;
    await sql`
      INSERT INTO sheet_sync_status (id, at, ok, code, detail, kind, count, last_ok_at)
      VALUES (1, now(), ${res.ok}, ${res.code}, ${detail}::text, ${kind}, ${res.count ?? null}::int,
              CASE WHEN ${res.ok}::boolean THEN now() END)
      ON CONFLICT (id) DO UPDATE SET at = now(), ok = EXCLUDED.ok, code = EXCLUDED.code, detail = EXCLUDED.detail,
        kind = EXCLUDED.kind, count = EXCLUDED.count,
        last_ok_at = COALESCE(EXCLUDED.last_ok_at, sheet_sync_status.last_ok_at)`;
  } catch (err) {
    console.error("[sheet] Không ghi được trạng thái:", err);
  }
  return res;
}

export async function sheetStatus(): Promise<SheetStatus | null> {
  if (!sql) return null;
  try {
    await ensureSchema();
    const [row] = (await sql`SELECT at, ok, code, detail, kind, count, last_ok_at FROM sheet_sync_status WHERE id = 1`) as SheetStatus[];
    return row ?? null;
  } catch {
    return null;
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
  if (!row) return record("tu-dong", await post({ action: "delete", ids: [id] }, 30_000));
  const res = await post({ action: "upsert", rows: [sheetRow(row)] }, 30_000);
  // trang tính còn mẫu cũ (vừa cập nhật code, đổi câu hỏi…) -> ghi lại toàn bộ cho khớp
  if (res.code === "can-luu-lai") return record("tu-dong", await fullSync());
  return record("tu-dong", res);
}

export async function removeFromSheet(id: string): Promise<SheetResult> {
  if (!sheetEnabled()) return { ok: false, code: "chua-cai" };
  return record("tu-dong", await post({ action: "delete", ids: [id] }, 30_000));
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
async function fullSync(): Promise<SheetResult> {
  const rows = sortByLevel(await loadRows());
  return post({ action: "full", rows: rows.map(sheetRow), questions: sheetQuestions() }, 55_000);
}

export async function syncAll(): Promise<SheetResult> {
  if (!sheetEnabled()) return { ok: false, code: "chua-cai" };
  return record("nut", await fullSync());
}

// chỉ gõ cửa Apps Script xem nối được chưa: ko ghi gì vào Sheet, ko gửi phiếu nào
// Code.gs cũ chưa có "ping" thì trả "Không rõ việc cần làm" kèm v=2: vậy là đã qua mã bí mật, coi như nối được
export async function pingSheet(): Promise<SheetResult> {
  if (!sheetEnabled()) return { ok: false, code: "chua-cai" };
  const res = await post({ action: "ping" }, 15_000);
  if (res.code === "loi" && res.error === "Không rõ việc cần làm") return { ok: true, code: "ok", count: 0 };
  return res;
}
