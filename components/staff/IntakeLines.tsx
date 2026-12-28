import { staffLines, type IntakeAnswers } from "@/lib/intake";

// các dòng "Hỏi trước buổi hẹn" gửi chuyên viên: chỉ điều học sinh đã chọn
export default function IntakeLines({ answers }: { answers: IntakeAnswers }) {
  return (
    <dl className="intake-lines">
      {staffLines(answers).map((l) => (
        <div key={l.label} className={l.label === "Cần chuyên viên xem ngay" && l.value !== "Không" ? "is-urgent" : undefined}>
          <dt>{l.label}</dt>
          <dd>{l.value}</dd>
        </div>
      ))}
    </dl>
  );
}
