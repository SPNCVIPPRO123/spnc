// lấy tin tự động qua Google News: tìm tin về tâm lý học đường trên các báo VN
// (trước lấy từ trang CTXH & TVTL của Bộ GD&ĐT nhưng tháng 12/2026 trang đó mất tên miền, ko vào được nữa)
// chỉ hiện tiêu đề + tên báo + link về bài gốc, ko chép nội dung

// muốn thêm/bớt chủ đề thì sửa TOPICS + NEWS_CATEGORIES ở dưới

// bao lâu lấy tin mới 1 lần (giây), 3600 = 1 tiếng
export const NEWS_REVALIDATE_SECONDS = 3600;

// chỉ lấy tin trong khoảng này
const NEWS_WINDOW = "when:180d";

type Topic = {
  // từ khóa gửi cho Google News (để trong ngoặc kép = tìm đúng cụm)
  queries: string[];
  // tiêu đề phải có 1 trong mấy chữ này (Google hay trả kèm tin lạc đề)
  match: RegExp;
  // tiêu đề phải nhắc tới học sinh / trường học (bỏ tin về người lớn, khoa đại học…)
  forStudents?: boolean;
};

const TOPICS = {
  tuVan: {
    queries: ['"tư vấn học đường"', '"tâm lý học đường"', '"tư vấn tâm lý" học sinh'],
    match: /tư vấn học đường|tâm l[ýí] học đường|tư vấn tâm l[ýí]|tham vấn/i,
  },
  sucKhoe: {
    queries: ['"sức khỏe tinh thần" học sinh', '"sức khỏe tâm thần" học sinh', '"áp lực học tập"'],
    match: /sức (khỏe|khoẻ) (tinh thần|tâm thần|tâm l[ýí])|áp lực|căng thẳng|lo âu|cảm xúc|tự ti(?!n)|cô đơn/i,
    forStudents: true,
  },
  ctxh: {
    queries: ['"công tác xã hội" trường học', '"công tác xã hội" học sinh'],
    match: /công tác xã hội/i,
    forStudents: true,
  },
} satisfies Record<string, Topic>;

type TopicKey = keyof typeof TOPICS;

const TOPIC_TAGS: Record<TopicKey, string> = {
  tuVan: "Tư vấn học đường",
  sucKhoe: "Sức khỏe tinh thần",
  ctxh: "Công tác xã hội",
};

// các tab ở /tin-tuc
export const NEWS_CATEGORIES = [
  { slug: "tat-ca", label: "Tất cả tin tức", topics: ["tuVan", "sucKhoe", "ctxh"] },
  { slug: "tu-van-hoc-duong", label: "Tư vấn học đường", topics: ["tuVan"] },
  { slug: "suc-khoe-tinh-than", label: "Sức khỏe tinh thần", topics: ["sucKhoe"] },
] as const satisfies readonly { slug: string; label: string; topics: readonly TopicKey[] }[];

export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

// link tab cũ (hồi còn lấy tin của Bộ) -> tab mới, ai lưu link cũ vẫn vào được
export const OLD_CATEGORY_SLUGS: Record<string, string> = {
  "tu-van-tam-ly": "tu-van-hoc-duong",
  "kien-thuc-tam-ly": "suc-khoe-tinh-than",
  "cong-tac-xa-hoi": "tat-ca",
};

const STUDENT_WORDS =
  /học sinh|học trò|học đường|trường học|nhà trường|trẻ|(cho|của|giúp|với|cùng) con|con (em|cái)|thanh thiếu niên|tuổi teen|tuổi mới lớn|sinh viên|giáo viên/i;

// trang dành cho HS đang có thể buồn/khủng hoảng -> bỏ tin có tiêu đề nặng nề
// (khuyến cáo đưa tin an toàn: ko đưa tin tự tử, tự hại cho người dễ tổn thương)
const SENSITIVE_WORDS =
  /tự tử|tự sát|tự vẫn|tự kết liễu|nhảy lầu|nhảy cầu|treo cổ|tử vong|thiệt mạng|qua đời|chết|thi thể|tự hại|tự làm đau|rạch tay|xâm hại|hiếp|dâm ô|đâm |khởi tố|bắt giữ|tạm giữ|đánh hội đồng/i;

export type NewsItem = {
  id: string;
  title: string;
  source: string; // tên báo, vd "Báo Dân trí"
  date: string; // vd 12/10/2026
  time: number; // để sắp xếp
  link: string;
  tag: string | null;
};

function topicsOf(category: NewsCategory): Topic[] {
  return category.topics.map((k) => TOPICS[k]);
}

function searchQuery(category: NewsCategory): string {
  return `(${topicsOf(category).flatMap((t) => t.queries).join(" OR ")}) ${NEWS_WINDOW}`;
}

const GN_PARAMS = "hl=vi&gl=VN&ceid=VN:vi";

export function newsFeedUrl(category: NewsCategory): string {
  return `https://news.google.com/rss/search?q=${encodeURIComponent(searchQuery(category))}&${GN_PARAMS}`;
}

// trang Google News (cho nút "Xem thêm")
export function newsWebUrl(category: NewsCategory = NEWS_CATEGORIES[0]): string {
  return `https://news.google.com/search?q=${encodeURIComponent(searchQuery(category))}&${GN_PARAMS}`;
}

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

function tagText(xml: string, tag: string): string {
  const m = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
  if (!m) return "";
  const raw = m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1");
  return decodeEntities(raw).replace(/\s+/g, " ").trim().normalize("NFC");
}

const VN_DATE = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

// để bỏ tin trùng (1 bài hay bị nhiều trang đăng lại)
function sameTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// đọc RSS của Google News, lọc, bỏ trùng, mới nhất lên trước
export function parseNewsFeed(xml: string, category: NewsCategory, limit: number): NewsItem[] {
  if (!xml.includes("<rss")) throw new Error("Dữ liệu tin tức không đúng định dạng");
  const topics = category.topics.map((key) => ({ key, ...TOPICS[key] }));
  const seen = new Set<string>();
  const items: NewsItem[] = [];

  for (const [, block] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const source = tagText(block, "source");
    let title = tagText(block, "title");
    // Google ghi "Tiêu đề - Tên báo"
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3)).trim();
    const link = tagText(block, "link");
    const time = Date.parse(tagText(block, "pubDate"));
    if (!title || !/^https:\/\//.test(link) || Number.isNaN(time)) continue;
    if (SENSITIVE_WORDS.test(title)) continue;

    const topic = topics.find((t) => t.match.test(title) && (!("forStudents" in t) || STUDENT_WORDS.test(title)));
    if (!topic) continue;

    const key = sameTitleKey(title);
    if (seen.has(key)) continue;
    seen.add(key);

    items.push({
      id: tagText(block, "guid") || link,
      title,
      source: source || "Google News",
      date: VN_DATE.format(time),
      time,
      link,
      tag: category.topics.length > 1 ? TOPIC_TAGS[topic.key] : null,
    });
  }

  return items.sort((a, b) => b.time - a.time).slice(0, limit);
}

// server lấy tin (lúc build + mỗi tiếng), lấy ko được thì trả null
export async function getNews(category: NewsCategory, limit = 12): Promise<NewsItem[] | null> {
  try {
    const res = await fetch(newsFeedUrl(category), {
      headers: { Accept: "application/rss+xml, application/xml", "User-Agent": "Mozilla/5.0 (compatible; BanDongHanh/1.0)" },
      next: { revalidate: NEWS_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseNewsFeed(await res.text(), category, limit);
  } catch (err) {
    console.error("[news] Không lấy được tin tức:", err);
    return null;
  }
}
