import { notFound, permanentRedirect } from "next/navigation";
import NewsPage from "@/components/NewsPage";
import { NEWS_CATEGORIES, OLD_CATEGORY_SLUGS } from "@/lib/news";

// cập nhật mỗi tiếng (đổi ở NEWS_REVALIDATE_SECONDS trong lib/news.ts)
export const revalidate = 3600;
export const dynamicParams = false;

// gồm cả link tab cũ để chuyển sang tab mới
export function generateStaticParams() {
  return [
    ...NEWS_CATEGORIES.filter((c) => c.slug !== "tat-ca").map((c) => c.slug),
    ...Object.keys(OLD_CATEGORY_SLUGS),
  ].map((muc) => ({ muc }));
}

function findCategory(slug: string) {
  return NEWS_CATEGORIES.find((c) => c.slug === slug && c.slug !== "tat-ca");
}

export async function generateMetadata({ params }: { params: Promise<{ muc: string }> }) {
  const category = findCategory((await params).muc);
  return { title: category ? `Tin tức – ${category.label}` : "Tin tức" };
}

export default async function NewsCategoryPage({ params }: { params: Promise<{ muc: string }> }) {
  const { muc } = await params;
  const moved = OLD_CATEGORY_SLUGS[muc];
  if (moved) permanentRedirect(moved === "tat-ca" ? "/tin-tuc" : `/tin-tuc/${moved}`);
  const category = findCategory(muc);
  if (!category) notFound();
  return <NewsPage category={category} />;
}
