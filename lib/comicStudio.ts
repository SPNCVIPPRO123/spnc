// Xưởng truyện Mochi: kiểm tra và làm sạch truyện chuyên viên soạn, dùng chung cho máy chủ và trình duyệt.

import type { CharacterKey } from "@/components/comic/characters";
import type { SceneKey } from "@/components/comic/ComicScene";
import type { Actor, Bubble, Panel, Phone, StudioStory } from "@/lib/comics";
import { isMoodKey, type MoodKey } from "@/lib/moods";

export const CHARACTER_KEYS: CharacterKey[] = ["mochi", "su", "kien", "ly", "me", "co"];
export const SCENE_KEYS: SceneKey[] = ["lop-hoc", "nha", "phong-ngu", "phong-tu-van", "san-truong", "nen-dien-thoai"];
export const SCENE_LABELS: Record<SceneKey, string> = {
  "lop-hoc": "Lớp học",
  nha: "Nhà",
  "phong-ngu": "Phòng ngủ (đêm)",
  "phong-tu-van": "Phòng tư vấn",
  "san-truong": "Sân trường",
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
  panels: 10,
  options: 4,
  optionLabel: 80,
  prompt: 100,
  counselorNote: 200,
  counselorNotes: 4,
  chatMessage: 200,
};

const str = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, max) : "";
const num = (v: unknown, min: number, max: number, fallback?: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v * 10) / 10)) : fallback;
const isChar = (v: unknown): v is CharacterKey => typeof v === "string" && (CHARACTER_KEYS as string[]).includes(v);
const isScene = (v: unknown): v is SceneKey => typeof v === "string" && (SCENE_KEYS as string[]).includes(v);
const arr = (v: unknown) => (Array.isArray(v) ? v : []);

function cleanActor(raw: Record<string, unknown>): Actor | null {
  if (!isChar(raw.who)) return null;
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

function cleanBubble(raw: Record<string, unknown>): Bubble | null {
  const text = str(raw.text, LIMITS.bubble);
  if (!isChar(raw.who) || !text) return null;
  const b: Bubble = { who: raw.who, text, kind: raw.kind === "think" ? "think" : "say" };
  const x = num(raw.x, 0, 100);
  if (x !== undefined) {
    b.x = x;
    b.y = num(raw.y, 0, 100, 10);
    b.w = num(raw.w, 20, 90, 45);
  }
  return b;
}

function cleanPhone(raw: unknown): Phone | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>;
  const messages = arr(r.messages)
    .slice(0, LIMITS.phoneMessages)
    .map((m) => {
      const mm = (m ?? {}) as Record<string, unknown>;
      const from = isChar(mm.from) ? mm.from : str(mm.from, 20);
      const text = str(mm.text, LIMITS.phoneText);
      return from && text ? { from, text } : null;
    })
    .filter((m): m is { from: string; text: string } => m !== null);
  const phone: Phone = { app: r.app === "post" ? "post" : "chat", title: str(r.title, LIMITS.phoneTitle) || "Tin nhắn", messages };
  if (isChar(r.owner)) phone.owner = r.owner;
  const status = str(r.status, 40);
  if (status) phone.status = status;
  return phone;
}

export function cleanPanel(raw: unknown): Panel | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const panel: Panel = { scene: isScene(r.scene) ? r.scene : "lop-hoc" };
  const caption = str(r.caption, LIMITS.caption);
  if (caption) panel.caption = caption;
  const note = str(r.note, LIMITS.note);
  if (note) panel.note = note;
  const actors = arr(r.actors).slice(0, LIMITS.actors).map((a) => cleanActor((a ?? {}) as Record<string, unknown>)).filter((a): a is Actor => !!a);
  if (actors.length) panel.actors = actors;
  const bubbles = arr(r.bubbles).slice(0, LIMITS.bubbles).map((b) => cleanBubble((b ?? {}) as Record<string, unknown>)).filter((b): b is Bubble => !!b);
  if (bubbles.length) panel.bubbles = bubbles;
  const phone = cleanPhone(r.phone);
  if (phone) panel.phone = phone;
  return panel;
}

const cleanPanels = (v: unknown) => arr(v).slice(0, LIMITS.panels).map(cleanPanel).filter((p): p is Panel => !!p);

export function cleanTemplate(raw: unknown): StudioStory {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    title: str(r.title, LIMITS.title),
    topic: str(r.topic, LIMITS.topic),
    summary: str(r.summary, LIMITS.summary),
    coverMood: isMoodKey(r.coverMood) ? (r.coverMood as MoodKey) : "buon",
    intro: cleanPanels(r.intro),
    prompt: str(r.prompt, LIMITS.prompt) || "Nếu là Mochi, bạn sẽ làm gì?",
    options: arr(r.options)
      .slice(0, LIMITS.options)
      .map((o) => {
        const oo = (o ?? {}) as Record<string, unknown>;
        return { label: str(oo.label, LIMITS.optionLabel), good: oo.good !== false, panels: cleanPanels(oo.panels) };
      }),
    retryPrompt: str(r.retryPrompt, LIMITS.prompt) || "Mochi vẫn còn những lựa chọn khác. Thử lại nhé:",
    ending: cleanPanels(r.ending),
    counselorNote: arr(r.counselorNote).slice(0, LIMITS.counselorNotes).map((n) => str(n, LIMITS.counselorNote)),
    chatMessage: str(r.chatMessage, LIMITS.chatMessage),
  };
}

// Những chỗ còn thiếu trước khi đăng cho học sinh (rỗng = đăng được).
export function publishProblems(t: StudioStory): string[] {
  const out: string[] = [];
  if (!t.title) out.push("Truyện chưa có tên.");
  if (t.intro.length === 0) out.push("Phần Mở đầu cần ít nhất 1 khung.");
  if (t.options.length < 2) out.push("Ngã rẽ cần ít nhất 2 lựa chọn.");
  if (t.options.some((o) => !o.label)) out.push("Có lựa chọn chưa có chữ.");
  if (!t.options.some((o) => o.good)) out.push("Cần ít nhất 1 lựa chọn tốt (dẫn tới đoạn kết).");
  if (t.options.some((o) => !o.good && o.panels.length === 0)) out.push("Lựa chọn chưa tốt cần ít nhất 1 khung cho thấy hậu quả.");
  if (t.ending.length === 0) out.push("Phần Kết cần ít nhất 1 khung.");
  if (!t.counselorNote.some((n) => n.trim())) out.push("Góc chuyên viên cần ít nhất 1 dòng.");
  return out;
}

// ---------- Chuyển bố cục cũ (trái/giữa/phải) sang vị trí kéo thả ----------

const SIDE_X = { left: 5, center: 36.5, right: 68 };

export function toFreePanel(p: Panel): Panel {
  const actors = p.actors?.map((a) =>
    a.x !== undefined
      ? a
      : { ...a, x: p.phone && a.at === "left" ? 4 : SIDE_X[a.at], y: p.phone ? 62 : 66, scale: p.phone && a.at === "left" ? 1.1 : 1 },
  );
  const sideOf = (who: CharacterKey) => p.actors?.find((a) => a.who === who)?.at ?? "center";
  const bubbles = p.bubbles?.map((b, i) => {
    if (b.x !== undefined) return b;
    if (p.phone) return { ...b, x: 3, y: 16 + i * 18, w: 38 };
    const side = sideOf(b.who);
    const w = 60;
    return { ...b, x: side === "left" ? 3 : side === "right" ? 97 - w : (100 - w) / 2, y: 13 + i * 17, w };
  });
  return { ...p, ...(actors ? { actors } : {}), ...(bubbles ? { bubbles } : {}) };
}

export function toFreeTemplate(t: StudioStory): StudioStory {
  return {
    ...t,
    intro: t.intro.map(toFreePanel),
    options: t.options.map((o) => ({ ...o, panels: o.panels.map(toFreePanel) })),
    ending: t.ending.map(toFreePanel),
  };
}

// Truyện mới: vài khung gợi ý để chuyên viên sửa tiếp.
export function blankTemplate(): StudioStory {
  return {
    title: "",
    topic: "",
    summary: "",
    coverMood: "buon",
    intro: [
      {
        caption: "Thứ Hai",
        scene: "lop-hoc",
        actors: [{ who: "mochi", mood: "binh-thuong", at: "center", x: 36.5, y: 66, scale: 1 }],
        bubbles: [{ who: "mochi", text: "Nhập suy nghĩ của Mochi ở đây…", kind: "think", x: 27, y: 14, w: 46 }],
      },
    ],
    prompt: "Nếu là Mochi, bạn sẽ làm gì?",
    options: [
      { label: "Im lặng, tự chịu đựng một mình", good: false, panels: [{ caption: "Một tuần sau", scene: "phong-ngu", actors: [{ who: "mochi", mood: "met-moi", at: "center", gray: 0.8, x: 36.5, y: 66, scale: 1 }] }] },
      { label: "Kể với bạn thân", good: true, panels: [] },
      { label: "Đến gặp cô tư vấn tâm lý", good: true, panels: [] },
    ],
    retryPrompt: "Mochi vẫn còn những lựa chọn khác. Thử lại nhé:",
    ending: [
      {
        caption: "Phòng tư vấn",
        scene: "phong-tu-van",
        actors: [
          { who: "co", mood: "binh-yen", at: "left", x: 5, y: 66, scale: 1 },
          { who: "mochi", mood: "binh-thuong", at: "right", x: 68, y: 66, scale: 1 },
        ],
        bubbles: [{ who: "co", text: "Nhập lời cô tư vấn ở đây…", kind: "say", x: 3, y: 14, w: 60 }],
      },
    ],
    counselorNote: ["", "", ""],
    chatMessage: "Mình vừa đọc truyện của Mochi. Mình cũng đang gặp chuyện giống vậy, mình nên làm gì?",
  };
}
