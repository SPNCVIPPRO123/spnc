import "server-only";
import { after } from "next/server";
import { ensureSchema, sql } from "@/lib/db";
import type { SubmissionRow } from "@/lib/staffData";
import { sortByLevel } from "@/lib/exportWorkbook";
import { checkWebhookUrl, classifyHtml, type SheetResult } from "@/lib/sheetMessages";
import { getQuestionTexts } from "@/lib/questionStore";
import { SHEET_FORMAT, sheetQuestions, sheetRow, sheetTabs } from "@/lib/sheetRows";

// lưu phiếu sang Excel online (Google Sheets) qua Apps Script (code + cách cài ở google-sheets/)
// cần link Web app (/exec) + mã bí mật (trùng SECRET trong script). 2 chỗ đặt được:
//   - CV dán ở mục "Nối Excel online" trên trang /chuyen-vien (lưu trong DB, bảng app_settings)
//   - hoặc biến SHEET_WEBHOOK_URL, SHEET_WEBHOOK_SECRET trên Vercel (có thì ưu tiên)
// chưa nối thì bỏ qua, web vẫn chạy bình thường. DB Neon vẫn là bản chính, Sheets chỉ là bản chép

export type SheetConfig = { url: string; secret: string; link?: string; source: "vercel" | "web" };

const SETTING_KEYS = ["sheet_webhook_url", "sheet_webhook_secret", "sheet_link"];

export async function sheetConfig(): Promise<SheetConfig | null> {
  const url = process.env.SHEET_WEBHOOK_URL?.trim();
  const secret = process.env.SHEET_WEBHOOK_SECRET?.trim();
  const envLink = process.env.SHEET_LINK?.trim() || undefined;
  if (url && secret) return { url, secret, link: envLink, source: "vercel" };
  if (!sql) return null;
  try {
    await ensureSchema();
    const rows = (await sql`SELECT key, value FROM app_settings WHERE key = ANY(${SETTING_KEYS})`) as {
      key: string;
      value: string;
    }[];
    const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    if (!m.sheet_webhook_url || !m.sheet_webhook_secret) return null;
    return { url: m.sheet_webhook_url, secret: m.sheet_webhook_secret, link: envLink ?? m.sheet_link, source: "web" };
  } catch (err) {
    console.error("[sheet] Không đọc được cài đặt:", err);
    return null;
  }
}

export const sheetEnabled = async () => (await sheetConfig()) !== null;

// CV lưu link + mã ở trang /chuyen-vien. secret = null thì giữ mã cũ
export async function saveSheetSettings(url: string, secret: string | null, link: string | null): Promise<void> {
  if (!sql) throw new Error("Chưa có DATABASE_URL");
  await ensureSchema();
  const put = (key: string, value: string) => sql!`
    INSERT INTO app_settings (key, value, updated_at) VALUES (${key}, ${value}, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
  await put("sheet_webhook_url", url);
  if (secret) await put("sheet_webhook_secret", secret);
  if (link) await put("sheet_link", link);
  else await sql`DELETE FROM app_settings WHERE key = 'sheet_link'`;
}

export async function clearSheetSettings(): Promise<void> {
  if (!sql) return;
  await ensureSchema();
  await sql`DELETE FROM app_settings WHERE key = ANY(${SETTING_KEYS})`;
  await sql`DELETE FROM sheet_sync_status`;
}

export async function hasSavedSecret(): Promise<boolean> {
  if (!sql) return false;
  try {
    await ensureSchema();
    const rows = (await sql`SELECT 1 FROM app_settings WHERE key = 'sheet_webhook_secret'`) as unknown[];
    return rows.length > 0;
  } catch {
    return false;
  }
}

export type { SheetCode, SheetResult } from "@/lib/sheetMessages";

async function post(cfg: SheetConfig, body: Record<string, unknown>, timeoutMs: number): Promise<SheetResult> {
  const { url, secret } = cfg;
  const badUrl = checkWebhookUrl(url);
  if (badUrl) return badUrl;
  try {
    // Apps Script trả 302 sang trang kết quả, fetch tự đi theo
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...body, secret, v: SHEET_FORMAT, tabs: sheetTabs(await getQuestionTexts()) }),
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
  const cfg = await sheetConfig();
  if (!cfg) return { ok: false, code: "chua-cai" };
  const [row] = await loadRows(id);
  if (!row) return record("tu-dong", await post(cfg, { action: "delete", ids: [id] }, 30_000));
  const res = await post(cfg, { action: "upsert", rows: [sheetRow(row)] }, 30_000);
  // trang tính còn mẫu cũ (vừa cập nhật code, đổi câu hỏi…) -> ghi lại toàn bộ cho khớp
  if (res.code === "can-luu-lai") return record("tu-dong", await fullSync(cfg));
  return record("tu-dong", res);
}

export async function removeFromSheet(id: string): Promise<SheetResult> {
  const cfg = await sheetConfig();
  if (!cfg) return { ok: false, code: "chua-cai" };
  return record("tu-dong", await post(cfg, { action: "delete", ids: [id] }, 30_000));
}

const quiet = (p: Promise<unknown>) =>
  p.then(
    () => undefined,
    (err) => console.error("[sheet] Lỗi khi lưu tự động:", err),
  );

// chạy sau khi đã trả kết quả cho HS, Sheets chậm hay lỗi cũng ko làm HS phải chờ
export function syncLater(id: string) {
  after(() => quiet(syncSubmission(id)));
}

export function removeLater(id: string) {
  after(() => quiet(removeFromSheet(id)));
}

// nút "Lưu vào Excel online": xóa các trang rồi ghi lại hết từ DB (tối đa 5000 phiếu mới nhất)
// phiếu khẩn cấp, có nguy cơ lên đầu giống file Excel
async function fullSync(cfg: SheetConfig): Promise<SheetResult> {
  const rows = sortByLevel(await loadRows());
  return post(cfg, { action: "full", rows: rows.map(sheetRow), questions: sheetQuestions(await getQuestionTexts()) }, 55_000);
}

export async function syncAll(): Promise<SheetResult> {
  const cfg = await sheetConfig();
  if (!cfg) return { ok: false, code: "chua-cai" };
  return record("nut", await fullSync(cfg));
}

// chỉ gõ cửa Apps Script xem nối được chưa: ko ghi gì vào Sheet, ko gửi phiếu nào
// Code.gs cũ chưa có "ping" thì trả "Không rõ việc cần làm" kèm v=2: vậy là đã qua mã bí mật, coi như nối được
export async function pingSheet(): Promise<SheetResult> {
  const cfg = await sheetConfig();
  if (!cfg) return { ok: false, code: "chua-cai" };
  const res = await post(cfg, { action: "ping" }, 15_000);
  if (res.code === "loi" && res.error === "Không rõ việc cần làm") return { ok: true, code: "ok", count: 0 };
  return res;
}

// CV vừa sửa câu hỏi: tiêu đề cột trên Sheets đổi -> ghi lại toàn bộ (chạy sau khi đã trả trang cho CV)
export function resyncAllLater() {
  after(() =>
    quiet(
      (async () => {
        const cfg = await sheetConfig();
        if (cfg) await record("tu-dong", await fullSync(cfg));
      })(),
    ),
  );
}
