import { createHash, randomBytes, randomUUID } from "node:crypto";
import { ensureSchema, sql } from "@/lib/db";
import { currentStudent } from "@/lib/studentAuth";
import { riskOf } from "@/lib/pillars";
import { syncLater } from "@/lib/sheetSync";
import { sanitizeAnswers, sanitizeContact } from "@/lib/submission";

export const runtime = "nodejs";

// nhận phiếu khảo sát 10 trụ cột, lưu vào DB cho CV xem ở /chuyen-vien
// ko lưu IP hay thông tin trình duyệt. chỉ lưu câu trả lời, liên lạc (nếu HS tự để), thời gian gửi
// và tk của HS nếu đang đăng nhập (để HS xem lại, CV thấy biệt danh)

const MAX_BODY = 50_000; // byte
// cả lớp làm phiếu bằng wifi trường thì chung 1 IP -> để rộng tay, chỉ chặn máy gửi ồ ạt
const RATE_LIMIT = 120; // gửi tối đa...
const RATE_WINDOW_MS = 10 * 60_000; // ...trong 10 phút, mỗi IP

// đếm trong RAM giống bên chat
const requestLog = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  if (requestLog.size > 5000) {
    for (const [key, times] of requestLog) {
      if (now - times[times.length - 1] >= RATE_WINDOW_MS) requestLog.delete(key);
    }
  }
  const recent = (requestLog.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  requestLog.set(ip, recent);
  return recent.length > RATE_LIMIT;
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  if (!sql) {
    console.error("[khao-sat] Chưa có DATABASE_URL. Xem hướng dẫn kết nối cơ sở dữ liệu trong README.");
    return json({ error: "not_configured" }, 503);
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(ip)) return json({ error: "rate_limited" }, 429);

  const text = await req.text();
  if (text.length > MAX_BODY) return json({ error: "too_large" }, 413);

  let body: { answers?: unknown; contact?: unknown; id?: unknown; token?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  const answers = sanitizeAnswers(body?.answers);
  if (!answers) return json({ error: "incomplete" }, 400);
  const contact = sanitizeContact(body.contact, answers);
  // urgent: câu AT5 "Có" · safety: có dấu hiệu nguy cơ (AT1–AT4, B9) · protection chỉ phiếu cũ dùng
  const risk = riskOf(answers);
  const data = JSON.stringify(answers);

  try {
    await ensureSchema();
    const studentId = (await currentStudent())?.id ?? null;

    // HS bấm "Xem lại câu trả lời" rồi gửi lại -> cập nhật phiếu cũ, ko tạo phiếu mới
    if (typeof body.id === "string" && typeof body.token === "string") {
      const rows = await sql`
        UPDATE survey_submissions
        SET answers = ${data}::jsonb,
            -- Liên lạc để lại ở khung mời sau kết quả được giữ, trừ khi em ghi cách liên lạc mới ở bước gửi phiếu.
            contact = CASE WHEN ${contact}::text IS NULL AND contact_later THEN contact ELSE ${contact}::text END,
            contact_later = contact_later AND ${contact}::text IS NULL,
            contact_at = CASE WHEN ${contact}::text IS NULL THEN contact_at ELSE now() END,
            urgent = ${risk.urgent}, safety = ${risk.risk},
            protection = false, student_id = COALESCE(${studentId}, student_id), updated_at = now(),
            -- sửa lại mà có nguy cơ thì đưa về "Chưa xử lý" cho CV thấy
            status = CASE WHEN ${risk.risk} THEN 'moi' ELSE status END
        WHERE id = ${body.id} AND edit_token_hash = ${hashToken(body.token)}
        RETURNING id`;
      if (rows.length > 0) {
        syncLater(body.id);
        return json({ id: body.id, token: body.token });
      }
    }

    const id = randomUUID();
    const token = randomBytes(32).toString("base64url");
    await sql`
      INSERT INTO survey_submissions (id, edit_token_hash, answers, contact, contact_at, urgent, safety, protection, student_id)
      VALUES (${id}, ${hashToken(token)}, ${data}::jsonb, ${contact}, ${contact ? new Date() : null}, ${risk.urgent},
              ${risk.risk}, false, ${studentId})`;
    syncLater(id);
    return json({ id, token });
  } catch (err) {
    console.error("[khao-sat] Lỗi lưu phiếu:", err);
    return json({ error: "server_error" }, 500);
  }
}
