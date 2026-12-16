// cấu hình phòng gọi video, client cũng dùng nên ko để gì bí mật

import { BOOKING } from "@/lib/booking";

export const CALL = {
  // mở phòng trước giờ hẹn mấy phút (để thử cam, mic)
  opensMinutesBefore: 10,
  // hết giờ còn mở thêm mấy phút
  closesMinutesAfterEnd: 30,
  // CV bấm "Mở phòng ngay" thì phòng mở trong bao lâu
  openNowMinutes: 60,
};

export type CallRole = "hs" | "cv";

// openedAt: lúc CV bấm "Mở phòng ngay" (nếu có)
export function callWindow(
  startsAt: string | Date,
  openedAt?: string | Date | null,
): { opens: number; closes: number } {
  const start = new Date(startsAt).getTime();
  let opens = start - CALL.opensMinutesBefore * 60_000;
  let closes = start + (BOOKING.durationMinutes + CALL.closesMinutesAfterEnd) * 60_000;
  if (openedAt) {
    const o = new Date(openedAt).getTime();
    opens = Math.min(opens, o);
    closes = Math.max(closes, o + CALL.openNowMinutes * 60_000);
  }
  return { opens, closes };
}

export type CallTiming = "som" | "mo" | "het";

export function callTiming(startsAt: string | Date, now = Date.now(), openedAt?: string | Date | null): CallTiming {
  const w = callWindow(startsAt, openedAt);
  return now < w.opens ? "som" : now > w.closes ? "het" : "mo";
}

// giờ mở phòng theo giờ VN, vd "18:20"
export function opensAtLabel(startsAt: string | Date): string {
  const t = new Date(callWindow(startsAt).opens + 7 * 3600_000).toISOString();
  return t.slice(11, 16);
}
