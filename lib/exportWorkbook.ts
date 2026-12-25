import type { SubmissionRow } from "@/lib/staffData";
import { EXPORT_HEADER, EXPORT_WIDTHS, LEVELS, exportRow, rowLevel, time } from "@/lib/exportRows";
import {
  BAND_LABEL,
  GAME_FILTER,
  PILLARS,
  SAFETY,
  answerLabel,
  chosenPillars,
  gReview,
  isPillarForm,
  levelOf,
  requiredIds,
  riskOf,
  scorePillar,
  traitScores,
  type Pillar,
  type PillarAnswers,
} from "@/lib/pillars";
import { sheetQuestions } from "@/lib/sheetRows";
import type { Tone, XCell, XSheet } from "@/lib/xlsx";

// file Excel của CV, tách theo từng phần của phiếu 10 trụ cột:
// - "Tổng hợp": mỗi phiếu 1 dòng (giống trước), có liên lạc + điểm từng chủ đề, phiếu mẫu cũ cũng ở đây
// - 10 sheet trụ cột (A … K): mỗi câu hỏi 1 cột, rồi điểm, mức, điểm từng mặt. Chỉ có phiếu đã làm chủ đề đó
// - "An toàn": AT1–AT5 + B9 của mọi phiếu mới
// - "Câu hỏi": mã câu -> nội dung câu, cách trả lời
// sheet trụ cột ko ghi liên lạc, muốn biết ai thì dò "Mã phiếu" ở sheet Tổng hợp

const LEVEL_TONE: Tone[] = ["red", "orange", "yellow", "green"];
const BAND_TONE = { red: "red", warn: "yellow", ok: "green" } as const;

type Row = SubmissionRow & { level: number };

// thang 1–5 ghi số để tính được, mấy câu khác ghi chữ
function answerCell(id: string, v: PillarAnswers[string] | undefined): XCell {
  if (v === undefined) return "";
  return typeof v === "number" ? v : answerLabel(id, v);
}

const levelCell = (level: number): XCell => ({ text: LEVELS[level], tone: LEVEL_TONE[level] });

// cột đầu của mọi sheet trụ cột / an toàn
const LEAD_HEADER = ["Mã phiếu", "Gửi lúc", "Cấp", "Mức độ chung"];
const LEAD_WIDTHS = [38, 16, 8, 16];
const lead = (r: Row): XCell[] => [r.id, time(r.created_at), levelOf(r.answers as PillarAnswers) ?? "", levelCell(r.level)];

// câu của 1 trụ cột theo đúng thứ tự lúc làm (câu lọc game HG nằm sau H6)
function itemsOf(p: Pillar): { id: string; text: string }[] {
  const list = p.items.map((it) => ({ id: it.id, text: p.prefix ? `${p.prefix.replace("…", "")} ${it.text}` : it.text }));
  if (p.key === "H") list.splice(6, 0, { id: GAME_FILTER.id, text: GAME_FILTER.text });
  return list;
}

// tên sheet tối đa 31 ký tự
function pillarSheetName(p: Pillar): string {
  const full = `${p.key}. ${p.name}`;
  return full.length <= 31 ? full : `${p.key}. ${p.name.replace(" và ", ", ")}`.slice(0, 31);
}

function pillarSheet(p: Pillar, rows: Row[]): XSheet {
  const items = itemsOf(p);
  const facets = p.facets ?? [];
  const isProfile = p.kind === "profile";
  const isG = p.kind === "truefalse";
  const tail = isProfile
    ? facets.map((f) => `${f.name} (0–100)`)
    : [
        "Điểm (0–100, càng cao càng cần quan tâm)",
        "Mức",
        ...(isG ? ["Câu chưa đúng hoặc chưa chắc"] : facets.map((f) => `Mặt: ${f.name} (0–100)`)),
      ];
  const header = [...LEAD_HEADER, ...items.map((it) => `${it.id}. ${it.text}`), ...tail];
  const widths = [...LEAD_WIDTHS, ...items.map(() => 20), ...tail.map(() => 18)];

  const body = rows
    .filter((r) => isPillarForm(r.answers) && chosenPillars(r.answers as PillarAnswers).includes(p.key))
    .map((r): XCell[] => {
      const a = r.answers as PillarAnswers;
      // câu HS ko được hỏi (G11–G15 với THCS, câu game khi chọn ko chơi) thì để trống
      const shown = new Set(requiredIds(p, a));
      const answers = items.map((it) => (shown.has(it.id) ? answerCell(it.id, a[it.id]) : ""));
      if (isProfile) {
        const traits = traitScores(a) ?? [];
        return [...lead(r), ...answers, ...facets.map((f) => traits.find((t) => t.id === f.id)?.score ?? "")];
      }
      const s = scorePillar(p, a);
      const band: XCell = s ? { text: BAND_LABEL[s.band], tone: BAND_TONE[s.band] } : "";
      const extra: XCell[] = isG
        ? [
            (gReview(a) ?? [])
              .filter((g) => !g.correct)
              .map((g) => g.item.id)
              .join(", "),
          ]
        : facets.map((f) => s?.facets.find((x) => x.id === f.id)?.score ?? "");
      return [...lead(r), ...answers, s?.score ?? "", band, ...extra];
    });

  return { name: pillarSheetName(p), header, rows: body, widths, headerHeight: 110, freezeCols: 1 };
}

function safetySheet(rows: Row[]): XSheet {
  const header = [
    ...LEAD_HEADER,
    ...SAFETY.items.map((it) => `${it.id}. ${it.text}`),
    "B9 (nếu có làm phần cảm xúc)",
    "Câu báo nguy cơ",
  ];
  const body = rows
    .filter((r) => isPillarForm(r.answers))
    .map((r): XCell[] => {
      const a = r.answers as PillarAnswers;
      const risk = riskOf(a);
      return [
        ...lead(r),
        ...SAFETY.items.map((it) => answerCell(it.id, a[it.id])),
        chosenPillars(a).includes("B") ? answerCell("B9", a.B9) : "",
        risk.ids.join(", "),
      ];
    });
  return {
    name: "An toàn",
    header,
    rows: body,
    widths: [...LEAD_WIDTHS, ...SAFETY.items.map(() => 22), 16, 18],
    headerHeight: 110,
    freezeCols: 1,
  };
}

// thứ tự giống sheet Tổng hợp: khẩn cấp -> có nguy cơ -> cần liên hệ sớm -> bình thường, cùng mức thì mới nhất trước
export function exportWorkbook(raw: SubmissionRow[]): XSheet[] {
  const rows: Row[] = raw
    .map((r) => ({ ...r, level: rowLevel(r) }))
    .sort((a, b) => a.level - b.level || new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const summary: XSheet = {
    name: "Tổng hợp",
    header: EXPORT_HEADER,
    rows: rows.map((r) => {
      const cells: XCell[] = exportRow(r);
      cells[0] = levelCell(r.level);
      return cells;
    }),
    widths: EXPORT_WIDTHS,
    headerHeight: 32,
  };
  const questions = sheetQuestions();
  return [
    summary,
    ...PILLARS.map((p) => pillarSheet(p, rows)),
    safetySheet(rows),
    { name: "Câu hỏi", header: questions[0], rows: questions.slice(1), widths: [10, 26, 70, 30, 34] },
  ];
}
