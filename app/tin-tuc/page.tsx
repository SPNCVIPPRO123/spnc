import NewsPage from "@/components/NewsPage";
import { NEWS_CATEGORIES } from "@/lib/news";

export const metadata = { title: "Tin tức" };

// cập nhật mỗi tiếng (đổi ở NEWS_REVALIDATE_SECONDS trong lib/news.ts)
export const revalidate = 3600;

export default function NewsIndexPage() {
  return <NewsPage category={NEWS_CATEGORIES[0]} />;
}
