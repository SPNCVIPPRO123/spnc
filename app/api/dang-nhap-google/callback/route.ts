import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { hasDatabase } from "@/lib/db";
import {
  OAUTH_COOKIE,
  OAUTH_COOKIE_PATH,
  PENDING_COOKIE,
  exchangeCode,
  googleConfigured,
  linkGoogle,
  pendingValue,
  safeNext,
  siteOrigin,
  studentByGoogle,
} from "@/lib/googleAuth";
import { currentStudent, startSession } from "@/lib/studentAuth";

// Bước 2: Google chuyển học sinh về đây kèm mã. Đổi mã lấy mã số tài khoản Google (đã băm) rồi:
// - liên kết: gắn vào tài khoản đang đăng nhập;
// - đăng nhập: vào tài khoản đã gắn Gmail này, hoặc nếu chưa có thì sang trang chọn biệt danh để tạo tài khoản mới.

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const origin = siteOrigin(req);
  const go = (path: string) => NextResponse.redirect(`${origin}${path}`);
  if (!googleConfigured() || !hasDatabase()) return go("/dang-nhap?loi=google-chua-cai");

  const jar = await cookies();
  const raw = jar.get(OAUTH_COOKIE)?.value;
  jar.delete({ name: OAUTH_COOKIE, path: OAUTH_COOKIE_PATH });

  let saved: { state?: string; verifier?: string; mode?: string; next?: string } = {};
  try {
    saved = raw ? JSON.parse(raw) : {};
  } catch {}
  const url = new URL(req.url);
  const linking = saved.mode === "lien-ket";
  const fail = (code: string) => go(linking ? `/tai-khoan?google=${code}` : `/dang-nhap?loi=${code}`);

  if (url.searchParams.get("error")) return fail("google-huy");
  const code = url.searchParams.get("code");
  if (!code || !saved.state || !saved.verifier || url.searchParams.get("state") !== saved.state) return fail("google-loi");

  const subHash = await exchangeCode(origin, code, saved.verifier).catch((err) => {
    console.error("[google]", err);
    return null;
  });
  if (!subHash) return fail("google-loi");

  if (linking) {
    const student = await currentStudent();
    if (!student) return go("/dang-nhap?next=/tai-khoan");
    const result = await linkGoogle(student.id, subHash);
    return go(`/tai-khoan?google=${result === "linked" ? "da-lien-ket" : result === "other" ? "da-dung" : "da-co"}`);
  }

  const next = safeNext(saved.next ?? null);
  const student = await studentByGoogle(subHash);
  if (student) {
    await startSession(student.id);
    return go(next);
  }

  // Gmail này chưa gắn với tài khoản nào: giữ tạm (đã ký, 15 phút) rồi cho học sinh chọn biệt danh.
  const { value, maxAge } = pendingValue(subHash);
  jar.set(PENDING_COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
  return go(`/dang-nhap/google-moi?next=${encodeURIComponent(next)}`);
}
