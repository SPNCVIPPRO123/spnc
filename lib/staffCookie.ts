// tên cookie đăng nhập CV, để riêng (ko "server-only") cho proxy.ts dùng được
export const COOKIE_NAME = "cv_sess";
export const COOKIE_PATH = "/";
// cookie của bản cũ (path /chuyen-vien), đăng xuất thì xóa luôn
export const LEGACY_COOKIE = { name: "cv_session", path: "/chuyen-vien" };
