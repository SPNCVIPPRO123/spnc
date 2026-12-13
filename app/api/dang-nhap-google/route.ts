import { NextResponse } from "next/server";
import { OAUTH_COOKIE, OAUTH_COOKIE_PATH, authorizeUrl, googleConfigured, randomToken, safeNext, siteOrigin } from "@/lib/googleAuth";

// Bước 1: chuyển học sinh sang trang đăng nhập của Google.
// ?muc=dang-nhap (mặc định) hoặc ?muc=lien-ket (gắn Gmail vào tài khoản đang đăng nhập); ?next=/duong-dan sau khi xong.

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const origin = siteOrigin(req);
  if (!googleConfigured()) return NextResponse.redirect(`${origin}/dang-nhap?loi=google-chua-cai`);

  const url = new URL(req.url);
  const mode = url.searchParams.get("muc") === "lien-ket" ? "lien-ket" : "dang-nhap";
  const next = safeNext(url.searchParams.get("next"));
  const state = randomToken();
  const verifier = randomToken();

  const res = NextResponse.redirect(authorizeUrl(origin, state, verifier));
  res.cookies.set(OAUTH_COOKIE, JSON.stringify({ state, verifier, mode, next }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: OAUTH_COOKIE_PATH,
    maxAge: 600,
  });
  return res;
}
