import { LifeBuoy } from "lucide-react";
import {
  BAND_LABEL,
  GAME_FILTER,
  PILLAR_BY_KEY,
  SAFETY,
  answerLabel,
  chosenPillars,
  gNeedsHotline,
  gReview,
  pillarScores,
  requiredIds,
  riskOf,
  safetyIds,
  traitScores,
  visibleItems,
  type PillarAnswers,
} from "@/lib/pillars";
import QualityBox from "@/components/staff/QualityBox";
import { qText, type QuestionTexts } from "@/lib/questionText";
import { THRESHOLDS } from "@/lib/surveyThresholds";

// trang CV xem 1 phiếu 10 trụ cột: cảnh báo, điểm từng trụ cột + mặt nhỏ, tính cách, rồi toàn bộ câu trả lời
// câu làm bật cảnh báo được tô đậm

export default function PillarSubmission({ answers, texts }: { answers: PillarAnswers; texts?: QuestionTexts }) {
  const risk = riskOf(answers);
  const scores = pillarScores(answers);
  const traits = traitScores(answers);
  const review = gReview(answers);
  const flagged = new Set(risk.ids);
  if (review) for (const r of review) if (!r.correct && (r.item.id === "G7" || r.item.id === "G8")) flagged.add(r.item.id);

  return (
    <>
      {risk.risk && (
        <div className={`result-alert ${risk.urgent ? "is-urgent" : ""}`}>
          <LifeBuoy size={28} aria-hidden="true" />
          <div>
            <h3>{risk.urgent ? "Học sinh trả lời đang nghĩ đến tự tử ngay lúc này (AT5)" : "Có dấu hiệu nguy cơ"}</h3>
            <p>
              Các câu làm bật cảnh báo: {risk.ids.join(", ")}.{" "}
              {risk.declinedOnly
                ? "Học sinh chỉ chọn “Em không muốn trả lời”, phiếu vẫn tính là có nguy cơ."
                : "“Em không muốn trả lời” cũng được tính là có nguy cơ."}{" "}
              Câu B9 bật cảnh báo từ mức “Hiếm khi” trở lên.
            </p>
          </div>
        </div>
      )}
      {gNeedsHotline(answers) && (
        <p className="staff-contact">
          Học sinh trả lời chưa đúng câu G7 hoặc G8 (về đụng chạm vùng kín), trang kết quả đã hiện thêm Tổng đài 111.
        </p>
      )}

      <QualityBox answers={answers} />

      <div className="survey-card">
        <h2 className="results-title">Điểm các chủ đề (0–100, càng cao càng cần quan tâm)</h2>
        {scores.length === 0 ? (
          <p className="survey-muted">Học sinh chỉ làm phần tính cách.</p>
        ) : (
          <table className="staff-score-table">
            <thead>
              <tr>
                <th>Chủ đề</th>
                <th>Điểm</th>
                <th>Mức</th>
                <th>Các mặt nhỏ (cao xuống thấp)</th>
              </tr>
            </thead>
            <tbody>
              {scores.map((s) => (
                <tr key={s.key} className={`band-${s.band}`}>
                  <td>{s.name}</td>
                  <td>
                    <b>{s.score}</b>
                  </td>
                  <td>{BAND_LABEL[s.band]}</td>
                  <td>{s.facets.map((f) => `${f.name} ${f.score}`).join(" · ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="survey-muted small">
          Ngưỡng tạm: vàng từ {THRESHOLDS.warn}, đỏ từ {THRESHOLDS.red}
          {Object.entries(THRESHOLDS.redFor)
            .map(([k, v]) => `, ${PILLAR_BY_KEY[k as keyof typeof PILLAR_BY_KEY]?.name.toLowerCase()} đỏ từ ${v}`)
            .join("")}{" "}
          (sửa ở lib/surveyThresholds.ts). Phần giới tính tính theo tỉ lệ câu chưa đúng hoặc “chưa chắc”.
        </p>
        {traits && (
          <p className="staff-row-meta">
            <span>Tính cách:</span>
            {traits.map((t) => (
              <span key={t.id} className="dass-chip level-0">
                {t.name} {t.score}
              </span>
            ))}
          </p>
        )}
      </div>

      {chosenPillars(answers).map((key) => {
        const p = PILLAR_BY_KEY[key];
        const items = visibleItems(p, answers);
        return (
          <div className="survey-card" key={key}>
            <h2 className="results-title">
              {key}. {p.name}
            </h2>
            <p className="survey-muted small">{p.source}</p>
            <dl className="staff-answers">
              {requiredIds(p, answers).map((id) => {
                const it = items.find((x) => x.id === id);
                const text =
                  id === GAME_FILTER.id
                    ? qText(id, GAME_FILTER.text, texts)
                    : `${p.prefix ? `${p.prefix} ` : ""}${it ? qText(it.id, it.text, texts) : ""}`;
                const extra =
                  p.kind === "truefalse" && it
                    ? answers[id] === it.key
                      ? " (đúng)"
                      : ` (đáp án: ${it.key === "d" ? "Đúng" : "Sai"})`
                    : it?.reverse
                      ? " · câu đảo"
                      : "";
                return (
                  <div key={id} className={flagged.has(id) ? "is-flagged" : undefined}>
                    <dt>
                      <b>{id}</b> {text}
                    </dt>
                    <dd>
                      {answerLabel(id, answers[id])}
                      <span className="survey-muted">{extra}</span>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        );
      })}

      <div className="survey-card">
        <h2 className="results-title">{SAFETY.name}</h2>
        <p className="survey-muted small">{SAFETY.source}</p>
        <dl className="staff-answers">
          {SAFETY.items
            .filter((q) => safetyIds(answers).includes(q.id))
            .map((q) => (
              <div key={q.id} className={flagged.has(q.id) ? "is-flagged" : undefined}>
                <dt>
                  <b>{q.id}</b> {q.text}
                </dt>
                <dd>{answerLabel(q.id, answers[q.id])}</dd>
              </div>
            ))}
        </dl>
      </div>
    </>
  );
}
