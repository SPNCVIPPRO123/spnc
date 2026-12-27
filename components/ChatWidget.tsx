"use client";

import Link from "next/link";
import { FormEvent, KeyboardEvent, ReactNode, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Lock, Minus, Phone, RotateCcw, Send } from "lucide-react";
import ChatBubble from "@/components/ChatBubble";
import { LogoMark } from "@/components/Logo";
import { linkParts, splitBubbles, typingDelay } from "@/lib/chatBubbles";
import { BUBBLE_KEY, PANEL_KEY, clampPanel, load, readSpot, readXY, save, type Side, type XY } from "@/lib/chatPosition";
import { detectCrisis } from "@/lib/safety";
import { siteConfig } from "@/lib/siteConfig";

type Message = { role: "user" | "assistant"; content: string };

const OPEN_CHAT_EVENT = "open-chat";
const SEEN_KEY = "chat-seen"; // đã mở chat lần nào chưa (chưa thì bong bóng hiện lời mời)
const PANEL_W = 400; // khớp với .chat-panel trong globals.css
const WIDE = 640; // rộng hơn mới kéo được khung chat, điện thoại thì khung chat full màn hình

const WELCOME: Message = {
  role: "assistant",
  // mỗi dòng hiện thành 1 tin nhắn riêng
  content: `Hellu bạn 👋 Mình là ${siteConfig.botName}, một bạn AI ở góc tâm lý học đường nè.\nHôm nay của bạn thế nào, vui hay hơi tụt mood xíu? Kể mình nghe nha ✨`,
};

const SUGGESTIONS = [
  "Tâm lý học đường là gì dị?",
  "Dạo này áp lực chuyện học quá trời 😮‍💨",
  "Gặp chuyên viên tâm lý ẩn danh được hông?",
  "Mình hay bị bạn bè trêu chọc 😞",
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
  // bong bóng + kéo thả
  const [side, setSide] = useState<Side>("right"); // bong bóng đang bám mép nào, khung chat mở cùng phía
  const [unread, setUnread] = useState(0);
  const [invite, setInvite] = useState(false);
  const [preview, setPreview] = useState(false); // dòng xem trước tin mới cạnh bong bóng
  const [panelPos, setPanelPos] = useState<XY | null>(null);
  const [view, setView] = useState<{ w: number; h: number } | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const panelDrag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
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

  // đọc vị trí đã lưu, theo dõi cỡ màn hình
  useEffect(() => {
    setSide(readSpot(load(BUBBLE_KEY))?.side ?? "right");
    setPanelPos(readXY(load(PANEL_KEY)));
    const measure = () => setView({ w: window.innerWidth, h: window.innerHeight });
    measure();
    window.addEventListener("resize", measure);
    // chưa mở chat lần nào: bong bóng hiện lời mời một lúc rồi ẩn
    // em chạm, cuộn hay gõ phím là ẩn liền cho khỏi che chỗ đang làm
    if (!load(SEEN_KEY)) {
      setInvite(true);
      const hide = () => setInvite(false);
      const t = setTimeout(hide, 8000);
      const events = ["pointerdown", "keydown", "scroll"] as const;
      for (const ev of events) window.addEventListener(ev, hide, { once: true, passive: true });
      return () => {
        clearTimeout(t);
        for (const ev of events) window.removeEventListener(ev, hide);
        window.removeEventListener("resize", measure);
      };
    }
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    if (!open) return;
    setUnread(0);
    setInvite(false);
    setPreview(false);
    save(SEEN_KEY, 1);
  }, [open]);

  // đang thu nhỏ mà AI trả lời xong -> bong bóng hiện số tin mới
  const wasLoading = useRef(false);
  useEffect(() => {
    if (wasLoading.current && !loading && !open) {
      const last = messages[messages.length - 1];
      if (last?.role === "assistant") {
        setUnread(splitBubbles(last.content, true).ready.length);
        setPreview(true);
      }
    }
    wasLoading.current = loading;
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // dòng xem trước tự ẩn sau chút hoặc khi em chạm/cuộn/gõ (số tin mới vẫn giữ trên bong bóng)
  useEffect(() => {
    if (!preview) return;
    const hide = () => setPreview(false);
    const t = setTimeout(hide, 7000);
    const events = ["pointerdown", "keydown", "scroll"] as const;
    for (const ev of events) window.addEventListener(ev, hide, { once: true, passive: true });
    return () => {
      clearTimeout(t);
      for (const ev of events) window.removeEventListener(ev, hide);
    };
  }, [preview]);

  // nắm thanh tiêu đề để kéo khung chat (máy tính)
  function panelHeight(vh: number) {
    return panelRef.current?.offsetHeight || Math.min(660, vh - 48);
  }
  function onHeaderDown(e: PointerEvent<HTMLElement>) {
    if (e.button !== 0 || window.innerWidth <= WIDE || (e.target as HTMLElement).closest("button")) return;
    const r = panelRef.current?.getBoundingClientRect();
    if (!r) return;
    panelDrag.current = { px: e.clientX, py: e.clientY, x: r.left, y: r.top };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onHeaderMove(e: PointerEvent<HTMLElement>) {
    const d = panelDrag.current;
    if (!d) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setPanelPos(clampPanel(d.x + e.clientX - d.px, d.y + e.clientY - d.py, PANEL_W, panelHeight(vh), vw, vh));
  }
  function onHeaderUp(e: PointerEvent<HTMLElement>) {
    const d = panelDrag.current;
    if (!d) return;
    panelDrag.current = null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pos = clampPanel(d.x + e.clientX - d.px, d.y + e.clientY - d.py, PANEL_W, panelHeight(vh), vw, vh);
    setPanelPos(pos);
    save(PANEL_KEY, pos);
  }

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

  function minimize() {
    setOpen(false);
  }

  function reset() {
    abortRef.current?.abort();
    setMessages([WELCOME]);
    setRevealAt(-1);
    setShown(0);
    setShowCrisis(false);
  }

  if (!open) {
    const last = messages[messages.length - 1];
    const first = preview && unread && last ? splitBubbles(last.content, true).ready[0] : null;
    const hint = first
      ? first.length > 70
        ? `${first.slice(0, 68)}…`
        : first
      : invite
        ? "Cần người lắng nghe? Bấm vào mình nè 💬"
        : null;
    return <ChatBubble onOpen={() => setOpen(true)} onSide={setSide} unread={unread} hint={hint} />;
  }

  // khung chat đã kéo đi chỗ khác (chỉ trên màn hình rộng), luôn giữ gọn trong màn hình
  let panelStyle: CSSProperties | undefined;
  if (panelPos && view && view.w > WIDE) {
    const p = clampPanel(panelPos.x, panelPos.y, PANEL_W, Math.min(660, view.h - 48), view.w, view.h);
    panelStyle = { left: p.x, top: p.y, right: "auto", bottom: "auto" };
  }

  return (
    <section
      ref={panelRef}
      className={`chat-panel ${side === "left" ? "is-left" : ""} ${panelStyle ? "is-moved" : ""}`}
      style={panelStyle}
      aria-label={`Trò chuyện với ${siteConfig.botName}`}
      onKeyDown={(e) => {
        if (e.key === "Escape") minimize();
      }}
    >
      <header
        className="chat-header"
        title="Nắm kéo để di chuyển khung chat"
        onPointerDown={onHeaderDown}
        onPointerMove={onHeaderMove}
        onPointerUp={onHeaderUp}
        onPointerCancel={() => (panelDrag.current = null)}
      >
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
        <button type="button" className="icon-btn" onClick={minimize} title="Thu nhỏ thành bong bóng" aria-label="Thu nhỏ">
          <Minus size={20} />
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
