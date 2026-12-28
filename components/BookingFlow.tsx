"use client";

import { useEffect, useState } from "react";
import { CalendarPlus, ClipboardCheck } from "lucide-react";
import BookingForm, { type BookingDay } from "@/components/BookingForm";
import IntakeChat, { type IntakeDone } from "@/components/IntakeChat";

// phần 2 của "Hỏi trước buổi hẹn": trang Đặt lịch (đã bắt đăng nhập ở trang)
// hỏi trước -> chọn giờ. Đã trả lời ở trang kết quả khảo sát (?hoi=) hoặc bấm bỏ qua (?bo-qua=1) thì vào chọn giờ luôn

export type PresetIntake = { id: string; summary: string; urgent: boolean };

export default function BookingFlow({
  days,
  nickname,
  preset,
  start,
}: {
  days: BookingDay[];
  nickname: string;
  preset: PresetIntake | null;
  start: "chat" | "form" | "idle";
}) {
  const [phase, setPhase] = useState(start);
  const [chatKey, setChatKey] = useState(0);
  const [done, setDone] = useState<IntakeDone | null>(null);
  const intakeId = done ? done.id : (preset?.id ?? null);
  const urgent = done ? done.urgent : (preset?.urgent ?? false);

  // hỏi xong (ko phải trường hợp an toàn) thì kéo xuống phần chọn giờ
  useEffect(() => {
    if (done && !done.urgent) document.getElementById("chon-gio")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [done]);

  if (phase === "idle")
    return (
      <div className="survey-card">
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => {
            setDone(null);
            setChatKey((k) => k + 1);
            setPhase("chat");
          }}
        >
          <CalendarPlus size={18} aria-hidden="true" /> Đặt thêm một lịch hẹn
        </button>
      </div>
    );

  return (
    <>
      {phase === "chat" && (
        <div className="survey-card">
          <h2 className="results-title">Trước khi chọn giờ</h2>
          <IntakeChat key={chatKey} source="dat-lich" nickname={nickname} onDone={setDone} />
        </div>
      )}
      {phase === "form" && preset && (
        <p className="staff-contact intake-preset">
          <ClipboardCheck size={16} aria-hidden="true" /> Phần hỏi trước buổi hẹn bạn đã trả lời: {preset.summary}
        </p>
      )}
      {(phase === "form" || done) && (
        <div className="survey-card" id="chon-gio">
          {urgent && (
            <p className="survey-support" role="note">
              Bạn vẫn có thể đặt lịch gặp chuyên viên. Nhưng nếu đang không an toàn, hãy tìm người giúp ngay, đừng chờ đến buổi
              hẹn.
            </p>
          )}
          <BookingForm days={days} intakeId={intakeId} />
        </div>
      )}
    </>
  );
}
