"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  ClipboardList,
  Eye,
  FlaskConical,
  LifeBuoy,
  Lock,
  Phone,
  Save,
  Send,
  ShieldCheck,
} from "lucide-react";
import ContactPrompt from "@/components/ContactPrompt";
import MeetCounselor from "@/components/MeetCounselor";
import PillarResults from "@/components/PillarResults";
import { roomLabel, siteConfig } from "@/lib/siteConfig";
import { CONTACT_MAX, contactAllowed } from "@/lib/submission";
import { clearSent, loadSent, saveSent } from "@/lib/surveySent";
import { THRESHOLDS } from "@/lib/surveyThresholds";
import {
  ATTENTION,
  FORMAT_VERSION,
  FREQ,
  GAME_FILTER,
  PILLARS,
  PILLAR_BY_KEY,
  PILLAR_KEYS,
  SAFETY,
  SAFETY_OPTIONS,
  SELF_REPORT,
  SELF_REPORT_OPTIONS,
  TRUE_FALSE,
  YES_NO,
  chosenPillars,
  cleanAnswers,
  finalIds,
  followUpPoints,
  missingFinal,
  missingIn,
  missingSafety,
  needsFollowUp,
  riskOf,
  safetyIds,
  stepIds,
  visibleItems,
  type Pillar,
  type PillarAnswers,
  type PillarKey,
  type Value,
} from "@/lib/pillars";
import { qText, type QuestionTexts } from "@/lib/questionText";

// phiếu 10 trụ cột: giới thiệu -> chọn chủ đề -> từng chủ đề -> an toàn (luôn ở cuối) -> gửi -> kết quả
// bài làm dở lưu trong localStorage của máy này (tắt máy mở lại vẫn làm tiếp), xem kết quả xong thì chỉ giữ trong tab

type Step = "resume" | "intro" | "pick" | "safety" | "submit" | "results" | number;
type Draft = { step: Step; answers: PillarAnswers; contact: string; savedAt: number };

const DRAFT_KEY = "khao-sat-10-tru-cot-v1";
const DRAFT_DAYS = 30; // bài làm dở quá 30 ngày thì bỏ

const EMPTY: PillarAnswers = { _v: FORMAT_VERSION };

// đồng hồ làm bài: chỉ đếm lúc đang ở các bước có câu hỏi và tab đang mở (giây cộng dồn vào answers._s)
// để máy đó lâu ko bấm gì thì mỗi quãng chỉ tính tối đa 5 phút
const IDLE_CAP = 5 * 60;
const isQuestionStep = (s: Step) => typeof s === "number" || s === "safety" || s === "submit";
type Clock = { current: number | null };
// số giây từ mốc trước tới giờ, rồi đặt mốc mới (running = false thì dừng đếm)
function lap(clock: Clock, running: boolean): number {
  const now = Date.now();
  const sec = clock.current === null ? 0 : Math.min((now - clock.current) / 1000, IDLE_CAP);
  clock.current = running && !document.hidden ? now : null;
  return sec;
}
const plusTime = (a: PillarAnswers, sec: number): PillarAnswers =>
  sec > 0 ? { ...a, _s: Math.round(((typeof a._s === "number" ? a._s : 0) + sec) * 10) / 10 } : a;

function loadDraft(): { draft: Draft; fromTab: boolean } | null {
  try {
    const tab = sessionStorage.getItem(DRAFT_KEY);
    if (tab) return { draft: JSON.parse(tab), fromTab: true };
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as Draft;
    if (Date.now() - draft.savedAt > DRAFT_DAYS * 86_400_000) {
      localStorage.removeItem(DRAFT_KEY);
      return null;
    }
    return { draft, fromTab: false };
  } catch {
    return null;
  }
}

function saveDraft(draft: Draft) {
  try {
    if (draft.step === "results") {
      // xong rồi thì ko để lại trên máy, chỉ giữ trong tab
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      localStorage.removeItem(DRAFT_KEY);
    } else {
      sessionStorage.removeItem(DRAFT_KEY);
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    }
  } catch {
    // trình duyệt chặn lưu thì thôi, vẫn làm bình thường
  }
}

function clearDraft() {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
    localStorage.removeItem(DRAFT_KEY);
  } catch {}
}

const itemCount = (p: Pillar, a: PillarAnswers) =>
  p.key === "H" ? "6–10 câu" : `${visibleItems(p, a).length} câu`;
const minutes = (p: Pillar, a: PillarAnswers) => Math.max(2, Math.round(visibleItems(p, a).length / 5));

// texts: câu hỏi CV đã sửa trên web (trang /chuyen-vien/cau-hoi), ko có thì dùng câu gốc
export default function PillarSurvey({ nickname, texts }: { nickname?: string; texts?: QuestionTexts }) {
  const [step, setStep] = useState<Step>("intro");
  const [answers, setAnswers] = useState<PillarAnswers>(EMPTY);
  const [contact, setContact] = useState("");
  const [missing, setMissing] = useState<string[]>([]);
  const [restored, setRestored] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const resumeTo = useRef<Step>("intro"); // chỗ đang dừng của bài làm dở
  const clock = useRef<number | null>(null);
  const stepRef = useRef<Step>("intro");

  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  // chuyển tab / tắt màn hình thì dừng đồng hồ, quay lại thì đếm tiếp
  useEffect(() => {
    const onVisible = () => {
      if (document.hidden) {
        const sec = lap(clock, false);
        if (sec > 0) setAnswers((prev) => plusTime(prev, sec));
      } else if (isQuestionStep(stepRef.current)) clock.current = Date.now();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(() => {
    const saved = loadDraft();
    if (saved) {
      setAnswers({ ...saved.draft.answers, _v: FORMAT_VERSION });
      setContact(saved.draft.contact ?? "");
      // bài làm dở trên máy: hỏi làm tiếp hay làm lại, ko tự nhảy vào giữa phiếu
      setStep(saved.fromTab || saved.draft.step === "intro" ? saved.draft.step : "resume");
      if (!saved.fromTab && saved.draft.step !== "intro") resumeTo.current = saved.draft.step;
    }
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored || step === "resume") return;
    if (step === "intro" && Object.keys(answers).length <= 1) return;
    saveDraft({ step, answers, contact, savedAt: Date.now() });
  }, [step, answers, contact, restored]);

  const chosen = chosenPillars(answers);
  const risk = riskOf(answers);

  function goTo(next: Step) {
    const sec = lap(clock, isQuestionStep(next));
    if (sec > 0) setAnswers((prev) => plusTime(prev, sec));
    setMissing([]);
    setPaused(false);
    setStep(next);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function setAnswer(id: string, value: Value | undefined) {
    const sec = lap(clock, isQuestionStep(step));
    setAnswers((prev) => {
      const next = plusTime({ ...prev }, sec);
      if (value === undefined) delete next[id];
      else next[id] = value;
      // AT1–AT4 đều ko còn "Có" thì bỏ AT5
      if (/^AT[1-4]$/.test(id) && !safetyIds(next).includes("AT5")) delete next.AT5;
      return next;
    });
    setMissing((m) => m.filter((x) => x !== id));
  }

  function restart() {
    clearDraft();
    clearSent();
    setAnswers(EMPTY);
    setContact("");
    setSendFailed(false);
    goTo("intro");
  }

  function showMissing(miss: string[]) {
    setMissing(miss);
    requestAnimationFrame(() =>
      document.getElementById(`q-${miss[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  }

  function nextFromPillar(index: number) {
    const miss = missingIn(PILLAR_BY_KEY[chosen[index]], answers);
    if (miss.length > 0) return showMissing(miss);
    goTo(index + 1 < chosen.length ? index + 1 : "safety");
  }

  function nextFromSafety() {
    const miss = missingSafety(answers);
    if (miss.length > 0) return showMissing(miss);
    goTo("submit");
  }

  if (!restored) return <div className="survey-shell" ref={topRef} />;

  const totalSteps = chosen.length + 1; // + phần an toàn

  return (
    <div className="survey-shell" ref={topRef}>
      {step === "resume" && (
        <div className="survey-card survey-center survey-resume">
          <Bookmark size={28} aria-hidden="true" />
          <h2>Em còn một phiếu đang làm dở</h2>
          <p>
            Em đã chọn {chosen.length} chủ đề
            {chosen.length > 0 && `: ${chosen.map((k) => PILLAR_BY_KEY[k].name.toLowerCase()).join(", ")}`}. Em muốn làm
            tiếp từ chỗ đã dừng không?
          </p>
          <div className="survey-consent is-center">
            <button type="button" className="btn btn-primary" onClick={() => goTo(resumeTo.current)}>
              Làm tiếp <ArrowRight size={18} aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-outline" onClick={restart}>
              Bỏ bài cũ, làm lại từ đầu
            </button>
          </div>
        </div>
      )}

      {step === "intro" && <Intro answers={answers} onAnswer={setAnswer} onNext={() => goTo("pick")} />}

      {step === "pick" && (
        <PickStep
          answers={answers}
          onAnswer={setAnswer}
          onBack={() => goTo("intro")}
          onStart={() => goTo(0)}
        />
      )}

      {typeof step === "number" && chosen[step] && (
        <>
          <Progress current={step + 1} total={totalSteps} label={PILLAR_BY_KEY[chosen[step]].name} />
          <PillarStep
            pillar={PILLAR_BY_KEY[chosen[step]]}
            texts={texts}
            answers={answers}
            missing={missing}
            onAnswer={setAnswer}
          />
          <StepNav
            missing={missing.length}
            paused={paused}
            onBack={() => goTo(step === 0 ? "pick" : step - 1)}
            onPause={() => setPaused(true)}
            onNext={() => nextFromPillar(step)}
          />
        </>
      )}

      {step === "safety" && (
        <>
          <Progress current={totalSteps} total={totalSteps} label="An toàn" />
          <SafetyStep
            answers={answers}
            missing={missing}
            onAnswer={setAnswer}
            contact={contact}
            onContact={setContact}
            anonymous={answers.lienlac !== "de-lai"}
          />
          <StepNav
            missing={missing.length}
            paused={paused}
            onBack={() => goTo(chosen.length - 1)}
            onPause={() => setPaused(true)}
            onNext={nextFromSafety}
          />
        </>
      )}

      {step === "submit" && (
        <SubmitStep
          answers={answers}
          missing={missing}
          onAnswer={setAnswer}
          onMissing={showMissing}
          onStamp={() => {
            // cộng nốt quãng từ lần bấm cuối tới lúc bấm gửi
            const stamped = plusTime(answers, lap(clock, true));
            setAnswers(stamped);
            return stamped;
          }}
          contact={contact}
          onContact={setContact}
          nickname={nickname}
          onBack={() => goTo("safety")}
          onDone={(sent) => {
            setSendFailed(!sent);
            goTo("results");
          }}
        />
      )}

      {step === "results" && (
        <ResultsStep
          answers={answers}
          nickname={nickname}
          texts={texts}
          sendFailed={sendFailed}
          onEdit={() => goTo("pick")}
          onRestart={restart}
        />
      )}

      {!["results", "resume"].includes(String(step)) && (
        <p className="survey-muted small survey-draft-note">
          <Save size={14} aria-hidden="true" /> Bài làm dở được tự lưu trên máy này, lần sau mở lại trang là làm tiếp được.
          Dùng máy chung thì{" "}
          <button type="button" className="link-button" onClick={restart}>
            xóa bài làm dở
          </button>{" "}
          khi xong.
        </p>
      )}
    </div>
  );
}

function Intro({
  answers,
  onAnswer,
  onNext,
}: {
  answers: PillarAnswers;
  onAnswer: (id: string, v: Value | undefined) => void;
  onNext: () => void;
}) {
  const [tried, setTried] = useState(false);
  const ready = typeof answers.lienlac === "string" && typeof answers.cap === "string";

  return (
    <div className="survey-card survey-intro">
      <span className="survey-badge">
        <FlaskConical size={15} aria-hidden="true" /> Bản thử nghiệm
      </span>
      <h2>Hiểu mình hơn qua 10 chủ đề</h2>
      <p>
        Chào em! Phiếu này giúp em hiểu hơn về sức khỏe tinh thần của mình. Em không cần “có vấn đề lớn” mới được làm.
      </p>
      <ul className="survey-facts">
        <li>
          <ClipboardList size={18} aria-hidden="true" />
          <span>
            Em chọn một hoặc vài chủ đề mình muốn tìm hiểu, không cần làm hết. Mỗi chủ đề mất khoảng 2–4 phút. Không có
            câu trả lời đúng hay sai, em hãy chọn điều gần với mình nhất.
          </span>
        </li>
        <li>
          <ShieldCheck size={18} aria-hidden="true" />
          <span>
            Kết quả chỉ để tham khảo, giúp em biết mình đang ổn ở đâu và cần chú ý ở đâu.{" "}
            <strong>Kết quả không phải là chẩn đoán.</strong>
          </span>
        </li>
        <li>
          <Lock size={18} aria-hidden="true" />
          <span>
            Chỉ <strong>chuyên viên tâm lý của trường</strong> được xem câu trả lời của em. Bạn bè, bố mẹ hay thầy cô khác
            không xem được.
          </span>
        </li>
      </ul>

      <fieldset className={`survey-q ${tried && !answers.lienlac ? "is-missing" : ""}`}>
        <legend>Trước khi bắt đầu, em muốn làm theo cách nào?</legend>
        <div className="survey-choice-cards">
          <label className="survey-choice">
            <input
              type="radio"
              name="lienlac"
              checked={answers.lienlac === "an-danh"}
              onChange={() => onAnswer("lienlac", "an-danh")}
            />
            <span>
              <b>Làm ẩn danh</b>
              <small>Phiếu không kèm tên hay cách liên lạc của em.</small>
            </span>
          </label>
          <label className="survey-choice">
            <input
              type="radio"
              name="lienlac"
              checked={answers.lienlac === "de-lai"}
              onChange={() => onAnswer("lienlac", "de-lai")}
            />
            <span>
              <b>Để lại liên lạc</b>
              <small>Nếu em muốn chuyên viên hỗ trợ. Em ghi cách liên lạc ở bước gửi phiếu.</small>
            </span>
          </label>
        </div>
      </fieldset>

      <fieldset className={`survey-q ${tried && !answers.cap ? "is-missing" : ""}`}>
        <legend>Em đang học cấp nào?</legend>
        <div className="survey-scale cols-2">
          {(["THCS", "THPT"] as const).map((c) => (
            <label key={c} className="survey-scale-opt">
              <input type="radio" name="cap" checked={answers.cap === c} onChange={() => onAnswer("cap", c)} />
              <span>
                <b className="text">{c}</b>
                <small>{c === "THCS" ? "Lớp 6–9" : "Lớp 10–12"}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {tried && !ready && (
        <p className="survey-missing" role="alert">
          Em chọn giúp mình hai ý ở trên nhé.
        </p>
      )}
      <div className="survey-consent">
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={() => {
            setTried(true);
            if (ready) onNext();
          }}
        >
          Tiếp tục <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
      <p className="survey-muted small">
        Nếu em đang gặp nguy hiểm, đừng chờ kết quả, hãy gọi ngay <a href="tel:111">111</a> hoặc nói với một người lớn em
        tin. · {siteConfig.schoolName}
      </p>
    </div>
  );
}

function PickStep({
  answers,
  onAnswer,
  onBack,
  onStart,
}: {
  answers: PillarAnswers;
  onAnswer: (id: string, v: Value | undefined) => void;
  onBack: () => void;
  onStart: () => void;
}) {
  const chosen = chosenPillars(answers);
  const [tried, setTried] = useState(false);

  function toggle(k: PillarKey) {
    const next = chosen.includes(k) ? chosen.filter((x) => x !== k) : [...chosen, k];
    onAnswer("tru", PILLAR_KEYS.filter((x) => next.includes(x)));
  }

  return (
    <div className="survey-card">
      <h2 className="survey-section-title">Em muốn tìm hiểu chủ đề nào?</h2>
      <p className="survey-section-intro">
        Chọn một hoặc vài chủ đề, bao nhiêu cũng được. Cuối phiếu luôn có vài câu ngắn về sự an toàn của em.
      </p>
      <div className="pillar-pick">
        {PILLARS.map((p) => (
          <label key={p.key} className="pillar-pick-item">
            <input type="checkbox" checked={chosen.includes(p.key)} onChange={() => toggle(p.key)} />
            <span>
              <b>{p.name}</b>
              <span>{p.blurb ?? p.title}</span>
              <small>
                {itemCount(p, answers)} · khoảng {minutes(p, answers)} phút
              </small>
            </span>
          </label>
        ))}
      </div>
      <p className="pillar-pick-all">
        {chosen.length < PILLARS.length ? (
          <button type="button" className="link-button" onClick={() => onAnswer("tru", [...PILLAR_KEYS])}>
            Chọn cả 10 chủ đề
          </button>
        ) : (
          <button type="button" className="link-button" onClick={() => onAnswer("tru", [])}>
            Bỏ chọn hết
          </button>
        )}
      </p>
      {tried && chosen.length === 0 && (
        <p className="survey-missing" role="alert">
          Em chọn ít nhất một chủ đề nhé.
        </p>
      )}
      <div className="survey-nav">
        <button type="button" className="btn btn-outline" onClick={onBack}>
          <ArrowLeft size={18} aria-hidden="true" /> Quay lại
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setTried(true);
            if (chosen.length > 0) onStart();
          }}
        >
          Bắt đầu{chosen.length > 0 ? ` (${chosen.length} chủ đề)` : ""} <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function Progress({ current, total, label }: { current: number; total: number; label: string }) {
  return (
    <div className="survey-progress" aria-label={`Phần ${current} trên ${total}`}>
      <div className="survey-progress-text">
        <span>
          Phần {current}/{total} · {label}
        </span>
        <span>{Math.round((current / total) * 100)}%</span>
      </div>
      <div className="survey-progress-bar">
        <span style={{ width: `${(current / total) * 100}%` }} />
      </div>
    </div>
  );
}

function StepNav({
  missing,
  paused,
  onBack,
  onPause,
  onNext,
}: {
  missing: number;
  paused: boolean;
  onBack: () => void;
  onPause: () => void;
  onNext: () => void;
}) {
  return (
    <>
      {missing > 0 && (
        <p className="survey-missing" role="alert">
          Em còn {missing} câu chưa trả lời, mình đã tô viền đỏ để em dễ tìm.
        </p>
      )}
      {paused && (
        <div className="survey-paused" role="status">
          <Check size={18} aria-hidden="true" />
          <p>
            Đã lưu trên máy này. Lần sau em mở lại trang Khảo sát là làm tiếp được từ chỗ này.{" "}
            <Link href="/">Về trang chủ</Link>
          </p>
        </div>
      )}
      <div className="survey-nav">
        <button type="button" className="btn btn-outline" onClick={onBack}>
          <ArrowLeft size={18} aria-hidden="true" /> Quay lại
        </button>
        <div className="survey-nav-right">
          <button type="button" className="btn btn-soft" onClick={onPause}>
            <Save size={18} aria-hidden="true" /> Lưu, làm sau
          </button>
          <button type="button" className="btn btn-primary" onClick={onNext}>
            Tiếp tục <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </>
  );
}

function ChoiceField({
  id,
  number,
  text,
  options,
  value,
  missing,
  onAnswer,
  numbered,
}: {
  id: string;
  number?: number;
  text: string;
  options: readonly { value: string | number; label: string }[];
  value: Value | undefined;
  missing: boolean;
  onAnswer: (id: string, v: Value | undefined) => void;
  numbered?: boolean; // thang 1–5: hiện số to + chữ nhỏ
}) {
  return (
    <fieldset id={`q-${id}`} className={`survey-q ${missing ? "is-missing" : ""} ${value !== undefined ? "is-done" : ""}`}>
      <legend>
        {number !== undefined && <span className="survey-q-num">{number}</span>}
        {text}
      </legend>
      <div className={`survey-scale cols-${options.length}`}>
        {options.map((o) => (
          <label key={o.value} className="survey-scale-opt">
            <input type="radio" name={id} checked={value === o.value} onChange={() => onAnswer(id, o.value)} />
            <span>
              {numbered ? (
                <>
                  <b>{o.value}</b>
                  <small>{o.label}</small>
                </>
              ) : (
                <b className="text">{o.label}</b>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function PillarStep({
  pillar: p,
  texts,
  answers,
  missing,
  onAnswer,
}: {
  pillar: Pillar;
  texts?: QuestionTexts;
  answers: PillarAnswers;
  missing: string[];
  onAnswer: (id: string, v: Value | undefined) => void;
}) {
  const items = visibleItems(p, answers);
  const ids = stepIds(p, answers);
  const b9Risk = p.key === "B" && typeof answers.B9 === "number" && answers.B9 >= THRESHOLDS.b9Risk;
  let n = 0;

  return (
    <div className="survey-card">
      <h2 className="survey-section-title">{p.title}</h2>
      <p className="survey-source">
        {p.name} · {p.source}
      </p>
      <p className="survey-stem">{p.stem}</p>

      {ids.map((id) => {
        if (id === ATTENTION.id)
          return (
            <ChoiceField
              key={id}
              id={id}
              number={++n}
              text={ATTENTION.text}
              options={FREQ}
              numbered
              value={answers[id]}
              missing={missing.includes(id)}
              onAnswer={onAnswer}
            />
          );
        if (id === GAME_FILTER.id)
          return (
            <ChoiceField
              key={id}
              id={id}
              number={++n}
              text={qText(GAME_FILTER.id, GAME_FILTER.text, texts)}
              options={YES_NO}
              value={answers[id]}
              missing={missing.includes(id)}
              onAnswer={onAnswer}
            />
          );
        const it = items.find((x) => x.id === id)!;
        return (
          <div key={id}>
            <ChoiceField
              id={id}
              number={++n}
              text={p.prefix ? `${p.prefix.replace("…", "")} ${qText(it.id, it.text, texts)}` : qText(it.id, it.text, texts)}
              options={p.kind === "truefalse" ? TRUE_FALSE : FREQ}
              numbered={p.kind !== "truefalse"}
              value={answers[id]}
              missing={missing.includes(id)}
              onAnswer={onAnswer}
            />
            {id === "B9" && b9Risk && (
              <div className="survey-support" role="status">
                <LifeBuoy size={20} aria-hidden="true" />
                <p>
                  Cảm ơn em đã trả lời thật lòng. Nếu những suy nghĩ này đang đến với em, em không phải chịu một mình. Em
                  có thể gọi <a href="tel:111">111</a> (miễn phí, cả ngày lẫn đêm) hoặc nói với một người lớn em tin. Cuối
                  phiếu sẽ có chỗ để em để lại liên lạc cho chuyên viên.
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SafetyStep({
  answers,
  missing,
  onAnswer,
  contact,
  onContact,
  anonymous,
}: {
  answers: PillarAnswers;
  missing: string[];
  onAnswer: (id: string, v: Value | undefined) => void;
  contact: string;
  onContact: (v: string) => void;
  anonymous: boolean;
}) {
  const ids = safetyIds(answers);
  const risk = riskOf(answers);

  return (
    <div className="survey-card">
      <h2 className="survey-section-title">{SAFETY.title}</h2>
      <p className="survey-source">{SAFETY.source}</p>
      <p className="survey-stem">{SAFETY.stem}</p>
      {SAFETY.items
        .filter((q) => ids.includes(q.id))
        .map((q, i) => (
          <ChoiceField
            key={q.id}
            id={q.id}
            number={i + 1}
            text={q.text}
            options={SAFETY_OPTIONS}
            value={answers[q.id]}
            missing={missing.includes(q.id)}
            onAnswer={onAnswer}
          />
        ))}

      {risk.risk && (
        <div className={`result-alert ${risk.urgent ? "is-urgent" : ""}`} role="alert">
          <LifeBuoy size={28} aria-hidden="true" />
          <div>
            {risk.urgent ? (
              <>
                <h3>Em đang không an toàn, hãy tìm người giúp ngay</h3>
                <p>
                  Em hãy nói ngay với một người lớn ở gần em: bố mẹ, thầy cô hoặc người thân. Nếu em đang gặp nguy hiểm, gọi{" "}
                  <a href="tel:115">115</a>. Em cũng có thể gọi <a href="tel:111">Tổng đài 111</a>, miễn phí, để được hỗ
                  trợ.
                </p>
              </>
            ) : (
              <>
                <h3>Em không phải một mình</h3>
                <p>
                  Cảm ơn em đã trả lời thật lòng. Những suy nghĩ em đang có cần được một người hiểu chuyện lắng nghe. Em có
                  thể gọi <a href="tel:111">Tổng đài 111</a>, miễn phí, cả ngày lẫn đêm.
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
            <label className="safety-contact">
              <span>
                Em có muốn để lại cách liên lạc để chuyên viên tâm lý của trường gặp em sớm không?
                {anonymous && " Kể cả khi em đang làm ẩn danh, em vẫn có thể ghi ở đây."}
              </span>
              <input
                className="survey-text"
                type="text"
                maxLength={CONTACT_MAX}
                value={contact}
                onChange={(e) => onContact(e.target.value)}
                placeholder="Họ tên và lớp, số điện thoại hoặc Zalo (không ghi cũng được)"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

function SubmitStep({
  answers,
  missing,
  onAnswer,
  onMissing,
  onStamp,
  contact,
  onContact,
  nickname,
  onBack,
  onDone,
}: {
  answers: PillarAnswers;
  missing: string[];
  onAnswer: (id: string, v: Value | undefined) => void;
  onMissing: (ids: string[]) => void;
  onStamp: () => PillarAnswers;
  contact: string;
  onContact: (v: string) => void;
  nickname?: string;
  onBack: () => void;
  onDone: (sent: boolean) => void;
}) {
  const previous = loadSent();
  const clean = cleanAnswers(answers);
  const askContact = clean ? contactAllowed(clean) : false;
  const [state, setState] = useState<"idle" | "sending" | "error">("idle");

  async function send() {
    if (!clean) return;
    const miss = missingFinal(answers);
    if (miss.length > 0) return onMissing(miss);
    const body = cleanAnswers(onStamp());
    if (!body) return;
    setState("sending");
    try {
      const res = await fetch("/api/khao-sat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: body,
          contact: askContact ? contact : undefined,
          id: previous?.id,
          token: previous?.token,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const { id, token } = await res.json();
      saveSent({ id, token, contact: askContact ? contact.trim() : "" });
      onDone(true);
    } catch {
      setState("error");
    }
  }

  return (
    <div className="survey-card survey-submit">
      <h2 className="survey-section-title">{previous ? "Gửi lại phiếu đã sửa" : "Gửi phiếu"}</h2>
      <p>
        Em đã trả lời xong. Khi bấm gửi, câu trả lời được chuyển tới <strong>chuyên viên tâm lý của trường</strong> để hỗ
        trợ em khi cần. Bạn bè, bố mẹ hay thầy cô khác không xem được phiếu này.
        {previous && " Phiếu em gửi lúc trước sẽ được thay bằng câu trả lời mới."}
      </p>

      {finalIds(answers).map((id) =>
        id === ATTENTION.id ? (
          <ChoiceField
            key={id}
            id={id}
            text={ATTENTION.text}
            options={FREQ}
            numbered
            value={answers[id]}
            missing={missing.includes(id)}
            onAnswer={onAnswer}
          />
        ) : (
          <div key={id} className="survey-self">
            <ChoiceField
              id={id}
              text={SELF_REPORT.text}
              options={SELF_REPORT_OPTIONS}
              value={answers[id]}
              missing={missing.includes(id)}
              onAnswer={onAnswer}
            />
            <p className="survey-muted small">{SELF_REPORT.note}</p>
          </div>
        ),
      )}
      {missing.length > 0 && (
        <p className="survey-missing" role="alert">
          Em trả lời nốt câu được tô màu rồi bấm gửi nhé.
        </p>
      )}

      {askContact ? (
        <label className="survey-q">
          <span>
            Em muốn chuyên viên liên lạc với em qua đâu? Em có thể ghi họ tên và lớp, số điện thoại, email hay Zalo.
          </span>
          <input
            className="survey-text"
            type="text"
            maxLength={CONTACT_MAX}
            value={contact}
            onChange={(e) => onContact(e.target.value)}
            placeholder="Không ghi cũng được"
          />
        </label>
      ) : (
        <p className="survey-muted">
          Em đã chọn làm ẩn danh, nên phiếu không kèm tên hay cách liên lạc của em. Sau khi xem kết quả, nếu muốn, em vẫn
          để lại liên lạc được.
        </p>
      )}

      {nickname ? (
        <p className="survey-muted">
          Phiếu được lưu vào tài khoản để em xem lại kết quả sau này. Chuyên viên chỉ thấy biệt danh{" "}
          <strong>{nickname}</strong>, không biết tên thật của em.
        </p>
      ) : (
        <p className="survey-muted">
          Muốn lưu kết quả để xem lại sau?{" "}
          <Link href="/dang-nhap?next=/khao-sat">Đăng nhập hoặc tạo tài khoản bằng biệt danh</Link> trước khi gửi. Đừng
          lo, câu trả lời của em vẫn còn nguyên.
        </p>
      )}

      {state === "error" && (
        <div className="survey-support" role="alert">
          <p>
            Chưa gửi được phiếu, có thể do mạng chập chờn. Em thử gửi lại nhé. Nếu vẫn không được, em vẫn xem được kết
            quả và có thể in ra mang tới {roomLabel}.
          </p>
        </div>
      )}

      <div className="survey-nav">
        <button type="button" className="btn btn-outline" onClick={onBack} disabled={state === "sending"}>
          <ArrowLeft size={18} aria-hidden="true" /> Quay lại
        </button>
        <div className="survey-nav-right">
          {state === "error" && (
            <button type="button" className="btn btn-outline" onClick={() => onDone(false)}>
              <Eye size={18} aria-hidden="true" /> Xem kết quả, chưa gửi
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={send} disabled={state === "sending" || !clean}>
            {state === "sending" ? "Đang gửi…" : state === "error" ? "Thử gửi lại" : "Gửi phiếu và xem kết quả"}{" "}
            <Send size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

function ResultsStep({
  answers,
  nickname,
  texts,
  sendFailed,
  onEdit,
  onRestart,
}: {
  answers: PillarAnswers;
  nickname?: string;
  texts?: QuestionTexts;
  sendFailed: boolean;
  onEdit: () => void;
  onRestart: () => void;
}) {
  const clean = cleanAnswers(answers);
  if (!clean)
    return (
      <div className="survey-card survey-center">
        <p>Phiếu còn thiếu vài câu. Em bấm “Sửa câu trả lời” để làm nốt nhé.</p>
        <button type="button" className="btn btn-primary" onClick={onEdit}>
          Sửa câu trả lời
        </button>
      </div>
    );
  const sent = !sendFailed && loadSent() !== null;
  const risk = riskOf(clean);
  return (
    <PillarResults
      answers={clean}
      texts={texts}
      sent={sent}
      onEdit={onEdit}
      onRestart={onRestart}
      extra={
        <>
          {sent && <ContactPrompt high={needsFollowUp(clean)} points={followUpPoints(clean)} risk={risk.risk} />}
          <MeetCounselor nickname={nickname} />
        </>
      }
    />
  );
}
