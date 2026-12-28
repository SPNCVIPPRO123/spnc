import { ShieldAlert } from "lucide-react";
import { ATTENTION, SELF_REPORT, type PillarAnswers } from "@/lib/pillars";
import { ADVICE_LABEL, QUALITY_LABEL, checkQuality, formatDuration } from "@/lib/surveyQuality";

// khung "Độ tin cậy của bài làm" ở trang CV xem 1 phiếu (cách tính: lib/surveyQuality.ts)

const fmt1 = (v: number) => v.toLocaleString("vi-VN", { maximumFractionDigits: 1 });

export default function QualityBox({ answers }: { answers: PillarAnswers }) {
  const q = checkQuality(answers);
  if (!q) return null;
  const { facts } = q;

  return (
    <div className={`survey-card quality-box q-${q.level}`}>
      <h2 className="results-title">Độ tin cậy của bài làm</h2>

      <dl className="quality-head">
        <div>
          <dt>Mức tin cậy</dt>
          <dd>
            <span className={`quality-badge q-${q.level}`}>{QUALITY_LABEL[q.level]}</span>
          </dd>
        </div>
        <div>
          <dt>Cần chuyên viên xem ngay</dt>
          <dd>{q.urgent ? <b className="quality-urgent-word">Có</b> : "Không"}</dd>
        </div>
        <div>
          <dt>Đề xuất</dt>
          <dd>
            <b>{ADVICE_LABEL[q.advice]}</b>
          </dd>
        </div>
      </dl>

      {q.urgent && (
        <div className="quality-urgent" role="alert">
          <ShieldAlert size={22} aria-hidden="true" />
          <div>
            <b>CẦN CHUYÊN VIÊN XEM NGAY</b>
            <ul>
              {q.urgentReasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <p>{q.adviceText}</p>

      <ul className="quality-facts">
        <li>
          <span>Thời gian làm bài</span>
          <b>
            {facts.seconds === null
              ? "không đủ dữ liệu"
              : `${formatDuration(facts.seconds)} cho ${facts.questions} câu${
                  facts.perItem !== null ? ` (${fmt1(facts.perItem)} giây/câu)` : ""
                }`}
          </b>
        </li>
        <li>
          <span>Câu kiểm tra chú ý ({ATTENTION.id})</span>
          <b>
            {facts.attention === null
              ? "không đủ dữ liệu"
              : `chọn số ${facts.attention} ${facts.attention === ATTENTION.answer ? "(đúng)" : `(cần chọn số ${ATTENTION.answer})`}`}
          </b>
        </li>
        <li>
          <span>Tự nhận cách làm bài ({SELF_REPORT.id})</span>
          <b>{facts.self ? `“${facts.self}”` : "không đủ dữ liệu"}</b>
        </li>
      </ul>

      <h3 className="quality-sub">Dấu hiệu</h3>
      {q.signals.length === 0 ? (
        <p className="survey-muted">Không thấy dấu hiệu nào ở các mục đã xét.</p>
      ) : (
        <ul className="quality-list">
          {q.signals.map((s) => (
            <li key={s.key}>{s.text}</li>
          ))}
        </ul>
      )}
      {(q.noData.length > 0 || q.notes.length > 0) && (
        <ul className="quality-list is-muted">
          {[...q.noData, ...q.notes].map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}

      {q.alternatives.length > 0 && (
        <>
          <h3 className="quality-sub">Có thể giải thích khác</h3>
          <ul className="quality-list">
            {q.alternatives.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </>
      )}

      <p className="survey-muted small">
        Web tự đánh giá theo quy tắc, không phải chẩn đoán và không dùng để trách học sinh. Một dấu hiệu đơn lẻ chưa đủ để kết
        luận. Điểm cao hay câu trả lời khác thường không có nghĩa là học sinh làm chơi. Ngưỡng đang để tạm (sửa ở
        lib/surveyQuality.ts).
      </p>
    </div>
  );
}
