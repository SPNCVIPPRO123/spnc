"use server";

import { redirect } from "next/navigation";
import { clearStaffCookie, isStaff } from "@/lib/staffAuth";
import { deleteSubmission, updateStatus, type Status } from "@/lib/staffData";
import { STAFF_NOTE_MAX, type AppointmentStatus } from "@/lib/booking";
import { openCallNow, setAppointmentStatus } from "@/lib/bookingData";
import { checkWebhookUrl } from "@/lib/sheetMessages";
import {
  clearSheetSettings,
  hasSavedSecret,
  pingSheet,
  removeLater,
  resyncAllLater,
  saveSheetSettings,
  syncAll,
  syncAppointmentLater,
  syncIntakeLater,
  syncLater,
} from "@/lib/sheetSync";
import { markIntakeSeen } from "@/lib/intakeData";
import { resetQuestion, saveQuestionTexts } from "@/lib/questionStore";

export async function logout() {
  await clearStaffCookie();
  redirect("/dang-nhap?vai=chuyen-vien");
}

// nút "Lưu vào Excel online": ghi lại toàn bộ phiếu + lịch hẹn sang Google Sheets từ DB
// xong quay về trang CV, ?sheet=<code> để hiện lời nhắn (xem SheetNotice ở app/chuyen-vien/page.tsx)
// (trước là form gửi thẳng tới 1 route rồi trình duyệt tải lại cả trang -> giờ tải lại trang là đăng xuất nên đổi sang action)
export async function saveAllToSheet() {
  if (!(await isStaff())) redirect("/dang-nhap?vai=chuyen-vien");
  const res = await syncAll();
  const q = new URLSearchParams({ sheet: res.code });
  if (res.ok) q.set("n", String(res.count ?? 0));
  if (res.ok && res.appointments !== undefined) q.set("lh", String(res.appointments));
  redirect(`/chuyen-vien?${q}`);
}

export async function setStatus(form: FormData) {
  if (!(await isStaff())) redirect("/chuyen-vien");
  const id = String(form.get("id") ?? "");
  const status = form.get("status") === "da-xu-ly" ? "da-xu-ly" : ("moi" as Status);
  await updateStatus(id, status);
  syncLater(id);
  redirect(`/chuyen-vien/phieu/${encodeURIComponent(id)}`);
}

export async function removeSubmission(form: FormData) {
  if (!(await isStaff())) redirect("/chuyen-vien");
  const id = String(form.get("id") ?? "");
  await deleteSubmission(id);
  removeLater(id);
  redirect("/chuyen-vien");
}

export async function updateAppointment(form: FormData) {
  if (!(await isStaff())) redirect("/chuyen-vien");
  const id = String(form.get("id") ?? "");
  const raw = form.get("status");
  const status: AppointmentStatus | null =
    raw === "xac-nhan" || raw === "huy" || raw === "xong" ? raw : null;
  const note = String(form.get("staff_note") ?? "").replace(/\s+/g, " ").trim().slice(0, STAFF_NOTE_MAX);
  if (status) {
    await setAppointmentStatus(id, status, note || null);
    syncAppointmentLater(id);
  }
  const back = String(form.get("loc") ?? "");
  redirect(`/chuyen-vien/lich-hen${/^[a-z-]+$/.test(back) ? `?loc=${back}` : ""}`);
}

// mở phòng gọi ngay ko chờ giờ hẹn, rồi vào phòng luôn
export async function openCallNowAction(form: FormData) {
  if (!(await isStaff())) redirect("/chuyen-vien");
  const id = String(form.get("id") ?? "");
  await openCallNow(id);
  redirect(`/goi-video/${encodeURIComponent(id)}?vai=cv`);
}

// mục "Nối Excel online": CV dán link Web app + mã bí mật, lưu vào DB rồi gõ cửa thử luôn
const SHEET_DEFAULT_SECRET = "DOI-THANH-MA-BI-MAT-CUA-NHOM";

export async function connectSheet(form: FormData) {
  if (!(await isStaff())) redirect("/chuyen-vien");
  const back = (code: string) => redirect(`/chuyen-vien?noi=${code}#excel-online`);

  if (form.get("ngat") === "1") {
    await clearSheetSettings();
    back("da-ngat");
  }
  const url = String(form.get("url") ?? "").trim();
  const secret = String(form.get("secret") ?? "").trim();
  const link = String(form.get("link") ?? "").trim();
  if (checkWebhookUrl(url)) back(url.includes("docs.google.com") ? "link-sheet" : "sai-link");
  if (secret === SHEET_DEFAULT_SECRET) back("ma-mau");
  if (!secret && !(await hasSavedSecret())) back("thieu-ma");
  if (secret.length > 200 || url.length > 300) back("qua-dai");
  const sheetLink = /^https:\/\/docs\.google\.com\/spreadsheets\//.test(link) && link.length <= 300 ? link : null;

  await saveSheetSettings(url, secret || null, sheetLink);
  const res = await pingSheet();
  back(res.code);
}

// trang /chuyen-vien/cau-hoi: lưu câu chữ của 1 chủ đề, hoặc dùng lại câu gốc của 1 câu
export async function saveQuestions(form: FormData) {
  if (!(await isStaff())) redirect("/chuyen-vien");
  const group = String(form.get("nhom") ?? "").slice(0, 2);
  const back = (q: string) => redirect(`/chuyen-vien/cau-hoi?nhom=${encodeURIComponent(group)}&${q}#tru-${group}`);

  const reset = form.get("reset");
  if (typeof reset === "string" && reset) {
    if (await resetQuestion(reset)) resyncAllLater();
    back(`kq=goc&id=${encodeURIComponent(reset)}`);
  }
  const changes: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (k.startsWith("q:") && typeof v === "string") changes[k.slice(2)] = v;
  const res = await saveQuestionTexts(changes);
  if (res.empty.length) back(`kq=trong&id=${encodeURIComponent(res.empty.join(", "))}`);
  if (res.tooLong.length) back(`kq=dai&id=${encodeURIComponent(res.tooLong.join(", "))}`);
  if (res.saved > 0) resyncAllLater(); // tiêu đề cột trên Excel online đổi theo
  back(`kq=luu&n=${res.saved}`);
}

// "Hỏi trước buổi hẹn": CV bấm "Đã xem" ở lần hỏi cần xem ngay
export async function markIntakeSeenAction(form: FormData) {
  if (!(await isStaff())) redirect("/chuyen-vien");
  const id = String(form.get("id") ?? "");
  if (id) {
    await markIntakeSeen(id);
    syncIntakeLater(id);
  }
  redirect("/chuyen-vien/lich-hen#xem-ngay");
}
