import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_NAME, COOKIE_PATH, LEGACY_COOKIE } from "@/lib/staffCookie";

// CV đăng nhập chỉ giữ trong lúc bấm qua lại các trang trên web
// mỗi lần trình duyệt tải hẳn 1 trang mới (F5 / reload, mở tab mới, gõ hay dán địa chỉ, mở lại trình duyệt)
// thì xóa phiên CV -> máy dùng chung ko ai mở lại web mà vẫn vào được khu chuyên viên
// bấm link trong web là Next tự tải phần thay đổi (ko tải hẳn trang) nên vẫn giữ đăng nhập

function isFullPageLoad(req: NextRequest): boolean {
  if (req.method !== "GET") return false;
  const dest = req.headers.get("sec-fetch-dest");
  if (dest) return dest === "document";
  // trình duyệt cũ ko gửi sec-fetch-dest: Next tải phần thay đổi thì luôn có header "rsc"
  return !req.headers.has("rsc") && (req.headers.get("accept") ?? "").includes("text/html");
}

export function proxy(req: NextRequest) {
  const has = req.cookies.has(COOKIE_NAME) || req.cookies.has(LEGACY_COOKIE.name);
  if (!has || !isFullPageLoad(req)) return NextResponse.next();

  // bỏ cookie khỏi yêu cầu này để trang hiện như chưa đăng nhập, rồi xóa luôn trên trình duyệt
  req.cookies.delete(COOKIE_NAME);
  req.cookies.delete(LEGACY_COOKIE.name);
  const res = NextResponse.next({ request: { headers: req.headers } });
  res.cookies.delete({ name: COOKIE_NAME, path: COOKIE_PATH });
  res.cookies.delete({ name: LEGACY_COOKIE.name, path: LEGACY_COOKIE.path });
  return res;
}

export const config = {
  // chỉ trang web, bỏ qua file tĩnh, api và link tải Excel (tải file cũng tính là "tải trang" nhưng ko phải mở trang mới)
  matcher: ["/((?!api/|_next/|chuyen-vien/xuat-excel|favicon|.*\\.[a-z0-9]+$).*)"],
};
