"use server";

import { revalidatePath } from "next/cache";
import { draftQuickRead, QuickReadError } from "@/lib/gemini";
import { NEWS_SOURCE } from "@/lib/news";
import { ARTICLE_MAX, cleanCards, type QuickRead } from "@/lib/quickRead";
import { listQuickReads, removeQuickRead, saveDraft, setPublished, updateCards } from "@/lib/quickReadData";
import { isStaff } from "@/lib/staffAuth";

// Thao tác của chuyên viên ở trang /chuyen-vien/doc-nhanh. Mọi thao tác đều kiểm tra phiên đăng nhập chuyên viên,
// vì nội dung bài do trình duyệt gửi lên: chỉ người được tin cậy mới được tạo thẻ hiện cho học sinh.

export type QuickReadResult = { ok: true; items: QuickRead[] } | { ok: false; error: string };

const EXPIRED = "Phiên đăng nhập đã hết hạn. Tải lại trang và đăng nhập lại nhé.";

function validPostId(id: unknown): id is number {
  return typeof id === "number" && Number.isInteger(id) && id > 0 && id < 1e9;
}

function refreshNewsPages() {
  revalidatePath("/");
  revalidatePath("/tin-tuc");
  revalidatePath("/tin-tuc/[muc]", "page");
}

async function run(task: () => Promise<void>): Promise<QuickReadResult> {
  if (!(await isStaff())) return { ok: false, error: EXPIRED };
  try {
    await task();
    return { ok: true, items: await listQuickReads() };
  } catch (err) {
    if (err instanceof QuickReadError) return { ok: false, error: err.message };
    console.error("[doc-nhanh]", err);
    return { ok: false, error: "Có lỗi xảy ra, bạn thử lại sau nhé." };
  }
}

export async function createQuickRead(postId: number, title: string, link: string, article: string) {
  if (!validPostId(postId) || typeof title !== "string" || typeof link !== "string" || typeof article !== "string")
    return { ok: false, error: "Dữ liệu bài viết không hợp lệ." } as QuickReadResult;
  if (!link.startsWith(`${NEWS_SOURCE.url}/`)) return { ok: false, error: "Chỉ tạo thẻ cho bài của trang Bộ GD&ĐT." } as QuickReadResult;
  const cleanTitle = title.replace(/\s+/g, " ").trim().slice(0, 300);
  const text = article.replace(/\s+/g, " ").trim().slice(0, ARTICLE_MAX);
  if (text.length < 200) return { ok: false, error: "Bài này quá ngắn để tóm tắt." } as QuickReadResult;

  return run(async () => {
    const { cards, forStudents } = await draftQuickRead(cleanTitle, text);
    await saveDraft(postId, cleanTitle, link, cards, forStudents);
    refreshNewsPages();
  });
}

export async function editQuickRead(postId: number, rawCards: unknown) {
  const cards = cleanCards(rawCards);
  if (!validPostId(postId) || !cards)
    return { ok: false, error: "Mỗi thẻ cần có tiêu đề và nội dung (tiêu đề tối đa 80 ký tự, nội dung tối đa 400)." } as QuickReadResult;
  return run(async () => {
    await updateCards(postId, cards);
    refreshNewsPages();
  });
}

export async function publishQuickRead(postId: number, published: boolean) {
  if (!validPostId(postId)) return { ok: false, error: "Mã bài viết không hợp lệ." } as QuickReadResult;
  return run(async () => {
    await setPublished(postId, published === true);
    refreshNewsPages();
  });
}

export async function deleteQuickRead(postId: number) {
  if (!validPostId(postId)) return { ok: false, error: "Mã bài viết không hợp lệ." } as QuickReadResult;
  return run(async () => {
    await removeQuickRead(postId);
    refreshNewsPages();
  });
}
