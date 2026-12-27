import type { SubmissionRow } from "@/lib/staffData";
import { EXPORT_HEADER } from "@/lib/exportRows";
import {
  QUESTION_WIDTHS,
  SAFETY_SPEC,
  pillarCells,
  pillarSpec,
  questionTable,
  safetyCells,
  summaryCells,
  withLevel,
  type Row,
} from "@/lib/exportWorkbook";
import { PILLARS } from "@/lib/pillars";
import type { QuestionTexts } from "@/lib/questionText";
import type { XCell } from "@/lib/xlsx";

// dựng dữ liệu gửi sang Excel online (Google Sheets), lib/sheetSync.ts lo phần gửi
// các trang giống file Excel tải về, chỉ khác: trang Tổng hợp tách làm 2
//   "Ẩn danh"  : phiếu ko để lại liên lạc (ko có cột liên lạc, biệt danh)
//   "Liên lạc" : phiếu có để lại liên lạc
// rồi 10 trang trụ cột, trang "An toàn", trang "Câu hỏi"
// lịch hẹn nằm ở trang "Lịch hẹn" riêng (lib/appointmentSheet.ts)
// Apps Script (google-sheets/Code.gs) ko biết gì về phiếu, chỉ ghi đúng trang + cột web gửi sang

export const SHEET_FORMAT = 2; // Apps Script phải trả về đúng số này, ko thì là bản cũ

export const TABS = { anon: "Ẩn danh", contact: "Liên lạc", questions: "Câu hỏi" } as const;

const CONTACT_ONLY = new Set(["Liên lạc học sinh để lại", "Để lại ở đâu", "Biệt danh", "Để lại liên lạc lúc"]);
const ANON_KEEP = EXPORT_HEADER.flatMap((h, i) => (CONTACT_ONLY.has(h) ? [] : [i]));

// ô gửi sang Apps Script: chữ, số, hoặc chữ có tô màu
export type SheetCell = string | number | { t: string; c: string };
export type SheetTab = { name: string; header: string[]; textCols: number; freezeCols: number; widths?: number[] };
export type SheetRow = { id: string; cells: Record<string, SheetCell[]> };

// ô HS tự gõ (liên lạc) mà bắt đầu bằng = + - @ thì Sheets tưởng là công thức -> thêm dấu cách phía trước
export const safeText = (v: string) => (/^[=+\-@]/.test(v) ? ` ${v}` : v);

function toSheet(cells: XCell[]): SheetCell[] {
  return cells.map((v) => {
    if (v === null || v === undefined) return "";
    if (typeof v === "number") return Number.isFinite(v) ? v : "";
    if (typeof v === "object") return { t: safeText(v.text), c: v.tone };
    return safeText(v);
  });
}

export function sheetTabs(texts?: QuestionTexts): SheetTab[] {
  return [
    { name: TABS.anon, header: ANON_KEEP.map((i) => EXPORT_HEADER[i]), textCols: ANON_KEEP.length, freezeCols: 0 },
    { name: TABS.contact, header: EXPORT_HEADER, textCols: EXPORT_HEADER.length, freezeCols: 0 },
    ...[...PILLARS.map((p) => pillarSpec(p, texts)), SAFETY_SPEC].map((s) => ({
      name: s.name,
      header: s.header,
      textCols: 4, // Mã phiếu, Gửi lúc, Cấp, Mức độ chung
      freezeCols: 1,
      widths: s.widths,
    })),
  ];
}

// 1 phiếu -> các trang nó cần nằm (trang ko có tên trong cells thì Apps Script xóa phiếu này khỏi trang đó)
export function sheetRow(raw: SubmissionRow): SheetRow {
  const r: Row = withLevel(raw);
  const summary = summaryCells(r);
  const cells: Record<string, SheetCell[]> = {};
  if (r.contact) cells[TABS.contact] = toSheet(summary);
  else cells[TABS.anon] = toSheet(ANON_KEEP.map((i) => summary[i]));
  for (const p of PILLARS) {
    const c = pillarCells(p, r);
    if (c) cells[pillarSpec(p).name] = toSheet(c);
  }
  const s = safetyCells(r);
  if (s) cells[SAFETY_SPEC.name] = toSheet(s);
  return { id: r.id, cells };
}

export function sheetQuestions(texts?: QuestionTexts): { name: string; rows: string[][]; widths: number[] } {
  return { name: TABS.questions, rows: questionTable(texts), widths: QUESTION_WIDTHS };
}
