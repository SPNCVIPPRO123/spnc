import { detectCrisis } from "@/lib/safety";

// "Hỏi trước buổi hẹn": vài câu ngắn để chuyên viên chuẩn bị trước khi gặp học sinh
// hỏi ở 2 chỗ: sau khi làm xong khảo sát (trang kết quả) và khi bấm Đặt lịch tham vấn. Cả 2 đều phải đăng nhập trước
// câu hỏi cố định, bấm chọn, ko dùng AI: câu trả lời chỉ gửi cho chuyên viên
// - bấm "Bỏ qua" lúc nào cũng được: chuyển qua đặt lịch luôn, ko hỏi thêm
// - câu 3 trả lời "Không chắc"/"Không", hoặc chữ học sinh ghi có ý tự hại / bị bạo lực / xâm hại:
//   dừng hỏi, khuyên tìm người lớn + gọi 111/115/113 ngay, đánh dấu CẦN CHUYÊN VIÊN XEM NGAY
// - chỉ ghi điều học sinh đã chọn, ko suy đoán

export type IntakeSource = "khao-sat" | "dat-lich";
export const SOURCE_LABEL: Record<IntakeSource, string> = { "khao-sat": "Sau khi làm khảo sát", "dat-lich": "Nút đặt lịch tham vấn" };

export const INTAKE_QUESTIONS = [
  {
    id: "chuyen",
    staff: "Vấn đề chính",
    text: "Bạn muốn được nói về chuyện gì nhất?",
    options: [
      { value: "hoc-tap", label: "Học tập" },
      { value: "gia-dinh", label: "Gia đình" },
      { value: "ban-be", label: "Bạn bè" },
      { value: "tinh-cam", label: "Tình cảm" },
      { value: "cam-xuc", label: "Cảm xúc của mình" },
      { value: "khac", label: "Chuyện khác" },
      { value: "chua-noi", label: "Chưa muốn nói" },
    ],
  },
  {
    id: "anh-huong",
    staff: "Mức ảnh hưởng",
    text: "Chuyện này ảnh hưởng đến bạn nhiều không?",
    options: [
      { value: "mot-chut", label: "Một chút" },
      { value: "kha-nhieu", label: "Khá nhiều" },
      { value: "rat-nhieu", label: "Rất nhiều" },
    ],
  },
  {
    id: "an-toan",
    staff: "Mức an toàn",
    text: "Hiện tại bạn có thấy an toàn không?",
    options: [
      { value: "co", label: "Có" },
      { value: "khong-chac", label: "Không chắc" },
      { value: "khong", label: "Không" },
    ],
  },
  {
    id: "mong-muon",
    staff: "Mong muốn",
    text: "Bạn mong điều gì ở buổi hẹn?",
    options: [
      { value: "lang-nghe", label: "Được lắng nghe" },
      { value: "giai-quyet", label: "Tìm cách giải quyết" },
      { value: "chua-biet", label: "Chưa biết" },
    ],
  },
] as const;

export type IntakeQuestionId = (typeof INTAKE_QUESTIONS)[number]["id"];
export const UNSAFE = ["khong-chac", "khong"];
export const NOTE_MAX = 300; // "Chuyện khác": học sinh ghi thêm vài chữ (ko bắt buộc)
export const INTAKE_CONTACT_MAX = 200;

export type IntakeAnswers = {
  chuyen?: string;
  "anh-huong"?: string;
  "an-toan"?: string;
  "mong-muon"?: string;
  ghi?: string; // học sinh tự ghi khi chọn "Chuyện khác"
  boQua?: boolean; // bấm "Bỏ qua" giữa chừng
  dung?: "an-toan" | "tu-khoa"; // dừng hỏi vì lý do an toàn
};

const cleanText = (v: unknown, max: number) =>
  typeof v === "string" && v.trim() ? v.normalize("NFC").replace(/\s+/g, " ").trim().slice(0, max) : undefined;

// kiểm tra dữ liệu máy học sinh gửi lên: chỉ giữ lựa chọn có trong danh sách
export function cleanIntake(raw: unknown): IntakeAnswers | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const out: IntakeAnswers = {};
  for (const q of INTAKE_QUESTIONS) {
    const v = r[q.id];
    if (typeof v === "string" && q.options.some((o) => o.value === v)) out[q.id] = v;
  }
  const ghi = out.chuyen === "khac" ? cleanText(r.ghi, NOTE_MAX) : undefined;
  if (ghi) out.ghi = ghi;
  if (r.boQua === true) out.boQua = true;
  // lý do dừng tính lại trên máy chủ, ko tin máy gửi lên
  if (out.ghi && detectCrisis(out.ghi)) out.dung = "tu-khoa";
  else if (out["an-toan"] && UNSAFE.includes(out["an-toan"])) out.dung = "an-toan";
  const answered = INTAKE_QUESTIONS.some((q) => out[q.id]);
  return answered ? out : null;
}

export const isUrgentIntake = (a: IntakeAnswers) => a.dung !== undefined;

export function optionLabel(id: IntakeQuestionId, v: string | undefined): string | undefined {
  const q = INTAKE_QUESTIONS.find((x) => x.id === id);
  return q?.options.find((o) => o.value === v)?.label;
}

// câu tiếp theo cần hỏi (null = hỏi xong hoặc phải dừng)
export function nextQuestion(a: IntakeAnswers): (typeof INTAKE_QUESTIONS)[number] | null {
  if (a.boQua || a.dung) return null;
  return INTAKE_QUESTIONS.find((q) => !a[q.id]) ?? null;
}

const lower = (s: string | undefined) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

// tóm tắt 1–2 câu cho học sinh xem lại ("Mình ghi vậy đúng chưa?")
export function studentSummary(a: IntakeAnswers): string {
  const parts: string[] = [];
  const topic = a.chuyen;
  if (topic === "chua-noi") parts.push("bạn chưa muốn nói cụ thể là chuyện gì");
  else if (topic === "khac") parts.push(a.ghi ? `bạn muốn nói về: “${a.ghi}”` : "bạn muốn nói về một chuyện khác");
  else if (topic) parts.push(`bạn muốn nói về chuyện ${lower(optionLabel("chuyen", topic))}`);
  if (a["anh-huong"]) parts.push(`chuyện này ảnh hưởng đến bạn ${lower(optionLabel("anh-huong", a["anh-huong"]))}`);
  if (a["an-toan"] === "co") parts.push("hiện tại bạn thấy an toàn");
  const wish = a["mong-muon"];
  const first = parts.length ? `Mình ghi lại: ${parts.join(", ")}.` : "Mình chưa ghi được gì.";
  if (wish === "chua-biet") return `${first} Bạn chưa biết mong điều gì ở buổi hẹn, không sao cả.`;
  if (wish) return `${first} Ở buổi hẹn, bạn mong ${lower(optionLabel("mong-muon", wish))}.`;
  return first;
}

// các dòng gửi chuyên viên: chỉ điều học sinh đã chọn, câu chưa trả lời thì ghi rõ vì sao
export function missingReason(a: IntakeAnswers): string {
  return a.dung ? "chưa hỏi (dừng lại vì an toàn)" : a.boQua ? "học sinh bỏ qua" : "không trả lời";
}

export function staffLines(a: IntakeAnswers): { label: string; value: string }[] {
  const why = missingReason(a);
  const lines: { label: string; value: string }[] = INTAKE_QUESTIONS.map((q) => ({ label: q.staff, value: optionLabel(q.id, a[q.id]) ?? why }));
  if (a.ghi) lines.splice(1, 0, { label: "Học sinh ghi thêm", value: `“${a.ghi}”` });
  lines.push({ label: "Cần chuyên viên xem ngay", value: isUrgentIntake(a) ? `CÓ (${urgentReason(a)})` : "Không" });
  return lines;
}

export function urgentReason(a: IntakeAnswers): string {
  if (a.dung === "tu-khoa") return "chữ học sinh ghi có ý tự hại, bị bạo lực hoặc xâm hại";
  if (a.dung === "an-toan") return `chọn “${optionLabel("an-toan", a["an-toan"])}” ở câu “Hiện tại bạn có thấy an toàn không?”`;
  return "";
}

// 1 dòng ngắn cho Excel online
export function shortSummary(a: IntakeAnswers): string {
  const parts = INTAKE_QUESTIONS.map((q) => optionLabel(q.id, a[q.id])).filter(Boolean) as string[];
  if (a.ghi) parts.push(`ghi: “${a.ghi}”`);
  if (isUrgentIntake(a)) parts.unshift("CẦN CHUYÊN VIÊN XEM NGAY");
  else if (a.boQua) parts.push("bỏ qua giữa chừng");
  return parts.join(" · ");
}
