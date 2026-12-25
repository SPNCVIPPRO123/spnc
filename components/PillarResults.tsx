"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  CircleAlert,
  HeartHandshake,
  LifeBuoy,
  MessageCircleHeart,
  Pencil,
  Phone,
  Printer,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { OpenChatButton } from "@/components/ChatWidget";
import { siteConfig, roomLabel } from "@/lib/siteConfig";
import { THRESHOLDS } from "@/lib/surveyThresholds";
import {
  BAND_LABEL,
  PILLAR_BY_KEY,
  TRUE_FALSE,
  gNeedsHotline,
  gReview,
  orderedSteps,
  pillarScores,
  riskOf,
  traitScores,
  wantsContact,
  type Band,
  type Pillar,
  type PillarAnswers,
  type PillarScore,
} from "@/lib/pillars";
import { qText, type QuestionTexts } from "@/lib/questionText";

// trang kết quả phiếu 10 trụ cột, dùng cho cả lúc vừa làm xong lẫn lúc HS xem lại trong tài khoản
// biểu đồ cột chỉ gồm trụ cột đã làm (trừ tính cách), mặt đáng lo nhất lên đầu

const BAND_ICON: Record<Band, typeof CheckCircle2> = { ok: CheckCircle2, warn: CircleAlert, red: AlertTriangle };

const redLine = (key: string) => THRESHOLDS.redFor[key] ?? THRESHOLDS.red;

function chatMessage(answers: PillarAnswers, top: PillarScore | undefined): string {
  const risk = riskOf(answers);
  if (risk.declinedOnly)
    return "Mình vừa làm khảo sát. Có vài câu về những suy nghĩ nặng nề mình chưa muốn trả lời, nhưng mình muốn có người trò chuyện.";
  if (risk.risk) return "Mình vừa làm khảo sát và có lúc mình nghĩ đến chuyện không muốn sống nữa.";
  if (top && top.band !== "ok")
    return `Mình vừa làm khảo sát, phần ${top.name.toLowerCase()} của mình đang cần chú ý. Mình nên bắt đầu từ đâu?`;
  return "Mình vừa làm khảo sát, kết quả khá ổn. Mình muốn biết cách giữ tinh thần tốt.";
}

export default function PillarResults({
  answers,
  texts,
  sent,
  date,
  onEdit,
  onRestart,
  extra,
}: {
  answers: PillarAnswers;
  texts?: QuestionTexts; // câu hỏi CV đã sửa
  sent: boolean;
  date?: string; // ngày làm phiếu, khi xem lại trong tài khoản
  onEdit?: () => void;
  onRestart?: () => void;
  extra?: ReactNode; // khung mời để lại liên lạc
}) {
  const scores = pillarScores(answers);
  const traits = traitScores(answers);
  const review = gReview(answers);
  const risk = riskOf(answers);
  const top = scores[0];
  const today = date ?? new Date().toLocaleDateString("vi-VN");

  return (
    <div className="survey-results">
      <div className="survey-card results-head">
        <span className="page-hero-icon small">
          <Sparkles size={26} aria-hidden="true" />
        </span>
        <h2>Cảm ơn em đã dành thời gian cho bản thân</h2>
        <p>
          Kết quả bên dưới chỉ để tham khảo, cho biết em có biểu hiện ở mặt nào, <strong>không phải chẩn đoán</strong>.
          Nếu em thấy mình đang gặp nhiều khó khăn chưa gỡ được, em có thể đặt lịch với chuyên viên tâm lý, hoặc nói chuyện
          với một người lớn em tin cậy.
        </p>
        <p className="survey-muted small print-only">Ngày làm phiếu: {today}</p>
      </div>

      {risk.risk && (
        <div className={`result-alert ${risk.urgent ? "is-urgent" : ""}`} role="alert">
          <LifeBuoy size={30} aria-hidden="true" />
          <div>
            {risk.urgent ? (
              <>
                <h3>Em đang không an toàn, hãy tìm người giúp ngay</h3>
                <p>
                  Em hãy nói ngay với một người lớn ở gần em: bố mẹ, thầy cô hoặc người thân. Nếu em đang gặp nguy hiểm,
                  gọi <a href="tel:115">115</a>. Em cũng có thể gọi Tổng đài <a href="tel:111">111</a>, miễn phí, để được
                  hỗ trợ.
                </p>
              </>
            ) : (
              <>
                <h3>Em không phải một mình</h3>
                <p>
                  Cảm ơn em đã trả lời thật lòng. Những suy nghĩ em đang có cần được một người hiểu chuyện lắng nghe. Em có
                  thể gọi Tổng đài <a href="tel:111">111</a>, miễn phí, hoặc để lại cách liên lạc để chuyên viên tâm lý
                  của trường gặp em sớm. Lời mời này vẫn có kể cả khi em đang làm ẩn danh.
                </p>
              </>
            )}
            <div className="result-hotlines">
              {siteConfig.hotlines.slice(0, 2).map((h) => (
                <a key={h.number} href={`tel:${h.number}`}>
                  <Phone size={16} aria-hidden="true" /> <b>{h.number}</b> <span>{h.label}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {extra}

      {scores.length > 0 && (
        <div className="survey-card">
          <h3 className="results-title">
            {top.band === "ok" ? "Các mặt em đã làm đều đang ổn" : `Mặt em cần chú ý nhất: ${top.name}`}
          </h3>
          <PillarChart scores={scores} />
          <p className="survey-muted small pillar-chart-legend">
            Điểm 0–100, cột càng dài càng cần quan tâm. Xanh dưới {THRESHOLDS.warn} · vàng từ {THRESHOLDS.warn} · đỏ từ{" "}
            {THRESHOLDS.red}
            {Object.entries(THRESHOLDS.redFor)
              .map(([k, v]) => `, riêng ${PILLAR_BY_KEY[k as keyof typeof PILLAR_BY_KEY]?.name.toLowerCase()} đỏ từ ${v}`)
              .join("")}
            .
          </p>
        </div>
      )}

      {scores.length > 0 && (
        <div className="survey-card">
          <h3 className="results-title">Gợi ý cho em</h3>
          {risk.risk ? (
            <div className="advice-item is-red">
              <p>
                Vì em có trả lời về những suy nghĩ rất nặng nề, lúc này mình chưa đưa mẹo tự làm. Điều quan trọng nhất là
                em được một người thật lắng nghe: chuyên viên tâm lý, thầy cô hoặc một người lớn em tin.
              </p>
              <Link className="btn btn-primary btn-sm" href={siteConfig.counselingPath}>
                <HeartHandshake size={16} aria-hidden="true" /> Đặt lịch với chuyên viên
              </Link>
            </div>
          ) : (
            scores.map((s) => <Advice key={s.key} score={s} />)
          )}
        </div>
      )}

      {traits && (
        <div className="survey-card">
          <h3 className="results-title">5 nét tính cách của em</h3>
          <p className="survey-muted">Không có tính cách nào tốt hay xấu. Thanh càng dài thì nét đó càng rõ ở em.</p>
          <ul className="trait-list">
            {traits.map((t) => (
              <li key={t.id}>
                <div className="trait-head">
                  <strong>{t.name}</strong>
                  <span className="survey-muted small">{t.score}/100</span>
                </div>
                <div className="trait-track" role="img" aria-label={`${t.name}: ${t.score} trên 100`}>
                  <span style={{ width: `${Math.max(t.score, 2)}%` }} />
                </div>
                <p className="survey-muted small">{t.desc}</p>
              </li>
            ))}
          </ul>
          {!risk.risk && <AdviceBody pillar={PILLAR_BY_KEY.D} score={null} lead="Em có thể thử:" />}
        </div>
      )}

      {review && (
        <div className="survey-card">
          <h3 className="results-title">Đáp án phần hiểu biết về cơ thể</h3>
          {gNeedsHotline(answers) && (
            <div className="survey-support">
              <Phone size={20} aria-hidden="true" />
              <p>
                Không ai được chạm vào cơ thể em khi em không đồng ý. Nếu có ai làm em khó chịu hay sợ, em hãy kể với một
                người lớn em tin, hoặc gọi Tổng đài <a href="tel:111">111</a>, miễn phí, cả ngày lẫn đêm. Đó không phải
                lỗi của em.
              </p>
            </div>
          )}
          <details className="g-review">
            <summary>
              Em trả lời đúng {review.filter((r) => r.correct).length}/{review.length} câu. Xem đáp án và lời giải ngắn
            </summary>
            <ol>
              {review.map(({ item, answer, correct }) => (
                <li key={item.id} className={correct ? "is-correct" : "is-wrong"}>
                  <p className="g-q">{qText(item.id, item.text, texts)}</p>
                  <p className="g-a">
                    {correct ? <CheckCircle2 size={16} aria-hidden="true" /> : <CircleAlert size={16} aria-hidden="true" />}
                    Đáp án: <strong>{item.key === "d" ? "Đúng" : "Sai"}</strong>
                    {!correct && <> · em chọn: {TRUE_FALSE.find((o) => o.value === answer)?.label ?? "chưa chọn"}</>}
                  </p>
                  {item.explain && <p className="survey-muted small">{item.explain}</p>}
                </li>
              ))}
            </ol>
          </details>
        </div>
      )}

      <div className="survey-card result-note">
        {sent ? (
          <p>
            Phiếu của em <strong>đã được gửi tới chuyên viên tâm lý của trường</strong>.
            {wantsContact(answers)
              ? " Nếu em đã ghi cách liên lạc, chuyên viên có thể liên hệ với em khi cần."
              : " Em đã chọn ẩn danh, nên nếu muốn được hỗ trợ riêng, em hãy để lại liên lạc ở trên hoặc chủ động đặt lịch tham vấn."}
          </p>
        ) : (
          <p>
            Phiếu của em <strong>chưa được gửi</strong> tới chuyên viên. Em hãy <strong>in kết quả này</strong> mang tới{" "}
            {roomLabel}, hoặc bấm “Sửa câu trả lời” rồi gửi lại.
          </p>
        )}
      </div>

      <div className="survey-card results-actions">
        <h3 className="results-title">Nhắc lại một chút</h3>
        <p>
          Kết quả này chỉ để tham khảo, không phải chẩn đoán. Chỉ chuyên viên tâm lý hoặc bác sĩ mới đánh giá đầy đủ được.
          Nếu có điều gì làm em bận lòng, em cứ đặt lịch gặp chuyên viên, em có thể chọn tham vấn ẩn danh.
        </p>
        <div className="results-buttons">
          <Link className="btn btn-primary" href={siteConfig.counselingPath}>
            <HeartHandshake size={18} aria-hidden="true" /> Đặt lịch với chuyên viên
          </Link>
          <OpenChatButton className="btn btn-soft" message={chatMessage(answers, top)}>
            <MessageCircleHeart size={18} aria-hidden="true" /> Kể với {siteConfig.botName}
          </OpenChatButton>
          <button type="button" className="btn btn-outline" onClick={() => window.print()}>
            <Printer size={18} aria-hidden="true" /> In / lưu kết quả
          </button>
        </div>
        {onEdit && onRestart && (
          <>
            <div className="results-secondary">
              <button type="button" className="link-button" onClick={onEdit}>
                <Pencil size={15} aria-hidden="true" /> Sửa câu trả lời
              </button>
              <button type="button" className="link-button" onClick={onRestart}>
                <RotateCcw size={15} aria-hidden="true" /> Làm lại từ đầu
              </button>
            </div>
            <p className="survey-muted small">
              Kết quả chỉ được giữ trong tab này và tự xóa khi em đóng tab. Dùng máy chung thì bấm “Làm lại từ đầu” khi
              xong. Phiếu đã gửi cho chuyên viên thì vẫn được giữ lại.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function PillarChart({ scores }: { scores: PillarScore[] }) {
  return (
    <ol className="pillar-chart" aria-label="Điểm các chủ đề em đã làm, cao nhất ở trên">
      <li className="pc-axis" aria-hidden="true">
        <span />
        <span className="pc-axis-track">
          <i style={{ left: `${THRESHOLDS.warn}%` }}>{THRESHOLDS.warn}</i>
          <i style={{ left: `${THRESHOLDS.red}%` }}>{THRESHOLDS.red}</i>
        </span>
        <span />
      </li>
      {scores.map((s, i) => {
        const Icon = BAND_ICON[s.band];
        const red = redLine(s.key);
        return (
          <li key={s.key} className={`pc-row band-${s.band} ${i === 0 ? "is-top" : ""}`}>
            <span className="pc-name">
              {s.name}
              {i === 0 && (
                <em className="pc-top-tag">{s.band === "ok" ? "Cao nhất, vẫn ổn" : "Cần chú ý nhất"}</em>
              )}
            </span>
            <span className="pc-track" title={`${s.name}: ${s.score}/100, ${BAND_LABEL[s.band].toLowerCase()}`}>
              <span className="pc-tick" style={{ left: `${THRESHOLDS.warn}%` }} />
              <span className="pc-tick" style={{ left: `${red}%` }} />
              <span className="pc-fill" style={{ width: `${Math.max(s.score, 2)}%` }} />
            </span>
            <span className="pc-value">
              <b>{s.score}</b>
              <span className="pc-band">
                <Icon size={14} aria-hidden="true" /> {BAND_LABEL[s.band]}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Advice({ score: s }: { score: PillarScore }) {
  const p = PILLAR_BY_KEY[s.key];
  const Icon = BAND_ICON[s.band];
  return (
    <div className={`advice-item is-${s.band}`}>
      <h4>
        <Icon size={18} aria-hidden="true" /> {p.name}
        {s.band === "red" ? ": mặt này cần được quan tâm" : s.band === "ok" ? ": em đang ổn" : ""}
      </h4>
      {s.band === "red" ? (
        <>
          <p>Em nên trò chuyện với chuyên viên tâm lý để được hỗ trợ rõ ràng hơn, an toàn hơn.</p>
          <Link className="btn btn-primary btn-sm" href={siteConfig.counselingPath}>
            <HeartHandshake size={16} aria-hidden="true" /> Đặt lịch với chuyên viên
          </Link>
        </>
      ) : s.band === "ok" ? (
        <p>Em cứ giữ những thói quen tốt hiện tại nhé.</p>
      ) : (
        <>
          {p.facetNote && s.facets[0] && (
            <p className="advice-facet">
              {p.facetNote}: <strong>{s.facets[0].name}</strong>
            </p>
          )}
          <AdviceBody pillar={p} score={s} lead="Em có thể thử:" />
        </>
      )}
    </div>
  );
}

function AdviceBody({ pillar: p, score, lead }: { pillar: Pillar; score: PillarScore | null; lead: string }) {
  return (
    <>
      <p className="advice-lead">{lead}</p>
      <ul className="advice-steps">
        {orderedSteps(p, score).map((st) => (
          <li key={st.text}>{st.text}</li>
        ))}
      </ul>
      <p className="advice-meta">
        <span>Phương pháp: {p.methods.join(" · ")}</span>
        <span>
          Tham khảo:{" "}
          {p.refs.map((r, i) => (
            <span key={r.label}>
              {i > 0 && " · "}
              {r.url ? (
                <a href={r.url} target="_blank" rel="noopener noreferrer">
                  {r.label}
                </a>
              ) : (
                r.label
              )}
            </span>
          ))}
        </span>
      </p>
    </>
  );
}
