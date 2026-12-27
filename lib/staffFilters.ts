import type { SubmissionRow } from "@/lib/staffData";
import { LEVELS, rowLevel } from "@/lib/exportRows";
import { PILLARS, isPillarForm, levelOf, pillarScores, type PillarKey } from "@/lib/pillars";

// bộ lọc ở trang CV, file Excel dùng chung bộ lọc này
// tham số trên link: tu, den (YYYY-MM-DD) · muc · tt · ll · cap · cd · mau · q · xep · trang

export const TZ = "Asia/Ho_Chi_Minh";
export const PAGE_SIZE = 50;

export const LEVEL_FILTERS = [
  { id: "khan", label: "Khẩn cấp", levels: [0] },
  { id: "nguy-co", label: "Có nguy cơ", levels: [1] },
  { id: "canh-bao", label: "Khẩn cấp + có nguy cơ", levels: [0, 1] },
  { id: "lien-he", label: "Cần liên hệ sớm", levels: [2] },
  { id: "de-y", label: "Nên để ý", levels: [3] },
  { id: "binh-thuong", label: "Bình thường", levels: [4] },
] as const;
export type LevelFilter = (typeof LEVEL_FILTERS)[number]["id"];
export const LEVEL_IDS: LevelFilter[] = ["khan", "nguy-co", "lien-he", "de-y", "binh-thuong"]; // đúng thứ tự LEVELS

export const TOPICS = PILLARS.filter((p) => p.kind !== "profile").map((p) => ({ id: p.key, label: p.name }));

export const SORTS = [
  { id: "nguy-co", label: "Nguy cơ lên đầu" },
  { id: "moi-nhat", label: "Mới nhất trước" },
  { id: "cu-nhat", label: "Cũ nhất trước" },
] as const;

export type StaffFilters = {
  tu?: string;
  den?: string;
  muc?: LevelFilter;
  tt?: "moi" | "da-xu-ly";
  ll?: "co" | "khong";
  cap?: "THCS" | "THPT";
  cd?: PillarKey;
  mau?: "moi" | "cu";
  q?: string;
  xep?: (typeof SORTS)[number]["id"];
};

type Params = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function validDate(v: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return undefined;
  const d = new Date(`${v}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? undefined : v;
}

function pick<T extends string>(v: string, allowed: readonly T[]): T | undefined {
  return (allowed as readonly string[]).includes(v) ? (v as T) : undefined;
}

export function parseFilters(p: Params): StaffFilters {
  let tu = validDate(one(p.tu));
  let den = validDate(one(p.den));
  if (tu && den && tu > den) [tu, den] = [den, tu];
  const f: StaffFilters = {
    tu,
    den,
    muc: pick(one(p.muc), LEVEL_FILTERS.map((x) => x.id)),
    tt: pick(one(p.tt), ["moi", "da-xu-ly"] as const),
    ll: pick(one(p.ll), ["co", "khong"] as const),
    cap: pick(one(p.cap), ["THCS", "THPT"] as const),
    cd: pick(one(p.cd), TOPICS.map((t) => t.id)),
    mau: pick(one(p.mau), ["moi", "cu"] as const),
    q: one(p.q).replace(/\s+/g, " ").trim().slice(0, 100) || undefined,
    xep: pick(one(p.xep), SORTS.map((s) => s.id)),
  };
  // link cũ: ?loc=canh-bao / ?loc=moi
  const loc = one(p.loc);
  if (loc === "canh-bao" && !f.muc) f.muc = "canh-bao";
  if (loc === "moi" && !f.tt) f.tt = "moi";
  return f;
}

export function toQuery(f: StaffFilters, extra: Record<string, string | number | undefined> = {}): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...f, ...extra })) if (v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
}

export const hasFilters = (f: StaffFilters) => Object.entries(f).some(([k, v]) => k !== "xep" && v !== undefined);

// ---------- ngày giờ (giờ Việt Nam) ----------

export function todayVN(now = new Date()): string {
  return now.toLocaleDateString("sv-SE", { timeZone: TZ });
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function datePresets(now = new Date()) {
  const today = todayVN(now);
  return [
    { label: "Hôm nay", tu: today, den: today },
    { label: "7 ngày qua", tu: addDays(today, -6), den: today },
    { label: "30 ngày qua", tu: addDays(today, -29), den: today },
    { label: "Tháng này", tu: `${today.slice(0, 7)}-01`, den: today },
    { label: "Tất cả thời gian", tu: undefined, den: undefined },
  ];
}

// khoảng thời gian cho câu SQL: từ 0h ngày "tu" đến trước 0h ngày sau "den", giờ VN
export function dateBounds(f: StaffFilters): { from: string | null; to: string | null } {
  return {
    from: f.tu ? `${f.tu}T00:00:00+07:00` : null,
    to: f.den ? `${addDays(f.den, 1)}T00:00:00+07:00` : null,
  };
}

export function dateLabel(f: StaffFilters): string {
  const vn = (d: string) => d.split("-").reverse().join("/");
  if (f.tu && f.den) return f.tu === f.den ? `ngày ${vn(f.tu)}` : `${vn(f.tu)} – ${vn(f.den)}`;
  if (f.tu) return `từ ${vn(f.tu)}`;
  if (f.den) return `đến ${vn(f.den)}`;
  return "tất cả thời gian";
}

// ---------- lọc phần SQL ko làm được (cần chấm điểm) ----------

export function rowCap(r: SubmissionRow): "THCS" | "THPT" | null {
  if (isPillarForm(r.answers)) return levelOf(r.answers);
  const grade = Number(r.answers.A1); // phiếu cũ ghi lớp
  return grade >= 6 && grade <= 9 ? "THCS" : grade >= 10 && grade <= 12 ? "THPT" : null;
}

function matchesExceptLevel(r: SubmissionRow, f: StaffFilters): boolean {
  const isNew = isPillarForm(r.answers);
  if (f.mau && (f.mau === "moi") !== isNew) return false;
  if (f.cap && rowCap(r) !== f.cap) return false;
  if (f.cd) {
    if (!isNew) return false;
    const s = pillarScores(r.answers).find((x) => x.key === f.cd);
    if (!s || s.band === "ok") return false;
  }
  return true;
}

export type Filtered = {
  rows: (SubmissionRow & { level: number })[];
  levelCounts: number[]; // số phiếu mỗi mức, tính trước khi lọc mức độ
  total: number; // số phiếu sau khi lọc hết
};

export function applyFilters(raw: SubmissionRow[], f: StaffFilters): Filtered {
  const base = raw.filter((r) => matchesExceptLevel(r, f)).map((r) => ({ ...r, level: rowLevel(r) }));
  const levelCounts = LEVELS.map((_, i) => base.filter((r) => r.level === i).length);
  const allowed = f.muc ? (LEVEL_FILTERS.find((x) => x.id === f.muc)?.levels as readonly number[]) : null;
  const rows = allowed ? base.filter((r) => allowed.includes(r.level)) : base;
  const time = (r: SubmissionRow) => new Date(r.created_at).getTime();
  const xep = f.xep ?? "nguy-co";
  rows.sort((a, b) => {
    if (xep === "nguy-co") {
      // phiếu chưa xử lý xếp theo mức độ: khẩn -> có nguy cơ -> cần liên hệ sớm -> nên để ý
      // phiếu bình thường và phiếu đã xử lý xếp sau cùng; cùng mức thì mới nhất trước
      const last = LEVELS.length - 1;
      const rank = (r: typeof a) => (r.status === "moi" ? r.level : last);
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
    }
    return xep === "cu-nhat" ? time(a) - time(b) : time(b) - time(a);
  });
  return { rows, levelCounts, total: rows.length };
}
