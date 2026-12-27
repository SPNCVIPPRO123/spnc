"use client";

import Link from "next/link";
import { FormEvent, KeyboardEvent, ReactNode, useEffect, useRef, useState } from "react";
import { Lock, MessageCircleHeart, Phone, RotateCcw, Send, X } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { linkParts, splitBubbles, typingDelay } from "@/lib/chatBubbles";
import { detectCrisis } from "@/lib/safety";
import { siteConfig } from "@/lib/siteConfig";

type Message = { role: "user" | "assistant"; content: string };

const OPEN_CHAT_EVENT = "open-chat";

const WELCOME: Message = {
  role: "assistant",
  // mỗi dòng hiện thành 1 tin nhắn riêng
  content: `Chào bạn 👋 Mình là ${siteConfig.botName}, một bạn AI ở góc tâm lý học đường.\nHôm nay của bạn thế nào? Có gì muốn kể thì cứ kể, mình nghe nè.`,
};

const SUGGESTIONS = [
  "Tâm lý học đường là gì?",
  "Dạo này mình áp lực chuyện học quá",
  "Mình có thể gặp chuyên viên tâm lý ẩn danh không?",
  "Mình hay bị bạn bè trêu chọc",
];

// nút mở khung chat, trang nào cũng dùng được
// truyền `message` thì mở chat và tự gửi luôn tin đó
export function OpenChatButton({
  children,
  className,
  message,
}: {
  children: ReactNode;
  className?: string;
  message?: string;
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT, { detail: { message } }))}
    >
      {children}
    </button>
  );
}

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showCrisis, setShowCrisis] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  // tin AI đang trả lời: hiện từng tin nhắn ngắn một, giữa các tin có dấu "đang gõ"
  const [revealAt, setRevealAt] = useState(-1); // vị trí tin đó trong messages
  const [shown, setShown] = useState(0); // đã hiện bao nhiêu tin nhắn ngắn
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      setOpen(true);
      const message = (e as CustomEvent<{ message?: string }>).detail?.message;
      if (message) setPending(message);
    };
    window.addEventListener(OPEN_CHAT_EVENT, handler);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, handler);
  }, []);

  // gửi tin truyền từ nút bên ngoài (chọn tâm trạng, chủ đề...)
  useEffect(() => {
    if (pending && !loading) {
      setPending(null);
      send(pending);
    }
  }, [pending, loading]);

  const revealing = revealAt >= 0 && revealAt < messages.length ? messages[revealAt] : null;
  const revealParts = revealing ? splitBubbles(revealing.content, !(loading && revealAt === messages.length - 1)) : null;

  // hiện tin nhắn kế tiếp sau một nhịp "đang gõ"
  const nextBubble = revealParts && shown < revealParts.ready.length ? revealParts.ready[shown] : null;
  useEffect(() => {
    if (nextBubble === null) return;
    const t = setTimeout(() => setShown((n) => n + 1), typingDelay(nextBubble, shown === 0));
    return () => clearTimeout(t);
  }, [nextBubble, shown, revealAt]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, shown, open, showCrisis]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || loading) return;

    if (detectCrisis(content)) setShowCrisis(true);

    const history: Message[] = [...messages, { role: "user", content }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setRevealAt(history.length);
    setShown(0);
    setInput("");
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const appendToReply = (chunk: string) =>
      setMessages((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        next[next.length - 1] = { ...last, content: last.content + chunk };
        return next;
      });

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // lời chào chỉ hiện trên giao diện, ko gửi cho AI
        body: JSON.stringify({ messages: history.slice(1) }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        appendToReply((await res.text()) || "Mình đang gặp chút trục trặc, bạn thử lại nhé.");
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        appendToReply(decoder.decode(value, { stream: true }));
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        appendToReply("\nMất kết nối mạng, bạn kiểm tra lại rồi thử lại nhé.");
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    send(input);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send(input);
    }
  }

  function reset() {
    abortRef.current?.abort();
    setMessages([WELCOME]);
    setRevealAt(-1);
    setShown(0);
    setShowCrisis(false);
  }

  if (!open) {
    return (
      <button type="button" className="chat-launcher" onClick={() => setOpen(true)} aria-label="Mở khung trò chuyện">
        <span className="chat-launcher-icon">
          <MessageCircleHeart size={24} aria-hidden="true" />
        </span>
        <span className="chat-launcher-text">
          <strong>Cần người lắng nghe?</strong>
          <small>Trò chuyện với {siteConfig.botName}</small>
        </span>
      </button>
    );
  }

  return (
    <section className="chat-panel" aria-label={`Trò chuyện với ${siteConfig.botName}`}>
      <header className="chat-header">
        <div className="chat-avatar">
          <LogoMark size={40} />
          <span className="online-dot" aria-hidden="true" />
        </div>
        <div className="chat-title">
          <strong>{siteConfig.botName}</strong>
          <small>Trợ lý AI · luôn sẵn sàng lắng nghe</small>
        </div>
        <button type="button" className="icon-btn" onClick={reset} title="Bắt đầu cuộc trò chuyện mới" aria-label="Làm mới">
          <RotateCcw size={18} />
        </button>
        <button type="button" className="icon-btn" onClick={() => setOpen(false)} title="Thu nhỏ" aria-label="Đóng">
          <X size={20} />
        </button>
      </header>

      <div className="chat-privacy">
        <Lock size={13} aria-hidden="true" /> Đừng ghi họ tên, lớp hay thông tin cá nhân
      </div>

      <div className="chat-messages" ref={listRef} aria-live="polite">
        {showCrisis && (
          <div className="crisis-card" role="alert">
            <strong>Bạn không đơn độc 💛</strong>
            <p>Nếu bạn đang gặp nguy hiểm hoặc có ý định làm hại bản thân, hãy gọi ngay:</p>
            <div className="crisis-numbers">
              {siteConfig.hotlines.map((h) => (
                <a key={h.number} href={`tel:${h.number}`} title={h.label}>
                  <Phone size={14} aria-hidden="true" /> {h.number}
                </a>
              ))}
            </div>
            <p>
              Hoặc nói ngay với thầy cô, bố mẹ, hay <a href={siteConfig.counselingPath}>chuyên viên tâm lý của trường</a>.
            </p>
          </div>
        )}

        {messages.map((m, i) => {
          if (m.role === "user")
            return (
              <div key={i} className="chat-row user">
                <div className="chat-bubble user">{m.content}</div>
              </div>
            );
          // AI: mỗi dòng 1 tin nhắn ngắn, tin đang trả lời thì hiện dần từng tin
          const live = i === revealAt && revealParts;
          const parts = live ? revealParts.ready.slice(0, shown) : splitBubbles(m.content, true).ready;
          const typing = live ? shown < revealParts.ready.length || revealParts.typing : false;
          if (!parts.length && !typing) return null;
          return (
            <div key={i} className="chat-row assistant">
              <span className="chat-row-avatar" aria-hidden="true">
                <LogoMark size={28} />
              </span>
              <div className="chat-stack">
                {parts.map((t, j) => (
                  <div key={j} className={`chat-bubble assistant ${live ? "is-new" : ""}`}>
                    <BubbleText text={t} />
                  </div>
                ))}
                {typing && (
                  <div className="chat-bubble assistant">
                    <span className="typing" aria-label="Đang trả lời">
                      <span />
                      <span />
                      <span />
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {messages.length === 1 && (
          <div className="chat-suggestions">
            <span>Gợi ý cho bạn:</span>
            {SUGGESTIONS.map((s) => (
              <button type="button" key={s} onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      <form className="chat-input" onSubmit={onSubmit}>
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Nhập điều bạn muốn chia sẻ…"
          rows={1}
          maxLength={2000}
          aria-label="Tin nhắn"
        />
        <button type="submit" disabled={loading || !input.trim()} aria-label="Gửi">
          <Send size={18} />
        </button>
      </form>
      <p className="chat-disclaimer">
        {siteConfig.botName} là AI, chỉ hỗ trợ ban đầu và không thay thế chuyên viên tâm lý.
      </p>
    </section>
  );
}

// chữ trong 1 tin nhắn, đường dẫn trong web (/tham-van…) thành nút bấm
// dùng Link để ko tải lại trang, khung chat vẫn giữ cuộc trò chuyện
function BubbleText({ text }: { text: string }) {
  return (
    <>
      {linkParts(text).map((p, k) =>
        "href" in p ? (
          <Link key={k} href={p.href} className="chat-link">
            {p.label}
          </Link>
        ) : (
          <span key={k}>{p.text}</span>
        ),
      )}
    </>
  );
}
