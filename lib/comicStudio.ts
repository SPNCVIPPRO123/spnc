// xưởng truyện: kiểm tra + làm sạch dữ liệu truyện, dùng cả server lẫn client
//
// truyện ở xưởng là các khung nối với nhau (Frame.go = next | choice | end), xem lib/comics.ts
// truyện lưu theo khuôn cũ (mở đầu -> ngã rẽ -> kết) thì tự đổi sang khung nối khung lúc đọc ra

import { isBuiltInChar, CAST_ACCS, CAST_COLORS, type CharacterKey } from "@/components/comic/characters";
import type { SceneKey } from "@/components/comic/ComicScene";
import type { Actor, Bubble, CastMember, Frame, LegacyStudioStory, Panel, Phone, StudioStory } from "@/lib/comics";
import { isMoodKey, type MoodKey } from "@/lib/moods";

export const CHARACTER_KEYS: CharacterKey[] = ["mochi", "su", "kien", "ly", "me", "co", "nhom"];

// phông nền, chia nhóm cho dễ tìm
export const SCENE_GROUPS: { label: string; keys: SceneKey[] }[] = [
  { label: "Ở trường", keys: ["lop-hoc", "hanh-lang", "thu-vien", "can-tin", "san-truong", "cong-truong", "phong-tu-van"] },
  { label: "Ở nhà", keys: ["nha", "phong-khach", "phong-ngu", "ban-hoc"] },
  { label: "Bên ngoài", keys: ["cong-vien", "duong-ve"] },
  { label: "Khác", keys: ["nen-dien-thoai"] },
];
export const SCENE_KEYS: SceneKey[] = SCENE_GROUPS.flatMap((g) => g.keys);
export const SCENE_LABELS: Record<SceneKey, string> = {
  "lop-hoc": "Lớp học",
  "hanh-lang": "Hành lang",
  "thu-vien": "Thư viện",
  "can-tin": "Căn tin",
  "san-truong": "Sân trường",
  "cong-truong": "Cổng trường",
  "phong-tu-van": "Phòng tư vấn",
  nha: "Nhà",
  "phong-khach": "Phòng khách",
  "phong-ngu": "Phòng ngủ (đêm)",
  "ban-hoc": "Bàn học (đêm)",
  "cong-vien": "Công viên",
  "duong-ve": "Đường về nhà",
  "nen-dien-thoai": "Nền điện thoại",
};

export const LIMITS = {
  title: 80,
  topic: 40,
  summary: 200,
  caption: 40,
  note: 160,
  bubble: 160,
  phoneTitle: 40,
  phoneText: 120,
  phoneMessages: 5,
  actors: 4,
  bubbles: 4,
  panels: 10, // khuôn cũ: mỗi phần tối đa 10 khung
  frames: 40, // cả truyện tối đa 40 khung
  options: 4, // mỗi câu hỏi tối đa 4 lựa chọn
  optionLabel: 80,
  prompt: 100,
  counselorNote: 200,
  counselorNotes: 4,
  chatMessage: 200,
  cast: 8,
  castName: 24,
};

export const DEFAULT_PROMPT = "Nếu là Mochi, bạn sẽ làm gì?";

const str = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, max) : "";
const num = (v: unknown, min: number, max: number, fallback?: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v * 10) / 10)) : fallback;
const isScene = (v: unknown): v is SceneKey => typeof v === "string" && (SCENE_KEYS as string[]).includes(v);
const arr = (v: unknown) => (Array.isArray(v) ? v : []);
const obj = (v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>;

type WhoOk = (v: unknown) => v is string;
const builtInOnly: WhoOk = (v): v is string => typeof v === "string" && isBuiltInChar(v);

function cleanActor(raw: Record<string, unknown>, ok: WhoOk): Actor | null {
  if (!ok(raw.who)) return null;
  const at = raw.at === "left" || raw.at === "right" ? raw.at : "center";
  const a: Actor = { who: raw.who, mood: isMoodKey(raw.mood) ? raw.mood : "binh-thuong", at };
  const gray = num(raw.gray, 0, 1);
  if (gray) a.gray = gray;
  const x = num(raw.x, 0, 100);
  if (x !== undefined) {
    a.x = x;
    a.y = num(raw.y, 0, 100, 60);
    a.scale = num(raw.scale, 0.5, 1.6, 1);
  }
  return a;
}

function cleanBubble(raw: Record<string, unknown>, ok: WhoOk): Bubble | null {
  const text = str(raw.text, LIMITS.bubble);
  if (!ok(raw.who) || !text) return null;
  const b: Bubble = { who: raw.who, text, kind: raw.kind === "think" ? "think" : "say" };
  const x = num(raw.x, 0, 100);
  if (x !== undefined) {
    b.x = x;
    b.y = num(raw.y, 0, 100, 10);
    b.w = num(raw.w, 20, 90, 45);
  }
  return b;
}

function cleanPhone(raw: unknown, ok: WhoOk): Phone | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const messages = arr(r.messages)
    .slice(0, LIMITS.phoneMessages)
    .map((m) => {
      const mm = obj(m);
      // người nhắn: nhân vật trong truyện hoặc 1 cái tên tự ghi (vd “Bạn Đồng Hành”)
      const from = ok(mm.from) ? mm.from : str(mm.from, 20);
      const text = str(mm.text, LIMITS.phoneText);
      return from && text ? { from, text } : null;
    })
    .filter((m): m is { from: string; text: string } => m !== null);
  const phone: Phone = { app: r.app === "post" ? "post" : "chat", title: str(r.title, LIMITS.phoneTitle) || "Tin nhắn", messages };
  if (ok(r.owner)) phone.owner = r.owner;
  const status = str(r.status, 40);
  if (status) phone.status = status;
  return phone;
}

export function cleanPanel(raw: unknown, ok: WhoOk = builtInOnly): Panel | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const panel: Panel = { scene: isScene(r.scene) ? r.scene : "lop-hoc" };
  const caption = str(r.caption, LIMITS.caption);
  if (caption) panel.caption = caption;
  const note = str(r.note, LIMITS.note);
  if (note) panel.note = note;
  const actors = arr(r.actors).slice(0, LIMITS.actors).map((a) => cleanActor(obj(a), ok)).filter((a): a is Actor => !!a);
  if (actors.length) panel.actors = actors;
  const bubbles = arr(r.bubbles).slice(0, LIMITS.bubbles).map((b) => cleanBubble(obj(b), ok)).filter((b): b is Bubble => !!b);
  if (bubbles.length) panel.bubbles = bubbles;
  const phone = cleanPhone(r.phone, ok);
  if (phone) panel.phone = phone;
  return panel;
}

const FRAME_ID = /^k[0-9a-z]{1,12}$/;
const CAST_ID = /^nv[0-9a-z]{1,12}$/;

function cleanCast(v: unknown): CastMember[] {
  const seen = new Set<string>();
  const out: CastMember[] = [];
  for (const raw of arr(v).slice(0, LIMITS.cast)) {
    const r = obj(raw);
    const id = typeof r.id === "string" && CAST_ID.test(r.id) && !seen.has(r.id) ? r.id : "";
    const name = str(r.name, LIMITS.castName);
    if (!id || !name) continue;
    seen.add(id);
    const m: CastMember = {
      id,
      name,
      color: typeof r.color === "string" && r.color in CAST_COLORS ? r.color : "dao",
      acc: typeof r.acc === "string" && r.acc in CAST_ACCS ? r.acc : "khong",
    };
    if (r.group === true) m.group = true;
    out.push(m);
  }
  return out;
}

const cleanNotes = (v: unknown) => arr(v).slice(0, LIMITS.counselorNotes).map((n) => str(n, LIMITS.counselorNote));

// --- khuôn cũ ---

const cleanPanels = (v: unknown) => arr(v).slice(0, LIMITS.panels).map((p) => cleanPanel(p)).filter((p): p is Panel => !!p);

export function cleanLegacy(raw: unknown): LegacyStudioStory {
  const r = obj(raw);
  return {
    title: str(r.title, LIMITS.title),
    topic: str(r.topic, LIMITS.topic),
    summary: str(r.summary, LIMITS.summary),
    coverMood: isMoodKey(r.coverMood) ? (r.coverMood as MoodKey) : "buon",
    intro: cleanPanels(r.intro),
    prompt: str(r.prompt, LIMITS.prompt) || DEFAULT_PROMPT,
    options: arr(r.options)
      .slice(0, LIMITS.options)
      .map((o) => {
        const oo = obj(o);
        return { label: str(oo.label, LIMITS.optionLabel), good: oo.good !== false, panels: cleanPanels(oo.panels) };
      }),
    retryPrompt: str(r.retryPrompt, LIMITS.prompt) || "Mochi vẫn còn những lựa chọn khác. Thử lại nhé:",
    ending: cleanPanels(r.ending),
    counselorNote: cleanNotes(r.counselorNote),
    chatMessage: str(r.chatMessage, LIMITS.chatMessage),
  };
}

// mở đầu -> câu hỏi ở khung cuối mở đầu -> mỗi lựa chọn 1 nhánh
// lựa chọn tốt: nhánh nối sang Kết · lựa chọn chưa tốt: nhánh quay về khung câu hỏi để chọn lại
export function legacyToStudio(t: LegacyStudioStory): StudioStory {
  const frames: Frame[] = [];
  let n = 0;
  const chain = (panels: Panel[]) => {
    const fs: Frame[] = panels.map((panel) => ({ id: `k${++n}`, panel, go: "end" }));
    fs.forEach((f, i) => {
      if (i < fs.length - 1) {
        f.go = "next";
        f.next = fs[i + 1].id;
      }
    });
    frames.push(...fs);
    return fs;
  };
  const intro = chain(t.intro.length ? t.intro : [{ scene: "lop-hoc" }]);
  const ask = intro[intro.length - 1];
  const ending = chain(t.ending);
  const endStart = ending[0]?.id;
  const choices = t.options.map((o) => {
    const fs = chain(o.panels);
    const last = fs[fs.length - 1];
    if (last && (!o.good || endStart)) {
      last.go = "next";
      last.next = o.good ? endStart : ask.id;
    }
    return { label: o.label, to: fs[0]?.id ?? (o.good ? (endStart ?? "") : "") };
  });
  if (choices.length) {
    ask.go = "choice";
    ask.prompt = t.prompt;
    ask.choices = choices;
    delete ask.next;
  }
  const story: StudioStory = {
    v: 2,
    title: t.title,
    topic: t.topic,
    summary: t.summary,
    coverMood: t.coverMood,
    start: intro[0].id,
    frames,
    cast: [],
    counselorNote: t.counselorNote,
    chatMessage: t.chatMessage,
  };
  // xếp lại theo thứ tự đọc cho gọn
  const pos = new Map(frameOrder(story).map((id, i) => [id, i]));
  story.frames = [...frames].sort((a, b) => (pos.get(a.id) ?? 0) - (pos.get(b.id) ?? 0));
  return story;
}

// --- bản mới ---

export function cleanStory(raw: unknown): StudioStory {
  const r = obj(raw);
  if (r.v !== 2 && (Array.isArray(r.intro) || Array.isArray(r.options) || Array.isArray(r.ending))) {
    return legacyToStudio(cleanLegacy(raw));
  }
  const cast = cleanCast(r.cast);
  const castIds = new Set(cast.map((c) => c.id));
  const ok: WhoOk = (v): v is string => typeof v === "string" && (isBuiltInChar(v) || castIds.has(v));

  const seen = new Set<string>();
  const kept: { id: string; raw: Record<string, unknown> }[] = [];
  for (const f of arr(r.frames).slice(0, LIMITS.frames)) {
    const ff = obj(f);
    if (typeof ff.id === "string" && FRAME_ID.test(ff.id) && !seen.has(ff.id)) {
      seen.add(ff.id);
      kept.push({ id: ff.id, raw: ff });
    }
  }
  const ref = (v: unknown) => (typeof v === "string" && seen.has(v) ? v : "");
  const frames: Frame[] = kept.map(({ id, raw: f }) => {
    const go = f.go === "next" || f.go === "choice" ? f.go : "end";
    const frame: Frame = { id, panel: cleanPanel(f.panel, ok) ?? { scene: "lop-hoc" }, go };
    if (go === "next") frame.next = ref(f.next);
    const x = num(f.x, 0, MAP.MAX), y = num(f.y, 0, MAP.MAX);
    if (x !== undefined && y !== undefined) {
      frame.x = Math.round(x);
      frame.y = Math.round(y);
    }
    if (go === "choice") {
      frame.prompt = str(f.prompt, LIMITS.prompt);
      frame.choices = arr(f.choices)
        .slice(0, LIMITS.options)
        .map((c) => ({ label: str(obj(c).label, LIMITS.optionLabel), to: ref(obj(c).to) }));
    }
    return frame;
  });
  if (!frames.length) frames.push({ id: "k1", panel: { scene: "lop-hoc" }, go: "end" });
  return {
    v: 2,
    title: str(r.title, LIMITS.title),
    topic: str(r.topic, LIMITS.topic),
    summary: str(r.summary, LIMITS.summary),
    coverMood: isMoodKey(r.coverMood) ? (r.coverMood as MoodKey) : "buon",
    start: ref(r.start) || frames[0].id,
    frames,
    cast,
    counselorNote: cleanNotes(r.counselorNote),
    chatMessage: str(r.chatMessage, LIMITS.chatMessage),
  };
}

// các khung mà khung này dẫn tới (theo thứ tự lựa chọn)
export function linkTargets(f: Frame): string[] {
  if (f.go === "next") return f.next ? [f.next] : [];
  if (f.go === "choice") return (f.choices ?? []).map((c) => c.to).filter(Boolean);
  return [];
}

// --- sơ đồ truyện ---
// chưa kéo khung nào: tự xếp, đi từ khung mở đầu, lựa chọn đầu đi thẳng cùng hàng, lựa chọn sau mở hàng mới bên dưới
// đã kéo: mỗi khung nằm đúng chỗ CV đặt (frame.x, frame.y)
// khung chưa nối vào truyện (học sinh ko đọc tới) xếp ở các hàng cuối
export const MAP = { CW: 120, TH: 90, CH: 116, GX: 60, GY: 32, PAD: 16, SNAP: 8, MAX: 6000 } as const;
export type MapCell = { id: string; num: number; col: number; row: number; orphan: boolean; x: number; y: number };
// back = mũi tên quay ngược về khung đã đọc trước đó (vòng lại để chọn lại)
export type MapEdge = { from: string; to: string; choice?: number; back: boolean };
export type MapLayout = { cells: Map<string, MapCell>; edges: MapEdge[]; width: number; height: number; manual: boolean };

const hasPos = (f: Frame) => typeof f.x === "number" && typeof f.y === "number";
export const isManualMap = (s: StudioStory) => s.frames.some(hasPos);
// các mũi tên của 1 khung: [khung tới, số lựa chọn (-1 = đọc tiếp)]
const links = (f: Frame): [string, number][] =>
  f.go === "next" ? (f.next ? [[f.next, -1]] : []) : f.go === "choice" ? (f.choices ?? []).map((c, i): [string, number] => [c.to, i]).filter(([t]) => !!t) : [];

export function layoutMap(s: StudioStory): MapLayout {
  const { CW, CH, GX, GY, PAD } = MAP;
  const byId = new Map(s.frames.map((f) => [f.id, f]));
  const cells = new Map<string, MapCell>();
  const backs = new Set<string>();
  const onPath = new Set<string>();
  let lastRow = -1;
  let count = 0;
  let orphan = false;
  function place(id: string, col: number, row: number) {
    const f = byId.get(id);
    if (!f || cells.has(id)) return;
    cells.set(id, { id, num: ++count, col, row, orphan, x: 0, y: 0 });
    lastRow = Math.max(lastRow, row);
    onPath.add(id);
    let first = true;
    for (const [t, i] of links(f)) {
      if (!byId.has(t)) continue;
      if (onPath.has(t)) backs.add(`${id}>${i}`);
      if (cells.has(t)) continue;
      if (first) place(t, col + 1, row);
      else place(t, col + 1, lastRow + 1);
      first = false;
    }
    onPath.delete(id);
  }
  if (byId.has(s.start)) place(s.start, 0, 0);
  orphan = true;
  for (const f of s.frames) if (!cells.has(f.id)) place(f.id, 0, lastRow + 1);

  const manual = isManualMap(s);
  if (!manual) {
    for (const c of cells.values()) {
      c.x = PAD + c.col * (CW + GX);
      c.y = PAD + c.row * (CH + GY);
    }
  } else {
    // khung mới chưa có chỗ: xếp 1 hàng ngay dưới các khung đã đặt
    let bottom = PAD - GY;
    for (const f of s.frames) if (hasPos(f)) bottom = Math.max(bottom, f.y! + CH);
    let k = 0;
    for (const f of s.frames) {
      const c = cells.get(f.id)!;
      if (hasPos(f)) {
        c.x = f.x!;
        c.y = f.y!;
      } else {
        c.x = PAD + k++ * (CW + GX);
        c.y = bottom + GY;
      }
    }
  }

  const edges: MapEdge[] = [];
  for (const f of s.frames) for (const [to, i] of links(f)) if (cells.has(to)) edges.push({ from: f.id, to, choice: i < 0 ? undefined : i, back: backs.has(`${f.id}>${i}`) });
  let width = 0;
  let height = 0;
  for (const c of cells.values()) {
    width = Math.max(width, c.x + CW + PAD);
    height = Math.max(height, c.y + CH + PAD + 28); // chừa chỗ cho mũi tên vòng dưới đáy
  }
  return { cells, edges, width, height, manual };
}

// ghi lại chỗ đang hiện của mọi khung (trước khi CV kéo khung đầu tiên)
export function freezeMap(s: StudioStory): StudioStory {
  const { cells } = layoutMap(s);
  return { ...s, frames: s.frames.map((f) => ({ ...f, x: cells.get(f.id)!.x, y: cells.get(f.id)!.y })) };
}
// bỏ hết chỗ đã kéo, quay về tự xếp
export function clearMap(s: StudioStory): StudioStory {
  return {
    ...s,
    frames: s.frames.map((f) => {
      const { x: _x, y: _y, ...rest } = f;
      return rest;
    }),
  };
}
// chỗ trống cho 1 khung mới, ngay bên phải khung near (đụng khung khác thì xuống dưới)
export function placeNear(s: StudioStory, near: string): { x: number; y: number } {
  const { CW, CH, GX, GY, PAD } = MAP;
  const { cells } = layoutMap(s);
  const c = cells.get(near);
  const x = c ? c.x + CW + GX : PAD;
  let y = c ? c.y : PAD;
  const boxes = [...cells.values()];
  const hit = () => boxes.some((b) => Math.abs(b.x - x) < CW + 12 && Math.abs(b.y - y) < CH + 12);
  for (let k = 0; k < 80 && hit(); k++) y += CH + GY;
  return { x, y };
}

// nối mũi tên trên sơ đồ
// next = chấm đọc tiếp, choice = số lựa chọn, add = dấu + (thêm 1 mũi tên nữa)
export type MapHandle = { kind: "next" } | { kind: "choice"; index: number } | { kind: "add" };

export function linkFrame(s: StudioStory, from: string, h: MapHandle, to: string): StudioStory {
  if (from === to || !s.frames.some((f) => f.id === to)) return s;
  return {
    ...s,
    frames: s.frames.map((f): Frame => {
      if (f.id !== from) return f;
      if (h.kind === "next") return { ...f, go: "next", next: to };
      if (h.kind === "choice") {
        if (f.go !== "choice" || !f.choices?.[h.index]) return f;
        return { ...f, choices: f.choices.map((c, i) => (i === h.index ? { ...c, to } : c)) };
      }
      // add
      if (f.go === "end" || (f.go === "next" && !f.next)) return { ...f, go: "next", next: to };
      if (f.go === "next") {
        if (f.next === to) return f;
        // đang đọc tiếp mà kéo thêm mũi tên -> thành 2 lựa chọn
        return { ...f, go: "choice", prompt: f.prompt || DEFAULT_PROMPT, choices: [{ label: "", to: f.next! }, { label: "", to }] };
      }
      const cs = f.choices ?? [];
      if (cs.some((c) => c.to === to)) return f;
      const empty = cs.findIndex((c) => !c.to);
      if (empty >= 0) return { ...f, choices: cs.map((c, i) => (i === empty ? { ...c, to } : c)) };
      if (cs.length >= LIMITS.options) return f;
      return { ...f, choices: [...cs, { label: "", to }] };
    }),
  };
}

export function unlinkFrame(s: StudioStory, from: string, h: MapHandle): StudioStory {
  return {
    ...s,
    frames: s.frames.map((f): Frame => {
      if (f.id !== from) return f;
      if (h.kind === "next" && f.go === "next") return { ...f, next: "" };
      if (h.kind === "choice" && f.go === "choice") return { ...f, choices: (f.choices ?? []).map((c, i) => (i === h.index ? { ...c, to: "" } : c)) };
      return f;
    }),
  };
}

// thứ tự đọc (số khung hiện cho CV): khung mở đầu là khung 1
export function frameOrder(s: StudioStory): string[] {
  return [...layoutMap(s).cells.values()].sort((a, b) => a.num - b.num).map((c) => c.id);
}

// kiểm tra cả truyện: problems = chưa đăng được, byFrame = lỗi từng khung (hiện chấm đỏ trên sơ đồ)
export function checkStory(s: StudioStory) {
  const { cells } = layoutMap(s);
  const n = (id: string) => cells.get(id)?.num ?? 0;
  const byFrame = new Map<string, string[]>();
  const problems: string[] = [];
  if (!s.title) problems.push("Truyện chưa có tên (điền ở thẻ “Thông tin truyện”).");

  const ordered = [...s.frames].sort((a, b) => n(a.id) - n(b.id));
  for (const f of ordered) {
    const list: string[] = [];
    if (f.go === "next" && !f.next) list.push("chưa chọn đi tiếp sang khung nào");
    if (f.go === "choice") {
      const cs = f.choices ?? [];
      if (!f.prompt) list.push("chưa có câu hỏi cho học sinh");
      if (cs.length < 2) list.push("cần ít nhất 2 lựa chọn");
      if (cs.some((c) => !c.label)) list.push("có lựa chọn chưa có chữ");
      if (cs.some((c) => !c.to)) list.push("có lựa chọn chưa nối tới khung nào");
    }
    if (list.length) {
      byFrame.set(f.id, list);
      for (const t of list) problems.push(`Khung ${n(f.id)}: ${t}.`);
    }
  }

  const reach = [...cells.values()].filter((c) => !c.orphan).map((c) => c.id);
  const byId = new Map(s.frames.map((f) => [f.id, f]));
  const ends = reach.filter((id) => byId.get(id)?.go === "end");
  if (!ends.length) {
    problems.push("Chưa có khung nào là “Hết truyện”: ở khung cuối, phần “Sau khung này” chọn “Hết truyện”.");
  } else if (!byFrame.size) {
    // từ khung nào cũng phải có đường tới “Hết truyện”, ko thì học sinh đi vòng mãi
    const canEnd = new Set(ends);
    let grew = true;
    while (grew) {
      grew = false;
      for (const id of reach) {
        if (canEnd.has(id)) continue;
        if (linkTargets(byId.get(id)!).some((t) => canEnd.has(t))) {
          canEnd.add(id);
          grew = true;
        }
      }
    }
    const stuck = reach.filter((id) => !canEnd.has(id));
    if (stuck.length) {
      for (const id of stuck) byFrame.set(id, ["đi vòng mãi, không tới được “Hết truyện”"]);
      problems.push(`Khung ${stuck.map(n).join(", ")}: học sinh sẽ đi vòng mãi, không tới được “Hết truyện”.`);
    }
  }
  if (!s.counselorNote.some((t) => t.trim())) problems.push("Góc chuyên viên cần ít nhất 1 ý.");
  const orphans = [...cells.values()].filter((c) => c.orphan).map((c) => c.id);
  return { problems, byFrame, orphans };
}

// mấy chỗ còn thiếu trước khi đăng, rỗng = đăng được
export function publishProblems(s: StudioStory): string[] {
  return checkStory(s).problems;
}

export function nextFrameId(frames: Frame[]): string {
  let max = 0;
  for (const f of frames) {
    const m = /^k(\d+)$/.exec(f.id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `k${max + 1}`;
}

export function nextCastId(cast: CastMember[]): string {
  let max = 0;
  for (const c of cast) {
    const m = /^nv(\d+)$/.exec(c.id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `nv${max + 1}`;
}

// --- đổi bố cục cũ (trái/giữa/phải) sang toạ độ x, y ---

const SIDE_X = { left: 5, center: 36.5, right: 68 };

export function toFreePanel(p: Panel): Panel {
  const actors = p.actors?.map((a) =>
    a.x !== undefined
      ? a
      : { ...a, x: p.phone && a.at === "left" ? 4 : SIDE_X[a.at], y: p.phone ? 62 : 66, scale: p.phone && a.at === "left" ? 1.1 : 1 },
  );
  const sideOf = (who: string) => p.actors?.find((a) => a.who === who)?.at ?? "center";
  const bubbles = p.bubbles?.map((b, i) => {
    if (b.x !== undefined) return b;
    if (p.phone) return { ...b, x: 3, y: 16 + i * 18, w: 38 };
    const side = sideOf(b.who);
    const w = 60;
    return { ...b, x: side === "left" ? 3 : side === "right" ? 97 - w : (100 - w) / 2, y: 13 + i * 17, w };
  });
  return { ...p, ...(actors ? { actors } : {}), ...(bubbles ? { bubbles } : {}) };
}

export function toFreeStory(s: StudioStory): StudioStory {
  return { ...s, frames: s.frames.map((f) => ({ ...f, panel: toFreePanel(f.panel) })) };
}

// truyện mới: để sẵn 3 khung đã nối (1 câu hỏi, 1 nhánh quay lại chọn lại, 1 kết) cho CV sửa
export function blankStory(): StudioStory {
  return {
    v: 2,
    title: "",
    topic: "",
    summary: "",
    coverMood: "buon",
    start: "k1",
    frames: [
      {
        id: "k1",
        panel: {
          caption: "Thứ Hai",
          scene: "lop-hoc",
          actors: [{ who: "mochi", mood: "binh-thuong", at: "center", x: 36.5, y: 66, scale: 1 }],
          bubbles: [{ who: "mochi", text: "Nhập suy nghĩ của Mochi ở đây…", kind: "think", x: 27, y: 14, w: 46 }],
        },
        go: "choice",
        prompt: DEFAULT_PROMPT,
        choices: [
          { label: "Im lặng, tự chịu đựng một mình", to: "k2" },
          { label: "Đến gặp cô tư vấn tâm lý", to: "k3" },
        ],
      },
      {
        id: "k2",
        panel: {
          caption: "Một tuần sau",
          scene: "phong-ngu",
          actors: [{ who: "mochi", mood: "met-moi", at: "center", gray: 0.8, x: 36.5, y: 66, scale: 1 }],
          bubbles: [{ who: "mochi", text: "Nhập suy nghĩ của Mochi ở đây…", kind: "think", x: 27, y: 14, w: 46 }],
        },
        go: "next",
        next: "k1",
      },
      {
        id: "k3",
        panel: {
          caption: "Phòng tư vấn",
          scene: "phong-tu-van",
          actors: [
            { who: "co", mood: "binh-yen", at: "left", x: 5, y: 66, scale: 1 },
            { who: "mochi", mood: "binh-thuong", at: "right", x: 68, y: 66, scale: 1 },
          ],
          bubbles: [{ who: "co", text: "Nhập lời cô tư vấn ở đây…", kind: "say", x: 3, y: 14, w: 60 }],
        },
        go: "end",
      },
    ],
    cast: [],
    counselorNote: ["", "", ""],
    chatMessage: "Mình vừa đọc truyện của Mochi. Mình cũng đang gặp chuyện giống vậy, mình nên làm gì?",
  };
}

// bản sao truyện mẫu để CV sửa
export function sampleCopy(t: LegacyStudioStory): StudioStory {
  const s = legacyToStudio(cleanLegacy(t));
  return toFreeStory({ ...s, title: `${t.title} (bản sao)`.slice(0, LIMITS.title) });
}
