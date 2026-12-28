import "server-only";
import { randomUUID } from "node:crypto";
import { ensureSchema, sql } from "@/lib/db";
import { isStaff } from "@/lib/staffAuth";
import { isUrgentIntake, type IntakeAnswers, type IntakeSource } from "@/lib/intake";

// mọi query "Hỏi trước buổi hẹn" đi qua đây: hàm của HS luôn lọc theo student_id, hàm của CV check đăng nhập CV

export type Intake = {
  id: string;
  source: IntakeSource;
  answers: IntakeAnswers;
  urgent: boolean;
  seen: boolean;
  contact: string | null;
  appointment_id: string | null;
  created_at: string | Date;
};
export type StaffIntake = Intake & { nickname: string | null; starts_at: string | Date | null };

const PER_DAY = 20; // 1 tk tối đa 20 lần / ngày, chặn bấm gửi ồ ạt

async function db() {
  if (!sql) throw new Error("Chưa có DATABASE_URL");
  await ensureSchema();
  return sql;
}

async function staffDb() {
  if (!(await isStaff())) throw new Error("Chưa đăng nhập chuyên viên");
  return db();
}

export async function saveIntake(studentId: string, source: IntakeSource, answers: IntakeAnswers): Promise<Intake | "limit"> {
  const q = await db();
  const [{ n }] = (await q`
    SELECT count(*)::int AS n FROM intakes WHERE student_id = ${studentId} AND created_at > now() - interval '1 day'`) as {
    n: number;
  }[];
  if (n >= PER_DAY) return "limit";
  const id = randomUUID();
  const urgent = isUrgentIntake(answers);
  const [row] = (await q`
    INSERT INTO intakes (id, student_id, source, answers, urgent)
    VALUES (${id}, ${studentId}, ${source}, ${JSON.stringify(answers)}::jsonb, ${urgent})
    RETURNING id, source, answers, urgent, seen, contact, appointment_id, created_at`) as Intake[];
  return row;
}

// HS để lại cách liên lạc sau khi bị dừng hỏi vì lý do an toàn
export async function setIntakeContact(studentId: string, id: string, contact: string | null): Promise<boolean> {
  const q = await db();
  const rows = await q`
    UPDATE intakes SET contact = ${contact}, updated_at = now()
    WHERE id = ${id} AND student_id = ${studentId} RETURNING id`;
  return rows.length > 0;
}

// lần hỏi chưa gắn lịch hẹn nào (trả lời ở trang kết quả khảo sát rồi sang trang đặt lịch)
export async function ownOpenIntake(studentId: string, id: string): Promise<Intake | null> {
  const q = await db();
  const [row] = (await q`
    SELECT id, source, answers, urgent, seen, contact, appointment_id, created_at FROM intakes
    WHERE id = ${id} AND student_id = ${studentId} AND appointment_id IS NULL
      AND created_at > now() - interval '7 days'`) as Intake[];
  return row ?? null;
}

// đặt lịch xong thì gắn lần hỏi vào lịch hẹn đó
export async function linkIntake(studentId: string, id: string, appointmentId: string): Promise<boolean> {
  const q = await db();
  const rows = await q`
    UPDATE intakes SET appointment_id = ${appointmentId}, updated_at = now()
    WHERE id = ${id} AND student_id = ${studentId} AND appointment_id IS NULL RETURNING id`;
  return rows.length > 0;
}

export async function intakeIdsOf(studentId: string): Promise<string[]> {
  const q = await db();
  const rows = (await q`SELECT id FROM intakes WHERE student_id = ${studentId}`) as { id: string }[];
  return rows.map((r) => r.id);
}

// trang CV: lần hỏi cần xem ngay chưa ai xem, và lần hỏi chưa kèm lịch hẹn (14 ngày gần đây)
export async function staffIntakes(): Promise<{ urgent: StaffIntake[]; loose: StaffIntake[] }> {
  const q = await staffDb();
  const rows = (await q`
    SELECT i.id, i.source, i.answers, i.urgent, i.seen, i.contact, i.appointment_id, i.created_at, s.nickname,
           a.starts_at
    FROM intakes i LEFT JOIN students s ON s.id = i.student_id LEFT JOIN appointments a ON a.id = i.appointment_id
    WHERE (i.urgent AND NOT i.seen) OR (i.appointment_id IS NULL AND i.created_at > now() - interval '14 days')
    ORDER BY i.created_at DESC
    LIMIT 200`) as StaffIntake[];
  return {
    urgent: rows.filter((r) => r.urgent && !r.seen),
    loose: rows.filter((r) => !(r.urgent && !r.seen)),
  };
}

export async function urgentIntakeCount(): Promise<number> {
  const q = await staffDb();
  const [row] = (await q`SELECT count(*)::int AS n FROM intakes WHERE urgent AND NOT seen`) as { n: number }[];
  return row.n;
}

export async function markIntakeSeen(id: string) {
  const q = await staffDb();
  await q`UPDATE intakes SET seen = true, updated_at = now() WHERE id = ${id}`;
}
