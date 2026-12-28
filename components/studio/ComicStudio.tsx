"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type DragEvent, type PointerEvent as ReactPointerEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns3,
  Copy,
  Eye,
  EyeOff,
  Flag,
  GitFork,
  HeartHandshake,
  Image as ImageIcon,
  MessageCircle,
  Pencil,
  Plus,
  Save,
  Send,
  Smartphone,
  LayoutGrid,
  Trash2,
  Users,
  X,
} from "lucide-react";
import ComicPanel, { ACTOR_WIDTH, ComicActor, sideOf } from "@/components/comic/ComicPanel";
import ComicReader from "@/components/comic/ComicReader";
import ComicScene from "@/components/comic/ComicScene";
import { CHARACTERS } from "@/components/comic/characters";
import type { ComicResult } from "@/app/chuyen-vien/truyen/actions";
import { toStory, type Actor, type Bubble, type CastMember, type Frame, type Panel, type Phone, type StudioStory } from "@/lib/comics";
import {
  CHARACTER_KEYS,
  DEFAULT_PROMPT,
  LIMITS,
  SCENE_GROUPS,
  SCENE_LABELS,
  checkStory,
  clearMap,
  freezeMap,
  isManualMap,
  layoutMap,
  linkFrame,
  nextCastId,
  nextFrameId,
  placeNear,
  unlinkFrame,
  type MapHandle,
} from "@/lib/comicStudio";
import CastDialog from "@/components/studio/CastDialog";
import StoryMap from "@/components/studio/StoryMap";
import StudioGuide from "@/components/studio/StudioGuide";
import StudioSplitter from "@/components/studio/StudioSplitter";
import { MOODS, type MoodKey } from "@/lib/moods";

type Tab = "thong-tin" | "khung" | "goc-cv";
type PalTab = "nen" | "nhan-vat" | "thoai";
type Sel = { type: "actor" | "bubble"; index: number } | null;
type Actions = {
  save: (id: string, raw: unknown) => Promise<ComicResult>;
  publish: (id: string, raw: unknown, published: boolean) => Promise<ComicResult>;
  remove: (id: string) => Promise<void>;
};
type Drop = { kind: "actor"; who: string } | { kind: "bubble"; bubble: "say" | "think" } | { kind: "scene"; scene: Panel["scene"] };

const DND_TYPE = "application/x-mochi";
const NEW_FRAME = "__khung-moi";
// giữ chỗ đặt trên sơ đồ khi dựng lại 1 khung
const pos = (f: Frame) => (f.x !== undefined && f.y !== undefined ? { x: f.x, y: f.y } : {});
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(v * 10) / 10));
const actorHeight = (scale = 1) => (ACTOR_WIDTH * scale * 0.84) / 0.75; // khung 4:3, nhân vật 100x84
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

// độ rộng mặc định (px) của 2 cột kéo được ở thẻ Khung; khung tranh ở giữa lấy phần còn lại
type Layout = { palette: number; props: number };
const DEFAULT_LAYOUT: Layout = { palette: 220, props: 280 };
const COL_LIMITS: Record<keyof Layout, [number, number]> = { palette: [170, 440], props: [220, 560] };
const CANVAS_MIN = 340; // khung tranh ko nhỏ hơn
const SPLIT = 16; // bề rộng thanh kéo
const LAYOUT_KEY = "mochi-studio-layout-2";
const LAYOUT_KEYS = Object.keys(DEFAULT_LAYOUT) as (keyof Layout)[];

// màn hình hẹp hơn tổng độ rộng đã chỉnh -> co bớt (cột phải rồi cột trái) cho khung tranh còn ≥ CANVAS_MIN
// ko sửa độ rộng đã lưu, màn hình rộng lại thì trở về như đã chỉnh
function fitLayout(pref: Layout, editorW: number | null, propsInRow: boolean): Layout {
  if (!editorW) return pref;
  const out = { ...pref };
  const need = () => out.palette + SPLIT + CANVAS_MIN + (propsInRow ? SPLIT + out.props : 0);
  const order: (keyof Layout)[] = propsInRow ? ["props", "palette"] : ["palette"];
  for (const k of order) {
    const over = need() - editorW;
    if (over <= 0) break;
    out[k] = Math.max(COL_LIMITS[k][0], out[k] - over);
  }
  return out;
}

// ô chọn khung sẽ tới (có thêm dòng “+ Tạo khung mới”)
function TargetSelect({
  value,
  options,
  canNew,
  label,
  onPick,
  onNew,
}: {
  value?: string;
  options: { id: string; text: string }[];
  canNew: boolean;
  label: string;
  onPick: (id: string) => void;
  onNew: () => void;
}) {
  return (
    <select
      className={`studio-target ${value ? "" : "is-empty"}`}
      value={value || ""}
      aria-label={label}
      onChange={(e) => (e.target.value === NEW_FRAME ? onNew() : onPick(e.target.value))}
    >
      <option value="" disabled>
        Chọn khung…
      </option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.text}
        </option>
      ))}
      {canNew && <option value={NEW_FRAME}>+ Tạo khung mới</option>}
    </select>
  );
}

export default function ComicStudio({
  id,
  initial,
  initialPublished,
  actions,
}: {
  id: string;
  initial: StudioStory;
  initialPublished: boolean;
  actions: Actions;
}) {
  const [story, setStory] = useState(initial);
  const [published, setPublished] = useState(initialPublished);
  const [tab, setTab] = useState<Tab>(initial.title ? "khung" : "thong-tin");
  const [pal, setPal] = useState<PalTab>("nen");
  const [fid, setFid] = useState(initial.start);
  const [sel, setSel] = useState<Sel>(null);
  const [mapOpen, setMapOpen] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; problems?: string[] } | null>(null);
  const [preview, setPreview] = useState(false);
  const [castEdit, setCastEdit] = useState<{ member: CastMember; isNew: boolean } | null>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ fid: string; type: "actor" | "bubble"; index: number; sx: number; sy: number; ox: number; oy: number; rect: DOMRect } | null>(null);

  // --- độ rộng 2 cột (kéo thanh giữa các cột), nhớ trong trình duyệt cho lần sau ---
  const [layout, setLayout] = useState<Layout>(DEFAULT_LAYOUT);
  const layoutLoaded = useRef(false);
  const editorRef = useRef<HTMLDivElement>(null);
  const [screen, setScreen] = useState<{ editorW: number | null; propsInRow: boolean }>({ editorW: null, propsInRow: true });
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? "null");
      if (saved && LAYOUT_KEYS.every((k) => Number.isFinite(saved[k]))) {
        const fix = (k: keyof Layout) => Math.min(Math.max(Math.round(saved[k]), COL_LIMITS[k][0]), COL_LIMITS[k][1]);
        setLayout({ palette: fix("palette"), props: fix("props") });
      }
    } catch {
      // trình duyệt chặn lưu thì thôi, dùng mặc định
    }
    layoutLoaded.current = true;
  }, []);
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const measure = () =>
      setScreen({ editorW: Math.round(el.getBoundingClientRect().width), propsInRow: window.matchMedia("(min-width: 1251px)").matches });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [tab]);
  useEffect(() => {
    if (!layoutLoaded.current) return;
    try {
      localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
    } catch {
      // ko lưu được cũng ko sao
    }
  }, [layout]);
  const setCol = (k: keyof Layout) => (px: number) => setLayout((l) => ({ ...fitLayout(l, screen.editorW, screen.propsInRow), [k]: px }));
  const resetCol = (k: keyof Layout) => () => setLayout((l) => ({ ...l, [k]: DEFAULT_LAYOUT[k] }));
  const layoutChanged = LAYOUT_KEYS.some((k) => layout[k] !== DEFAULT_LAYOUT[k]);
  const cols = fitLayout(layout, screen.editorW, screen.propsInRow);
  const room = () => {
    const w = editorRef.current?.getBoundingClientRect().width ?? screen.editorW ?? 1200;
    const inRow = window.matchMedia("(min-width: 1251px)").matches;
    return w - (cols.palette + SPLIT + CANVAS_MIN + (inRow ? SPLIT + cols.props : 0));
  };
  const limitsOf = (k: keyof Layout) => () => ({ min: COL_LIMITS[k][0], max: Math.min(COL_LIMITS[k][1], cols[k] + room()) });
  const layoutStyle = { "--studio-palette": `${cols.palette}px`, "--studio-props": `${cols.props}px` } as CSSProperties;

  // --- khung đang sửa + sơ đồ ---
  const map = layoutMap(story);
  const check = checkStory(story);
  const num = (fId?: string) => (fId ? (map.cells.get(fId)?.num ?? 0) : 0);
  const order = [...map.cells.values()].sort((a, b) => a.num - b.num).map((c) => c.id);
  const frame: Frame = story.frames.find((f) => f.id === fid) ?? story.frames.find((f) => f.id === story.start) ?? story.frames[0];
  const panel = frame.panel;
  const n = num(frame.id);
  const caption = (f: Frame) => f.panel.caption;
  const frameOptions = order.map((fId) => {
    const f = story.frames.find((x) => x.id === fId)!;
    return { id: fId, text: `Khung ${num(fId)}${caption(f) ? ` · ${caption(f)}` : ""}${fId === frame.id ? " (khung này)" : ""}` };
  });
  const canAddFrame = story.frames.length < LIMITS.frames;
  const select = useCallback((fId: string) => {
    setFid(fId);
    setSel(null);
  }, []);

  function update(fn: (s: StudioStory) => StudioStory) {
    setStory(fn);
    setDirty(true);
    setMsg(null);
  }
  const mapFrame = (s: StudioStory, fId: string, fn: (f: Frame) => Frame): StudioStory => ({
    ...s,
    frames: s.frames.map((f) => (f.id === fId ? fn(f) : f)),
  });
  const setFrame = (fn: (f: Frame) => Frame) => update((s) => mapFrame(s, frame.id, fn));
  const setPanel = (fn: (p: Panel) => Panel) => setFrame((f) => ({ ...f, panel: fn(f.panel) }));

  // kéo nhân vật/bong bóng trong khung (chuột hoặc tay)
  useEffect(() => {
    function move(e: PointerEvent) {
      const d = drag.current;
      if (!d) return;
      const dx = ((e.clientX - d.sx) / d.rect.width) * 100;
      const dy = ((e.clientY - d.sy) / d.rect.height) * 100;
      setStory((s) =>
        mapFrame(s, d.fid, (f) => {
          const p = f.panel;
          if (d.type === "actor") {
            const actors = (p.actors ?? []).map((a, j) => {
              if (j !== d.index) return a;
              const w = ACTOR_WIDTH * (a.scale ?? 1);
              const moved = { ...a, x: clamp(d.ox + dx, 0, 100 - w), y: clamp(d.oy + dy, 0, 100 - actorHeight(a.scale) + 4) };
              return { ...moved, at: sideOf(moved) };
            });
            return { ...f, panel: { ...p, actors } };
          }
          const bubbles = (p.bubbles ?? []).map((b, j) =>
            j === d.index ? { ...b, x: clamp(d.ox + dx, 0, 100 - (b.w ?? 45)), y: clamp(d.oy + dy, 0, 92) } : b,
          );
          return { ...f, panel: { ...p, bubbles } };
        }),
      );
      setDirty(true);
    }
    function up() {
      drag.current = null;
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, []);

  // chưa lưu mà rời trang thì nhắc
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // bấm Delete xóa mảnh đang chọn
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (!sel || castEdit || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        removeSelected();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function onGrab(type: "actor" | "bubble", index: number, e: ReactPointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    setSel({ type, index });
    const rect = artRef.current?.getBoundingClientRect();
    const el = type === "actor" ? panel.actors?.[index] : panel.bubbles?.[index];
    if (!rect || !el) return;
    drag.current = { fid: frame.id, type, index, sx: e.clientX, sy: e.clientY, ox: el.x ?? 0, oy: el.y ?? 0, rect };
  }

  // --- thêm mảnh vào khung ---
  function addActor(who: string, cx?: number, cy?: number) {
    if ((panel.actors?.length ?? 0) >= LIMITS.actors) return setMsg({ ok: false, text: `Mỗi khung tối đa ${LIMITS.actors} nhân vật.` });
    const x = clamp((cx ?? 50) - ACTOR_WIDTH / 2, 0, 100 - ACTOR_WIDTH);
    const y = clamp(cy !== undefined ? cy - actorHeight() / 2 : 66, 0, 100 - actorHeight() + 4);
    const a: Actor = { who, mood: "binh-thuong", at: "center", x, y, scale: 1 };
    a.at = sideOf(a);
    setPanel((p) => ({ ...p, actors: [...(p.actors ?? []), a] }));
    setSel({ type: "actor", index: panel.actors?.length ?? 0 });
  }
  function addBubble(kind: "say" | "think", cx?: number, cy?: number) {
    if ((panel.bubbles?.length ?? 0) >= LIMITS.bubbles) return setMsg({ ok: false, text: `Mỗi khung tối đa ${LIMITS.bubbles} bong bóng.` });
    const w = 45;
    const b: Bubble = {
      who: panel.actors?.[0]?.who ?? "mochi",
      text: kind === "think" ? "Nhập suy nghĩ…" : "Nhập lời thoại…",
      kind,
      x: clamp((cx ?? 50) - w / 2, 0, 100 - w),
      y: clamp(cy !== undefined ? cy - 5 : 12, 0, 92),
      w,
    };
    setPanel((p) => ({ ...p, bubbles: [...(p.bubbles ?? []), b] }));
    setSel({ type: "bubble", index: panel.bubbles?.length ?? 0 });
  }
  function removeSelected() {
    if (!sel) return;
    setPanel((p) =>
      sel.type === "actor"
        ? { ...p, actors: (p.actors ?? []).filter((_, i) => i !== sel.index) }
        : { ...p, bubbles: (p.bubbles ?? []).filter((_, i) => i !== sel.index) },
    );
    setSel(null);
  }
  const updateActor = (patch: Partial<Actor>) =>
    sel?.type === "actor" &&
    setPanel((p) => ({
      ...p,
      actors: (p.actors ?? []).map((a, i) => {
        if (i !== sel.index) return a;
        const next = { ...a, ...patch };
        if (patch.scale !== undefined) next.x = clamp(next.x ?? 0, 0, 100 - ACTOR_WIDTH * patch.scale);
        return { ...next, at: sideOf(next) };
      }),
    }));
  const updateBubble = (patch: Partial<Bubble>) =>
    sel?.type === "bubble" &&
    setPanel((p) => ({
      ...p,
      bubbles: (p.bubbles ?? []).map((b, i) => {
        if (i !== sel.index) return b;
        const next = { ...b, ...patch };
        if (patch.w !== undefined) next.x = clamp(next.x ?? 0, 0, 100 - patch.w);
        return next;
      }),
    }));
  const updatePhone = (patch: Partial<Phone>) => setPanel((p) => (p.phone ? { ...p, phone: { ...p.phone, ...patch } } : p));

  function onDrop(e: DragEvent) {
    e.preventDefault();
    const raw = e.dataTransfer.getData(DND_TYPE);
    const rect = artRef.current?.getBoundingClientRect();
    if (!raw || !rect) return;
    const d = JSON.parse(raw) as Drop;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    if (d.kind === "actor") addActor(d.who, x, y);
    else if (d.kind === "bubble") addBubble(d.bubble, x, y);
    else setPanel((p) => ({ ...p, scene: d.scene }));
  }
  const dragData = (d: Drop) => (e: DragEvent) => {
    e.dataTransfer.setData(DND_TYPE, JSON.stringify(d));
    e.dataTransfer.effectAllowed = "copy";
  };

  // --- thêm / xóa khung ---
  const tooMany = () => setMsg({ ok: false, text: `Mỗi truyện tối đa ${LIMITS.frames} khung.` });

  // khung mới chen ngay sau khung đang sửa: khung đang sửa -> khung mới -> (chỗ khung đang sửa từng dẫn tới)
  function insertAfter(newPanel: Panel) {
    if (!canAddFrame) return tooMany();
    const nid = nextFrameId(story.frames);
    const base = frame.id;
    update((s) => {
      const i = s.frames.findIndex((f) => f.id === base);
      const b = s.frames[i];
      const nf: Frame = { id: nid, panel: newPanel, go: b.go, ...(isManualMap(s) ? placeNear(s, base) : {}) };
      if (b.next !== undefined) nf.next = b.next;
      if (b.prompt !== undefined) nf.prompt = b.prompt;
      if (b.choices) nf.choices = clone(b.choices);
      const frames = [...s.frames];
      frames[i] = { id: b.id, panel: b.panel, go: "next", next: nid, ...pos(b) };
      frames.splice(i + 1, 0, nf);
      return { ...s, frames };
    });
    select(nid);
  }
  const addNextFrame = () => insertAfter({ scene: panel.scene });
  const duplicateFrame = () => insertAfter(clone(panel));

  // tạo khung rời (chưa nối) ngay sau khung đang sửa rồi nối bằng link()
  function linkToNewFrame(link: (s: StudioStory, nid: string) => StudioStory) {
    if (!canAddFrame) return tooMany();
    const nid = nextFrameId(story.frames);
    const base = frame.id;
    update((s) => {
      const frames = [...s.frames];
      const at = isManualMap(s) ? placeNear(s, base) : {};
      frames.splice(frames.findIndex((f) => f.id === base) + 1, 0, { id: nid, panel: { scene: panel.scene }, go: "end", ...at });
      return link({ ...s, frames }, nid);
    });
    setMsg({ ok: true, text: "Đã tạo khung mới và nối vào. Bấm “Mở” hoặc bấm khung đó trên sơ đồ để vẽ." });
  }

  // --- kéo thả trên sơ đồ ---
  // kéo khung đầu tiên: ghi lại chỗ mọi khung đang hiện, từ đó khung nằm đúng chỗ CV đặt
  function moveFrame(id: string, x: number, y: number) {
    update((s) => {
      const b = isManualMap(s) ? s : freezeMap(s);
      return { ...b, frames: b.frames.map((f) => (f.id === id ? { ...f, x, y } : f)) };
    });
  }
  // kéo mũi tên: thả vào khung = nối, thả ra chỗ trống = tạo khung mới ở đó rồi nối
  function wireFrame(from: string, h: MapHandle, to: string | null, at?: { x: number; y: number }) {
    if (to) {
      update((s) => linkFrame(s, from, h, to));
      return;
    }
    if (!canAddFrame || !at) return tooMany();
    const nid = nextFrameId(story.frames);
    const scene = story.frames.find((f) => f.id === from)?.panel.scene ?? "lop-hoc";
    update((s) => {
      const b = isManualMap(s) ? s : freezeMap(s);
      const frames = [...b.frames];
      frames.splice(frames.findIndex((f) => f.id === from) + 1, 0, { id: nid, panel: { scene }, go: "end", ...at });
      return linkFrame({ ...b, frames }, from, h, nid);
    });
    select(nid);
    setMsg({ ok: true, text: "Đã tạo khung mới và nối mũi tên vào. Giờ vẽ khung này ở bên dưới nhé." });
  }
  const unwireFrame = (from: string, h: MapHandle) => update((s) => unlinkFrame(s, from, h));
  function autoArrange() {
    if (!confirm("Xếp lại sơ đồ tự động? Chỗ các khung bạn đã kéo sẽ mất (nội dung và mũi tên vẫn giữ nguyên).")) return;
    update(clearMap);
  }

  // các chỗ đang dẫn tới khung này
  const incoming = story.frames.flatMap((f) => {
    if (f.go === "next" && f.next === frame.id) return [{ from: f.id, text: `Khung ${num(f.id)}` }];
    if (f.go === "choice")
      return (f.choices ?? [])
        .map((c, i) => ({ c, i }))
        .filter(({ c }) => c.to === frame.id)
        .map(({ c, i }) => ({ from: f.id, text: `Khung ${num(f.id)}, lựa chọn ${i + 1}${c.label ? ` “${c.label}”` : ""}` }));
    return [];
  });

  function deleteFrame() {
    if (story.frames.length <= 1) return setMsg({ ok: false, text: "Truyện cần ít nhất 1 khung." });
    const f = frame;
    const repl = f.go === "next" && f.next && f.next !== f.id ? f.next : "";
    const note = incoming.length
      ? repl
        ? ` Chỗ đang dẫn tới khung này sẽ nối thẳng sang khung ${num(repl)}.`
        : f.go === "end"
          ? " Khung đứng trước sẽ thành “Hết truyện”."
          : " Chỗ đang dẫn tới khung này sẽ cần nối lại."
      : "";
    if (!confirm(`Xóa khung ${n}?${note}`)) return;
    const fallback = incoming[0]?.from ?? (story.start === f.id ? repl : story.start);
    update((s) => {
      const frames = s.frames
        .filter((x) => x.id !== f.id)
        .map((x): Frame => {
          if (x.go === "next" && x.next === f.id) {
            return f.go === "end" ? { id: x.id, panel: x.panel, go: "end", ...pos(x) } : { ...x, next: repl === x.id ? "" : repl };
          }
          if (x.go === "choice" && x.choices?.some((c) => c.to === f.id)) {
            return { ...x, choices: x.choices.map((c) => (c.to === f.id ? { ...c, to: repl } : c)) };
          }
          return x;
        });
      const start = s.start === f.id ? repl || frames[0].id : s.start;
      return { ...s, frames, start };
    });
    select(fallback || story.frames.find((x) => x.id !== f.id)!.id);
  }

  // --- “sau khung này” ---
  function setGo(go: Frame["go"]) {
    setFrame((f) => {
      if (f.go === go) return f;
      const next: Frame = { ...f, go };
      if (go === "next" && next.next === undefined) next.next = f.choices?.[0]?.to ?? "";
      if (go === "choice" && !f.choices?.length) {
        next.prompt = f.prompt || DEFAULT_PROMPT;
        next.choices = [
          { label: "", to: f.next ?? "" },
          { label: "", to: "" },
        ];
      }
      return next;
    });
  }
  const setChoice = (i: number, patch: Partial<{ label: string; to: string }>) =>
    setFrame((f) => ({ ...f, choices: (f.choices ?? []).map((c, j) => (j === i ? { ...c, ...patch } : c)) }));

  // --- nhân vật tự tạo ---
  const castOptions: [string, string][] = [...CHARACTER_KEYS.map((k): [string, string] => [k, CHARACTERS[k].name]), ...story.cast.map((c): [string, string] => [c.id, c.name])];
  function openNewCast() {
    if (story.cast.length >= LIMITS.cast) return setMsg({ ok: false, text: `Mỗi truyện tạo tối đa ${LIMITS.cast} nhân vật riêng.` });
    setCastEdit({ member: { id: nextCastId(story.cast), name: "", color: "troi", acc: "khong" }, isNew: true });
  }
  function saveCast(m: CastMember) {
    const isNew = !story.cast.some((c) => c.id === m.id);
    update((s) => ({ ...s, cast: isNew ? [...s.cast, m] : s.cast.map((c) => (c.id === m.id ? m : c)) }));
    setCastEdit(null);
    setPal("nhan-vat");
    if (isNew) setMsg({ ok: true, text: `Đã tạo “${m.name}”. Bấm hoặc kéo “${m.name}” vào khung để dùng.` });
  }
  function deleteCast(m: CastMember) {
    const used = story.frames.filter((f) => f.panel.actors?.some((a) => a.who === m.id) || f.panel.bubbles?.some((b) => b.who === m.id)).length;
    if (!confirm(used ? `Xóa “${m.name}”? Nhân vật này (và lời thoại của họ) sẽ bị gỡ khỏi ${used} khung.` : `Xóa “${m.name}”?`)) return;
    update((s) => ({
      ...s,
      cast: s.cast.filter((c) => c.id !== m.id),
      frames: s.frames.map((f) => {
        const p = { ...f.panel };
        if (p.actors) p.actors = p.actors.filter((a) => a.who !== m.id);
        if (p.bubbles) p.bubbles = p.bubbles.filter((b) => b.who !== m.id);
        if (p.phone) {
          const phone = { ...p.phone, messages: p.phone.messages.map((msg) => (msg.from === m.id ? { ...msg, from: m.name } : msg)) };
          if (phone.owner === m.id) delete phone.owner;
          p.phone = phone;
        }
        return { ...f, panel: p };
      }),
    }));
    setSel(null);
    setCastEdit(null);
  }

  // --- lưu, đăng ---
  async function run(task: () => Promise<ComicResult>, okText: string) {
    setBusy(true);
    try {
      const r = await task();
      if (r.ok) {
        setPublished(r.published);
        setDirty(false);
        setMsg({ ok: true, text: okText });
      } else setMsg({ ok: false, text: r.error, problems: r.problems });
    } catch {
      setMsg({ ok: false, text: "Mất kết nối, bạn thử lại nhé." });
    } finally {
      setBusy(false);
    }
  }
  const problems = check.problems;
  const tabOk: Record<Tab, boolean> = {
    "thong-tin": !!story.title.trim(),
    khung: check.byFrame.size === 0 && !problems.some((p) => p.startsWith("Chưa có khung")),
    "goc-cv": story.counselorNote.some((t) => t.trim()),
  };

  const actor = sel?.type === "actor" ? panel.actors?.[sel.index] : undefined;
  const bubble = sel?.type === "bubble" ? panel.bubbles?.[sel.index] : undefined;
  const frameIssues = check.byFrame.get(frame.id);
  const isStart = frame.id === story.start;

  const TABS: { key: Tab; label: string; icon: typeof BookOpen }[] = [
    { key: "thong-tin", label: "Thông tin truyện", icon: BookOpen },
    { key: "khung", label: "Khung & đường đi", icon: GitFork },
    { key: "goc-cv", label: "Góc chuyên viên", icon: HeartHandshake },
  ];

  return (
    <div className="studio" style={layoutStyle}>
      {/* thanh trên */}
      <div className="studio-top">
        {/* chuyển trang trong tab (tải lại trang là bị đăng xuất), chưa lưu thì hỏi trước */}
        <Link
          href="/chuyen-vien/truyen"
          className="link-button staff-back"
          onClick={(e) => {
            if (dirty && !window.confirm("Truyện còn chỗ chưa lưu. Vẫn rời trang này?")) e.preventDefault();
          }}
        >
          <ArrowLeft size={16} aria-hidden="true" /> Danh sách truyện
        </Link>
        <span className={`studio-status ${published ? "is-live" : "is-draft"}`}>{published ? "Đã đăng" : "Bản nháp"}</span>
        {dirty && <span className="studio-dirty">Chưa lưu</span>}
        <div className="studio-top-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setPreview(true)}>
            <Eye size={16} aria-hidden="true" /> Xem thử
          </button>
          <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => run(() => actions.save(id, story), "Đã lưu.")}>
            <Save size={16} aria-hidden="true" /> Lưu
          </button>
          {published ? (
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => run(() => actions.publish(id, story, false), "Đã gỡ truyện khỏi trang học sinh.")}>
              <EyeOff size={16} aria-hidden="true" /> Gỡ đăng
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy}
              title={problems.length ? problems.join("\n") : undefined}
              onClick={() => run(() => actions.publish(id, story, true), "Đã đăng! Học sinh đã đọc được truyện ở trang Truyện Mochi.")}
            >
              <Send size={16} aria-hidden="true" /> Đăng cho học sinh
            </button>
          )}
        </div>
      </div>
      {msg && (
        <div className={msg.ok ? "studio-msg is-ok" : "studio-msg"} role="status">
          {msg.text}
          {msg.problems && (
            <ul>
              {msg.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <StudioGuide />

      {/* 3 thẻ: thông tin truyện để riêng, ko lẫn vào chỗ vẽ khung */}
      <div className="studio-tabs" role="tablist" aria-label="Các bước làm truyện">
        {TABS.map((t, i) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls={`panel-${t.key}`}
            className={`studio-tab ${tab === t.key ? "is-active" : ""}`}
            onClick={() => setTab(t.key)}
          >
            <span className="studio-tab-num">{i + 1}</span>
            <t.icon size={17} aria-hidden="true" />
            <span>{t.label}</span>
            {tabOk[t.key] ? (
              <CheckCircle2 size={16} className="studio-tab-ok" aria-label="đã xong" />
            ) : (
              <span className="studio-tab-todo" aria-label="còn thiếu">
                •
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ① thông tin truyện */}
      {tab === "thong-tin" && (
        <div className="studio-page" role="tabpanel" id="panel-thong-tin" aria-labelledby="tab-thong-tin">
          <section className="studio-card">
            <h2>Thông tin truyện</h2>
            <p className="studio-hint">Mấy dòng này hiện ở trang Truyện Mochi để học sinh chọn truyện đọc. Chưa đụng tới khung tranh.</p>
            <label>
              Tên truyện
              <input value={story.title} maxLength={LIMITS.title} onChange={(e) => update((s) => ({ ...s, title: e.target.value }))} placeholder="Ví dụ: Bảng điểm" />
            </label>
            <label>
              Chủ đề
              <input value={story.topic} maxLength={LIMITS.topic} onChange={(e) => update((s) => ({ ...s, topic: e.target.value }))} placeholder="Ví dụ: Áp lực điểm số" />
            </label>
            <label>
              Giới thiệu ngắn
              <textarea
                rows={3}
                value={story.summary}
                maxLength={LIMITS.summary}
                placeholder="1–2 câu gợi tò mò, ví dụ: Mochi được 4 điểm Toán và không dám về nhà…"
                onChange={(e) => update((s) => ({ ...s, summary: e.target.value }))}
              />
              <span className="studio-count">
                {story.summary.length}/{LIMITS.summary}
              </span>
            </label>
            <span className="studio-sec-label">Nét mặt Mochi trên bìa</span>
            <div className="studio-moods">
              {MOODS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  className={story.coverMood === m.key ? "is-active" : ""}
                  aria-pressed={story.coverMood === m.key}
                  onClick={() => update((s) => ({ ...s, coverMood: m.key as MoodKey }))}
                >
                  <ComicActor actor={{ who: "mochi", mood: m.key as MoodKey, at: "center" }} size={40} />
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
          </section>
          <aside className="studio-card studio-card-side">
            <span className="studio-sec-label">Học sinh sẽ thấy</span>
            <div className="comic-card is-preview" aria-hidden="true">
              <span className="comic-card-cover">
                <ComicActor actor={{ who: "mochi", mood: story.coverMood, at: "center" }} size={120} />
              </span>
              <span className="comic-card-body">
                <span className="comic-card-topic">{story.topic || "Chủ đề"}</span>
                <strong>{story.title || "Tên truyện"}</strong>
                <span>{story.summary || "Giới thiệu ngắn về truyện."}</span>
              </span>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => setTab("khung")}>
              Tiếp: làm khung truyện <ArrowRight size={16} aria-hidden="true" />
            </button>
          </aside>
        </div>
      )}

      {/* ② khung & đường đi */}
      {tab === "khung" && (
        <div role="tabpanel" id="panel-khung" aria-labelledby="tab-khung">
          <section className="studio-map-box">
            <div className="studio-map-head">
              <div>
                <h2>Sơ đồ truyện</h2>
                <p className="studio-hint">
                  Bấm vào khung để sửa, <b>kéo khung</b> để đổi chỗ. <b>Kéo chấm tròn</b> ở mép phải khung (số tròn = lựa chọn mấy, dấu + =
                  thêm mũi tên) thả vào khung khác để nối; thả ra chỗ trống để tạo khung mới. Bấm vào mũi tên để bỏ. Mũi tên cam đứt: quay lại
                  khung trước để chọn lại.
                </p>
              </div>
              <div className="studio-map-tools">
                {mapOpen && map.manual && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={autoArrange} title="Bỏ chỗ đã kéo, để xưởng tự xếp các khung">
                    <LayoutGrid size={16} aria-hidden="true" /> Tự xếp lại
                  </button>
                )}
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setMapOpen((v) => !v)} aria-expanded={mapOpen}>
                  {mapOpen ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />} {mapOpen ? "Thu gọn" : "Mở sơ đồ"}
                </button>
              </div>
            </div>
            {mapOpen && (
              <StoryMap
                frames={story.frames}
                layout={map}
                start={story.start}
                selected={frame.id}
                issues={check.byFrame}
                cast={story.cast}
                canAdd={canAddFrame}
                onSelect={select}
                onMove={moveFrame}
                onLink={wireFrame}
                onUnlink={unwireFrame}
              />
            )}
            {check.orphans.length > 0 && (
              <p className="studio-warn">
                Khung {check.orphans.map((o) => num(o)).join(", ")} chưa được nối vào truyện nên học sinh sẽ không thấy. Nối tới từ một khung
                khác (ô “Sau khung này”), hoặc xóa đi nếu không dùng.
              </p>
            )}
          </section>

          <div className="studio-frame-head">
            <h2>
              Đang sửa: Khung {n}
              {panel.caption ? <span> · {panel.caption}</span> : null}
              {isStart && <span className="map-flag is-start is-inline">Khung mở đầu</span>}
            </h2>
            <div>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={addNextFrame}
                disabled={frame.go === "choice"}
                title={frame.go === "choice" ? "Khung này đang có lựa chọn: dùng “+ Tạo khung mới” ở từng lựa chọn bên dưới khung tranh" : "Chen 1 khung trống ngay sau khung này"}
              >
                <Plus size={15} aria-hidden="true" /> Thêm khung tiếp theo
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={duplicateFrame} title="Tạo khung giống hệt, đặt ngay sau khung này, để sửa tiếp">
                <Copy size={15} aria-hidden="true" /> Nhân bản
              </button>
              {layoutChanged && (
                <button type="button" className="btn btn-outline btn-sm studio-layout-reset" onClick={() => setLayout(DEFAULT_LAYOUT)} title="Đưa độ rộng các cột về như ban đầu">
                  <Columns3 size={16} aria-hidden="true" /> Bố cục mặc định
                </button>
              )}
              <button type="button" className="studio-icon is-danger" onClick={deleteFrame} aria-label="Xóa khung này" title="Xóa khung này">
                <Trash2 size={16} />
              </button>
            </div>
          </div>

          <div className="studio-editor" ref={editorRef}>
            {/* kho mảnh ghép, chia 3 thẻ cho đỡ dài */}
            <div className="studio-palette">
              <div className="studio-paltabs" role="tablist" aria-label="Kho mảnh ghép">
                {(
                  [
                    ["nen", "Nền", ImageIcon],
                    ["nhan-vat", "Nhân vật", Users],
                    ["thoai", "Lời thoại", MessageCircle],
                  ] as const
                ).map(([key, label, Icon]) => (
                  <button key={key} type="button" role="tab" aria-selected={pal === key} className={pal === key ? "is-active" : ""} onClick={() => setPal(key)}>
                    <Icon size={15} aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>

              {pal === "nen" &&
                SCENE_GROUPS.map((g) => (
                  <div key={g.label} className="studio-palgroup">
                    <p className="studio-sec-label">{g.label}</p>
                    <div className="studio-scenes">
                      {g.keys.map((k) => (
                        <button
                          key={k}
                          type="button"
                          draggable
                          onDragStart={dragData({ kind: "scene", scene: k })}
                          className={`studio-scene ${panel.scene === k ? "is-active" : ""}`}
                          aria-pressed={panel.scene === k}
                          onClick={() => setPanel((p) => ({ ...p, scene: k }))}
                          title={SCENE_LABELS[k]}
                        >
                          <ComicScene scene={k} />
                          <span>{SCENE_LABELS[k]}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}

              {pal === "nhan-vat" && (
                <>
                  <p className="studio-hint">Bấm hoặc kéo nhân vật vào khung.</p>
                  <p className="studio-sec-label">Có sẵn</p>
                  <div className="studio-chars">
                    {CHARACTER_KEYS.map((k) => (
                      <button key={k} type="button" draggable onDragStart={dragData({ kind: "actor", who: k })} onClick={() => addActor(k)} className="studio-char" title={`Thêm ${CHARACTERS[k].name}`}>
                        <ComicActor actor={{ who: k, mood: "binh-thuong", at: "center" }} size={48} />
                        <span>{CHARACTERS[k].name}</span>
                      </button>
                    ))}
                  </div>
                  <p className="studio-sec-label">Nhân vật tự tạo</p>
                  <div className="studio-chars">
                    {story.cast.map((m) => (
                      <div key={m.id} className="studio-char-wrap">
                        <button type="button" draggable onDragStart={dragData({ kind: "actor", who: m.id })} onClick={() => addActor(m.id)} className="studio-char" title={`Thêm ${m.name}`}>
                          <ComicActor actor={{ who: m.id, mood: "binh-thuong", at: "center" }} cast={story.cast} size={48} />
                          <span>{m.name}</span>
                        </button>
                        <button type="button" className="studio-char-edit" onClick={() => setCastEdit({ member: m, isNew: false })} aria-label={`Sửa nhân vật ${m.name}`} title={`Sửa ${m.name}`}>
                          <Pencil size={12} />
                        </button>
                      </div>
                    ))}
                    {story.cast.length < LIMITS.cast && (
                      <button type="button" className="studio-char is-add" onClick={openNewCast}>
                        <Plus size={20} aria-hidden="true" />
                        <span>Tạo nhân vật</span>
                      </button>
                    )}
                  </div>
                </>
              )}

              {pal === "thoai" && (
                <>
                  <p className="studio-hint">Bấm hoặc kéo bong bóng vào khung, rồi gõ lời ở cột bên phải.</p>
                  <div className="studio-bubbles">
                    <button type="button" draggable onDragStart={dragData({ kind: "bubble", bubble: "say" })} onClick={() => addBubble("say")} className="studio-bubble-btn">
                      <MessageCircle size={16} aria-hidden="true" /> Lời nói
                    </button>
                    <button type="button" draggable onDragStart={dragData({ kind: "bubble", bubble: "think" })} onClick={() => addBubble("think")} className="studio-bubble-btn is-think">
                      Suy nghĩ…
                    </button>
                  </div>
                </>
              )}
            </div>

            <StudioSplitter
              label="Độ rộng cột Phông nền, nhân vật"
              side="left"
              value={cols.palette}
              limits={limitsOf("palette")}
              onChange={setCol("palette")}
              onReset={resetCol("palette")}
            />

            <div className="studio-center">
              {/* khung đang vẽ */}
              <div className="studio-canvas" onDragOver={(e) => e.preventDefault()} onDrop={onDrop} onPointerDown={() => setSel(null)}>
                <ComicPanel panel={panel} edit={{ selected: sel, onGrab, artRef }} cast={story.cast} />
                <p className="survey-muted small">Kéo nhân vật, bong bóng để đổi chỗ. Bấm vào để chọn và sửa ở cột bên phải.</p>
              </div>

              {/* nối khung: đọc xong khung này thì đi đâu */}
              <section className={`studio-links ${frameIssues ? "has-issue" : ""}`} aria-labelledby="links-title">
                <h3 id="links-title">Sau khung {n}, học sinh sẽ…</h3>
                <div className="studio-go" role="radiogroup" aria-label={`Sau khung ${n}`}>
                  <button type="button" role="radio" aria-checked={frame.go === "next"} className={frame.go === "next" ? "is-active" : ""} onClick={() => setGo("next")}>
                    <ArrowRight size={16} aria-hidden="true" /> Đọc tiếp khung khác
                  </button>
                  <button type="button" role="radio" aria-checked={frame.go === "choice"} className={frame.go === "choice" ? "is-active" : ""} onClick={() => setGo("choice")}>
                    <GitFork size={16} aria-hidden="true" /> Chọn 1 lựa chọn
                  </button>
                  <button type="button" role="radio" aria-checked={frame.go === "end"} className={frame.go === "end" ? "is-active" : ""} onClick={() => setGo("end")}>
                    <Flag size={16} aria-hidden="true" /> Hết truyện
                  </button>
                </div>

                {frame.go === "next" && (
                  <div className="studio-link-row">
                    <span className="studio-link-to">Sang</span>
                    <TargetSelect
                      value={frame.next}
                      options={frameOptions}
                      canNew={canAddFrame}
                      label="Khung đọc tiếp"
                      onPick={(to) => setFrame((f) => ({ ...f, next: to }))}
                      onNew={() => linkToNewFrame((s, nid) => mapFrame(s, frame.id, (f) => ({ ...f, next: nid })))}
                    />
                    {frame.next && (
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => select(frame.next!)}>
                        Mở khung {num(frame.next)}
                      </button>
                    )}
                  </div>
                )}

                {frame.go === "choice" && (
                  <>
                    <label>
                      Câu hỏi cho học sinh
                      <input
                        value={frame.prompt ?? ""}
                        maxLength={LIMITS.prompt}
                        placeholder={DEFAULT_PROMPT}
                        onChange={(e) => setFrame((f) => ({ ...f, prompt: e.target.value }))}
                      />
                    </label>
                    <ol className="studio-choice-list">
                      {(frame.choices ?? []).map((c, i) => (
                        <li key={i} className="studio-choice-row">
                          <span className="studio-choice-num" aria-hidden="true">
                            {i + 1}
                          </span>
                          <input
                            value={c.label}
                            maxLength={LIMITS.optionLabel}
                            placeholder="Chữ trên nút lựa chọn"
                            aria-label={`Lựa chọn ${i + 1}`}
                            onChange={(e) => setChoice(i, { label: e.target.value })}
                          />
                          <span className="studio-link-to">→</span>
                          <TargetSelect
                            value={c.to}
                            options={frameOptions}
                            canNew={canAddFrame}
                            label={`Lựa chọn ${i + 1} sang khung`}
                            onPick={(to) => setChoice(i, { to })}
                            onNew={() =>
                              linkToNewFrame((s, nid) =>
                                mapFrame(s, frame.id, (f) => ({ ...f, choices: (f.choices ?? []).map((cc, j) => (j === i ? { ...cc, to: nid } : cc)) })),
                              )
                            }
                          />
                          {c.to ? (
                            <button type="button" className="btn btn-outline btn-sm studio-choice-open" onClick={() => select(c.to)} title={`Mở khung ${num(c.to)}`}>
                              Mở
                            </button>
                          ) : (
                            <span />
                          )}
                          {(frame.choices?.length ?? 0) > 2 ? (
                            <button
                              type="button"
                              className="studio-icon"
                              onClick={() => setFrame((f) => ({ ...f, choices: (f.choices ?? []).filter((_, j) => j !== i) }))}
                              aria-label={`Xóa lựa chọn ${i + 1}`}
                            >
                              <X size={15} />
                            </button>
                          ) : (
                            <span />
                          )}
                        </li>
                      ))}
                    </ol>
                    {(frame.choices?.length ?? 0) < LIMITS.options && (
                      <button type="button" className="link-button" onClick={() => setFrame((f) => ({ ...f, choices: [...(f.choices ?? []), { label: "", to: "" }] }))}>
                        <Plus size={15} aria-hidden="true" /> Thêm lựa chọn
                      </button>
                    )}
                    <p className="studio-hint">
                      Muốn học sinh <b>chọn lại</b> sau một lựa chọn chưa tốt: ở khung cuối của nhánh đó, chọn “Đọc tiếp khung khác” sang khung {n} này.
                    </p>
                  </>
                )}

                {frame.go === "end" && (
                  <p className="studio-hint">
                    Truyện kết thúc ở khung này. Học sinh sẽ thấy Góc chuyên viên và các nút: Kể với Bạn Đồng Hành, Gặp chuyên viên, Gọi 111.
                  </p>
                )}

                {frameIssues && (
                  <ul className="studio-link-issues">
                    {frameIssues.map((t) => (
                      <li key={t}>Khung này {t}.</li>
                    ))}
                  </ul>
                )}

                <div className="studio-incoming">
                  {isStart ? (
                    <span>Đây là khung mở đầu: học sinh bắt đầu đọc từ đây.</span>
                  ) : incoming.length ? (
                    <>
                      <span>Học sinh tới khung này từ:</span>
                      {incoming.map((x, i) => (
                        <button key={i} type="button" className="studio-chip" onClick={() => select(x.from)}>
                          {x.text}
                        </button>
                      ))}
                    </>
                  ) : (
                    <span className="is-warn">Chưa có khung nào dẫn tới khung này nên học sinh sẽ không thấy.</span>
                  )}
                  {!isStart && (
                    <button type="button" className="link-button small" onClick={() => update((s) => ({ ...s, start: frame.id }))}>
                      Đặt làm khung mở đầu
                    </button>
                  )}
                </div>
              </section>
            </div>

            <StudioSplitter
              label="Độ rộng cột Nội dung khung"
              side="right"
              value={cols.props}
              limits={limitsOf("props")}
              onChange={setCol("props")}
              onReset={resetCol("props")}
              className="studio-split-props"
            />

            {/* thuộc tính */}
            <div className="studio-props">
              {actor ? (
                <>
                  <h3>{castOptions.find(([k]) => k === actor.who)?.[1] ?? "Nhân vật"}</h3>
                  <p className="studio-sec-label">Nét mặt</p>
                  <div className="studio-moods">
                    {MOODS.map((m) => (
                      <button key={m.key} type="button" className={actor.mood === m.key ? "is-active" : ""} onClick={() => updateActor({ mood: m.key as MoodKey })} title={m.label}>
                        <ComicActor actor={{ ...actor, gray: 0, mood: m.key as MoodKey }} cast={story.cast} size={40} />
                        <span>{m.label}</span>
                      </button>
                    ))}
                  </div>
                  <label>
                    Xám đi (cảm xúc nặng nề): {Math.round((actor.gray ?? 0) * 100)}%
                    <input type="range" min={0} max={100} value={Math.round((actor.gray ?? 0) * 100)} onChange={(e) => updateActor({ gray: Number(e.target.value) / 100 })} />
                  </label>
                  <label>
                    Cỡ: {Math.round((actor.scale ?? 1) * 100)}%
                    <input type="range" min={60} max={140} value={Math.round((actor.scale ?? 1) * 100)} onChange={(e) => updateActor({ scale: Number(e.target.value) / 100 })} />
                  </label>
                  <button type="button" className="btn btn-outline btn-sm studio-delete-piece" onClick={removeSelected}>
                    <Trash2 size={15} aria-hidden="true" /> Xóa nhân vật khỏi khung
                  </button>
                </>
              ) : bubble ? (
                <>
                  <h3>Bong bóng</h3>
                  <div className="studio-toggle">
                    <button type="button" className={bubble.kind !== "think" ? "is-active" : ""} onClick={() => updateBubble({ kind: "say" })}>
                      Lời nói
                    </button>
                    <button type="button" className={bubble.kind === "think" ? "is-active" : ""} onClick={() => updateBubble({ kind: "think" })}>
                      Suy nghĩ
                    </button>
                  </div>
                  <label>
                    Ai nói?
                    <select value={bubble.who} onChange={(e) => updateBubble({ who: e.target.value })}>
                      {castOptions.map(([k, name]) => (
                        <option key={k} value={k}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Lời thoại
                    <textarea rows={4} maxLength={LIMITS.bubble} value={bubble.text} onChange={(e) => updateBubble({ text: e.target.value })} autoFocus />
                  </label>
                  <label>
                    Độ rộng: {Math.round(bubble.w ?? 45)}%
                    <input type="range" min={20} max={90} value={Math.round(bubble.w ?? 45)} onChange={(e) => updateBubble({ w: Number(e.target.value) })} />
                  </label>
                  <button type="button" className="btn btn-outline btn-sm studio-delete-piece" onClick={removeSelected}>
                    <Trash2 size={15} aria-hidden="true" /> Xóa bong bóng
                  </button>
                </>
              ) : (
                <>
                  <h3>Nội dung khung {n}</h3>
                  <label>
                    Nhãn thời gian (góc trên)
                    <input value={panel.caption ?? ""} maxLength={LIMITS.caption} placeholder="Ví dụ: Thứ Hai" onChange={(e) => setPanel((p) => ({ ...p, caption: e.target.value || undefined }))} />
                  </label>
                  <label>
                    Lời dẫn (dưới khung)
                    <textarea rows={3} maxLength={LIMITS.note} value={panel.note ?? ""} onChange={(e) => setPanel((p) => ({ ...p, note: e.target.value || undefined }))} />
                  </label>
                  <label className="studio-check">
                    <input
                      type="checkbox"
                      checked={!!panel.phone}
                      onChange={(e) =>
                        setPanel((p) => {
                          if (!e.target.checked) {
                            const rest = { ...p };
                            delete rest.phone;
                            return rest;
                          }
                          return { ...p, phone: { app: "chat", title: "Nhóm lớp", owner: "mochi", messages: [{ from: "mochi", text: "…" }] } };
                        })
                      }
                    />
                    <Smartphone size={15} aria-hidden="true" /> Có điện thoại (tin nhắn, bình luận)
                  </label>
                  {panel.phone && (
                    <div className="studio-phone">
                      <select value={panel.phone.app} onChange={(e) => updatePhone({ app: e.target.value as Phone["app"] })} aria-label="Kiểu điện thoại">
                        <option value="chat">Tin nhắn</option>
                        <option value="post">Bài đăng và bình luận</option>
                      </select>
                      <input value={panel.phone.title} maxLength={LIMITS.phoneTitle} placeholder="Tên nhóm chat / người đăng" onChange={(e) => updatePhone({ title: e.target.value })} />
                      {panel.phone.messages.map((m, i) => (
                        <div key={i} className="studio-phone-msg">
                          <select
                            value={m.from}
                            onChange={(e) => updatePhone({ messages: panel.phone!.messages.map((mm, j) => (j === i ? { ...mm, from: e.target.value } : mm)) })}
                            aria-label="Người nhắn"
                          >
                            {castOptions.map(([k, name]) => (
                              <option key={k} value={k}>
                                {name}
                              </option>
                            ))}
                            <option value="Bạn Đồng Hành">Bạn Đồng Hành</option>
                            {!castOptions.some(([k]) => k === m.from) && m.from !== "Bạn Đồng Hành" && <option value={m.from}>{m.from}</option>}
                          </select>
                          <input
                            value={m.text}
                            maxLength={LIMITS.phoneText}
                            onChange={(e) => updatePhone({ messages: panel.phone!.messages.map((mm, j) => (j === i ? { ...mm, text: e.target.value } : mm)) })}
                            aria-label="Nội dung tin nhắn"
                          />
                          <button type="button" className="studio-icon" onClick={() => updatePhone({ messages: panel.phone!.messages.filter((_, j) => j !== i) })} aria-label="Xóa tin nhắn">
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                      {panel.phone.messages.length < LIMITS.phoneMessages && (
                        <button type="button" className="link-button" onClick={() => updatePhone({ messages: [...panel.phone!.messages, { from: "mochi", text: "" }] })}>
                          <Plus size={14} aria-hidden="true" /> Thêm tin nhắn
                        </button>
                      )}
                      <input value={panel.phone.status ?? ""} maxLength={40} placeholder="Dòng nhỏ cuối (ví dụ: Đã xem bởi 32 người)" onChange={(e) => updatePhone({ status: e.target.value || undefined })} />
                    </div>
                  )}
                  <p className="survey-muted small">Mẹo: “Nhân bản” khung rồi chỉ đổi nét mặt và lời thoại sẽ nhanh hơn làm lại từ đầu.</p>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ③ góc chuyên viên */}
      {tab === "goc-cv" && (
        <div className="studio-page" role="tabpanel" id="panel-goc-cv" aria-labelledby="tab-goc-cv">
          <section className="studio-card">
            <h2>Góc chuyên viên</h2>
            <p className="studio-hint">Lời nhắn của chuyên viên hiện ở cuối truyện (sau khung “Hết truyện”), mỗi ý một dòng.</p>
            {[0, 1, 2].map((i) => (
              <label key={i} className="studio-note">
                Ý {i + 1}
                <textarea
                  rows={3}
                  maxLength={LIMITS.counselorNote}
                  placeholder={i === 0 ? "Ví dụ: Điểm số không nói lên giá trị của bạn." : "Có thể để trống"}
                  value={story.counselorNote[i] ?? ""}
                  onChange={(e) =>
                    update((s) => {
                      const notes = [...s.counselorNote];
                      while (notes.length < 3) notes.push("");
                      notes[i] = e.target.value;
                      return { ...s, counselorNote: notes };
                    })
                  }
                />
                <span className="studio-count">
                  {(story.counselorNote[i] ?? "").length}/{LIMITS.counselorNote}
                </span>
              </label>
            ))}
            <label className="studio-note">
              Tin nhắn gợi ý khi học sinh bấm “Kể với Bạn Đồng Hành”
              <textarea rows={3} maxLength={LIMITS.chatMessage} value={story.chatMessage} onChange={(e) => update((s) => ({ ...s, chatMessage: e.target.value }))} />
            </label>
          </section>
          <aside className="studio-card studio-card-side">
            <span className="studio-sec-label">Trước khi đăng</span>
            {problems.length ? (
              <ul className="studio-checklist">
                {problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            ) : (
              <p className="studio-ready">
                <CheckCircle2 size={18} aria-hidden="true" /> Truyện đã đủ phần, đăng được rồi.
              </p>
            )}
            <button type="button" className="btn btn-outline" onClick={() => setPreview(true)}>
              <Eye size={16} aria-hidden="true" /> Xem thử như học sinh
            </button>
          </aside>
        </div>
      )}

      <form
        action={actions.remove.bind(null, id)}
        onSubmit={(e) => {
          if (!confirm("Xóa hẳn truyện này? Không khôi phục được.")) e.preventDefault();
          else setDirty(false);
        }}
        className="studio-delete"
      >
        <button type="submit" className="link-button studio-delete">
          <Trash2 size={15} aria-hidden="true" /> Xóa truyện
        </button>
      </form>

      {castEdit && (
        <CastDialog
          key={castEdit.member.id}
          initial={castEdit.member}
          isNew={castEdit.isNew}
          onSave={saveCast}
          onDelete={() => deleteCast(castEdit.member)}
          onClose={() => setCastEdit(null)}
        />
      )}

      {preview && (
        <div className="studio-preview" onClick={() => setPreview(false)}>
          <div className="studio-preview-box" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="studio-icon-btn studio-preview-close" onClick={() => setPreview(false)} aria-label="Đóng xem thử">
              <X size={20} />
            </button>
            <p className="comic-draft">Xem thử: học sinh sẽ đọc truyện như thế này</p>
            <h1 className="studio-preview-title">{story.title || "(Chưa đặt tên)"}</h1>
            <ComicReader story={toStory(id, story)} />
          </div>
        </div>
      )}
    </div>
  );
}
