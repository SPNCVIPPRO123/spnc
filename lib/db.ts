import "server-only";
import { neon } from "@neondatabase/serverless";

// Postgres trên Neon (gói free của Vercel), nối Neon vào project là Vercel tự thêm DATABASE_URL
// chỉ server đọc file này

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;

export const sql = url ? neon(url) : null;

export function hasDatabase(): boolean {
  return sql !== null;
}

// bảng tự tạo lần đầu dùng, ko cần chạy lệnh gì
let ready: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!sql) return Promise.reject(new Error("Chưa có DATABASE_URL"));
  ready ??= (async () => {
    await sql`
      CREATE TABLE IF NOT EXISTS survey_submissions (
        id TEXT PRIMARY KEY,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        edit_token_hash TEXT NOT NULL,
        answers JSONB NOT NULL,
        contact TEXT,
        urgent BOOLEAN NOT NULL DEFAULT false,
        safety BOOLEAN NOT NULL DEFAULT false,
        protection BOOLEAN NOT NULL DEFAULT false,
        status TEXT NOT NULL DEFAULT 'moi'
      )`;
    await sql`CREATE INDEX IF NOT EXISTS survey_submissions_created_idx ON survey_submissions (created_at DESC)`;
    // tk HS: chỉ có biệt danh + mật khẩu đã băm, ko có họ tên/email
    await sql`
      CREATE TABLE IF NOT EXISTS students (
        id TEXT PRIMARY KEY,
        nickname TEXT NOT NULL,
        nickname_key TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    // đăng nhập bằng username, biệt danh là tên hiện cho CV (được trùng)
    await sql`ALTER TABLE students ADD COLUMN IF NOT EXISTS username TEXT`;
    await sql`ALTER TABLE students ADD COLUMN IF NOT EXISTS username_key TEXT`;
    await sql`UPDATE students SET username = nickname, username_key = nickname_key WHERE username_key IS NULL`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS students_username_key_idx ON students (username_key)`;
    await sql`ALTER TABLE students DROP CONSTRAINT IF EXISTS students_nickname_key_key`;
    await sql`
      CREATE TABLE IF NOT EXISTS student_sessions (
        token_hash TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        expires_at TIMESTAMPTZ NOT NULL
      )`;
    await sql`ALTER TABLE survey_submissions ADD COLUMN IF NOT EXISTS student_id TEXT REFERENCES students(id) ON DELETE SET NULL`;
    await sql`CREATE INDEX IF NOT EXISTS survey_submissions_student_idx ON survey_submissions (student_id)`;
    // liên lạc HS để lại sau khi xem kết quả (kể cả lúc đầu chọn ẩn danh)
    await sql`ALTER TABLE survey_submissions ADD COLUMN IF NOT EXISTS contact_later BOOLEAN NOT NULL DEFAULT false`;
    await sql`ALTER TABLE survey_submissions ADD COLUMN IF NOT EXISTS contact_at TIMESTAMPTZ`;
    // lịch hẹn: HS đặt, CV xác nhận/hủy
    await sql`
      CREATE TABLE IF NOT EXISTS appointments (
        id TEXT PRIMARY KEY,
        student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
        starts_at TIMESTAMPTZ NOT NULL,
        mode TEXT NOT NULL,
        contact TEXT,
        note TEXT,
        status TEXT NOT NULL DEFAULT 'cho',
        staff_note TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`CREATE INDEX IF NOT EXISTS appointments_starts_idx ON appointments (starts_at)`;
    await sql`CREATE INDEX IF NOT EXISTS appointments_student_idx ON appointments (student_id)`;
    // tin bắt tay WebRTC: chỉ có thông tin kết nối, hình + tiếng đi thẳng giữa 2 máy
    // tin cũ tự xóa
    await sql`
      CREATE TABLE IF NOT EXISTS call_signals (
        id BIGSERIAL PRIMARY KEY,
        appointment_id TEXT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
        sender TEXT NOT NULL,
        sid TEXT NOT NULL,
        target TEXT,
        kind TEXT NOT NULL,
        payload JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`CREATE INDEX IF NOT EXISTS call_signals_appt_idx ON call_signals (appointment_id, id)`;
    // lúc CV bấm "Mở phòng ngay"
    await sql`ALTER TABLE appointments ADD COLUMN IF NOT EXISTS call_opened_at TIMESTAMPTZ`;
    // "Hỏi trước buổi hẹn" (lib/intake.ts): HS trả lời vài câu trước khi đặt lịch
    // urgent: dừng vì lý do an toàn -> CV xem ngay · seen: CV đã bấm "Đã xem"
    await sql`
      CREATE TABLE IF NOT EXISTS intakes (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        source TEXT NOT NULL,
        answers JSONB NOT NULL,
        urgent BOOLEAN NOT NULL DEFAULT false,
        seen BOOLEAN NOT NULL DEFAULT false,
        contact TEXT,
        appointment_id TEXT REFERENCES appointments(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    await sql`CREATE INDEX IF NOT EXISTS intakes_student_idx ON intakes (student_id, created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS intakes_appointment_idx ON intakes (appointment_id)`;
    // câu hỏi khảo sát CV sửa câu chữ trên web (chỉ lưu câu đã sửa)
    await sql`
      CREATE TABLE IF NOT EXISTS question_texts (
        id TEXT PRIMARY KEY,
        text TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    // cài đặt CV đặt trên web (link + mã bí mật Excel online…)
    await sql`
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
    // lần lưu sang Excel online gần nhất (chỉ 1 dòng), để trang CV báo lỗi nếu có
    await sql`
      CREATE TABLE IF NOT EXISTS sheet_sync_status (
        id INT PRIMARY KEY,
        at TIMESTAMPTZ NOT NULL DEFAULT now(),
        ok BOOLEAN NOT NULL,
        code TEXT NOT NULL,
        detail TEXT,
        kind TEXT NOT NULL,
        count INT,
        last_ok_at TIMESTAMPTZ
      )`;
  })().catch((err) => {
    ready = null;
    throw err;
  });
  return ready;
}
