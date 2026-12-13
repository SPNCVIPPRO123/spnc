"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowLeft, ArrowRight, ExternalLink, MessageCircleHeart, RotateCcw, Volume2, VolumeX, X, Zap } from "lucide-react";
import { OpenChatButton } from "@/components/ChatWidget";
import { ComicActor } from "@/components/comic/ComicPanel";
import { MOOD_BY_KEY } from "@/lib/moods";
import { NEWS_SOURCE } from "@/lib/news";
import type { QuickCard } from "@/lib/quickRead";

// Xem thẻ "Đọc nhanh" kiểu story: bấm/vuốt sang trái phải, phím mũi tên, Esc để đóng.
export default function QuickReadViewer({
  title,
  link,
  cards,
  onClose,
}: {
  title: string;
  link: string;
  cards: QuickCard[];
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [canSpeak, setCanSpeak] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const startX = useRef<number | null>(null);
  const total = cards.length + 1; // thêm thẻ cuối: đọc bài gốc
  const card = cards[index];

  const go = (next: number) => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setIndex(Math.max(0, Math.min(total - 1, next)));
  };

  useEffect(() => {
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Chỉ hiện nút "Nghe" khi máy có giọng đọc tiếng Việt.
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const check = () => setCanSpeak(synth.getVoices().some((v) => v.lang.toLowerCase().startsWith("vi")));
    check();
    synth.addEventListener?.("voiceschanged", check);
    return () => synth.removeEventListener?.("voiceschanged", check);
  }, []);

  function speak() {
    const synth = window.speechSynthesis;
    if (!synth || !card) return;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(`${card.title}. ${card.text}`);
    u.lang = "vi-VN";
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith("vi"));
    if (voice) u.voice = voice;
    u.onend = () => setSpeaking(false);
    synth.cancel();
    synth.speak(u);
    setSpeaking(true);
  }

  function onPointerDown(e: PointerEvent) {
    startX.current = e.clientX;
  }
  function onPointerUp(e: PointerEvent) {
    if (startX.current === null) return;
    const dx = e.clientX - startX.current;
    startX.current = null;
    if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
  }

  const soft = card ? MOOD_BY_KEY[card.mood].soft : "#e9f7f2";

  return (
    <div className="qr-overlay" onClick={onClose}>
      <div
        className="qr-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={`Đọc nhanh: ${title}`}
        onClick={(e) => e.stopPropagation()}
        style={{ ["--qr-soft" as string]: soft }}
      >
        <div className="qr-progress" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={i <= index ? "on" : undefined} />
          ))}
        </div>
        <div className="qr-top">
          <span className="qr-label">
            <Zap size={15} aria-hidden="true" /> Đọc nhanh · {index + 1}/{total}
          </span>
          <button ref={closeRef} type="button" className="qr-icon" onClick={onClose} aria-label="Đóng">
            <X size={20} />
          </button>
        </div>

        <div className="qr-body" onPointerDown={onPointerDown} onPointerUp={onPointerUp} aria-live="polite">
          {card ? (
            <div className="qr-card" key={index}>
              <span className="qr-mochi" aria-hidden="true">
                <ComicActor actor={{ who: "mochi", mood: card.mood, at: "center" }} size={130} />
              </span>
              <h2>{card.title}</h2>
              <p>{card.text}</p>
              {canSpeak && (
                <button type="button" className="qr-speak" onClick={speak}>
                  {speaking ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
                  {speaking ? "Dừng đọc" : "Nghe"}
                </button>
              )}
            </div>
          ) : (
            <div className="qr-card qr-final" key="final">
              <span className="qr-mochi" aria-hidden="true">
                <ComicActor actor={{ who: "mochi", mood: "vui-ve", at: "center" }} size={130} />
              </span>
              <h2>Muốn đọc kỹ hơn?</h2>
              <p className="qr-source-title">{title}</p>
              <div className="qr-final-actions">
                <a className="btn btn-primary" href={link} target="_blank" rel="noopener noreferrer">
                  Đọc bài gốc tại {NEWS_SOURCE.shortName} <ExternalLink size={16} aria-hidden="true" />
                </a>
                {/* Mở khung chat thì đóng thẻ Đọc nhanh để hai cửa sổ không chồng lên nhau. */}
                <span className="qr-chat" onClick={onClose}>
                  <OpenChatButton className="btn btn-soft" message={`Mình vừa đọc nhanh bài "${title}". Mình muốn hỏi thêm về chuyện này.`}>
                    <MessageCircleHeart size={18} aria-hidden="true" /> Hỏi thêm Bạn Đồng Hành
                  </OpenChatButton>
                </span>
                <button type="button" className="link-button" onClick={() => go(0)}>
                  <RotateCcw size={15} aria-hidden="true" /> Đọc lại
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="qr-nav">
          <button type="button" className="qr-icon" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Thẻ trước">
            <ArrowLeft size={20} />
          </button>
          <p className="qr-credit">AI viết nháp, chuyên viên tâm lý đã duyệt · Nguồn: {NEWS_SOURCE.shortName}</p>
          <button
            type="button"
            className="qr-icon qr-next"
            onClick={() => go(index + 1)}
            disabled={index === total - 1}
            aria-label="Thẻ tiếp theo"
          >
            <ArrowRight size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
