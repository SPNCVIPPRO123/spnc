"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { LogoMark } from "@/components/Logo";
import {
  BUBBLE_KEY,
  DRAG_START,
  bubbleXY,
  clampBubbleDrag,
  load,
  readSpot,
  save,
  snapBubble,
  type BubbleSpot,
  type Side,
  type XY,
} from "@/lib/chatPosition";

// bong bóng chat tròn khi thu nhỏ, nắm kéo đi đâu cũng được, thả ra tự bám mép (như Messenger)
// bấm (ko kéo) thì mở khung chat
export default function ChatBubble({
  onOpen,
  onSide,
  unread,
  hint,
}: {
  onOpen: () => void;
  onSide: (side: Side) => void;
  unread: number;
  hint: string | null;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [spot, setSpot] = useState<BubbleSpot | null>(null); // null = góc phải dưới (CSS)
  const [view, setView] = useState<{ w: number; h: number; size: number } | null>(null);
  const [drag, setDrag] = useState<XY | null>(null);
  const start = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  // điện thoại: vừa kéo xong chạm liền thì trình duyệt hay nuốt mất cú bấm -> tự mở nếu ko thấy click
  const tapTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const saved = readSpot(load(BUBBLE_KEY));
    if (saved) setSpot(saved);
    const measure = () =>
      setView({ w: window.innerWidth, h: window.innerHeight, size: ref.current?.offsetWidth || 60 });
    measure();
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.clearTimeout(tapTimer.current);
    };
  }, []);

  function moveTo(e: PointerEvent): XY | null {
    const s = start.current;
    if (!s) return null;
    const size = ref.current?.offsetWidth || 60;
    return clampBubbleDrag(s.x + e.clientX - s.px, s.y + e.clientY - s.py, size, window.innerWidth, window.innerHeight);
  }

  function onPointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0) return;
    dragged.current = false;
    const r = e.currentTarget.getBoundingClientRect();
    start.current = { px: e.clientX, py: e.clientY, x: r.left, y: r.top, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLButtonElement>) {
    const s = start.current;
    if (!s) return;
    if (!s.moved && Math.hypot(e.clientX - s.px, e.clientY - s.py) < DRAG_START) return;
    s.moved = true;
    setDrag(moveTo(e));
  }

  function onPointerUp(e: PointerEvent<HTMLButtonElement>) {
    const at = moveTo(e);
    const moved = start.current?.moved;
    start.current = null;
    setDrag(null);
    if (!moved || !at) {
      // chỉ bấm -> onClick mở chat, phòng khi click bị nuốt thì tự mở sau chút
      if (e.pointerType === "touch") tapTimer.current = window.setTimeout(onOpen, 400);
      return;
    }
    dragged.current = true;
    const size = ref.current?.offsetWidth || 60;
    const next = snapBubble(at.x, at.y, size, window.innerWidth, window.innerHeight);
    setSpot(next);
    save(BUBBLE_KEY, next);
    onSide(next.side);
  }

  function onPointerCancel() {
    start.current = null;
    setDrag(null);
  }

  let style: CSSProperties | undefined;
  if (drag) style = { left: drag.x, top: drag.y, right: "auto", bottom: "auto" };
  else if (spot && view) {
    const p = bubbleXY(spot, view.size, view.w, view.h);
    style = { left: p.x, top: p.y, right: "auto", bottom: "auto" };
  }
  const side = spot?.side ?? "right";
  const label = `Mở khung trò chuyện${unread ? `, có ${unread} tin nhắn mới` : ""}`;

  return (
    <button
      ref={ref}
      type="button"
      className={`chat-head side-${side} ${drag ? "is-dragging" : ""}`}
      style={style}
      aria-label={label}
      title="Bấm để trò chuyện, nắm kéo để di chuyển"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClick={() => {
        window.clearTimeout(tapTimer.current);
        if (dragged.current) {
          dragged.current = false;
          return;
        }
        onOpen();
      }}
    >
      <span className="chat-head-face" aria-hidden="true">
        <LogoMark size={40} />
      </span>
      <span className="online-dot" aria-hidden="true" />
      {unread > 0 && (
        <span className="chat-head-badge" aria-hidden="true">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
      {hint && (
        <span className="chat-head-hint" aria-hidden="true">
          {hint}
        </span>
      )}
    </button>
  );
}
