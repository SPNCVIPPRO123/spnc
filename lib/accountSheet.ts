import { LEVELS, rowLevel, time } from "@/lib/exportRows";
import { SOURCE_LABEL, isUrgentIntake, missingReason, optionLabel, shortSummary, type IntakeAnswers, type IntakeSource } from "@/lib/intake";
import { formatSlot } from "@/lib/booking";
import type { SubmissionRow } from "@/lib/staffData";
import { safeText, type SheetCell, type SheetRow, type SheetTab } from "@/lib/sheetRows";

// 2 trang trong Excel online, lib/sheetSync.ts lo phần gửi:
//   "Tài khoản": mỗi tài khoản học sinh 1 dòng. Chỉ có biệt danh, KHÔNG có tên đăng nhập hay mật khẩu
//                (web đã hứa với HS: chuyên viên chỉ thấy biệt danh)
//   "Hỏi trước buổi hẹn": mỗi lần HS trả lời phần hỏi trước buổi hẹn 1 dòng
// Apps Script tìm dòng theo cột "Mã phiếu", nên cột đó phải giữ đúng tên này (ở đây là mã tài khoản / mã lần hỏi)

export const ACCOUNT_TAB_NAME = "Tài khoản";
export const INTAKE_TAB_NAME = "Hỏi trước buổi hẹn";

const ACCOUNT_HEADER = [
  "Biệt danh",
  "Tạo tài khoản lúc",
  "Số phiếu khảo sát",
  "Phiếu gần nhất",
  "Liên lạc để lại gần nhất",
  "Số lịch hẹn",
  "Lịch hẹn sắp tới",
  "Hỏi trước buổi hẹn gần nhất",
  "Cần chuyên viên xem ngay",
  "Mã phiếu",
];

export const ACCOUNT_TAB: SheetTab = {
  name: ACCOUNT_TAB_NAME,
  header: ACCOUNT_HEADER,
  textCols: ACCOUNT_HEADER.length,
  freezeCols: 1,
  widths: [20, 17, 10, 30, 30, 10, 28, 50, 16, 38],
};

const INTAKE_HEADER = [
  "Lúc",
  "Biệt danh học sinh",
  "Hỏi ở đâu",
  "Cần chuyên viên xem ngay",
  "Vấn đề chính",
  "Học sinh ghi thêm",
  "Mức ảnh hưởng",
  "Mức an toàn",
  "Mong muốn",
  "Cách liên lạc",
  "Lịch hẹn đã đặt",
  "Mã phiếu",
];

export const INTAKE_TAB: SheetTab = {
  name: INTAKE_TAB_NAME,
  header: INTAKE_HEADER,
  textCols: INTAKE_HEADER.length,
  freezeCols: 2,
  widths: [16, 20, 20, 18, 18, 30, 14, 14, 20, 26, 28, 38],
};

export type AccountSource = {
  id: string;
  nickname: string;
  created_at: string | Date;
  surveys: number;
  last_survey: Pick<SubmissionRow, "answers" | "urgent" | "safety" | "protection" | "created_at"> | null;
  contact: string | null;
  appointments: number;
  next_appt: string | Date | null;
  last_intake: { answers: IntakeAnswers; created_at: string } | null;
  urgent_open: boolean;
};

export type IntakeSheetSource = {
  id: string;
  source: IntakeSource;
  answers: IntakeAnswers;
  urgent: boolean;
  seen: boolean;
  contact: string | null;
  created_at: string | Date;
  nickname: string | null;
  starts_at: string | Date | null;
};

const text = (v: string | null | undefined) => (v ? safeText(v) : "");

export function accountRow(a: AccountSource): SheetRow {
  const last = a.last_survey
    ? `${time(a.last_survey.created_at)} · ${LEVELS[rowLevel(a.last_survey as SubmissionRow)]}`
    : "";
  const cells: SheetCell[] = [
    text(a.nickname),
    time(a.created_at),
    a.surveys,
    last,
    text(a.contact),
    a.appointments,
    a.next_appt ? formatSlot(a.next_appt) : "",
    a.last_intake ? text(`${time(a.last_intake.created_at)} · ${shortSummary(a.last_intake.answers)}`) : "",
    a.urgent_open ? { t: "CÓ", c: "red" } : "",
    a.id,
  ];
  return { id: a.id, cells: { [ACCOUNT_TAB_NAME]: cells } };
}

export function intakeRow(i: IntakeSheetSource): SheetRow {
  const a = i.answers;
  const why = missingReason(a);
  const pick = (id: Parameters<typeof optionLabel>[0]) => optionLabel(id, a[id]) ?? why;
  const urgent = isUrgentIntake(a);
  const cells: SheetCell[] = [
    time(i.created_at),
    text(i.nickname) || "tài khoản đã xóa",
    SOURCE_LABEL[i.source] ?? i.source,
    urgent ? { t: i.seen ? "CÓ · đã xem" : "CÓ", c: i.seen ? "orange" : "red" } : "Không",
    pick("chuyen"),
    text(a.ghi),
    pick("anh-huong"),
    pick("an-toan"),
    pick("mong-muon"),
    text(i.contact),
    i.starts_at ? formatSlot(i.starts_at) : "",
    i.id,
  ];
  return { id: i.id, cells: { [INTAKE_TAB_NAME]: cells } };
}
