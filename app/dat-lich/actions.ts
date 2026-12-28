"use server";

import { redirect } from "next/navigation";
import { CONTACT_MAX, NOTE_MAX, BOOKING, isBookable, slotStart, type Mode } from "@/lib/booking";
import { bookAppointment, cancelOwnAppointment } from "@/lib/bookingData";
import { INTAKE_CONTACT_MAX, cleanIntake, type IntakeSource } from "@/lib/intake";
import { linkIntake, saveIntake, setIntakeContact } from "@/lib/intakeData";
import { syncAppointmentLater, syncIntakeLater } from "@/lib/sheetSync";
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
  // lần "Hỏi trước buổi hẹn" vừa trả lời -> gắn vào lịch này cho CV xem cùng
  const intake = form.get("intake");
  if (typeof result === "object" && typeof intake === "string" && intake) await linkIntake(student.id, intake, result.id);
  if (result === "full") return { error: "Vừa có bạn khác đặt khung giờ này. Em chọn giờ khác nhé." };
  if (result === "duplicate") return { error: "Em đã đặt khung giờ này rồi." };
  if (result === "limit")
    return {
      error: `Em đang có sẵn ${BOOKING.maxActivePerStudent} lịch hẹn sắp tới rồi. Muốn đặt giờ khác thì em hủy bớt một lịch trước nhé.`,
    };
  syncAppointmentLater(result.id); // chép sang trang "Lịch hẹn" (+ "Hỏi trước buổi hẹn", "Tài khoản") của Excel online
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

// ---------- "Hỏi trước buổi hẹn" (lib/intake.ts) ----------

export type IntakeResult = { id: string; urgent: boolean } | { error: "login" | "limit" | "bad" };

// lưu câu trả lời khi HS xác nhận "Đúng rồi", bấm "Bỏ qua" giữa chừng, hoặc bị dừng vì lý do an toàn
export async function submitIntake(source: IntakeSource, raw: unknown): Promise<IntakeResult> {
  const student = await currentStudent();
  if (!student) return { error: "login" };
  if (source !== "khao-sat" && source !== "dat-lich") return { error: "bad" };
  const answers = cleanIntake(raw);
  if (!answers) return { error: "bad" };
  const row = await saveIntake(student.id, source, answers);
  if (row === "limit") return { error: "limit" };
  syncIntakeLater(row.id);
  return { id: row.id, urgent: row.urgent };
}

export async function submitIntakeContact(id: string, raw: unknown): Promise<{ ok: boolean }> {
  const student = await currentStudent();
  if (!student || typeof id !== "string") return { ok: false };
  const contact = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, INTAKE_CONTACT_MAX) || null : null;
  const ok = await setIntakeContact(student.id, id, contact);
  if (ok) syncIntakeLater(id);
  return { ok };
}
