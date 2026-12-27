// lưu sang Excel online (Google Sheets): đoán lỗi từ câu trả lời của Google + lời nhắn cho CV
// file thuần (ko gọi mạng, ko DB) để trang CV và lib/sheetSync.ts dùng chung

export type SheetCode =
  | "ok"
  | "chua-cai" // chưa có link + mã bí mật (trang CV hoặc biến Vercel)
  | "sai-link" // SHEET_WEBHOOK_URL ko phải link /exec của Apps Script
  | "chua-mo" // Web app chưa mở cho "Bất kỳ ai" -> Google bắt đăng nhập
  | "chua-trien-khai" // bản triển khai ko có doPost (dán code xong chưa tạo phiên bản mới)
  | "ban-cu" // Apps Script còn code cũ
  | "sai-ma" // SECRET trong script khác SHEET_WEBHOOK_SECRET
  | "cham" // Google ghi lâu, web ko đợi nữa (bên Google vẫn ghi tiếp)
  | "mat-ket-noi"
  | "can-luu-lai" // trang tính khác mẫu, web tự ghi lại toàn bộ
  | "loi";

export type SheetResult = { ok: boolean; count?: number; appointments?: number; code: SheetCode; error?: string };

// link Web app: https://script.google.com/macros/s/<id>/exec (tk trường: .../a/macros/<tên miền>/s/<id>/exec)
export function checkWebhookUrl(url: string): SheetResult | null {
  const u = url.trim();
  if (/^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[\w-]+\/exec\/?$/.test(u)) return null;
  if (u.includes("docs.google.com")) return { ok: false, code: "sai-link", error: "đang là link Google Sheet" };
  if (/\/dev\/?$/.test(u)) return { ok: false, code: "sai-link", error: "link kết thúc bằng /dev" };
  return { ok: false, code: "sai-link", error: "không phải link /exec của Apps Script" };
}

// Google trả về trang HTML thay vì kết quả: đoán xem vì sao
export function classifyHtml(status: number, finalUrl: string, text: string): SheetResult {
  const t = text.slice(0, 20000);
  if (finalUrl.includes("accounts.google.com") || /ServiceLogin|accounts\.google\.com\/v3\/signin/.test(t) || status === 401 || status === 403)
    return { ok: false, code: "chua-mo", error: `Google bắt đăng nhập (HTTP ${status})` };
  if (/Script function not found: doPost|Không tìm thấy hàm tập lệnh: doPost/i.test(t))
    return { ok: false, code: "chua-trien-khai", error: "bản triển khai không có doPost" };
  if (status === 404) return { ok: false, code: "sai-link", error: "Google báo không tìm thấy (HTTP 404)" };
  const title = t.match(/<title>([^<]{0,120})<\/title>/i)?.[1]?.trim();
  return { ok: false, code: "loi", error: `HTTP ${status}${title ? `: ${title}` : ""}` };
}

const DEPLOY_NEW_VERSION =
  "Triển khai → Quản lý các bản triển khai → bấm cây bút → mục Phiên bản chọn Phiên bản mới → Triển khai";

// lời nhắn cho CV, {n} = số phiếu, {missing} = tên biến còn thiếu, {detail} = Google báo gì
export const SHEET_MESSAGES: Record<SheetCode, string> = {
  ok: "Đã lưu {n} phiếu{appointments} vào Excel online.",
  "chua-cai":
    "Excel online chưa nối với web. Ở trang chuyên viên, mở mục “Nối Excel online”, dán link Ứng dụng web (kết thúc bằng /exec) và mã bí mật rồi bấm Lưu.",
  "sai-link":
    "Link Excel online chưa đúng ({detail}). Phải là link Ứng dụng web của Apps Script, dạng https://script.google.com/macros/s/…/exec. Lấy ở Apps Script: Triển khai → Quản lý các bản triển khai → copy URL ứng dụng web.",
  "chua-mo":
    "Google bắt đăng nhập nên web không gửi vào được. Trong Apps Script: Triển khai → Quản lý các bản triển khai → bấm cây bút → mục Người có quyền truy cập chọn Bất kỳ ai (Anyone) → Triển khai. Nếu không có mục Bất kỳ ai (tài khoản của trường thường bị khóa mục này) thì tạo Sheet bằng Gmail cá nhân.",
  "chua-trien-khai": `Apps Script chưa chạy code đã dán. Vào ${DEPLOY_NEW_VERSION}.`,
  "ban-cu": `Excel online vẫn đang chạy code cũ. Dán file Code.gs mới vào Apps Script (giữ chuỗi bí mật cũ), bấm lưu, rồi ${DEPLOY_NEW_VERSION}. Mở link /exec thấy chữ “(bản 2)” là đúng.`,
  "sai-ma": `Mã bí mật không khớp: chuỗi trong dòng const SECRET của Apps Script phải giống y chang mã đã dán ở mục “Nối Excel online” (không thừa dấu cách, không để nguyên DOI-THANH-MA-BI-MAT-CUA-NHOM). Sửa trong Apps Script thì phải ${DEPLOY_NEW_VERSION}.`,
  cham: "Nhiều phiếu nên Google ghi hơi lâu. Đợi 1–2 phút rồi mở Excel online xem, chưa đủ thì bấm lại.",
  "mat-ket-noi": "Chưa gửi được tới Google. Thử lại sau ít phút, vẫn lỗi thì xem lại link ở mục “Nối Excel online”.",
  "can-luu-lai": "Trang tính khác mẫu, bấm “Lưu vào Excel online” để ghi lại toàn bộ.",
  loi: "Google báo lỗi khi ghi ({detail}). Thử lại sau ít phút.",
};

export function sheetMessage(
  code: string,
  vars: { n?: number; appointments?: number; missing?: string; detail?: string } = {},
): string {
  const tpl = SHEET_MESSAGES[code as SheetCode] ?? SHEET_MESSAGES.loi;
  return tpl
    .replace("{n}", String(vars.n ?? 0))
    .replace("{appointments}", vars.appointments !== undefined ? ` và ${vars.appointments} lịch hẹn` : "")
    .replace("{missing}", vars.missing || "SHEET_WEBHOOK_URL, SHEET_WEBHOOK_SECRET")
    .replace(" ({detail})", vars.detail ? ` (${vars.detail})` : "");
}

// tên biến còn thiếu (chỉ tên, ko bao giờ hiện giá trị)
export function missingVars(env: Record<string, string | undefined>): string {
  return ["SHEET_WEBHOOK_URL", "SHEET_WEBHOOK_SECRET"].filter((k) => !env[k]?.trim()).join(", ");
}
