"use server";

import { redirect } from "next/navigation";
import { CONTACT_MAX, NOTE_MAX, BOOKING, isBookable, slotStart, type Mode } from "@/lib/booking";
import { bookAppointment, cancelOwnAppointment } from "@/lib/bookingData";
import { syncAppointmentLater } from "@/lib/sheetSync";
import { currentStudent } from "@/lib/studentAuth";

export type BookState = { error?: string };

function text(form: FormData, name: string, max: number): string | null | false {
  const v = form.get(name);
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim();
  if (!t) return null;
  return t.length > max ? false : t;
}

export async function book(_prev: BookState, form: FormData): Promise<BookState> {
  const student = await currentStudent();
  if (!student) redirect("/dang-nhap?next=/dat-lich");

  const mode = form.get("mode");
  if (mode !== "online" && mode !== "offline") return { error: "Em chọn hình thức tư vấn: trực tuyến hay gặp trực tiếp nhé." };
  const date = String(form.get("date") ?? "");
  const time = String(form.get("time") ?? "");
  if (!date || !time) return { error: "Em chọn ngày và giờ hẹn nhé." };
  if (!isBookable(date, time)) return { error: "Khung giờ này không còn đặt được. Em chọn giờ khác nhé." };

  const contact = text(form, "contact", CONTACT_MAX);
  if (contact === false) return { error: `Cách liên lạc em ghi hơi dài, em rút gọn dưới ${CONTACT_MAX} ký tự nhé.` };
  const note = text(form, "note", NOTE_MAX);
  if (note === false) return { error: `Lời nhắn hơi dài, em rút gọn dưới ${NOTE_MAX} ký tự nhé.` };

  const result = await bookAppointment(student.id, slotStart(date, time), mode as Mode, contact, note);
  if (result === "full") return { error: "Vừa có bạn khác đặt khung giờ này. Em chọn giờ khác nhé." };
  if (result === "duplicate") return { error: "Em đã đặt khung giờ này rồi." };
  if (result === "limit")
    return {
      error: `Em đang có sẵn ${BOOKING.maxActivePerStudent} lịch hẹn sắp tới rồi. Muốn đặt giờ khác thì em hủy bớt một lịch trước nhé.`,
    };
  syncAppointmentLater(result.id); // chép sang trang "Lịch hẹn" của Excel online (nếu đã nối)
  redirect("/dat-lich?da-dat=1");
}

export async function cancelBooking(form: FormData) {
  const student = await currentStudent();
  if (!student) redirect("/dang-nhap?next=/dat-lich");
  const id = String(form.get("id") ?? "");
  await cancelOwnAppointment(student.id, id);
  syncAppointmentLater(id);
  redirect("/dat-lich");
}
