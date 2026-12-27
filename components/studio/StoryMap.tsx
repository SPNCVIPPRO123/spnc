"use client";

import { memo } from "react";
import { Flag, GitFork } from "lucide-react";
import ComicPanel from "@/components/comic/ComicPanel";
import type { CastMember, Frame } from "@/lib/comics";
import type { MapCell, MapEdge } from "@/lib/comicStudio";

// sơ đồ truyện: mỗi khung 1 ô, mũi tên = đọc xong khung này thì sang khung nào
// lựa chọn đầu đi thẳng cùng hàng, lựa chọn sau mở hàng mới; mũi tên đứt màu cam = quay lại khung trước (cho chọn lại)

const CW = 120; // rộng 1 ô
const TH = 90; // cao hình (4:3)
const CH = TH + 26; // cao cả ô (hình + dòng chữ)
const GX = 60; // khoảng cách ngang (chỗ vẽ mũi tên)
const GY = 32; // khoảng cách dọc
const PAD = 16;

const xy = (c: MapCell) => ({ x: PAD + c.col * (CW + GX), y: PAD + c.row * (CH + GY) });

const MapCard = memo(function MapCard({
  frame,
  cell,
  selected,
  isStart,
  issues,
  cast,
  onSelect,
}: {
  frame: Frame;
  cell: MapCell;
  selected: boolean;
  isStart: boolean;
  issues?: string[];
  cast: CastMember[];
  onSelect: (id: string) => void;
}) {
  const { x, y } = xy(cell);
  const title = [
    `Khung ${cell.num}${frame.panel.caption ? ` · ${frame.panel.caption}` : ""}`,
    isStart ? "khung mở đầu" : "",
    cell.orphan ? "chưa nối vào truyện" : "",
    ...(issues ?? []),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <button
      type="button"
      className={`map-card ${selected ? "is-selected" : ""} ${cell.orphan ? "is-orphan" : ""} ${issues?.length ? "has-issue" : ""}`}
      style={{ left: x, top: y, width: CW, height: CH }}
      onClick={() => onSelect(frame.id)}
      aria-pressed={selected}
      title={title}
      data-frame={frame.id}
    >
      <span className="map-thumb" style={{ height: TH }}>
        <ComicPanel panel={frame.panel} cast={cast} />
      </span>
      {isStart && <span className="map-flag is-start">Mở đầu</span>}
      {cell.orphan && <span className="map-flag is-orphan">Chưa nối</span>}
      {!!issues?.length && (
        <span className="map-issue" aria-label="Khung này còn thiếu">
          !
        </span>
      )}
      <span className="map-label">
        <span className="map-num">{cell.num}</span>
        {frame.go === "choice" && <GitFork size={13} aria-hidden="true" />}
        {frame.go === "end" && <Flag size={13} aria-hidden="true" />}
        <span>{frame.go === "end" ? "Hết truyện" : frame.go === "choice" ? `${frame.choices?.length ?? 0} lựa chọn` : frame.panel.caption || `Khung ${cell.num}`}</span>
      </span>
    </button>
  );
});

export default function StoryMap({
  frames,
  cells,
  edges,
  cols,
  rows,
  start,
  selected,
  issues,
  cast,
  onSelect,
}: {
  frames: Frame[];
  cells: Map<string, MapCell>;
  edges: MapEdge[];
  cols: number;
  rows: number;
  start: string;
  selected: string;
  issues: Map<string, string[]>;
  cast: CastMember[];
  onSelect: (id: string) => void;
}) {
  const width = PAD * 2 + cols * (CW + GX) - GX;
  const height = PAD * 2 + rows * (CH + GY) - GY + 14;
  const byId = new Map(frames.map((f) => [f.id, f]));

  return (
    <div className="story-map" role="group" aria-label="Sơ đồ truyện">
      <div className="story-map-inner" style={{ width, height }}>
        <svg className="story-map-lines" width={width} height={height} aria-hidden="true">
          <defs>
            <marker id="map-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" fill="#2f7d68" />
            </marker>
            <marker id="map-arrow-back" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" fill="#e2694f" />
            </marker>
          </defs>
          {edges.map((e, i) => {
            const a = cells.get(e.from)!;
            const b = cells.get(e.to)!;
            const pa = xy(a);
            const pb = xy(b);
            const n = byId.get(e.from)?.choices?.length ?? 1;
            const on = e.from === selected || e.to === selected;
            if (e.back) {
              // quay lại: từ đáy ô này vòng xuống rồi lên đáy ô kia
              const x1 = pa.x + CW / 2 + (e.choice !== undefined ? (e.choice - (n - 1) / 2) * 14 : 0);
              const y1 = pa.y + CH;
              const x2 = pb.x + CW / 2 + 10;
              const y2 = pb.y + CH;
              const dip = Math.max(y1, y2) + GY * 0.75;
              return (
                <g key={i} className={`map-edge is-back ${on ? "is-on" : ""}`}>
                  <path d={`M${x1} ${y1} C${x1} ${dip}, ${x2} ${dip}, ${x2} ${y2 + 2}`} markerEnd="url(#map-arrow-back)" />
                  {e.choice !== undefined && (
                    <g className="map-badge is-back" transform={`translate(${x1} ${y1 + 11})`}>
                      <circle r="9" />
                      <text dy="3.5">{e.choice + 1}</text>
                    </g>
                  )}
                </g>
              );
            }
            const y1 = pa.y + (e.choice !== undefined ? (TH * (e.choice + 1)) / (n + 1) : TH / 2);
            const x1 = pa.x + CW;
            const x2 = pb.x - 2;
            const y2 = pb.y + TH / 2;
            const c = Math.min(Math.max((x2 - x1) / 2, 26), 90);
            return (
              <g key={i} className={`map-edge ${on ? "is-on" : ""}`}>
                <path d={`M${x1} ${y1} C${x1 + c} ${y1}, ${x2 - c} ${y2}, ${x2} ${y2}`} markerEnd="url(#map-arrow)" />
                {e.choice !== undefined && (
                  <g className="map-badge" transform={`translate(${x1 + 13} ${y1})`}>
                    <circle r="9" />
                    <text dy="3.5">{e.choice + 1}</text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
        {frames.map((f) => {
          const cell = cells.get(f.id);
          return cell ? (
            <MapCard
              key={f.id}
              frame={f}
              cell={cell}
              selected={f.id === selected}
              isStart={f.id === start}
              issues={issues.get(f.id)}
              cast={cast}
              onSelect={onSelect}
            />
          ) : null;
        })}
      </div>
    </div>
  );
}
