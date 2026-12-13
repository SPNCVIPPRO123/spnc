import "server-only";
import { ensureSchema, hasDatabase, sql } from "@/lib/db";
import { cleanCards, type QuickCard, type QuickRead } from "@/lib/quickRead";

// Lưu thẻ "Đọc nhanh" của tin tức. Bài viết là bài công khai của Bộ GD&ĐT, không có dữ liệu học sinh.
// Học sinh chỉ thấy những bản chuyên viên đã bấm "Đăng".

let ready: Promise<void> | null = null;

async function db() {
  if (!sql) throw new Error("Chưa có DATABASE_URL");
  const q = sql;
  await ensureSchema();
  ready ??= (async () => {
    await q`
      CREATE TABLE IF NOT EXISTS news_quick_reads (
        post_id INTEGER PRIMARY KEY,
        title TEXT NOT NULL,
        link TEXT NOT NULL,
        cards JSONB NOT NULL,
        for_students BOOLEAN NOT NULL DEFAULT true,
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

type Row = {
  post_id: number;
  title: string;
  link: string;
  cards: unknown;
  for_students: boolean;
  published: boolean;
  updated_at: string | Date;
};

function toQuickRead(r: Row): QuickRead {
  return {
    postId: Number(r.post_id),
    title: r.title,
    link: r.link,
    cards: cleanCards(r.cards) ?? [],
    forStudents: r.for_students,
    published: r.published,
    updatedAt: new Date(r.updated_at).toISOString(),
  };
}

// Danh sách cho chuyên viên (cả nháp lẫn đã đăng).
export async function listQuickReads(): Promise<QuickRead[]> {
  const q = await db();
  const rows = (await q`SELECT * FROM news_quick_reads ORDER BY updated_at DESC LIMIT 200`) as Row[];
  return rows.map(toQuickRead);
}

// Thẻ đã đăng, theo mã bài viết. Dùng ở trang tin tức và trang chủ; lỗi thì coi như chưa có thẻ nào.
export async function publishedQuickReads(): Promise<Record<number, QuickCard[]>> {
  if (!hasDatabase()) return {};
  try {
    const q = await db();
    const rows = (await q`SELECT * FROM news_quick_reads WHERE published = true`) as Row[];
    const out: Record<number, QuickCard[]> = {};
    for (const r of rows) {
      const qr = toQuickRead(r);
      if (qr.cards.length) out[qr.postId] = qr.cards;
    }
    return out;
  } catch (err) {
    console.error("[doc-nhanh] Không đọc được thẻ đã đăng:", err);
    return {};
  }
}

// Lưu bản nháp mới (tạo lại thì ghi đè và gỡ đăng để chuyên viên duyệt lại).
export async function saveDraft(postId: number, title: string, link: string, cards: QuickCard[], forStudents: boolean) {
  const q = await db();
  await q`
    INSERT INTO news_quick_reads (post_id, title, link, cards, for_students, published)
    VALUES (${postId}, ${title}, ${link}, ${JSON.stringify(cards)}::jsonb, ${forStudents}, false)
    ON CONFLICT (post_id) DO UPDATE SET
      title = EXCLUDED.title, link = EXCLUDED.link, cards = EXCLUDED.cards,
      for_students = EXCLUDED.for_students, published = false, updated_at = now()`;
}

export async function updateCards(postId: number, cards: QuickCard[]) {
  const q = await db();
  await q`UPDATE news_quick_reads SET cards = ${JSON.stringify(cards)}::jsonb, updated_at = now() WHERE post_id = ${postId}`;
}

export async function setPublished(postId: number, published: boolean) {
  const q = await db();
  await q`UPDATE news_quick_reads SET published = ${published}, updated_at = now() WHERE post_id = ${postId}`;
}

export async function removeQuickRead(postId: number) {
  const q = await db();
  await q`DELETE FROM news_quick_reads WHERE post_id = ${postId}`;
}
