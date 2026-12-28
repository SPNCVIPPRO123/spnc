import type { SubmissionRow } from "@/lib/staffData";
import { EXPORT_HEADER, EXPORT_WIDTHS, LEVELS, exportRow, rowLevel, time } from "@/lib/exportRows";
import {
  ATTENTION,
  BAND_LABEL,
  GAME_FILTER,
  PILLARS,
  SAFETY,
  SELF_REPORT,
  SELF_REPORT_OPTIONS,
  answerLabel,
  chosenPillars,
  gReview,
  isPillarForm,
  levelOf,
  requiredIds,
  riskOf,
  scorePillar,
  traitScores,
  type Item,
  type Pillar,
  type PillarAnswers,
} from "@/lib/pillars";
import { qText, type QuestionTexts } from "@/lib/questionText";
import type { Tone, XCell, XSheet } from "@/lib/xlsx";

// file Excel của CV, tách theo từng phần của phiếu 10 trụ cột:
// - "Tổng hợp": mỗi phiếu 1 dòng (giống trước), có liên lạc + điểm từng chủ đề, phiếu mẫu cũ cũng ở đây
// - 10 sheet trụ cột (A … K): mỗi câu hỏi 1 cột, rồi điểm, mức, điểm từng mặt. Chỉ có phiếu đã làm chủ đề đó
// - "An toàn": AT1–AT5 + B9 của mọi phiếu mới
// - "Câu hỏi": mã câu -> nội dung câu, cách trả lời
// sheet trụ cột ko ghi liên lạc, muốn biết ai thì dò "Mã phiếu" ở sheet Tổng hợp

// "Nên để ý" để trắng: Excel online chỉ có 4 màu, vàng đã dùng cho "Cần liên hệ sớm"
const LEVEL_TONE: (Tone | null)[] = ["red", "orange", "yellow", null, "green"];
const BAND_TONE = { red: "red", warn: "yellow", ok: "green" } as const;

export type Row = SubmissionRow & { level: number };

// thang 1–5 ghi số để tính được, mấy câu khác ghi chữ
function answerCell(id: string, v: PillarAnswers[string] | undefined): XCell {
  if (v === undefined) return "";
  return typeof v === "number" ? v : answerLabel(id, v);
}

const levelCell = (level: number): XCell => {
  const tone = LEVEL_TONE[level];
  return tone ? { text: LEVELS[level], tone } : LEVELS[level];
};

// cột đầu của mọi sheet trụ cột / an toàn
const LEAD_HEADER = ["Mã phiếu", "Gửi lúc", "Cấp", "Mức độ chung"];
const LEAD_WIDTHS = [38, 16, 8, 16];
const lead = (r: Row): XCell[] => [r.id, time(r.created_at), levelOf(r.answers as PillarAnswers) ?? "", levelCell(r.level)];

// câu của 1 trụ cột theo đúng thứ tự lúc làm (câu lọc game HG nằm sau H6)
function itemsOf(p: Pillar, texts?: QuestionTexts): { id: string; text: string }[] {
  const list = p.items.map((it) => {
    const t = qText(it.id, it.text, texts);
    return { id: it.id, text: p.prefix ? `${p.prefix.replace("…", "")} ${t}` : t };
  });
  if (p.key === "H") list.splice(6, 0, { id: GAME_FILTER.id, text: qText(GAME_FILTER.id, GAME_FILTER.text, texts) });
  return list;
}

// tên sheet tối đa 31 ký tự
function pillarSheetName(p: Pillar): string {
  const full = `${p.key}. ${p.name}`;
  return full.length <= 31 ? full : `${p.key}. ${p.name.replace(" và ", ", ")}`.slice(0, 31);
}

export type TabSpec = Omit<XSheet, "rows">;

export function pillarSpec(p: Pillar, texts?: QuestionTexts): TabSpec {
  const items = itemsOf(p, texts);
  const facets = p.facets ?? [];
  const tail =
    p.kind === "profile"
      ? facets.map((f) => `${f.name} (0–100)`)
      : [
          "Điểm (0–100, càng cao càng cần quan tâm)",
          "Mức",
          ...(p.kind === "truefalse" ? ["Câu chưa đúng hoặc chưa chắc"] : facets.map((f) => `Mặt: ${f.name} (0–100)`)),
        ];
  return {
    name: pillarSheetName(p),
    header: [...LEAD_HEADER, ...items.map((it) => `${it.id}. ${it.text}`), ...tail],
    widths: [...LEAD_WIDTHS, ...items.map(() => 20), ...tail.map(() => 18)],
    headerHeight: 110,
    freezeCols: 1,
  };
}

// 1 dòng của sheet trụ cột, phiếu ko làm chủ đề này (hoặc phiếu mẫu cũ) thì null
export function pillarCells(p: Pillar, r: Row): XCell[] | null {
  if (!isPillarForm(r.answers)) return null;
  const a = r.answers as PillarAnswers;
  if (!chosenPillars(a).includes(p.key)) return null;
  const facets = p.facets ?? [];
  // câu HS ko được hỏi (G11–G15 với THCS, câu game khi chọn ko chơi) thì để trống
  const shown = new Set(requiredIds(p, a));
  const answers = itemsOf(p).map((it) => (shown.has(it.id) ? answerCell(it.id, a[it.id]) : ""));
  if (p.kind === "profile") {
    const traits = traitScores(a) ?? [];
    return [...lead(r), ...answers, ...facets.map((f) => traits.find((t) => t.id === f.id)?.score ?? "")];
  }
  const s = scorePillar(p, a);
  const band: XCell = s ? { text: BAND_LABEL[s.band], tone: BAND_TONE[s.band] } : "";
  const extra: XCell[] =
    p.kind === "truefalse"
      ? [
          (gReview(a) ?? [])
            .filter((g) => !g.correct)
            .map((g) => g.item.id)
            .join(", "),
        ]
      : facets.map((f) => s?.facets.find((x) => x.id === f.id)?.score ?? "");
  return [...lead(r), ...answers, s?.score ?? "", band, ...extra];
}

export const SAFETY_SPEC: TabSpec = {
  name: "An toàn",
  header: [...LEAD_HEADER, ...SAFETY.items.map((it) => `${it.id}. ${it.text}`), "B9 (nếu có làm phần cảm xúc)", "Câu báo nguy cơ"],
  widths: [...LEAD_WIDTHS, ...SAFETY.items.map(() => 22), 16, 18],
  headerHeight: 110,
  freezeCols: 1,
};

export function safetyCells(r: Row): XCell[] | null {
  if (!isPillarForm(r.answers)) return null;
  const a = r.answers as PillarAnswers;
  return [
    ...lead(r),
    ...SAFETY.items.map((it) => answerCell(it.id, a[it.id])),
    chosenPillars(a).includes("B") ? answerCell("B9", a.B9) : "",
    riskOf(a).ids.join(", "),
  ];
}

// dòng sheet Tổng hợp: giống Excel cũ, ô mức độ có tô màu
export function summaryCells(r: Row): XCell[] {
  const cells: XCell[] = exportRow(r);
  cells[0] = levelCell(r.level);
  return cells;
}

export const withLevel = (r: SubmissionRow): Row => ({ ...r, level: rowLevel(r) });

// khẩn cấp -> có nguy cơ -> cần liên hệ sớm -> nên để ý -> bình thường, cùng mức thì mới nhất trước
export function sortByLevel(raw: SubmissionRow[]): Row[] {
  return raw
    .map(withLevel)
    .sort((a, b) => a.level - b.level || new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

// trang "Câu hỏi": mã câu -> nội dung, cách trả lời, ghi chú
export function questionTable(texts?: QuestionTexts): string[][] {
  const all = [
    ...PILLARS.flatMap((p) => {
      const items = p.items.map((it) => ({ id: it.id, pillar: p as Pillar | null, it: it as Partial<Item> & { text: string } }));
      if (p.key === "H") items.splice(6, 0, { id: GAME_FILTER.id, pillar: p, it: { text: GAME_FILTER.text } });
      return items;
    }),
    ...SAFETY.items.map((it) => ({ id: it.id, pillar: null as Pillar | null, it: it as Partial<Item> & { text: string } })),
  ];
  const quality = [
    [ATTENTION.id, "Kiểm tra bài làm", ATTENTION.text, "1 Không bao giờ … 5 Luôn luôn", "câu kiểm tra chú ý, đúng là số 2; chen giữa 1 chủ đề thang 1–5 (chỉ làm phần giới tính thì hỏi ở bước gửi); không tính điểm"],
    [SELF_REPORT.id, "Kiểm tra bài làm", SELF_REPORT.text, SELF_REPORT_OPTIONS.map((o) => o.label).join(" / "), "hỏi ở bước gửi phiếu; không tính điểm"],
  ];
  const rows = all.map(({ id, pillar, it }) => {
    const edited = texts?.[id];
    const base = edited ?? it.text;
    const text = pillar?.prefix ? `${pillar.prefix.replace("…", "")} ${base}` : base;
    const scale = id.startsWith("AT")
      ? "Có / Không / Em không muốn trả lời"
      : id === GAME_FILTER.id
        ? "Có / Không"
        : pillar?.kind === "truefalse"
          ? "Đúng / Sai / Em chưa chắc"
          : "1 Không bao giờ … 5 Luôn luôn";
    const notes = [
      it.reverse && "câu đảo (tính 6 − điểm)",
      it.thptOnly && "chỉ THPT",
      it.key && `đáp án: ${it.key === "d" ? "Đúng" : "Sai"}`,
      id === GAME_FILTER.id && "chọn Không thì bỏ qua H7–H10",
      id === "AT5" && "chỉ hỏi khi AT1–AT4 có câu trả lời Có",
      edited && `đã sửa câu chữ trên web, câu gốc: “${it.text}”`,
    ].filter(Boolean);
    return [id, pillar?.name ?? SAFETY.name, text, scale, notes.join("; ")];
  });
  return [["Mã câu", "Chủ đề", "Câu hỏi", "Cách trả lời", "Ghi chú"], ...rows, ...quality];
}

export const QUESTION_WIDTHS = [10, 26, 70, 30, 34];

export function exportWorkbook(raw: SubmissionRow[], texts?: QuestionTexts): XSheet[] {
  const rows = sortByLevel(raw);
  const pick = (cells: (XCell[] | null)[]) => cells.filter((c): c is XCell[] => c !== null);
  const questions = questionTable(texts);
  return [
    { name: "Tổng hợp", header: EXPORT_HEADER, rows: rows.map(summaryCells), widths: EXPORT_WIDTHS, headerHeight: 32 },
    ...PILLARS.map((p) => ({ ...pillarSpec(p, texts), rows: pick(rows.map((r) => pillarCells(p, r))) })),
    { ...SAFETY_SPEC, rows: pick(rows.map(safetyCells)) },
    { name: "Câu hỏi", header: questions[0], rows: questions.slice(1), widths: QUESTION_WIDTHS },
  ];
}
