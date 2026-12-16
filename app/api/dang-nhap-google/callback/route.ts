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

// bước 2: Google trả về đây kèm code -> đổi lấy mã tk (đã băm), rồi:
// - liên kết: gắn vào tk đang đăng nhập
// - đăng nhập: vào tk đã gắn Gmail này, chưa có thì qua trang chọn biệt danh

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

  // Gmail chưa gắn tk nào: giữ tạm (đã ký, 15 phút) rồi cho chọn biệt danh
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
