import { MODE_LABELS, STATUS_LABELS, slotRange, type AppointmentStatus, type Mode } from "@/lib/booking";
import { isUrgentIntake, shortSummary, type IntakeAnswers } from "@/lib/intake";
import { safeText, type SheetCell, type SheetRow, type SheetTab } from "@/lib/sheetRows";

// trang "Lịch hẹn" trong Excel online: mỗi lịch hẹn 1 dòng, lib/sheetSync.ts lo phần gửi
// Apps Script tìm dòng theo cột "Mã phiếu" (mã phiếu đặt lịch), nên cột đó phải giữ đúng tên này

export const APPOINTMENT_TAB_NAME = "Lịch hẹn";

const HEADER = [
  "Ngày hẹn",
  "Giờ hẹn",
  "Hình thức",
  "Trạng thái",
  "Biệt danh học sinh",
  "Cách liên lạc",
  "Học sinh chia sẻ trước",
  "Hỏi trước buổi hẹn",
  "Lời nhắn của chuyên viên",
  "Đặt lúc",
  "Cập nhật lúc",
  "Mã phiếu",
];

export const APPOINTMENT_TAB: SheetTab = {
  name: APPOINTMENT_TAB_NAME,
  header: HEADER,
  textCols: HEADER.length, // để nguyên chữ, Sheets khỏi tự đổi ngày giờ
  freezeCols: 2,
  widths: [20, 14, 14, 18, 20, 26, 44, 44, 36, 17, 17, 38],
};

export type AppointmentSheetSource = {
  id: string;
  starts_at: string | Date;
  mode: Mode;
  contact: string | null;
  note: string | null;
  status: AppointmentStatus;
  staff_note: string | null;
  created_at: string | Date;
  updated_at: string | Date;
  nickname: string | null;
  student_id?: string | null;
  intake?: IntakeAnswers | null; // lần "Hỏi trước buổi hẹn" gắn với lịch này
};

const VN_OFFSET_MS = 7 * 3600_000;
const WEEKDAYS = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

// giờ VN (UTC+7, ko đổi giờ)
function vn(t: string | Date) {
  const d = new Date(new Date(t).getTime() + VN_OFFSET_MS);
  const iso = d.toISOString();
  const [y, m, day] = iso.slice(0, 10).split("-");
  return { date: `${day}/${m}/${y}`, time: iso.slice(11, 16), weekday: WEEKDAYS[d.getUTCDay()] };
}

const stamp = (t: string | Date) => {
  const v = vn(t);
  return `${v.date} ${v.time}`;
};

// chờ xác nhận tô vàng (cần làm), đã xác nhận tô xanh, còn lại để trắng
const STATUS_TONE: Partial<Record<AppointmentStatus, string>> = { cho: "yellow", "xac-nhan": "green" };

const text = (v: string | null) => (v ? safeText(v) : "");

export function appointmentRow(a: AppointmentSheetSource): SheetRow {
  const start = vn(a.starts_at);
  const tone = STATUS_TONE[a.status];
  const label = STATUS_LABELS[a.status] ?? a.status;
  const cells: SheetCell[] = [
    `${start.weekday}, ${start.date}`,
    slotRange(start.time),
    MODE_LABELS[a.mode] ?? a.mode,
    tone ? { t: label, c: tone } : label,
    text(a.nickname),
    text(a.contact),
    text(a.note),
    a.intake ? (isUrgentIntake(a.intake) ? { t: text(shortSummary(a.intake)), c: "red" } : text(shortSummary(a.intake))) : "",
    text(a.staff_note),
    stamp(a.created_at),
    stamp(a.updated_at),
    a.id,
  ];
  return { id: a.id, cells: { [APPOINTMENT_TAB_NAME]: cells } };
}
