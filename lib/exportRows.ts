import type { SubmissionRow } from "@/lib/staffData";
import { DASS_INFO, LEVEL_LABELS, legacyNeedsFollowUp, scoreDass, worries, type DassKey } from "@/lib/legacySurvey";
import {
  BAND_LABEL,
  PILLARS,
  chosenPillars,
  isPillarForm,
  levelOf,
  needsFollowUp,
  pillarScores,
  riskOf,
  traitScores,
} from "@/lib/pillars";
import { checkQuality, durationSummary, qualitySummary } from "@/lib/surveyQuality";

// dựng từng dòng cho file Excel của CV (route /chuyen-vien/xuat-excel gọi)
// phiếu cũ 9 phần vẫn xuất được, điểm DASS-21 nằm ở cột "Kết quả mẫu cũ"

export const TZ = "Asia/Ho_Chi_Minh";
export const SCORED = PILLARS.filter((p) => p.kind !== "profile");

export function time(v: string | Date | null | undefined): string {
  if (!v) return "";
  return new Date(v).toLocaleString("vi-VN", { timeZone: TZ, dateStyle: "short", timeStyle: "short" });
}

export const LEVELS = ["Khẩn cấp", "Có nguy cơ", "Cần liên hệ sớm", "Nên để ý", "Bình thường"];

// mức độ chung của phiếu (dùng chung cho Excel, Sheets, bộ lọc trang CV)
// 0 khẩn cấp: AT5 "Có" · 1 có nguy cơ: AT1–AT4, B9 · 2 cần liên hệ sớm: có chủ đề đỏ
// 3 nên để ý: có chủ đề vàng · 4 bình thường: các chủ đề đều xanh
export function rowLevel(r: SubmissionRow): number {
  if (isPillarForm(r.answers)) {
    const risk = riskOf(r.answers);
    if (risk.urgent) return 0;
    if (risk.risk) return 1;
    if (needsFollowUp(r.answers)) return 2;
    return pillarScores(r.answers).some((s) => s.band === "warn") ? 3 : 4;
  }
  if (r.urgent) return 0;
  if (r.safety || r.protection) return 1;
  if (legacyNeedsFollowUp(r.answers)) return 2;
  return Object.values(scoreDass(r.answers)).some((d) => d.level >= 1) ? 3 : 4;
}

export function exportRow(r: SubmissionRow): string[] {
  const contact = [
    r.contact ?? "",
    r.contact ? (r.contact_later ? "Khung mời sau kết quả" : "Lúc làm phiếu") : "",
    r.nickname ?? "",
  ];
  const tail = (alerts: string[]) => [alerts.join("; "), r.status === "da-xu-ly" ? "Đã xử lý" : "Chưa xử lý", r.id];

  if (isPillarForm(r.answers)) {
    const a = r.answers;
    const risk = riskOf(a);
    const scores = pillarScores(a);
    const byKey = Object.fromEntries(scores.map((s) => [s.key, s]));
    const top = scores.find((s) => s.band !== "ok");
    const traits = traitScores(a);
    const level = rowLevel(r);
    return [
      LEVELS[level],
      ...contact,
      levelOf(a) ?? "",
      "10 trụ cột",
      time(r.created_at),
      time(r.contact_at),
      String(chosenPillars(a).length),
      top ? `${top.name} (${top.score})` : "",
      ...SCORED.map((p) => (byKey[p.key] ? `${byKey[p.key].score} · ${BAND_LABEL[byKey[p.key].band].toLowerCase()}` : "")),
      traits ? traits.map((t) => `${t.name} ${t.score}`).join(", ") : "",
      "",
      ...((q) => [durationSummary(q), qualitySummary(q)])(checkQuality(a)),
      ...tail([risk.urgent ? "KHẨN: AT5 trả lời “Có”" : "", risk.risk ? `Nguy cơ: ${risk.ids.join(", ")}` : ""].filter(Boolean)),
    ];
  }

  // phiếu cũ
  const a = r.answers;
  const dass = scoreDass(a);
  const level = rowLevel(r);
  const legacy = [
    ...(Object.keys(DASS_INFO) as DassKey[]).map((k) => `${DASS_INFO[k].name}: ${LEVEL_LABELS[dass[k].level]}`),
    ...worries(a).map((w) => `bận lòng về ${w.area.toLowerCase()}`),
  ].join("; ");
  return [
    LEVELS[level],
    ...contact,
    `Lớp ${String(a.A1 ?? "")}`,
    "Mẫu cũ 9 phần",
    time(r.created_at),
    time(r.contact_at),
    "",
    "",
    ...SCORED.map(() => ""),
    "",
    legacy,
    "",
    "",
    ...tail(
      [
        r.urgent && "KHẨN: C5 trả lời “Có”",
        r.safety && !r.urgent && "Phần 8 (an toàn)",
        r.protection && "Có thể bị bạo lực/xâm hại",
      ].filter((x): x is string => typeof x === "string"),
    ),
  ];
}


export const EXPORT_HEADER = [
  "Mức độ",
  "Liên lạc học sinh để lại",
  "Để lại ở đâu",
  "Biệt danh",
  "Cấp / lớp",
  "Mẫu phiếu",
  "Gửi lúc",
  "Để lại liên lạc lúc",
  "Số chủ đề đã làm",
  "Mặt cần chú ý nhất",
  ...SCORED.map((p) => p.name),
  "Tính cách",
  "Kết quả mẫu cũ",
  "Thời gian làm bài",
  "Độ tin cậy bài làm",
  "Cảnh báo",
  "Trạng thái",
  "Mã phiếu",
];

export const EXPORT_WIDTHS = [16, 34, 20, 16, 10, 14, 16, 16, 10, 26, ...SCORED.map(() => 16), 40, 40, 22, 44, 30, 12, 38];

// khẩn cấp -> có nguy cơ -> cần liên hệ sớm -> bình thường, cùng mức thì giữ thứ tự cũ (phiếu mới trước)
export function exportRows(rows: SubmissionRow[]): string[][] {
  return rows.map(exportRow).sort((x, y) => LEVELS.indexOf(x[0]) - LEVELS.indexOf(y[0]));
}
