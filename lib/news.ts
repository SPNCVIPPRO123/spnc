// lấy tin tự động từ trang CTXH & TVTL trường học của Bộ GD&ĐT
// trang đó làm bằng WordPress nên có sẵn API JSON
// chỉ hiện tóm tắt + link về bài gốc, ko chép nguyên bài

export const NEWS_SOURCE = {
  name: "Cổng thông tin Công tác xã hội & Tư vấn tâm lý trường học – Bộ GD&ĐT",
  shortName: "Bộ GD&ĐT",
  url: "https://moet-congtacxahoi-tuvantamly.edu.vn",
  listUrl: "https://moet-congtacxahoi-tuvantamly.edu.vn/hoi-dap/tin-tuc/tin-tuc-chung/",
};

// bao lâu lấy tin mới 1 lần (giây), 3600 = 1 tiếng
export const NEWS_REVALIDATE_SECONDS = 3600;

// các tab ở /tin-tuc, id = mã danh mục bên trang nguồn
export const NEWS_CATEGORIES = [
  { slug: "tat-ca", label: "Tất cả tin tức", id: 69 },
  { slug: "tu-van-tam-ly", label: "Tư vấn tâm lý", id: 70 },
  { slug: "cong-tac-xa-hoi", label: "Công tác xã hội", id: 71 },
  { slug: "kien-thuc-tam-ly", label: "Kiến thức tâm lý", id: 97 },
] as const;

export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

export type NewsItem = {
  id: number;
  title: string;
  excerpt: string;
  date: string; // vd 12/10/2026
  link: string;
  image: string | null;
  tag: string | null;
};

// nhãn trên thẻ tin, theo danh mục
const TAGS: Record<number, string> = {
  70: "Tư vấn tâm lý",
  109: "Tư vấn tâm lý",
  71: "Công tác xã hội",
  108: "Công tác xã hội",
  97: "Kiến thức tâm lý",
  80: "Chỉ đạo",
};

type WpMedia = {
  source_url?: string;
  media_details?: { sizes?: Record<string, { source_url: string }> };
};

type WpPost = {
  id: number;
  date: string;
  link: string;
  categories?: number[];
  title: { rendered: string };
  excerpt: { rendered: string };
  _embedded?: { "wp:featuredmedia"?: WpMedia[] };
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  hellip: "…",
  ndash: "–",
  mdash: "—",
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isNaN(n) ? match : String.fromCodePoint(n);
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match;
  });
}

function toPlainText(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\[\s*(…|\.\.\.)\s*\]/g, "…")
    .replace(/\s+/g, " ")
    .trim();
}

function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

function pickImage(media?: WpMedia): string | null {
  if (!media) return null;
  const sizes = media.media_details?.sizes ?? {};
  return sizes.medium_large?.source_url ?? sizes.large?.source_url ?? media.source_url ?? null;
}

function toNewsItem(post: WpPost): NewsItem {
  return {
    id: post.id,
    title: toPlainText(post.title.rendered),
    excerpt: toPlainText(post.excerpt.rendered),
    date: formatDate(post.date),
    link: post.link,
    image: pickImage(post._embedded?.["wp:featuredmedia"]?.[0]),
    tag: post.categories?.map((c) => TAGS[c]).find(Boolean) ?? null,
  };
}

// link API lấy `limit` bài mới nhất của 1 danh mục
export function newsApiUrl(categoryId: number, limit: number): string {
  return (
    `${NEWS_SOURCE.url}/wp-json/wp/v2/posts?categories=${categoryId}&per_page=${limit}` +
    `&_embed=wp:featuredmedia&_fields=id,date,link,categories,title,excerpt,_links,_embedded`
  );
}

// đổi dữ liệu WordPress sang dạng mình dùng
export function parseNews(data: unknown): NewsItem[] {
  if (!Array.isArray(data)) throw new Error("Dữ liệu tin tức không đúng định dạng");
  return (data as WpPost[]).map(toNewsItem);
}

// server lấy tin (lúc build + mỗi tiếng)
// lấy ko được thì trả null (server Vercel ở nước ngoài hay bị chặn),
// lúc đó trình duyệt tự lấy (xem ClientNews.tsx)
export async function getNews(categoryId: number, limit = 12): Promise<NewsItem[] | null> {
  try {
    const res = await fetch(newsApiUrl(categoryId, limit), {
      headers: { Accept: "application/json", "User-Agent": "BanDongHanh/1.0 (website tam ly hoc duong)" },
      next: { revalidate: NEWS_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseNews(await res.json());
  } catch (err) {
    console.error("[news] Máy chủ không lấy được tin tức, chuyển sang để trình duyệt tự lấy:", err);
    return null;
  }
}
