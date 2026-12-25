import "server-only";
import { ensureSchema, sql } from "@/lib/db";
import { isStaff } from "@/lib/staffAuth";
import type { Answers } from "@/lib/legacySurvey";
import { dateBounds, type StaffFilters } from "@/lib/staffFilters";

// mọi query phiếu đều qua đây và đều check đăng nhập CV trước

export type Status = "moi" | "da-xu-ly";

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

async function db() {
  if (!(await isStaff())) throw new Error("Chưa đăng nhập chuyên viên");
  if (!sql) throw new Error("Chưa có DATABASE_URL");
  await ensureSchema();
  return sql;
}

// số đếm trên đầu trang CV, luôn tính trên toàn bộ phiếu (ko theo bộ lọc) để ko sót phiếu khẩn
export async function overallCounts() {
  const q = await db();
  const [counts] = await q`
    SELECT count(*)::int AS total,
           count(*) FILTER (WHERE status = 'moi')::int AS open,
           count(*) FILTER (WHERE status = 'moi' AND urgent)::int AS urgent,
           count(*) FILTER (WHERE status = 'moi' AND (safety OR protection))::int AS alerts
    FROM survey_submissions`;
  return counts as { total: number; open: number; urgent: number; alerts: number };
}

// ô tìm: thoát mấy ký tự đặc biệt của ILIKE (\ % _) để gõ gì tìm nấy
export function likePattern(q: string | undefined): string | null {
  return q ? `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
}

// phần lọc làm được bằng SQL: khoảng ngày, trạng thái, có/ko liên lạc, ô tìm
// mức độ, cấp, chủ đề cần chấm điểm nên lọc tiếp ở lib/staffFilters.ts (applyFilters)
// tối đa 5000 phiếu mới nhất trong khoảng đã chọn
export async function filteredSubmissions(f: StaffFilters): Promise<SubmissionRow[]> {
  const q = await db();
  const { from, to } = dateBounds(f);
  const like = likePattern(f.q);
  return (await q`
    SELECT ss.id, ss.created_at, ss.updated_at, ss.answers, ss.contact, ss.contact_later, ss.contact_at, ss.urgent,
           ss.safety, ss.protection, ss.status, st.nickname
    FROM survey_submissions ss LEFT JOIN students st ON st.id = ss.student_id
    WHERE (${from}::timestamptz IS NULL OR ss.created_at >= ${from}::timestamptz)
      AND (${to}::timestamptz IS NULL OR ss.created_at < ${to}::timestamptz)
      AND (${f.tt ?? null}::text IS NULL OR ss.status = ${f.tt ?? null}::text)
      AND (${f.ll ?? null}::text IS NULL OR (${f.ll ?? null}::text = 'co') = (ss.contact IS NOT NULL))
      AND (${like}::text IS NULL OR ss.contact ILIKE ${like}::text OR st.nickname ILIKE ${like}::text
           OR ss.id ILIKE ${like}::text)
    ORDER BY ss.created_at DESC
    LIMIT 5000`) as SubmissionRow[];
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
