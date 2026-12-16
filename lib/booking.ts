// cấu hình lịch hẹn, muốn đổi ngày/khung giờ thì sửa ở đây
// file này client cũng dùng nên đừng để gì bí mật
// địa điểm + giờ đang để tạm, chạy thật nhớ sửa lại

import { siteConfig } from "@/lib/siteConfig";

export const BOOKING = {
  // đặt trước tối đa mấy ngày
  daysAhead: 14,
  // phải đặt trước giờ hẹn ít nhất mấy tiếng
  minHoursBefore: 2,
  // 0 = CN, 1 = T2, ..., 6 = T7
  weekdays: [1, 2, 3, 4, 5, 6] as number[],
  // giờ bắt đầu mỗi khung (giờ VN), mỗi buổi dài durationMinutes phút
  // từ 18h là buổi tối, đang mở tạm, chờ hỏi lại các cô
  slots: ["07:30", "08:30", "09:30", "10:30", "13:30", "14:30", "15:30", "16:30", "18:30", "19:30", "20:30"],
  durationMinutes: 45,
  // mỗi khung nhận tối đa mấy lịch (= số CV trực cùng lúc)
  perSlot: 1,
  // mỗi HS giữ tối đa mấy lịch cùng lúc (đang chờ + đã xác nhận)
  maxActivePerStudent: 2,
  // lấy từ siteConfig, chưa có địa chỉ thì rỗng
  offlinePlace: siteConfig.counselingRoom,
};

export type Mode = "online" | "offline";
export const MODE_LABELS: Record<Mode, string> = { online: "Trực tuyến", offline: "Gặp trực tiếp" };

// cho: chờ CV xác nhận | xac-nhan: đã xác nhận | xong: đã tư vấn
// huy: CV hủy | hs-huy: HS tự hủy
export type AppointmentStatus = "cho" | "xac-nhan" | "xong" | "huy" | "hs-huy";
export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  cho: "Chờ xác nhận",
  "xac-nhan": "Đã xác nhận",
  xong: "Đã tư vấn",
  huy: "Chuyên viên đã hủy",
  "hs-huy": "Học sinh đã hủy",
};
export const ACTIVE_STATUSES: AppointmentStatus[] = ["cho", "xac-nhan"];

export const NOTE_MAX = 500;
export const CONTACT_MAX = 120;
export const STAFF_NOTE_MAX = 500;

// VN là UTC+7, ko đổi giờ
const VN_OFFSET_MS = 7 * 3600_000;
const WEEKDAY_NAMES = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

export function vnToday(now = Date.now()): string {
  return new Date(now + VN_OFFSET_MS).toISOString().slice(0, 10);
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

export function slotStart(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+07:00`);
}

export function dayLabel(date: string): string {
  const [, m, d] = date.split("-");
  return `${WEEKDAY_NAMES[weekday(date)]}, ${d}/${m}`;
}

export function slotPeriod(time: string): "Sáng" | "Chiều" | "Tối" {
  const h = Number(time.slice(0, 2));
  return h < 12 ? "Sáng" : h < 18 ? "Chiều" : "Tối";
}

export function slotRange(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const end = h * 60 + m + BOOKING.durationMinutes;
  return `${time} – ${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
}

// các ngày + khung giờ còn đặt được tính từ bây giờ
export function bookableDays(now = Date.now()): { date: string; times: string[] }[] {
  const earliest = now + BOOKING.minHoursBefore * 3600_000;
  const today = vnToday(now);
  const days: { date: string; times: string[] }[] = [];
  for (let i = 0; i <= BOOKING.daysAhead; i++) {
    const date = addDays(today, i);
    if (!BOOKING.weekdays.includes(weekday(date))) continue;
    const times = BOOKING.slots.filter((t) => slotStart(date, t).getTime() >= earliest);
    if (times.length) days.push({ date, times });
  }
  return days;
}

export function isBookable(date: string, time: string, now = Date.now()): boolean {
  return bookableDays(now).some((d) => d.date === date && d.times.includes(time));
}

// vd "Thứ Hai, 10/11 · 18:30 – 19:15"
export function formatSlot(startsAt: string | Date): string {
  const vn = new Date(new Date(startsAt).getTime() + VN_OFFSET_MS).toISOString();
  return `${dayLabel(vn.slice(0, 10))} · ${slotRange(vn.slice(11, 16))}`;
}

// link mở Google Calendar điền sẵn sự kiện, HS tự bấm Lưu (ko cần đăng nhập hay key gì)
export function googleCalendarUrl(startsAt: string | Date, mode: Mode, staffNote?: string | null): string {
  const start = new Date(startsAt);
  const end = new Date(start.getTime() + BOOKING.durationMinutes * 60_000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const details = [
    `Buổi tư vấn tâm lý ${mode === "online" ? "trực tuyến" : "trực tiếp"} với chuyên viên (${siteConfig.siteName}).`,
    staffNote ? `Lời nhắn của chuyên viên: ${staffNote}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: "Hẹn tư vấn tâm lý",
    dates: `${fmt(start)}/${fmt(end)}`,
    details,
    ctz: "Asia/Ho_Chi_Minh",
  });
  if (mode === "offline" && BOOKING.offlinePlace) params.set("location", BOOKING.offlinePlace);
  return `https://calendar.google.com/calendar/render?${params}`;
}
