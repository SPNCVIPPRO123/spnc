import { LifeBuoy, ShieldAlert } from "lucide-react";
import {
  DASS_INFO,
  LEVEL_LABELS,
  SAFETY_IDS,
  SCALES,
  SECTIONS,
  scoreDass,
  type Answers,
  type DassKey,
  type Question,
} from "@/lib/legacySurvey";
import type { SubmissionRow } from "@/lib/staffData";

// hiện phiếu cũ 9 phần (nộp trước khi đổi sang phiếu 10 trụ cột), giữ y như trang CV cũ

// câu bạo lực, xâm hại (giống lib/legacySurvey.ts): tô đậm khi HS chọn từ "Hiếm khi" trở lên
const PROTECTION_IDS = ["D2.7", "D3.8", "D3.9", "D3.10", "D4.12", "D4.13", "D5.7", "D5.8"];

function answerText(q: Question, answers: Answers): string | null {
  const v = answers[q.id];
  if (v === undefined) return null;
  if (q.kind === "scale") {
    const opt = SCALES[q.scale].find((o) => o.value === v);
    return opt ? `${opt.value} – ${opt.label}` : String(v);
  }
  if (q.kind === "multi" && Array.isArray(v)) {
    const other = answers[`${q.id}_khac`];
    return v.map((x) => (x === q.otherLabel && typeof other === "string" ? `${x}: ${other}` : x)).join("; ");
  }
  return String(v);
}

function isFlagged(q: Question, answers: Answers): boolean {
  const v = answers[q.id];
  if (SAFETY_IDS.includes(q.id)) return v === 1 || v === 9;
  if (q.id === "C5") return v === 1;
  if (PROTECTION_IDS.includes(q.id)) return typeof v === "number" && v >= 2;
  return false;
}

export default function LegacySubmission({ row }: { row: SubmissionRow }) {
  const { answers } = row;
  const dass = scoreDass(answers);
  const flaggedSafety = [...SAFETY_IDS, "C5"].filter((qid) => answers[qid] === 1 || (qid !== "C5" && answers[qid] === 9));
  const flaggedProtection = PROTECTION_IDS.filter((qid) => typeof answers[qid] === "number" && (answers[qid] as number) >= 2);

  return (
    <>
      <p className="survey-muted small">Phiếu này làm theo mẫu cũ 9 phần, trước khi web đổi sang phiếu 10 trụ cột.</p>
      {flaggedSafety.length > 0 && (
        <div className={`result-alert ${row.urgent ? "is-urgent" : ""}`}>
          <LifeBuoy size={28} aria-hidden="true" />
          <div>
            <h3>{row.urgent ? "Học sinh trả lời đang nghĩ đến tự tử ngay lúc này (C5)" : "Cảnh báo ở Phần 8"}</h3>
            <p>
              Các câu được đánh dấu: {flaggedSafety.join(", ")}. Theo ghi chú của phiếu, “Không muốn trả lời” được tính như
              “Có”.
            </p>
          </div>
        </div>
      )}
      {flaggedProtection.length > 0 && (
        <div className="result-alert is-protect">
          <ShieldAlert size={28} aria-hidden="true" />
          <div>
            <h3>Có dấu hiệu bạo lực hoặc xâm hại</h3>
            <p>Các câu từ mức “Hiếm khi” trở lên: {flaggedProtection.join(", ")}.</p>
          </div>
        </div>
      )}

      <div className="survey-card">
        <h2 className="results-title">DASS-21 (Phần 3)</h2>
        <div className="staff-row-meta">
          {(Object.keys(dass) as DassKey[]).map((k) => (
            <span key={k} className={`dass-chip level-${dass[k].level}`}>
              {DASS_INFO[k].name}: {dass[k].score} điểm, {LEVEL_LABELS[dass[k].level]}
            </span>
          ))}
        </div>
      </div>

      {SECTIONS.map((section, si) => (
        <div className="survey-card" key={section.id}>
          <h2 className="results-title">
            Phần {si + 1}. {section.title}
          </h2>
          <dl className="staff-answers">
            {section.groups
              .flatMap((g) => g.questions)
              .filter((q) => answers[q.id] !== undefined || !q.showIf || q.showIf(answers))
              .map((q) => {
                const text = answerText(q, answers);
                return (
                  <div key={q.id} className={isFlagged(q, answers) ? "is-flagged" : undefined}>
                    <dt>
                      <b>{q.id}</b> {q.text}
                    </dt>
                    <dd>{text ?? <span className="survey-muted">(không chọn)</span>}</dd>
                  </div>
                );
              })}
          </dl>
        </div>
      ))}
    </>
  );
}
