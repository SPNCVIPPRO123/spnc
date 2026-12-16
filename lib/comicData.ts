import "server-only";
import { randomBytes } from "node:crypto";
import { ensureSchema, hasDatabase, sql } from "@/lib/db";
import type { StudioStory } from "@/lib/comics";
import { cleanTemplate } from "@/lib/comicStudio";

// Truyện do chuyên viên tạo ở Xưởng truyện. Mã truyện (c-xxxxxxxx) cũng là đường dẫn /truyen/<mã>.

let ready: Promise<void> | null = null;

async function db() {
  if (!sql) throw new Error("Chưa có DATABASE_URL");
  const q = sql;
  await ensureSchema();
  ready ??= (async () => {
    await q`
      CREATE TABLE IF NOT EXISTS comic_stories (
        id TEXT PRIMARY KEY,
        data JSONB NOT NULL,
        published BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
  })().catch((err) => {
    ready = null;
    throw err;
  });
  await ready;
  return q;
}

export type ComicRow = { id: string; story: StudioStory; published: boolean; updatedAt: string };

type Row = { id: string; data: unknown; published: boolean; updated_at: string | Date };
const toRow = (r: Row): ComicRow => ({
  id: r.id,
  story: cleanTemplate(r.data),
  published: r.published,
  updatedAt: new Date(r.updated_at).toISOString(),
});

export const isComicId = (id: string) => /^c-[0-9a-f]{8}$/.test(id);

export async function createComic(story: StudioStory): Promise<string> {
  const q = await db();
  const id = `c-${randomBytes(4).toString("hex")}`;
  await q`INSERT INTO comic_stories (id, data) VALUES (${id}, ${JSON.stringify(story)}::jsonb)`;
  return id;
}

export async function listComics(): Promise<ComicRow[]> {
  const q = await db();
  return ((await q`SELECT * FROM comic_stories ORDER BY updated_at DESC LIMIT 200`) as Row[]).map(toRow);
}

export async function getComic(id: string): Promise<ComicRow | null> {
  if (!isComicId(id)) return null;
  const q = await db();
  const rows = (await q`SELECT * FROM comic_stories WHERE id = ${id}`) as Row[];
  return rows[0] ? toRow(rows[0]) : null;
}

export async function saveComic(id: string, story: StudioStory) {
  const q = await db();
  await q`UPDATE comic_stories SET data = ${JSON.stringify(story)}::jsonb, updated_at = now() WHERE id = ${id}`;
}

export async function setComicPublished(id: string, published: boolean) {
  const q = await db();
  await q`UPDATE comic_stories SET published = ${published}, updated_at = now() WHERE id = ${id}`;
}

export async function deleteComic(id: string) {
  const q = await db();
  await q`DELETE FROM comic_stories WHERE id = ${id}`;
}

// Cho học sinh: chỉ truyện đã đăng. Lỗi cơ sở dữ liệu thì coi như chưa có truyện nào.
export async function publishedComics(): Promise<ComicRow[]> {
  if (!hasDatabase()) return [];
  try {
    const q = await db();
    return ((await q`SELECT * FROM comic_stories WHERE published = true ORDER BY updated_at DESC`) as Row[]).map(toRow);
  } catch (err) {
    console.error("[truyen] Không đọc được truyện:", err);
    return [];
  }
}

export async function publishedComic(id: string): Promise<ComicRow | null> {
  if (!hasDatabase() || !isComicId(id)) return null;
  try {
    const row = await getComic(id);
    return row?.published ? row : null;
  } catch (err) {
    console.error("[truyen] Không đọc được truyện:", err);
    return null;
  }
}
