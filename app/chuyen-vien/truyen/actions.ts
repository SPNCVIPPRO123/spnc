"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SAMPLE_TEMPLATE } from "@/lib/comics";
import { createComic, deleteComic, getComic, isComicId, saveComic, setComicPublished } from "@/lib/comicData";
import { blankTemplate, cleanTemplate, publishProblems, toFreeTemplate } from "@/lib/comicStudio";
import { isStaff } from "@/lib/staffAuth";

// Thao tác của Xưởng truyện. Truyện hiện cho học sinh nên mọi thao tác đều kiểm tra đăng nhập chuyên viên
// và làm sạch dữ liệu trước khi lưu.

export type ComicResult = { ok: true; published: boolean } | { ok: false; error: string; problems?: string[] };

const EXPIRED: ComicResult = { ok: false, error: "Phiên đăng nhập đã hết hạn. Tải lại trang và đăng nhập lại nhé." };

function refresh(id: string) {
  revalidatePath("/truyen");
  revalidatePath(`/truyen/${id}`);
}

export async function newComicAction(form: FormData) {
  if (!(await isStaff())) redirect("/dang-nhap?vai=chuyen-vien");
  const fromSample = form.get("mau") === "1";
  const story = fromSample
    ? { ...toFreeTemplate(SAMPLE_TEMPLATE), title: `${SAMPLE_TEMPLATE.title} (bản sao)` }
    : blankTemplate();
  const id = await createComic(story);
  redirect(`/chuyen-vien/truyen/${id}`);
}

export async function saveComicAction(id: string, raw: unknown): Promise<ComicResult> {
  if (!(await isStaff())) return EXPIRED;
  if (!isComicId(id)) return { ok: false, error: "Không tìm thấy truyện." };
  try {
    const row = await getComic(id);
    if (!row) return { ok: false, error: "Không tìm thấy truyện." };
    const story = cleanTemplate(raw);
    // Truyện đang đăng thì phải luôn đủ phần, để học sinh không gặp truyện dở dang.
    const problems = row.published ? publishProblems(story) : [];
    if (problems.length) return { ok: false, error: "Truyện đang được đăng nên cần đủ các phần:", problems };
    await saveComic(id, story);
    if (row.published) refresh(id);
    return { ok: true, published: row.published };
  } catch (err) {
    console.error("[xuong-truyen]", err);
    return { ok: false, error: "Chưa lưu được, bạn thử lại nhé." };
  }
}

export async function publishComicAction(id: string, raw: unknown, published: boolean): Promise<ComicResult> {
  if (!(await isStaff())) return EXPIRED;
  if (!isComicId(id)) return { ok: false, error: "Không tìm thấy truyện." };
  try {
    const story = cleanTemplate(raw);
    if (published) {
      const problems = publishProblems(story);
      if (problems.length) return { ok: false, error: "Truyện chưa đăng được vì còn thiếu:", problems };
    }
    await saveComic(id, story);
    await setComicPublished(id, published);
    refresh(id);
    return { ok: true, published };
  } catch (err) {
    console.error("[xuong-truyen]", err);
    return { ok: false, error: "Có lỗi xảy ra, bạn thử lại nhé." };
  }
}

export async function deleteComicAction(id: string) {
  if (!(await isStaff())) redirect("/dang-nhap?vai=chuyen-vien");
  if (isComicId(id)) {
    await deleteComic(id);
    refresh(id);
  }
  redirect("/chuyen-vien/truyen");
}
