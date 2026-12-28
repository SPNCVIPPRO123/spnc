"use client";

import { memo, useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Flag, GitFork, Plus, X } from "lucide-react";
import ComicPanel from "@/components/comic/ComicPanel";
import type { CastMember, Frame, Panel } from "@/lib/comics";
import { LIMITS, MAP, type MapHandle, type MapLayout } from "@/lib/comicStudio";

// sơ đồ truyện: mỗi khung 1 ô, mũi tên = đọc xong khung này thì sang khung nào
// - kéo khung để đổi chỗ
// - kéo chấm ở mép phải khung (chấm đọc tiếp, số lựa chọn, dấu +) thả vào khung khác để nối; thả ra chỗ trống = tạo khung mới
// - bấm vào mũi tên để bỏ mũi tên đó
// mũi tên đứt màu cam = quay lại khung đã đọc (cho học sinh chọn lại)

const { CW, TH, CH, GX, GY, SNAP } = MAP;
const snap = (v: number) => Math.max(0, Math.round(v / SNAP) * SNAP);
const ADD_Y = TH + 13; // dấu + nằm ở dòng chữ dưới hình

type Pt = { x: number; y: number };
type Gesture =
  | { type: "move"; id: string; sx: number; sy: number; ox: number; oy: number; moved: boolean }
  | { type: "wire"; from: string; handle: MapHandle; sx: number; sy: number; moved: boolean };

const handleKey = (from: string, h: MapHandle) => `${from}>${h.kind === "choice" ? h.index : -1}`;

// chỗ mũi tên đi ra (so với góc trên trái của khung)
function portY(f: Frame, h: MapHandle) {
  if (h.kind === "choice") return (TH * (h.index + 1)) / ((f.choices?.length ?? 1) + 1);
  if (h.kind === "add") return f.go === "end" ? TH / 2 : ADD_Y;
  return TH / 2;
}

// đường mũi tên: khung tới nằm bên phải thì cong chữ S, nằm bên trái/ngay dưới thì vòng dưới đáy
function edgeGeom(a: Pt, b: Pt, y1off: number, lane: number) {
  const x1 = a.x + CW;
  const y1 = a.y + y1off;
  const x2 = b.x - 2;
  const y2 = b.y + TH / 2;
  if (x2 - x1 >= 24) {
    const c = Math.min(Math.max((x2 - x1) / 2, 26), 90);
    return { d: `M${x1} ${y1} C${x1 + c} ${y1}, ${x2 - c} ${y2}, ${x2} ${y2}`, mid: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 } };
  }
  // vòng xuống dưới đáy 2 khung rồi đi lên đáy khung tới (khung tới nằm hẳn phía trên thì đi đường giữa 2 khung)
  const gap = a.y - (b.y + CH);
  const yb = gap > 24 ? b.y + CH + Math.min(14 + lane * 5, gap - 8) : Math.max(a.y, b.y) + CH + 14 + lane * 5;
  const xb = b.x + CW / 2 + 12 - lane * 6;
  const yt = b.y + CH + 2;
  return {
    d: `M${x1} ${y1} C${x1 + 40} ${y1}, ${x1 + 40} ${yb}, ${x1 + 6} ${yb} L${xb + 14} ${yb} C${xb} ${yb}, ${xb} ${yb}, ${xb} ${yt}`,
    mid: { x: (x1 + 6 + xb + 14) / 2, y: yb },
  };
}

const Thumb = memo(function Thumb({ panel, cast }: { panel: Panel; cast: CastMember[] }) {
  return (
    <span className="map-thumb" style={{ height: TH }}>
      <ComicPanel panel={panel} cast={cast} />
    </span>
  );
});

type NodeProps = {
  frame: Frame;
  num: number;
  orphan: boolean;
  x: number;
  y: number;
  selected: boolean;
  isStart: boolean;
  issues?: string[];
  cast: CastMember[];
  moving: boolean;
  dropping: boolean;
  backs: string; // các mũi tên quay lại của khung này, vd "-1" hoặc "0,2" (chuỗi để memo so sánh được)
  onCardDown: (e: ReactPointerEvent, id: string) => void;
  onCardClick: (id: string) => void;
  onPortDown: (e: ReactPointerEvent, from: string, h: MapHandle) => void;
};

const MapNode = memo(function MapNode({ frame: f, num, orphan, x, y, selected, isStart, issues, cast, moving, dropping, backs, onCardDown, onCardClick, onPortDown }: NodeProps) {
  const title = [
    `Khung ${num}${f.panel.caption ? ` · ${f.panel.caption}` : ""}`,
    isStart ? "khung mở đầu" : "",
    orphan ? "chưa nối vào truyện" : "",
    ...(issues ?? []),
    "bấm để sửa, kéo để đổi chỗ",
  ]
    .filter(Boolean)
    .join(" · ");
  const back = new Set(backs.split(",").filter(Boolean).map(Number));
  const choices = f.go === "choice" ? (f.choices ?? []) : [];
  // dấu +: khung hết truyện -> nối tiếp; đọc tiếp -> thêm mũi tên thành 2 lựa chọn; lựa chọn -> thêm 1 lựa chọn
  const showAdd = f.go === "end" || (f.go === "next" && !!f.next) || (f.go === "choice" && (choices.length < LIMITS.options || choices.some((c) => !c.to)));
  const addTitle =
    f.go === "end"
      ? "Kéo sang khung khác để đọc tiếp (thả ra chỗ trống = tạo khung mới)"
      : f.go === "next"
        ? "Kéo thêm 1 mũi tên: khung này sẽ thành 2 lựa chọn"
        : "Kéo để thêm 1 lựa chọn";
  const port = (h: MapHandle) => (e: ReactPointerEvent) => onPortDown(e, f.id, h);

  return (
    <div className={`map-node ${selected ? "is-selected" : ""} ${moving ? "is-moving" : ""}`} style={{ left: x, top: y, width: CW, height: CH }}>
      <button
        type="button"
        className={`map-card ${selected ? "is-selected" : ""} ${orphan ? "is-orphan" : ""} ${issues?.length ? "has-issue" : ""} ${dropping ? "is-drop" : ""}`}
        onPointerDown={(e) => onCardDown(e, f.id)}
        onClick={() => onCardClick(f.id)}
        aria-pressed={selected}
        title={title}
        data-frame={f.id}
      >
        <Thumb panel={f.panel} cast={cast} />
        {isStart && <span className="map-flag is-start">Mở đầu</span>}
        {orphan && <span className="map-flag is-orphan">Chưa nối</span>}
        {!!issues?.length && (
          <span className="map-issue" aria-label="Khung này còn thiếu">
            !
          </span>
        )}
        <span className="map-label">
          <span className="map-num">{num}</span>
          {f.go === "choice" && <GitFork size={13} aria-hidden="true" />}
          {f.go === "end" && <Flag size={13} aria-hidden="true" />}
          <span>{f.go === "end" ? "Hết truyện" : f.go === "choice" ? `${choices.length} lựa chọn` : f.panel.caption || `Khung ${num}`}</span>
        </span>
      </button>

      {f.go === "next" && (
        <span
          className={`map-port ${f.next ? "" : "is-open"} ${back.has(-1) ? "is-back" : ""}`}
          style={{ top: TH / 2 }}
          onPointerDown={port({ kind: "next" })}
          title={f.next ? "Kéo sang khung khác để đổi chỗ đọc tiếp" : "Chưa nối: kéo sang khung sẽ đọc tiếp"}
          aria-hidden="true"
          data-port="next"
        />
      )}
      {choices.map((c, i) => (
        <span
          key={i}
          className={`map-port is-choice ${c.to ? "" : "is-open"} ${back.has(i) ? "is-back" : ""}`}
          style={{ top: portY(f, { kind: "choice", index: i }) }}
          onPointerDown={port({ kind: "choice", index: i })}
          title={`Lựa chọn ${i + 1}${c.label ? ` “${c.label}”` : ""}: kéo sang khung học sinh sẽ đọc khi chọn`}
          aria-hidden="true"
          data-port={`choice-${i}`}
        >
          {i + 1}
        </span>
      ))}
      {showAdd && (
        <span
          className={`map-port is-add ${f.go === "end" ? "" : "is-more"}`}
          style={{ top: portY(f, { kind: "add" }) }}
          onPointerDown={port({ kind: "add" })}
          title={addTitle}
          aria-hidden="true"
          data-port="add"
        >
          <Plus size={12} strokeWidth={3} />
        </span>
      )}
    </div>
  );
});

export default function StoryMap({
  frames,
  layout,
  start,
  selected,
  issues,
  cast,
  canAdd,
  onSelect,
  onMove,
  onLink,
  onUnlink,
}: {
  frames: Frame[];
  layout: MapLayout;
  start: string;
  selected: string;
  issues: Map<string, string[]>;
  cast: CastMember[];
  canAdd: boolean;
  onSelect: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onLink: (from: string, h: MapHandle, to: string | null, at?: Pt) => void;
  onUnlink: (from: string, h: MapHandle) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const skipClick = useRef(false);
  const stopRef = useRef<() => void>(() => {});
  const [drag, setDrag] = useState<(Pt & { id: string }) | null>(null);
  const [wire, setWire] = useState<{ from: string; handle: MapHandle; at: Pt; over: string | null } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  // bản mới nhất cho các hàm kéo (chúng gắn vào window nên ko đọc props trực tiếp)
  const latest = useRef({ layout, canAdd, onSelect, onMove, onLink });
  useEffect(() => {
    latest.current = { layout, canAdd, onSelect, onMove, onLink };
  });

  const begin = useCallback((g: Gesture) => {
    const point = (e: { clientX: number; clientY: number }): Pt => {
      const r = innerRef.current!.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const cardAt = (p: Pt, except: string) => {
      for (const c of latest.current.layout.cells.values()) {
        if (c.id !== except && p.x >= c.x && p.x <= c.x + CW && p.y >= c.y && p.y <= c.y + CH) return c.id;
      }
      return null;
    };
    const onSource = (p: Pt, id: string) => {
      const c = latest.current.layout.cells.get(id);
      return !!c && p.x >= c.x && p.x <= c.x + CW + 10 && p.y >= c.y && p.y <= c.y + CH;
    };
    // kéo gần mép thì sơ đồ tự cuộn theo
    const autoScroll = (e: PointerEvent) => {
      const box = boxRef.current;
      if (!box) return;
      const r = box.getBoundingClientRect();
      const E = 36;
      if (e.clientX > r.right - E) box.scrollLeft += 14;
      else if (e.clientX < r.left + E) box.scrollLeft -= 14;
      if (e.clientY > r.bottom - E) box.scrollTop += 14;
      else if (e.clientY < r.top + E) box.scrollTop -= 14;
    };

    function move(e: PointerEvent) {
      const d = gesture.current;
      if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
      d.moved = true;
      e.preventDefault();
      autoScroll(e);
      const p = point(e);
      if (d.type === "move") setDrag({ id: d.id, x: Math.max(0, p.x - d.ox), y: Math.max(0, p.y - d.oy) });
      else setWire({ from: d.from, handle: d.handle, at: p, over: cardAt(p, d.from) });
    }
    function up(e: PointerEvent) {
      const d = gesture.current;
      stop();
      if (!d) return;
      const { canAdd: can, onSelect: select, onMove: moveTo, onLink: link } = latest.current;
      const p = point(e);
      if (d.type === "move") {
        if (!d.moved) return;
        moveTo(d.id, snap(p.x - d.ox), snap(p.y - d.oy));
        skipClick.current = true;
        setTimeout(() => (skipClick.current = false), 0);
        return;
      }
      if (!d.moved) return select(d.from);
      const over = cardAt(p, d.from);
      if (over) link(d.from, d.handle, over);
      else if (!onSource(p, d.from) && can) link(d.from, d.handle, null, { x: snap(p.x - 12), y: snap(p.y - TH / 2) });
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") stop();
    }
    function stop() {
      gesture.current = null;
      setDrag(null);
      setWire(null);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("keydown", key);
    }

    stopRef.current();
    gesture.current = g;
    stopRef.current = stop;
    setPicked(null);
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("keydown", key);
  }, []);
  useEffect(() => () => stopRef.current(), []);

  const onCardDown = useCallback(
    (e: ReactPointerEvent, id: string) => {
      if (e.button !== 0 || gesture.current || !innerRef.current) return;
      const c = latest.current.layout.cells.get(id);
      if (!c) return;
      const r = innerRef.current.getBoundingClientRect();
      begin({ type: "move", id, sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left - c.x, oy: e.clientY - r.top - c.y, moved: false });
    },
    [begin],
  );
  const onCardClick = useCallback((id: string) => {
    if (!skipClick.current) latest.current.onSelect(id);
  }, []);
  const onPortDown = useCallback(
    (e: ReactPointerEvent, from: string, handle: MapHandle) => {
      if (e.button !== 0 || gesture.current) return;
      e.stopPropagation();
      e.preventDefault();
      begin({ type: "wire", from, handle, sx: e.clientX, sy: e.clientY, moved: false });
    },
    [begin],
  );

  // Esc: bỏ chọn mũi tên
  useEffect(() => {
    if (!picked) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setPicked(null);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [picked]);

  const byId = new Map(frames.map((f) => [f.id, f]));
  const posOf = (id: string): Pt => {
    if (drag?.id === id) return drag;
    const c = layout.cells.get(id)!;
    return { x: c.x, y: c.y };
  };

  // mũi tên nào quay lại (để tô màu chấm ở mép khung)
  const backsOf = new Map<string, number[]>();
  for (const e of layout.edges) if (e.back) backsOf.set(e.from, [...(backsOf.get(e.from) ?? []), e.choice ?? -1]);

  const edges = layout.edges.map((e) => {
    const h: MapHandle = e.choice === undefined ? { kind: "next" } : { kind: "choice", index: e.choice };
    const geo = edgeGeom(posOf(e.from), posOf(e.to), portY(byId.get(e.from)!, h), (e.choice ?? 0) + (e.back ? 1 : 0));
    return { ...e, h, key: handleKey(e.from, h), ...geo };
  });
  const hit = edges.find((e) => e.key === picked);

  // mũi tên đang kéo + ô “khung mới” khi thả ra chỗ trống
  let ghost: { d: string; box: Pt | null } | null = null;
  if (wire) {
    const a = posOf(wire.from);
    const x1 = a.x + CW;
    const y1 = a.y + portY(byId.get(wire.from)!, wire.handle);
    const t = wire.over ? posOf(wire.over) : null;
    const x2 = t ? t.x - 2 : wire.at.x;
    const y2 = t ? t.y + TH / 2 : wire.at.y;
    const c = Math.min(Math.max(Math.abs(x2 - x1) / 2, 30), 90);
    const onSelf = wire.at.x >= a.x && wire.at.x <= a.x + CW + 10 && wire.at.y >= a.y && wire.at.y <= a.y + CH;
    ghost = {
      d: `M${x1} ${y1} C${x1 + c} ${y1}, ${x2 - c} ${y2}, ${x2} ${y2}`,
      box: !t && !onSelf && canAdd ? { x: snap(wire.at.x - 12), y: snap(wire.at.y - TH / 2) } : null,
    };
  }

  // chừa chỗ trống bên phải/bên dưới để kéo khung ra, thả khung mới
  let width = layout.width + CW + GX;
  let height = layout.height + GY;
  const far = drag ?? wire?.at;
  if (far) {
    width = Math.max(width, far.x + CW * 2);
    height = Math.max(height, far.y + CH * 2);
  }

  return (
    <div className={`story-map ${drag || wire ? "is-dragging" : ""}`} ref={boxRef} role="group" aria-label="Sơ đồ truyện">
      <div
        className="story-map-inner"
        ref={innerRef}
        style={{ width, height }}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) setPicked(null);
        }}
      >
        <svg className="story-map-lines" width={width} height={height} aria-hidden="true">
          <defs>
            <marker id="map-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" fill="#2f7d68" />
            </marker>
            <marker id="map-arrow-back" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" fill="#e2694f" />
            </marker>
          </defs>
          {edges.map((e) => (
            <g
              key={e.key}
              className={`map-edge ${e.back ? "is-back" : ""} ${e.from === selected || e.to === selected ? "is-on" : ""} ${e.key === picked ? "is-picked" : ""}`}
              data-edge={e.key}
            >
              <path d={e.d} markerEnd={`url(#${e.back ? "map-arrow-back" : "map-arrow"})`} />
              <path className="map-edge-hit" d={e.d} onClick={() => setPicked(e.key === picked ? null : e.key)}>
                <title>Bấm để bỏ mũi tên này</title>
              </path>
            </g>
          ))}
          {ghost && (
            <g className="map-edge is-ghost">
              <path d={ghost.d} markerEnd="url(#map-arrow)" />
            </g>
          )}
        </svg>
        {ghost?.box && (
          <span className="map-ghost" style={{ left: ghost.box.x, top: ghost.box.y, width: CW, height: CH }}>
            <Plus size={16} aria-hidden="true" /> Khung mới
          </span>
        )}
        {frames.map((f) => {
          const cell = layout.cells.get(f.id);
          if (!cell) return null;
          const p = posOf(f.id);
          return (
            <MapNode
              key={f.id}
              frame={f}
              num={cell.num}
              orphan={cell.orphan}
              x={p.x}
              y={p.y}
              selected={f.id === selected}
              isStart={f.id === start}
              issues={issues.get(f.id)}
              cast={cast}
              moving={drag?.id === f.id}
              dropping={wire?.over === f.id}
              backs={(backsOf.get(f.id) ?? []).join(",")}
              onCardDown={onCardDown}
              onCardClick={onCardClick}
              onPortDown={onPortDown}
            />
          );
        })}
        {hit && (
          <button
            type="button"
            className="map-edge-del"
            style={{ left: hit.mid.x, top: hit.mid.y }}
            onClick={() => {
              onUnlink(hit.from, hit.h);
              setPicked(null);
            }}
          >
            <X size={13} strokeWidth={3} aria-hidden="true" /> Bỏ mũi tên
          </button>
        )}
      </div>
    </div>
  );
}
