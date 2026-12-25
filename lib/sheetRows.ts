import type { SubmissionRow } from "@/lib/staffData";
import { EXPORT_HEADER, exportRow } from "@/lib/exportRows";
import { GAME_FILTER, PILLARS, SAFETY, answerLabel, isPillarForm, type PillarAnswers } from "@/lib/pillars";

// dựng dữ liệu gửi sang Google Sheets (lib/sheetSync.ts lo phần gửi)
// trang "Ẩn danh": phiếu ko để lại liên lạc · trang "Liên lạc": phiếu có để lại liên lạc
// cột đầu giống file Excel, sau đó là từng câu trả lời (A1, A2, …) để nhóm phân tích
// trang "Câu hỏi" ghi mã câu -> nội dung câu hỏi để tra

export const TABS = { anon: "Ẩn danh", contact: "Liên lạc", questions: "Câu hỏi" } as const;

const CONTACT_ONLY = new Set(["Liên lạc học sinh để lại", "Để lại ở đâu", "Biệt danh", "Để lại liên lạc lúc"]);
const ANON_KEEP = EXPORT_HEADER.flatMap((h, i) => (CONTACT_ONLY.has(h) ? [] : [i]));

// thứ tự câu giống lúc làm phiếu: câu lọc game HG nằm sau H6
const ITEMS = [
  ...PILLARS.flatMap((p) => {
    const list = p.items.map((it) => ({ id: it.id, pillar: p, item: it as { text: string; reverse?: boolean; thptOnly?: boolean; key?: string } }));
    if (p.key === "H") list.splice(6, 0, { id: GAME_FILTER.id, pillar: p, item: { text: GAME_FILTER.text } });
    return list;
  }),
  ...SAFETY.items.map((it) => ({ id: it.id, pillar: null, item: it as { text: string; reverse?: boolean; thptOnly?: boolean; key?: string } })),
];
export const ITEM_IDS = ITEMS.map((x) => x.id);

export type Cell = string | number;
export type SheetRow = { id: string; tab: string; level: string; values: Cell[] };

export function sheetHeaders(): Record<string, string[]> {
  return {
    [TABS.anon]: [...ANON_KEEP.map((i) => EXPORT_HEADER[i]), ...ITEM_IDS],
    [TABS.contact]: [...EXPORT_HEADER, ...ITEM_IDS],
  };
}

// số cột tóm tắt đầu mỗi trang, mấy cột này để dạng chữ (giữ số 0 đầu số điện thoại)
export const TEXT_COLS = { [TABS.anon]: ANON_KEEP.length, [TABS.contact]: EXPORT_HEADER.length };

// ô HS tự gõ (liên lạc) mà bắt đầu bằng = + - @ thì Sheets tưởng là công thức -> thêm dấu cách phía trước
const safeCell = (v: string) => (/^[=+\-@]/.test(v) ? ` ${v}` : v);

// thang 1–5 giữ dạng số cho dễ tính, mấy câu còn lại ghi chữ
function rawValue(id: string, v: PillarAnswers[string] | undefined): Cell {
  if (v === undefined) return "";
  if (typeof v === "number") return v;
  return answerLabel(id, v);
}

export function sheetRow(r: SubmissionRow): SheetRow {
  const full = exportRow(r).map(safeCell);
  const hasContact = !!r.contact;
  const a = r.answers as PillarAnswers;
  const items = ITEM_IDS.map((id) => (isPillarForm(a) ? rawValue(id, a[id]) : ""));
  return {
    id: r.id,
    tab: hasContact ? TABS.contact : TABS.anon,
    level: full[0],
    values: [...(hasContact ? full : ANON_KEEP.map((i) => full[i])), ...items],
  };
}

export function sheetQuestions(): string[][] {
  const rows = ITEMS.map(({ id, pillar, item }) => {
    const text = pillar?.prefix ? `${pillar.prefix.replace("…", "")} ${item.text}` : item.text;
    const scale = id.startsWith("AT")
      ? "Có / Không / Em không muốn trả lời"
      : id === GAME_FILTER.id
        ? "Có / Không"
        : pillar?.kind === "truefalse"
          ? "Đúng / Sai / Em chưa chắc"
          : "1 Không bao giờ … 5 Luôn luôn";
    const notes = [
      item.reverse && "câu đảo (tính 6 − điểm)",
      item.thptOnly && "chỉ THPT",
      item.key && `đáp án: ${item.key === "d" ? "Đúng" : "Sai"}`,
      id === GAME_FILTER.id && "chọn Không thì bỏ qua H7–H10",
      id === "AT5" && "chỉ hỏi khi AT1–AT4 có câu trả lời Có",
    ].filter(Boolean);
    return [id, pillar?.name ?? SAFETY.name, text, scale, notes.join("; ")];
  });
  return [["Mã câu", "Chủ đề", "Câu hỏi", "Cách trả lời", "Ghi chú"], ...rows];
}
