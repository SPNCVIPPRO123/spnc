import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { ensureSchema, sql } from "@/lib/db";
import { createStudent, type Student } from "@/lib/studentAuth";

// Đăng nhập bằng Google cho học sinh (OAuth 2.0 + PKCE), để lấy lại tài khoản khi quên mật khẩu.
// Chỉ xin phạm vi "openid": Google chỉ cho biết một mã số tài khoản, KHÔNG cho email, tên hay ảnh.
// Web lưu mã số đó đã băm (SHA-256), nên chuyên viên và cả cơ sở dữ liệu cũng không biết đó là Gmail nào.
// Cài đặt: GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET trên Vercel (xem README).

export const OAUTH_COOKIE = "gg_oauth";
export const OAUTH_COOKIE_PATH = "/api/dang-nhap-google";
export const PENDING_COOKIE = "gg_new";
const PENDING_MINUTES = 15;

export function googleConfigured(): boolean {
  return !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET;
}

const b64url = (buf: Buffer) => buf.toString("base64url");
export const randomToken = () => b64url(randomBytes(32));
export const pkceChallenge = (verifier: string) => b64url(createHash("sha256").update(verifier).digest());

// Địa chỉ gốc của web (đặt SITE_URL nếu dùng tên miền riêng), dùng cho địa chỉ Google gọi lại.
export function siteOrigin(req: Request): string {
  return process.env.SITE_URL?.replace(/\/+$/, "") || new URL(req.url).origin;
}

// Chỉ nhận đường dẫn nội bộ của web.
export function safeNext(raw: string | null): string {
  return raw && /^\/(?!\/)[\w\-/]*$/.test(raw) ? raw : "/tai-khoan";
}

export function callbackUrl(origin: string): string {
  return `${origin}/api/dang-nhap-google/callback`;
}

export function authorizeUrl(origin: string, state: string, verifier: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: callbackUrl(origin),
    response_type: "code",
    scope: "openid",
    state,
    code_challenge: pkceChallenge(verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

// Đổi mã Google trả về lấy mã số tài khoản (sub), rồi băm lại. Trả về null nếu có gì không hợp lệ.
export async function exchangeCode(origin: string, code: string, verifier: string): Promise<string | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID ?? "";
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      redirect_uri: callbackUrl(origin),
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    console.error("[google] Đổi mã thất bại", res.status, (await res.text()).slice(0, 300));
    return null;
  }
  const { id_token } = (await res.json()) as { id_token?: string };
  // id_token nhận trực tiếp từ Google qua HTTPS nên không cần kiểm tra chữ ký; vẫn kiểm tra người nhận, nơi cấp và hạn dùng.
  const payload = id_token?.split(".")[1];
  if (!payload) return null;
  let claims: { iss?: string; aud?: string; sub?: string; exp?: number };
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const issOk = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
  if (!issOk || claims.aud !== clientId || !claims.sub || !claims.exp || claims.exp * 1000 < Date.now()) return null;
  return createHash("sha256").update(`google:${claims.sub}`).digest("hex");
}

// Phiếu tạm "đã đăng nhập Google nhưng chưa có tài khoản", ký bằng GOOGLE_CLIENT_SECRET, hết hạn sau 15 phút.
function pendingSig(subHash: string, expires: number) {
  return createHmac("sha256", `gg-pending:${process.env.GOOGLE_CLIENT_SECRET ?? ""}`).update(`${subHash}.${expires}`).digest("base64url");
}

export function pendingValue(subHash: string): { value: string; maxAge: number } {
  const expires = Date.now() + PENDING_MINUTES * 60_000;
  return { value: `${subHash}.${expires}.${pendingSig(subHash, expires)}`, maxAge: PENDING_MINUTES * 60 };
}

export function readPending(value: string | undefined): string | null {
  if (!value || !googleConfigured()) return null;
  const [subHash, exp, sig] = value.split(".");
  const expires = Number(exp);
  if (!/^[0-9a-f]{64}$/.test(subHash ?? "") || !Number.isFinite(expires) || expires < Date.now() || !sig) return null;
  const expected = Buffer.from(pendingSig(subHash, expires));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given) ? subHash : null;
}

// ---------- Liên kết tài khoản ----------

let ready: Promise<void> | null = null;

async function db() {
  if (!sql) throw new Error("Chưa có DATABASE_URL");
  const q = sql;
  await ensureSchema();
  ready ??= (async () => {
    await q`
      CREATE TABLE IF NOT EXISTS student_google_links (
        google_sub_hash TEXT PRIMARY KEY,
        student_id TEXT NOT NULL UNIQUE REFERENCES students(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
  })().catch((err) => {
    ready = null;
    throw err;
  });
  await ready;
  return q;
}

export async function studentByGoogle(subHash: string): Promise<Student | null> {
  const q = await db();
  const rows = await q`
    SELECT s.id, s.username, s.nickname FROM student_google_links g JOIN students s ON s.id = g.student_id
    WHERE g.google_sub_hash = ${subHash}`;
  return (rows[0] as Student | undefined) ?? null;
}

export async function isGoogleLinked(studentId: string): Promise<boolean> {
  const q = await db();
  const rows = await q`SELECT 1 FROM student_google_links WHERE student_id = ${studentId}`;
  return rows.length > 0;
}

// "linked": đã liên kết; "other": Gmail này đang gắn với tài khoản khác; "has": tài khoản này đã gắn với Gmail khác.
export async function linkGoogle(studentId: string, subHash: string): Promise<"linked" | "other" | "has"> {
  const q = await db();
  const owner = await q`SELECT student_id FROM student_google_links WHERE google_sub_hash = ${subHash}`;
  if (owner.length) return owner[0].student_id === studentId ? "linked" : "other";
  if (await isGoogleLinked(studentId)) return "has";
  await q`INSERT INTO student_google_links (google_sub_hash, student_id) VALUES (${subHash}, ${studentId}) ON CONFLICT DO NOTHING`;
  return "linked";
}

// Tài khoản mới chỉ đăng nhập bằng Google: tên đăng nhập tự đặt (gg_…), mật khẩu ngẫu nhiên không ai biết.
export const GOOGLE_USERNAME_PREFIX = "gg_";

export async function createGoogleStudent(nickname: string, subHash: string): Promise<Student | "other"> {
  const existing = await studentByGoogle(subHash);
  if (existing) return existing;
  for (let i = 0; i < 5; i++) {
    const username = `${GOOGLE_USERNAME_PREFIX}${randomBytes(6).toString("hex")}`;
    const student = await createStudent(username, nickname, randomToken());
    if (student === "taken") continue;
    const linked = await linkGoogle(student.id, subHash);
    if (linked !== "linked") {
      const q = await db();
      await q`DELETE FROM students WHERE id = ${student.id}`;
      return "other";
    }
    return student;
  }
  throw new Error("Không tạo được tên đăng nhập");
}
