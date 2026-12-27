"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type PointerEvent as ReactPointerEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Columns3,
  Copy,
  Eye,
  EyeOff,
  MessageCircle,
  Plus,
  Save,
  Send,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import ComicPanel, { ACTOR_WIDTH, ComicActor, sideOf } from "@/components/comic/ComicPanel";
import ComicReader from "@/components/comic/ComicReader";
import ComicScene from "@/components/comic/ComicScene";
import { CHARACTERS, type CharacterKey } from "@/components/comic/characters";
import type { ComicResult } from "@/app/chuyen-vien/truyen/actions";
import { toStory, type Actor, type Bubble, type Panel, type Phone, type StudioStory } from "@/lib/comics";
import { CHARACTER_KEYS, LIMITS, SCENE_KEYS, SCENE_LABELS, publishProblems } from "@/lib/comicStudio";
import StudioGuide from "@/components/studio/StudioGuide";
import StudioSplitter from "@/components/studio/StudioSplitter";
import { MOODS, type MoodKey } from "@/lib/moods";

type Sec = "intro" | "ending" | number;
type Sel = { type: "actor" | "bubble"; index: number } | null;
type Actions = {
  save: (id: string, raw: unknown) => Promise<ComicResult>;
  publish: (id: string, raw: unknown, published: boolean) => Promise<ComicResult>;
  remove: (id: string) => Promise<void>;
};
type Drop = { kind: "actor"; who: CharacterKey } | { kind: "bubble"; bubble: "say" | "think" } | { kind: "scene"; scene: Panel["scene"] };

const DND_TYPE = "application/x-mochi";
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(v * 10) / 10));
const actorHeight = (scale = 1) => (ACTOR_WIDTH * scale * 0.84) / 0.75; // khung 4:3, nhân vật 100x84
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function panelsOf(s: StudioStory, sec: Sec): Panel[] {
  if (sec === "intro") return s.intro;
  if (sec === "ending") return s.ending;
  return s.options[sec]?.panels ?? [];
}
function withPanels(s: StudioStory, sec: Sec, panels: Panel[]): StudioStory {
  if (sec === "intro") return { ...s, intro: panels };
  if (sec === "ending") return { ...s, ending: panels };
  return { ...s, options: s.options.map((o, i) => (i === sec ? { ...o, panels } : o)) };
}
function secName(s: StudioStory, sec: Sec) {
  if (sec === "intro") return "Mở đầu";
  if (sec === "ending") return "Kết";
  return `Lựa chọn ${sec + 1}: ${s.options[sec]?.label || "(chưa có chữ)"}`;
}

// độ rộng mặc định (px) của 3 cột kéo được; khung tranh ở giữa lấy phần còn lại
type Layout = { side: number; palette: number; props: number };
const DEFAULT_LAYOUT: Layout = { side: 290, palette: 200, props: 260 };
const COL_LIMITS: Record<keyof Layout, [number, number]> = { side: [220, 560], palette: [150, 420], props: [220, 560] };
const CANVAS_MIN = 320; // khung tranh ko nhỏ hơn
const SPLIT = 16; // bề rộng thanh kéo
const LAYOUT_KEY = "mochi-studio-layout";
const LAYOUT_KEYS = Object.keys(DEFAULT_LAYOUT) as (keyof Layout)[];

// màn hình hẹp hơn tổng độ rộng đã chỉnh -> co bớt (cột trái, rồi cột phải, rồi kho hình) cho khung tranh còn ≥ CANVAS_MIN
// ko sửa độ rộng đã lưu, màn hình rộng lại thì trở về như đã chỉnh
function fitLayout(pref: Layout, bodyW: number | null, propsInRow: boolean): Layout {
  if (!bodyW) return pref;
  const out = { ...pref };
  const need = () => out.side + SPLIT + out.palette + SPLIT + CANVAS_MIN + (propsInRow ? SPLIT + out.props : 0);
  const order: (keyof Layout)[] = propsInRow ? ["side", "props", "palette"] : ["side", "palette"];
  for (const k of order) {
    const over = need() - bodyW;
    if (over <= 0) break;
    out[k] = Math.max(COL_LIMITS[k][0], out[k] - over);
  }
  return out;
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
  const [sec, setSec] = useState<Sec>("intro");
  const [pi, setPi] = useState(0);
  const [sel, setSel] = useState<Sel>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; problems?: string[] } | null>(null);
  const [preview, setPreview] = useState(false);
  const artRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ sec: Sec; pi: number; type: "actor" | "bubble"; index: number; sx: number; sy: number; ox: number; oy: number; rect: DOMRect } | null>(null);

  // độ rộng các cột (kéo thanh giữa các cột để đổi), nhớ trong trình duyệt cho lần sau
  const [layout, setLayout] = useState<Layout>(DEFAULT_LAYOUT);
  const layoutLoaded = useRef(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  // bề rộng vùng làm việc + cột Nội dung khung có nằm cùng hàng ko (màn ≥ 1251px)
  const [screen, setScreen] = useState<{ bodyW: number | null; propsInRow: boolean }>({ bodyW: null, propsInRow: true });
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? "null");
      if (saved && LAYOUT_KEYS.every((k) => Number.isFinite(saved[k]))) {
        const clamp = (k: keyof Layout) => Math.min(Math.max(Math.round(saved[k]), COL_LIMITS[k][0]), COL_LIMITS[k][1]);
        setLayout({ side: clamp("side"), palette: clamp("palette"), props: clamp("props") });
      }
    } catch {
      // trình duyệt chặn lưu thì thôi, dùng mặc định
    }
    layoutLoaded.current = true;
  }, []);
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const measure = () =>
      setScreen({ bodyW: Math.round(el.getBoundingClientRect().width), propsInRow: window.matchMedia("(min-width: 1251px)").matches });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!layoutLoaded.current) return;
    try {
      localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
    } catch {
      // ko lưu được cũng ko sao
    }
  }, [layout]);
  const setCol = (k: keyof Layout) => (px: number) => setLayout((l) => ({ ...fitLayout(l, screen.bodyW, screen.propsInRow), [k]: px }));
  const resetCol = (k: keyof Layout) => () => setLayout((l) => ({ ...l, [k]: DEFAULT_LAYOUT[k] }));
  const layoutChanged = LAYOUT_KEYS.some((k) => layout[k] !== DEFAULT_LAYOUT[k]);
  // độ rộng đang hiện (đã co cho vừa màn hình)
  const cols = fitLayout(layout, screen.bodyW, screen.propsInRow);
  // kéo tới đâu thì khung tranh vẫn còn ≥ CANVAS_MIN
  const room = () => {
    const bodyW = bodyRef.current?.getBoundingClientRect().width ?? screen.bodyW ?? 1200;
    const inRow = window.matchMedia("(min-width: 1251px)").matches;
    const used = cols.side + SPLIT + cols.palette + SPLIT + CANVAS_MIN + (inRow ? SPLIT + cols.props : 0);
    return bodyW - used; // còn dư bao nhiêu px
  };
  const limitsOf = (k: keyof Layout) => () => ({ min: COL_LIMITS[k][0], max: Math.min(COL_LIMITS[k][1], cols[k] + room()) });
  const layoutStyle = {
    "--studio-side": `${cols.side}px`,
    "--studio-palette": `${cols.palette}px`,
    "--studio-props": `${cols.props}px`,
  } as CSSProperties;

  const panels = panelsOf(story, sec);
  const panel: Panel | undefined = panels[pi];

  function update(fn: (s: StudioStory) => StudioStory) {
    setStory(fn);
    setDirty(true);
    setMsg(null);
  }
  function setPanel(fn: (p: Panel) => Panel) {
    update((s) => withPanels(s, sec, panelsOf(s, sec).map((p, i) => (i === pi ? fn(p) : p))));
  }
  function choose(next: Sec, index = 0) {
    setSec(next);
    setPi(index);
    setSel(null);
  }

  // kéo nhân vật/bong bóng trong khung (chuột hoặc tay)
  useEffect(() => {
    function move(e: PointerEvent) {
      const d = drag.current;
      if (!d) return;
      const dx = ((e.clientX - d.sx) / d.rect.width) * 100;
      const dy = ((e.clientY - d.sy) / d.rect.height) * 100;
      setStory((s) =>
        withPanels(
          s,
          d.sec,
          panelsOf(s, d.sec).map((p, i) => {
            if (i !== d.pi) return p;
            if (d.type === "actor") {
              const actors = (p.actors ?? []).map((a, j) => {
                if (j !== d.index) return a;
                const w = ACTOR_WIDTH * (a.scale ?? 1);
                const moved = { ...a, x: clamp(d.ox + dx, 0, 100 - w), y: clamp(d.oy + dy, 0, 100 - actorHeight(a.scale) + 4) };
                return { ...moved, at: sideOf(moved) };
              });
              return { ...p, actors };
            }
            const bubbles = (p.bubbles ?? []).map((b, j) =>
              j === d.index ? { ...b, x: clamp(d.ox + dx, 0, 100 - (b.w ?? 45)), y: clamp(d.oy + dy, 0, 92) } : b,
            );
            return { ...p, bubbles };
          }),
        ),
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
      if (!sel || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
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
    const el = type === "actor" ? panel?.actors?.[index] : panel?.bubbles?.[index];
    if (!rect || !el) return;
    drag.current = { sec, pi, type, index, sx: e.clientX, sy: e.clientY, ox: el.x ?? 0, oy: el.y ?? 0, rect };
  }

  // --- thêm mảnh ---
  function addActor(who: CharacterKey, cx?: number, cy?: number) {
    if (!panel) return;
    if ((panel.actors?.length ?? 0) >= LIMITS.actors) return setMsg({ ok: false, text: `Mỗi khung tối đa ${LIMITS.actors} nhân vật.` });
    const x = clamp((cx ?? 50) - ACTOR_WIDTH / 2, 0, 100 - ACTOR_WIDTH);
    const y = clamp(cy !== undefined ? cy - actorHeight() / 2 : 66, 0, 100 - actorHeight() + 4);
    const a: Actor = { who, mood: "binh-thuong", at: "center", x, y, scale: 1 };
    a.at = sideOf(a);
    setPanel((p) => ({ ...p, actors: [...(p.actors ?? []), a] }));
    setSel({ type: "actor", index: panel.actors?.length ?? 0 });
  }
  function addBubble(kind: "say" | "think", cx?: number, cy?: number) {
    if (!panel) return;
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

  // --- khung ---
  function addPanel() {
    if (panels.length >= LIMITS.panels) return setMsg({ ok: false, text: `Mỗi phần tối đa ${LIMITS.panels} khung.` });
    const scene = panel?.scene ?? "lop-hoc";
    update((s) => withPanels(s, sec, [...panelsOf(s, sec), { scene }]));
    setPi(panels.length);
    setSel(null);
  }
  function duplicatePanel() {
    if (!panel) return;
    if (panels.length >= LIMITS.panels) return setMsg({ ok: false, text: `Mỗi phần tối đa ${LIMITS.panels} khung.` });
    update((s) => {
      const list = [...panelsOf(s, sec)];
      list.splice(pi + 1, 0, clone(list[pi]));
      return withPanels(s, sec, list);
    });
    setPi(pi + 1);
    setSel(null);
  }
  function deletePanel() {
    if (!panel || !confirm("Xóa khung này?")) return;
    update((s) => withPanels(s, sec, panelsOf(s, sec).filter((_, i) => i !== pi)));
    setPi(Math.max(0, pi - 1));
    setSel(null);
  }
  function movePanel(dir: -1 | 1) {
    const to = pi + dir;
    if (to < 0 || to >= panels.length) return;
    update((s) => {
      const list = [...panelsOf(s, sec)];
      [list[pi], list[to]] = [list[to], list[pi]];
      return withPanels(s, sec, list);
    });
    setPi(to);
  }

  // --- lựa chọn ở ngã rẽ ---
  function addOption() {
    if (story.options.length >= LIMITS.options) return;
    update((s) => ({ ...s, options: [...s.options, { label: "", good: true, panels: [] }] }));
  }
  function removeOption(i: number) {
    if (story.options.length <= 2 || !confirm("Xóa lựa chọn này và các khung của nó?")) return;
    update((s) => ({ ...s, options: s.options.filter((_, j) => j !== i) }));
    if (typeof sec === "number") choose(sec === i ? "intro" : sec > i ? sec - 1 : sec);
  }
  const setOption = (i: number, patch: Partial<StudioStory["options"][number]>) =>
    update((s) => ({ ...s, options: s.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) }));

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
  const problems = publishProblems(story);

  const actor = sel?.type === "actor" ? panel?.actors?.[sel.index] : undefined;
  const bubble = sel?.type === "bubble" ? panel?.bubbles?.[sel.index] : undefined;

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
          {layoutChanged && (
            <button type="button" className="btn btn-outline btn-sm studio-layout-reset" onClick={() => setLayout(DEFAULT_LAYOUT)} title="Đưa độ rộng các cột về như ban đầu">
              <Columns3 size={16} aria-hidden="true" /> Bố cục mặc định
            </button>
          )}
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

      <div className="studio-body" ref={bodyRef}>
        {/* cột trái: thông tin truyện + các phần */}
        <aside className="studio-side">
          <h2>Thông tin truyện</h2>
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
            <textarea rows={2} value={story.summary} maxLength={LIMITS.summary} onChange={(e) => update((s) => ({ ...s, summary: e.target.value }))} />
          </label>

          <h2>Các phần của truyện</h2>
          <button type="button" className={`studio-sec ${sec === "intro" ? "is-active" : ""}`} onClick={() => choose("intro")}>
            1. Mở đầu <span>{story.intro.length} khung</span>
          </button>

          <div className="studio-branch">
            <p className="studio-sec-label">2. Ngã rẽ</p>
            <label>
              Câu hỏi cho người đọc
              <input value={story.prompt} maxLength={LIMITS.prompt} onChange={(e) => update((s) => ({ ...s, prompt: e.target.value }))} />
            </label>
            {story.options.map((o, i) => (
              <div key={i} className={`studio-option ${sec === i ? "is-active" : ""} ${o.good ? "" : "is-bad"}`}>
                <input value={o.label} maxLength={LIMITS.optionLabel} placeholder="Chữ trên nút lựa chọn" onChange={(e) => setOption(i, { label: e.target.value })} />
                <div className="studio-option-row">
                  <select value={o.good ? "tot" : "chua-tot"} onChange={(e) => setOption(i, { good: e.target.value === "tot" })} aria-label="Loại lựa chọn">
                    <option value="tot">Lựa chọn tốt → đi tới Kết</option>
                    <option value="chua-tot">Chưa tốt → mời chọn lại</option>
                  </select>
                  <button type="button" className="link-button" onClick={() => choose(i)}>
                    {o.panels.length} khung
                  </button>
                  {story.options.length > 2 && (
                    <button type="button" className="studio-icon" onClick={() => removeOption(i)} aria-label="Xóa lựa chọn">
                      <X size={15} />
                    </button>
                  )}
                </div>
              </div>
            ))}
            {story.options.length < LIMITS.options && (
              <button type="button" className="link-button" onClick={addOption}>
                <Plus size={15} aria-hidden="true" /> Thêm lựa chọn
              </button>
            )}
            <label>
              Lời mời chọn lại (sau lựa chọn chưa tốt)
              <input value={story.retryPrompt} maxLength={LIMITS.prompt} onChange={(e) => update((s) => ({ ...s, retryPrompt: e.target.value }))} />
            </label>
          </div>

          <button type="button" className={`studio-sec ${sec === "ending" ? "is-active" : ""}`} onClick={() => choose("ending")}>
            3. Kết <span>{story.ending.length} khung</span>
          </button>

          <h2>Góc chuyên viên</h2>
          <p className="studio-hint">Lời nhắn của chuyên viên hiện ở cuối truyện, mỗi ý một dòng.</p>
          {[0, 1, 2].map((i) => (
            <label key={i} className="studio-note">
              Ý {i + 1}
              <textarea
                rows={4}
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
        </aside>

        {/* các khung của phần đang chọn */}
        <StudioSplitter
          label="Độ rộng cột Thông tin truyện"
          side="left"
          value={cols.side}
          limits={limitsOf("side")}
          onChange={setCol("side")}
          onReset={resetCol("side")}
        />

        <section className="studio-main">
          <div className="studio-strip-head">
            <h2>{secName(story, sec)}</h2>
            <div>
              <button type="button" className="btn btn-soft btn-sm" onClick={addPanel}>
                <Plus size={15} aria-hidden="true" /> Thêm khung
              </button>
              {panel && (
                <>
                  <button type="button" className="btn btn-outline btn-sm" onClick={duplicatePanel} title="Tạo khung giống hệt để sửa tiếp">
                    <Copy size={15} aria-hidden="true" /> Nhân bản
                  </button>
                  <button type="button" className="studio-icon" onClick={() => movePanel(-1)} disabled={pi === 0} aria-label="Đưa khung lên trước">
                    <ArrowLeft size={16} />
                  </button>
                  <button type="button" className="studio-icon" onClick={() => movePanel(1)} disabled={pi === panels.length - 1} aria-label="Đưa khung ra sau">
                    <ArrowRight size={16} />
                  </button>
                  <button type="button" className="studio-icon is-danger" onClick={deletePanel} aria-label="Xóa khung">
                    <Trash2 size={16} />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="studio-strip">
            {panels.map((p, i) => (
              <div
                key={i}
                role="button"
                tabIndex={0}
                aria-label={`Khung ${i + 1}`}
                aria-pressed={i === pi}
                className={`studio-thumb ${i === pi ? "is-active" : ""}`}
                onClick={() => {
                  setPi(i);
                  setSel(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setPi(i);
                    setSel(null);
                  }
                }}
              >
                <span className="studio-thumb-num">{i + 1}</span>
                <ComicPanel panel={p} />
              </div>
            ))}
          </div>

          {!panel ? (
            <p className="studio-empty">
              {typeof sec === "number" && story.options[sec]?.good
                ? "Lựa chọn này chưa có khung riêng: học sinh chọn xong sẽ đi thẳng tới phần Kết. Bấm “Thêm khung” nếu muốn kể thêm."
                : "Phần này chưa có khung. Bấm “Thêm khung” để bắt đầu."}
            </p>
          ) : (
            <div className="studio-editor">
              {/* kho mảnh ghép */}
              <div className="studio-palette">
                <p className="studio-sec-label">Phông nền</p>
                <div className="studio-scenes">
                  {SCENE_KEYS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      draggable
                      onDragStart={dragData({ kind: "scene", scene: k })}
                      className={`studio-scene ${panel.scene === k ? "is-active" : ""}`}
                      onClick={() => setPanel((p) => ({ ...p, scene: k }))}
                      title={SCENE_LABELS[k]}
                    >
                      <ComicScene scene={k} />
                      <span>{SCENE_LABELS[k]}</span>
                    </button>
                  ))}
                </div>
                <p className="studio-sec-label">Nhân vật (kéo vào khung)</p>
                <div className="studio-chars">
                  {CHARACTER_KEYS.map((k) => (
                    <button key={k} type="button" draggable onDragStart={dragData({ kind: "actor", who: k })} onClick={() => addActor(k)} className="studio-char" title={`Thêm ${CHARACTERS[k].name}`}>
                      <ComicActor actor={{ who: k, mood: "binh-thuong", at: "center" }} size={48} />
                      <span>{CHARACTERS[k].name}</span>
                    </button>
                  ))}
                </div>
                <p className="studio-sec-label">Bong bóng</p>
                <div className="studio-bubbles">
                  <button type="button" draggable onDragStart={dragData({ kind: "bubble", bubble: "say" })} onClick={() => addBubble("say")} className="studio-bubble-btn">
                    <MessageCircle size={16} aria-hidden="true" /> Lời nói
                  </button>
                  <button type="button" draggable onDragStart={dragData({ kind: "bubble", bubble: "think" })} onClick={() => addBubble("think")} className="studio-bubble-btn is-think">
                    Suy nghĩ…
                  </button>
                </div>
              </div>

              <StudioSplitter
                label="Độ rộng cột Phông nền, nhân vật"
                side="left"
                value={cols.palette}
                limits={limitsOf("palette")}
                onChange={setCol("palette")}
                onReset={resetCol("palette")}
              />

              {/* khung đang làm */}
              <div className="studio-canvas" onDragOver={(e) => e.preventDefault()} onDrop={onDrop} onPointerDown={() => setSel(null)}>
                <ComicPanel panel={panel} edit={{ selected: sel, onGrab, artRef }} />
                <p className="survey-muted small">Kéo nhân vật, bong bóng để đổi chỗ. Bấm vào để chọn và sửa ở cột bên phải.</p>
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
                    <h3>{CHARACTERS[actor.who].name}</h3>
                    <p className="studio-sec-label">Nét mặt</p>
                    <div className="studio-moods">
                      {MOODS.map((m) => (
                        <button key={m.key} type="button" className={actor.mood === m.key ? "is-active" : ""} onClick={() => updateActor({ mood: m.key as MoodKey })} title={m.label}>
                          <ComicActor actor={{ ...actor, gray: 0, mood: m.key as MoodKey }} size={40} />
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
                    <button type="button" className="btn btn-outline btn-sm studio-delete" onClick={removeSelected}>
                      <Trash2 size={15} aria-hidden="true" /> Xóa nhân vật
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
                      <select value={bubble.who} onChange={(e) => updateBubble({ who: e.target.value as CharacterKey })}>
                        {CHARACTER_KEYS.map((k) => (
                          <option key={k} value={k}>
                            {CHARACTERS[k].name}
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
                    <button type="button" className="btn btn-outline btn-sm studio-delete" onClick={removeSelected}>
                      <Trash2 size={15} aria-hidden="true" /> Xóa bong bóng
                    </button>
                  </>
                ) : (
                  <>
                    <h3>Khung {pi + 1}</h3>
                    <label>
                      Nhãn thời gian (góc trên)
                      <input value={panel.caption ?? ""} maxLength={LIMITS.caption} placeholder="Ví dụ: Thứ Hai" onChange={(e) => setPanel((p) => ({ ...p, caption: e.target.value || undefined }))} />
                    </label>
                    <label>
                      Lời dẫn (dưới khung)
                      <textarea rows={2} maxLength={LIMITS.note} value={panel.note ?? ""} onChange={(e) => setPanel((p) => ({ ...p, note: e.target.value || undefined }))} />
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
                              {CHARACTER_KEYS.map((k) => (
                                <option key={k} value={k}>
                                  {CHARACTERS[k].name}
                                </option>
                              ))}
                              <option value="Bạn Đồng Hành">Bạn Đồng Hành</option>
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
          )}
        </section>
      </div>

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
