// Đọc nhanh 1 phút: mỗi bài tin của Bộ rút lại thành 3-5 thẻ ngắn
// Gemini viết nháp, CV đọc lại sửa rồi mới đăng (/chuyen-vien/doc-nhanh)
// file này client cũng dùng: chỉ có type + hàm kiểm tra, ko có key

import { isMoodKey, type MoodKey } from "@/lib/moods";

export type QuickCard = { title: string; text: string; mood: MoodKey };

export type QuickRead = {
  postId: number;
  title: string;
  link: string;
  cards: QuickCard[];
  forStudents: boolean;
  published: boolean;
  updatedAt: string;
};

export const CARD_MIN = 3;
export const CARD_MAX = 5;
export const CARD_TITLE_MAX = 80;
export const CARD_TEXT_MAX = 400;
export const ARTICLE_MAX = 15000;

// kiểm tra + làm sạch thẻ (cả bản Gemini viết lẫn bản CV sửa)
export function cleanCards(raw: unknown): QuickCard[] | null {
  if (!Array.isArray(raw) || raw.length < CARD_MIN || raw.length > CARD_MAX) return null;
  const cards: QuickCard[] = [];
  for (const c of raw) {
    const title = typeof c?.title === "string" ? c.title.replace(/\s+/g, " ").trim() : "";
    const text = typeof c?.text === "string" ? c.text.replace(/[ \t]+/g, " ").trim() : "";
    if (!title || !text || title.length > CARD_TITLE_MAX || text.length > CARD_TEXT_MAX) return null;
    cards.push({ title, text, mood: isMoodKey(c?.mood) ? c.mood : "binh-yen" });
  }
  return cards;
}
