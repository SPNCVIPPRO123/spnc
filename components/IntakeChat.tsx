"use client";

import { useEffect, useRef, useState } from "react";
import { Phone, Send } from "lucide-react";
import { submitIntake, submitIntakeContact } from "@/app/dat-lich/actions";
import {
  INTAKE_CONTACT_MAX,
  INTAKE_QUESTIONS,
  NOTE_MAX,
  UNSAFE,
  nextQuestion,
  studentSummary,
  type IntakeAnswers,
  type IntakeSource,
} from "@/lib/intake";
import { detectCrisis } from "@/lib/safety";

// "Hỏi trước buổi hẹn": khung trò chuyện bấm chọn (ko phải AI), cách hỏi theo lib/intake.ts
// xưng "mình", gọi "bạn", mỗi tin tối đa 2 câu, mỗi lần chỉ hỏi 1 câu
// xong thì gọi onDone để trang cha chuyển qua chọn giờ hẹn

export type IntakeDone = { id: string | null; answers: IntakeAnswers; urgent: boolean };

type Msg = { who: "bot" | "me"; text: string };
type Phase = "ask" | "note" | "confirm" | "saving" | "urgent" | "done";

const SKIP_LABEL = "Bỏ qua, chọn giờ hẹn luôn";

function intro(source: IntakeSource, nickname: string): Msg[] {
  const hi =
    source === "khao-sat"
      ? `Cảm ơn ${nickname} đã làm xong khảo sát! Mình hỏi nhanh vài câu để chuyên viên chuẩn bị trước khi gặp bạn nhé.`
      : `Chào ${nickname}! Trước khi chọn giờ, mình hỏi nhanh vài câu để chuyên viên chuẩn bị trước buổi hẹn nhé.`;
  return [
    { who: "bot", text: hi },
    { who: "bot", text: "Câu trả lời sẽ được gửi cho chuyên viên. Bạn có thể bỏ qua bất kỳ câu nào." },
    { who: "bot", text: INTAKE_QUESTIONS[0].text },
  ];
}

export default function IntakeChat({
  source,
  nickname,
  onDone,
}: {
  source: IntakeSource;
  nickname: string;
  onDone: (r: IntakeDone) => void;
}) {
  const [log, setLog] = useState<Msg[]>(() => intro(source, nickname));
  const [answers, setAnswers] = useState<IntakeAnswers>({});
  const [phase, setPhase] = useState<Phase>("ask");
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const [contact, setContact] = useState("");
  const [contactState, setContactState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [log, phase]);

  const say = (...msgs: Msg[]) => setLog((l) => [...l, ...msgs]);
  const bot = (text: string): Msg => ({ who: "bot", text });
  const me = (text: string): Msg => ({ who: "me", text });
  const current = nextQuestion(answers);

  async function save(a: IntakeAnswers): Promise<{ id: string | null; urgent: boolean }> {
    setError(null);
    try {
      const res = await submitIntake(source, a);
      if ("id" in res) return res;
      if (res.error === "login") setError("Phiên đăng nhập đã hết. Bạn tải lại trang, đăng nhập rồi làm lại nhé.");
      else if (res.error === "limit") setError("Hôm nay bạn đã gửi nhiều lần rồi, mình chưa lưu thêm được.");
      else setError("Mình chưa lưu được câu trả lời.");
    } catch {
      setError("Mạng đang chập chờn nên mình chưa gửi được cho chuyên viên.");
    }
    return { id: null, urgent: false };
  }

  // dừng hỏi vì lý do an toàn: khuyên tìm người giúp ngay, ko bảo chờ tới lịch hẹn
  async function stopForSafety(a: IntakeAnswers) {
    setPhase("saving");
    say(
      bot("Cảm ơn bạn đã nói thật với mình. Bạn hãy tìm ngay một người lớn bạn tin ở gần, như bố mẹ, thầy cô hay người thân."),
      bot("Bạn có thể gọi 111 (bảo vệ trẻ em, miễn phí, cả ngày lẫn đêm). Nếu bạn đang gặp nguy hiểm, hãy gọi ngay 115 hoặc 113."),
    );
    const res = await save(a);
    setSaved(res.id);
    say(
      bot(
        res.id
          ? "Mình đã gửi cho chuyên viên và đánh dấu cần xem ngay. Bạn đừng chờ đến buổi hẹn mới tìm người giúp nhé."
          : "Bạn đừng chờ đến buổi hẹn mới tìm người giúp nhé.",
      ),
    );
    setPhase("urgent");
    onDone({ id: res.id, answers: a, urgent: true });
  }

  function goOn(a: IntakeAnswers) {
    const next = nextQuestion(a);
    if (next) {
      say(bot(next.text));
      setPhase("ask");
      return;
    }
    say(bot("Cảm ơn bạn đã chia sẻ với mình."), bot(studentSummary(a)), bot("Mình ghi vậy đúng chưa?"));
    setPhase("confirm");
  }

  function pick(qid: (typeof INTAKE_QUESTIONS)[number]["id"], value: string, label: string) {
    const a = { ...answers, [qid]: value };
    setAnswers(a);
    say(me(label));
    if (qid === "an-toan" && UNSAFE.includes(value)) return stopForSafety({ ...a, dung: "an-toan" });
    if (qid === "chuyen" && value === "khac") {
      say(bot("Bạn muốn ghi vài chữ về chuyện đó không? Không ghi cũng được."));
      setPhase("note");
      return;
    }
    goOn(a);
  }

  function sendNote(text: string) {
    const t = text.replace(/\s+/g, " ").trim().slice(0, NOTE_MAX);
    const a = { ...answers, ...(t ? { ghi: t } : {}) };
    setAnswers(a);
    setNote("");
    say(me(t || "Không ghi"));
    // chữ học sinh ghi có ý tự hại / bị bạo lực / xâm hại -> dừng hỏi như câu an toàn
    if (t && detectCrisis(t)) return stopForSafety({ ...a, dung: "tu-khoa" });
    goOn(a);
  }

  async function skip() {
    const a = { ...answers, boQua: true };
    say(me("Bỏ qua"), bot("Không sao cả. Mình chuyển sang phần chọn giờ hẹn nhé."));
    const answered = INTAKE_QUESTIONS.some((q) => a[q.id]);
    setPhase("saving");
    const res = answered ? await save(a) : { id: null, urgent: false };
    setPhase("done");
    onDone({ id: res.id, answers: a, urgent: false });
  }

  async function confirm() {
    say(me("Đúng rồi"));
    setPhase("saving");
    const res = await save(answers);
    say(bot(res.id ? "Mình đã gửi cho chuyên viên. Giờ bạn chọn giờ hẹn nhé." : "Giờ bạn chọn giờ hẹn nhé."));
    setPhase("done");
    onDone({ id: res.id, answers, urgent: false });
  }

  function redo() {
    say(me("Sửa lại"), bot("Được, mình hỏi lại từ đầu nhé."), bot(INTAKE_QUESTIONS[0].text));
    setAnswers({});
    setPhase("ask");
  }

  async function sendContact() {
    if (!saved || !contact.trim()) return;
    setContactState("sending");
    try {
      const res = await submitIntakeContact(saved, contact);
      setContactState(res.ok ? "sent" : "error");
    } catch {
      setContactState("error");
    }
  }

  return (
    <div className="intake">
      <div className="intake-log" role="log" aria-live="polite" aria-label="Hỏi trước buổi hẹn">
        {log.map((m, i) => (
          <p key={i} className={`chat-bubble is-new ${m.who === "bot" ? "assistant" : "user"}`}>
            {m.text}
          </p>
        ))}
      </div>

      {phase === "ask" && current && (
        <div className="intake-choices" role="group" aria-label={current.text}>
          {current.options.map((o) => (
            <button key={o.value} type="button" className="intake-choice" onClick={() => pick(current.id, o.value, o.label)}>
              {o.label}
            </button>
          ))}
          <button type="button" className="link-button intake-skip" onClick={skip}>
            {SKIP_LABEL}
          </button>
        </div>
      )}

      {phase === "note" && (
        <form
          className="intake-note"
          onSubmit={(e) => {
            e.preventDefault();
            sendNote(note);
          }}
        >
          <input
            className="survey-text"
            value={note}
            maxLength={NOTE_MAX}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Vài chữ thôi cũng được"
            aria-label="Bạn ghi vài chữ về chuyện đó"
          />
          <div className="intake-choices">
            <button type="submit" className="intake-choice" disabled={!note.trim()}>
              <Send size={15} aria-hidden="true" /> Gửi
            </button>
            <button type="button" className="intake-choice" onClick={() => sendNote("")}>
              Không ghi
            </button>
            <button type="button" className="link-button intake-skip" onClick={skip}>
              {SKIP_LABEL}
            </button>
          </div>
        </form>
      )}

      {phase === "confirm" && (
        <div className="intake-choices">
          <button type="button" className="intake-choice is-main" onClick={confirm}>
            Đúng rồi
          </button>
          <button type="button" className="intake-choice" onClick={redo}>
            Sửa lại
          </button>
        </div>
      )}

      {phase === "saving" && <p className="survey-muted small">Đang gửi…</p>}

      {phase === "urgent" && (
        <div className="intake-urgent">
          <div className="result-hotlines">
            <a href="tel:111">
              <Phone size={16} aria-hidden="true" /> <b>111</b> <span>Bảo vệ trẻ em, miễn phí</span>
            </a>
            <a href="tel:115">
              <Phone size={16} aria-hidden="true" /> <b>115</b> <span>Cấp cứu</span>
            </a>
            <a href="tel:113">
              <Phone size={16} aria-hidden="true" /> <b>113</b> <span>Công an</span>
            </a>
          </div>
          {saved &&
            (contactState === "sent" ? (
              <p className="survey-muted small" role="status">
                Mình đã gửi cách liên lạc của bạn cho chuyên viên.
              </p>
            ) : (
              <form
                className="intake-note"
                onSubmit={(e) => {
                  e.preventDefault();
                  sendContact();
                }}
              >
                <label htmlFor="intake-contact">
                  Nếu muốn chuyên viên tìm bạn sớm, bạn để lại cách liên lạc nhé (không bắt buộc).
                </label>
                <input
                  id="intake-contact"
                  className="survey-text"
                  value={contact}
                  maxLength={INTAKE_CONTACT_MAX}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Họ tên và lớp, số điện thoại hoặc Zalo"
                />
                <div className="intake-choices">
                  <button type="submit" className="intake-choice" disabled={!contact.trim() || contactState === "sending"}>
                    <Send size={15} aria-hidden="true" /> {contactState === "sending" ? "Đang gửi…" : "Gửi cho chuyên viên"}
                  </button>
                </div>
                {contactState === "error" && (
                  <p className="survey-missing" role="alert">
                    Chưa gửi được, bạn thử lại nhé.
                  </p>
                )}
              </form>
            ))}
        </div>
      )}

      {error && (
        <p className="survey-missing" role="alert">
          {error}
        </p>
      )}
      <div ref={endRef} />
    </div>
  );
}
