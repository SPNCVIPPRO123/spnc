import "server-only";
import { after } from "next/server";
import { ensureSchema, sql } from "@/lib/db";
import type { SubmissionRow } from "@/lib/staffData";
import { sortByLevel } from "@/lib/exportWorkbook";
import { checkWebhookUrl, classifyHtml, type SheetResult } from "@/lib/sheetMessages";
import { getQuestionTexts } from "@/lib/questionStore";
import { SHEET_FORMAT, sheetQuestions, sheetRow, sheetTabs, type SheetTab } from "@/lib/sheetRows";
import { APPOINTMENT_TAB, appointmentRow, type AppointmentSheetSource } from "@/lib/appointmentSheet";
import {
  ACCOUNT_TAB,
  INTAKE_TAB,
  accountRow,
  intakeRow,
  type AccountSource,
  type IntakeSheetSource,
} from "@/lib/accountSheet";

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

// tabs: các trang việc này đụng tới (mặc định các trang phiếu khảo sát)
async function post(
  cfg: SheetConfig,
  body: Record<string, unknown>,
  timeoutMs: number,
  tabs?: SheetTab[],
): Promise<SheetResult> {
  const { url, secret } = cfg;
  const badUrl = checkWebhookUrl(url);
  if (badUrl) return badUrl;
  try {
    // Apps Script trả 302 sang trang kết quả, fetch tự đi theo
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...body, secret, v: SHEET_FORMAT, tabs: tabs ?? sheetTabs(await getQuestionTexts()) }),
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

async function loadRows(id?: string): Promise<(SubmissionRow & { student_id?: string | null })[]> {
  if (!sql) return [];
  await ensureSchema();
  return (await sql`
    SELECT ss.id, ss.created_at, ss.updated_at, ss.answers, ss.contact, ss.contact_later, ss.contact_at, ss.urgent,
           ss.safety, ss.protection, ss.status, st.nickname, ss.student_id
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
  // phiếu của tk HS: cập nhật luôn dòng của em đó ở trang "Tài khoản"
  const [account] = row.student_id ? await loadAccounts(row.student_id) : [];
  const res = account
    ? await post(cfg, { action: "upsert", rows: [sheetRow(row), accountRow(account)] }, 30_000, [
        ...sheetTabs(await getQuestionTexts()),
        ACCOUNT_TAB,
      ])
    : await post(cfg, { action: "upsert", rows: [sheetRow(row)] }, 30_000);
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

// ---------- lịch hẹn: trang "Lịch hẹn" ----------

async function loadAppointments(id?: string): Promise<AppointmentSheetSource[]> {
  if (!sql) return [];
  await ensureSchema();
  return (await sql`
    SELECT a.id, a.starts_at, a.mode, a.contact, a.note, a.status, a.staff_note, a.created_at, a.updated_at, s.nickname,
           a.student_id,
           (SELECT i.answers FROM intakes i WHERE i.appointment_id = a.id ORDER BY i.created_at DESC LIMIT 1) AS intake
    FROM appointments a LEFT JOIN students s ON s.id = a.student_id
    WHERE (${id ?? null}::text IS NULL OR a.id = ${id ?? null})
    ORDER BY a.created_at DESC
    LIMIT 5000`) as AppointmentSheetSource[];
}

// ---------- tài khoản HS + "Hỏi trước buổi hẹn" ----------

// trang "Tài khoản": chỉ biệt danh, ko lấy tên đăng nhập hay mật khẩu
async function loadAccounts(id?: string): Promise<AccountSource[]> {
  if (!sql) return [];
  await ensureSchema();
  return (await sql`
    SELECT s.id, s.nickname, s.created_at,
      (SELECT count(*)::int FROM survey_submissions WHERE student_id = s.id) AS surveys,
      (SELECT row_to_json(x) FROM (
         SELECT answers, urgent, safety, protection, created_at FROM survey_submissions
         WHERE student_id = s.id ORDER BY created_at DESC LIMIT 1) x) AS last_survey,
      (SELECT c.contact FROM (
         SELECT contact, COALESCE(contact_at, created_at) AS t FROM survey_submissions WHERE student_id = s.id AND contact IS NOT NULL
         UNION ALL SELECT contact, created_at FROM appointments WHERE student_id = s.id AND contact IS NOT NULL
         UNION ALL SELECT contact, updated_at FROM intakes WHERE student_id = s.id AND contact IS NOT NULL
       ) c ORDER BY c.t DESC LIMIT 1) AS contact,
      (SELECT count(*)::int FROM appointments WHERE student_id = s.id) AS appointments,
      (SELECT min(starts_at) FROM appointments
         WHERE student_id = s.id AND status IN ('cho', 'xac-nhan') AND starts_at > now()) AS next_appt,
      (SELECT row_to_json(y) FROM (
         SELECT answers, created_at FROM intakes WHERE student_id = s.id ORDER BY created_at DESC LIMIT 1) y) AS last_intake,
      EXISTS (SELECT 1 FROM intakes WHERE student_id = s.id AND urgent AND NOT seen) AS urgent_open
    FROM students s
    WHERE (${id ?? null}::text IS NULL OR s.id = ${id ?? null})
    ORDER BY s.created_at DESC
    LIMIT 5000`) as AccountSource[];
}

async function loadIntakes(where: { id?: string; appointmentId?: string } = {}): Promise<(IntakeSheetSource & { student_id: string })[]> {
  if (!sql) return [];
  await ensureSchema();
  const id = where.id ?? null;
  const appt = where.appointmentId ?? null;
  return (await sql`
    SELECT i.id, i.source, i.answers, i.urgent, i.seen, i.contact, i.created_at, i.student_id, s.nickname, a.starts_at
    FROM intakes i LEFT JOIN students s ON s.id = i.student_id LEFT JOIN appointments a ON a.id = i.appointment_id
    WHERE (${id}::text IS NULL OR i.id = ${id}) AND (${appt}::text IS NULL OR i.appointment_id = ${appt})
    ORDER BY i.created_at DESC
    LIMIT 5000`) as (IntakeSheetSource & { student_id: string })[];
}

const ACCOUNT_TABS = [INTAKE_TAB, ACCOUNT_TAB];

// tk mới tạo / thay đổi: chép dòng của em đó ở trang "Tài khoản"
export async function syncStudent(studentId: string): Promise<SheetResult> {
  const cfg = await sheetConfig();
  if (!cfg) return { ok: false, code: "chua-cai" };
  const [account] = await loadAccounts(studentId);
  const res = account
    ? await post(cfg, { action: "upsert", rows: [accountRow(account)] }, 30_000, [ACCOUNT_TAB])
    : await post(cfg, { action: "delete", ids: [studentId] }, 30_000, ACCOUNT_TABS);
  if (res.code === "can-luu-lai") return record("tu-dong", await fullSync(cfg));
  return record("tu-dong", res);
}

// 1 lần hỏi trước buổi hẹn (mới trả lời, để lại liên lạc, CV bấm đã xem) + dòng tài khoản của em đó
export async function syncIntake(id: string): Promise<SheetResult> {
  const cfg = await sheetConfig();
  if (!cfg) return { ok: false, code: "chua-cai" };
  const [intake] = await loadIntakes({ id });
  if (!intake) return record("tu-dong", await post(cfg, { action: "delete", ids: [id] }, 30_000, ACCOUNT_TABS));
  const [account] = await loadAccounts(intake.student_id);
  const rows = [intakeRow(intake), ...(account ? [accountRow(account)] : [])];
  const res = await post(cfg, { action: "upsert", rows }, 30_000, ACCOUNT_TABS);
  if (res.code === "can-luu-lai") return record("tu-dong", await fullSync(cfg));
  return record("tu-dong", res);
}

export function syncStudentLater(studentId: string) {
  after(() => quiet(syncStudent(studentId)));
}

export function syncIntakeLater(id: string) {
  after(() => quiet(syncIntake(id)));
}

// HS xóa tài khoản: xóa dòng tài khoản + các lần hỏi trước buổi hẹn (lịch hẹn xóa riêng)
export function removeStudentLater(studentId: string, intakeIds: string[]) {
  after(() =>
    quiet(
      (async () => {
        const cfg = await sheetConfig();
        if (cfg) await record("tu-dong", await post(cfg, { action: "delete", ids: [studentId, ...intakeIds] }, 30_000, ACCOUNT_TABS));
      })(),
    ),
  );
}

// chép 1 lịch hẹn (mới đặt, hủy, CV xác nhận / nhắn / đã tư vấn). Ko còn trong DB thì xóa khỏi Sheets
// chỉ gửi trang "Lịch hẹn", ko đụng tới các trang phiếu khảo sát
export async function syncAppointment(id: string): Promise<SheetResult> {
  const cfg = await sheetConfig();
  if (!cfg) return { ok: false, code: "chua-cai" };
  const [row] = await loadAppointments(id);
  if (!row) return record("tu-dong", await post(cfg, { action: "delete", ids: [id] }, 30_000, [APPOINTMENT_TAB]));
  // cập nhật luôn lần hỏi trước buổi hẹn gắn với lịch này + dòng tài khoản của em đó
  const [intakes, accounts] = await Promise.all([
    loadIntakes({ appointmentId: id }),
    row.student_id ? loadAccounts(row.student_id) : Promise.resolve([]),
  ]);
  const res = await post(
    cfg,
    { action: "upsert", rows: [appointmentRow(row), ...intakes.map(intakeRow), ...accounts.map(accountRow)] },
    30_000,
    [APPOINTMENT_TAB, ...ACCOUNT_TABS],
  );
  if (res.code === "can-luu-lai") return record("tu-dong", await fullSync(cfg));
  return record("tu-dong", res);
}

export async function removeAppointments(ids: string[]): Promise<SheetResult> {
  const cfg = await sheetConfig();
  if (!cfg) return { ok: false, code: "chua-cai" };
  if (ids.length === 0) return { ok: true, code: "ok", count: 0 };
  return record("tu-dong", await post(cfg, { action: "delete", ids }, 30_000, [APPOINTMENT_TAB]));
}

export function syncAppointmentLater(id: string) {
  after(() => quiet(syncAppointment(id)));
}

// HS xóa tài khoản -> lịch hẹn bị xóa theo trong DB, xóa luôn trên Sheets
export function removeAppointmentsLater(ids: string[]) {
  if (ids.length) after(() => quiet(removeAppointments(ids)));
}

// nút "Lưu vào Excel online": xóa các trang rồi ghi lại hết từ DB (tối đa 5000 phiếu + 5000 lịch hẹn mới nhất)
// phiếu khẩn cấp, có nguy cơ lên đầu giống file Excel; lịch hẹn mới đặt lên đầu
async function fullSync(cfg: SheetConfig): Promise<SheetResult> {
  const texts = await getQuestionTexts();
  const rows = sortByLevel(await loadRows());
  const [appointments, accounts, intakes] = await Promise.all([loadAppointments(), loadAccounts(), loadIntakes()]);
  const res = await post(
    cfg,
    {
      action: "full",
      rows: [
        ...rows.map(sheetRow),
        ...appointments.map(appointmentRow),
        ...intakes.map(intakeRow),
        ...accounts.map(accountRow),
      ],
      questions: sheetQuestions(texts),
    },
    55_000,
    [...sheetTabs(texts), APPOINTMENT_TAB, ...ACCOUNT_TABS],
  );
  return res.ok ? { ...res, count: rows.length, appointments: appointments.length } : res;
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
