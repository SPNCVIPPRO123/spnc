import "server-only";
import { ensureSchema, sql } from "@/lib/db";
import { isStaff } from "@/lib/staffAuth";
import type { Answers } from "@/lib/legacySurvey";

// mọi query phiếu đều qua đây và đều check đăng nhập CV trước

export type Status = "moi" | "da-xu-ly";
export type Filter = "tat-ca" | "canh-bao" | "moi";

export type SubmissionRow = {
  id: string;
  created_at: string | Date;
  updated_at: string | Date;
  answers: Answers;
  contact: string | null;
  nickname: string | null; // biệt danh, nếu HS đang đăng nhập lúc gửi
  urgent: boolean;
  safety: boolean;
  protection: boolean;
  status: Status;
  contact_later?: boolean; // liên lạc để lại sau khi xem kết quả
  contact_at?: string | Date | null;
};

export const PAGE_SIZE = 50;

async function db() {
  if (!(await isStaff())) throw new Error("Chưa đăng nhập chuyên viên");
  if (!sql) throw new Error("Chưa có DATABASE_URL");
  await ensureSchema();
  return sql;
}

export async function listSubmissions(filter: Filter, page: number) {
  const q = await db();
  const offset = (page - 1) * PAGE_SIZE;
  const alertsOnly = filter === "canh-bao";
  const newOnly = filter === "moi";
  // phiếu chưa xử lý có nguy cơ lên đầu: nguy cơ khẩn (AT5, phiếu cũ là C5) trước rồi tới mấy cảnh báo khác
  const rows = (await q`
    SELECT ss.id, ss.created_at, ss.updated_at, ss.answers, ss.contact, ss.contact_later, ss.urgent, ss.safety, ss.protection,
           ss.status, st.nickname
    FROM survey_submissions ss LEFT JOIN students st ON st.id = ss.student_id
    WHERE (${!alertsOnly} OR ss.urgent OR ss.safety OR ss.protection) AND (${!newOnly} OR ss.status = 'moi')
    ORDER BY (ss.status = 'moi' AND ss.urgent) DESC, (ss.status = 'moi' AND (ss.safety OR ss.protection)) DESC,
             ss.created_at DESC
    LIMIT ${PAGE_SIZE + 1} OFFSET ${offset}`) as SubmissionRow[];
  const [counts] = await q`
    SELECT count(*)::int AS total,
           count(*) FILTER (WHERE status = 'moi')::int AS open,
           count(*) FILTER (WHERE status = 'moi' AND urgent)::int AS urgent,
           count(*) FILTER (WHERE status = 'moi' AND (safety OR protection))::int AS alerts
    FROM survey_submissions`;
  return {
    rows: rows.slice(0, PAGE_SIZE),
    hasMore: rows.length > PAGE_SIZE,
    counts: counts as { total: number; open: number; urgent: number; alerts: number },
  };
}

export async function getSubmission(id: string): Promise<SubmissionRow | null> {
  const q = await db();
  const rows = (await q`
    SELECT ss.id, ss.created_at, ss.updated_at, ss.answers, ss.contact, ss.urgent, ss.safety, ss.protection, ss.status,
           st.nickname
    FROM survey_submissions ss LEFT JOIN students st ON st.id = ss.student_id
    WHERE ss.id = ${id}`) as SubmissionRow[];
  return rows[0] ?? null;
}

export async function updateStatus(id: string, status: Status) {
  const q = await db();
  await q`UPDATE survey_submissions SET status = ${status} WHERE id = ${id}`;
}

export async function deleteSubmission(id: string) {
  const q = await db();
  await q`DELETE FROM survey_submissions WHERE id = ${id}`;
}

// dữ liệu cho file Excel: mặc định chỉ phiếu có để lại liên lạc, tối đa 5000 phiếu
// phiếu có nguy cơ lên đầu (route xuất Excel còn xếp lại theo mức độ)
export async function exportSubmissions(withContactOnly: boolean): Promise<SubmissionRow[]> {
  const q = await db();
  return (await q`
    SELECT ss.id, ss.created_at, ss.updated_at, ss.answers, ss.contact, ss.contact_later, ss.contact_at, ss.urgent,
           ss.safety, ss.protection, ss.status, st.nickname
    FROM survey_submissions ss LEFT JOIN students st ON st.id = ss.student_id
    WHERE (${!withContactOnly} OR ss.contact IS NOT NULL)
    ORDER BY ss.urgent DESC, (ss.safety OR ss.protection) DESC, ss.created_at DESC
    LIMIT 5000`) as SubmissionRow[];
}
