import { cleanAnswers, riskOf, wantsContact, type PillarAnswers } from "@/lib/pillars";

// kiểm tra phiếu trước khi lưu: chỉ giữ câu có trên phiếu + đáp án hợp lệ, thiếu câu thì từ chối

export const CONTACT_MAX = 200;

export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  // bỏ ký tự điều khiển, gộp khoảng trắng
  const text = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : null;
}

export function sanitizeAnswers(raw: unknown): PillarAnswers | null {
  return cleanAnswers(raw, true);
}

// HS chọn để lại liên lạc, hoặc có dấu hiệu nguy cơ (lúc đó mời để lại kể cả khi đang ẩn danh)
export function contactAllowed(answers: PillarAnswers): boolean {
  return wantsContact(answers) || riskOf(answers).risk;
}

export function sanitizeContact(raw: unknown, answers: PillarAnswers): string | null {
  return contactAllowed(answers) ? cleanText(raw, CONTACT_MAX) : null;
}
