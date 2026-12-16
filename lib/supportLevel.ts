import {
  DASS_INFO,
  LEVEL_LABELS,
  protectionConcern,
  safetyConcern,
  scoreDass,
  worries,
  type Answers,
  type DassKey,
} from "@/lib/survey";

// sau khi gửi phiếu: mời để lại liên lạc kiểu "cần hỗ trợ sớm" hay kiểu nhẹ nhàng,
// kèm tóm tắt mấy điểm nổi bật (lời mềm, ko dán nhãn bệnh, ko chẩn đoán)
// trang kết quả của HS với file Excel của CV dùng chung hàm này để 2 bên thấy cùng 1 mức

export type SupportLevel = {
  high: boolean; // nên để CV liên hệ sớm
  points: string[]; // viết cho HS đọc
};

// mức 3-4 (Cao, Rất cao) là mức đỏ trên trang kết quả
const RED_LEVEL = 3;

export function supportLevel(answers: Answers): SupportLevel {
  const dass = scoreDass(answers);
  const keys = Object.keys(dass) as DassKey[];
  const red = keys.filter((k) => dass[k].level >= RED_LEVEL);
  const raised = keys.filter((k) => dass[k].level >= 2);
  const safety = safetyConcern(answers);
  const protection = protectionConcern(answers);
  const areas = worries(answers);

  const high = safety.flagged || protection || red.length > 0 || raised.length >= 2 || areas.length >= 3;

  const points: string[] = raised
    .sort((a, b) => dass[b].level - dass[a].level)
    .map((k) => `Cảm giác ${DASS_INFO[k].name.toLowerCase()} đang ở mức ${LEVEL_LABELS[dass[k].level].toLowerCase()}`);
  if (areas.length > 0) points.push(`Nhiều điều làm em bận lòng: ${areas.map((a) => a.area.toLowerCase()).join(", ")}`);
  if (protection) points.push("Có những chuyện khiến em sợ hãi hoặc bị tổn thương");
  if (safety.flagged) points.push("Có lúc em mang những suy nghĩ rất nặng nề");

  return { high, points };
}
