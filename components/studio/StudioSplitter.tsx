"use client";

import { GripVertical } from "lucide-react";
import { useRef, type KeyboardEvent, type PointerEvent } from "react";

// thanh kéo giữa 2 cột của xưởng Mochi: nắm kéo trái/phải để đổi độ rộng
// bấm đúp = về độ rộng mặc định, dùng phím mũi tên cũng được
export default function StudioSplitter({
  label,
  value,
  limits,
  side,
  onChange,
  onReset,
  className,
}: {
  label: string;
  value: number;
  // giới hạn tính lúc bắt đầu kéo (tùy màn hình đang rộng bao nhiêu)
  limits: () => { min: number; max: number };
  // cột được đổi nằm bên trái thanh (kéo phải = to ra) hay bên phải (kéo phải = nhỏ lại)
  side: "left" | "right";
  onChange: (px: number) => void;
  onReset: () => void;
  className?: string;
}) {
  const drag = useRef<{ x: number; start: number; min: number; max: number } | null>(null);
  const clamp = (v: number, min: number, max: number) => Math.round(Math.min(Math.max(v, min), Math.max(min, max)));
  const dir = side === "left" ? 1 : -1;

  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, start: value, ...limits() };
    document.body.classList.add("is-col-resizing");
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    onChange(clamp(d.start + dir * (e.clientX - d.x), d.min, d.max));
  }
  function up() {
    drag.current = null;
    document.body.classList.remove("is-col-resizing");
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.shiftKey ? 64 : 16;
    const delta = e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0;
    if (e.key === "Home" || e.key === "Enter") {
      e.preventDefault();
      onReset();
    } else if (delta) {
      e.preventDefault();
      const { min, max } = limits();
      onChange(clamp(value + dir * delta, min, max));
    }
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={value}
      tabIndex={0}
      title={`${label}: nắm kéo sang trái/phải để đổi độ rộng · bấm đúp để về mặc định`}
      className={`studio-split ${className ?? ""}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onDoubleClick={onReset}
      onKeyDown={key}
    >
      <span className="studio-split-grip" aria-hidden="true">
        <GripVertical size={14} />
      </span>
    </div>
  );
}
