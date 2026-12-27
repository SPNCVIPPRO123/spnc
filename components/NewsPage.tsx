import Link from "next/link";
import { ExternalLink, Info, Newspaper } from "lucide-react";
import NewsCard from "@/components/NewsCard";
import { getNews, NEWS_CATEGORIES, newsWebUrl, type NewsCategory } from "@/lib/news";

// dùng chung cho /tin-tuc và /tin-tuc/<chủ đề>
export default async function NewsPage({ category }: { category: NewsCategory }) {
  const items = await getNews(category, 12);

  return (
    <>
      <section className="page-hero tone-sky">
        <div className="container">
          <span className="page-hero-icon">
            <Newspaper size={32} aria-hidden="true" />
          </span>
          <h1>Tin tức tâm lý học đường</h1>
          <p className="lead">
            Tin mới về tư vấn học đường và sức khỏe tinh thần của học sinh, tự động gom từ các báo Việt Nam qua Google
            News.
          </p>
        </div>
      </section>

      <section className="section news-section">
        <div className="container">
          <nav className="news-tabs" aria-label="Chủ đề tin tức">
            {NEWS_CATEGORIES.map((c) => (
              <Link
                key={c.slug}
                href={c.slug === "tat-ca" ? "/tin-tuc" : `/tin-tuc/${c.slug}`}
                className={c.slug === category.slug ? "is-active" : undefined}
                aria-current={c.slug === category.slug ? "page" : undefined}
              >
                {c.label}
              </Link>
            ))}
          </nav>

          {items && items.length > 0 ? (
            <div className="news-grid">
              {items.map((item) => (
                <NewsCard key={item.id} item={item} />
              ))}
            </div>
          ) : (
            <div className="news-empty">
              <Info size={28} aria-hidden="true" />
              <p>
                {items ? "Chưa có tin mới trong mục này." : "Tạm thời chưa tải được tin tức, bạn quay lại sau ít phút nhé."}{" "}
                Bạn có thể xem trực tiếp trên{" "}
                <a href={newsWebUrl(category)} target="_blank" rel="noopener noreferrer">
                  Google News
                </a>
                .
              </p>
            </div>
          )}

          <div className="news-source-note">
            <p>
              Tin được gom tự động qua Google News, nội dung thuộc bản quyền của từng báo. Website chỉ hiện tiêu đề, bấm
              vào tin để đọc bài gốc.
            </p>
            <a className="btn btn-outline" href={newsWebUrl(category)} target="_blank" rel="noopener noreferrer">
              Xem thêm trên Google News <ExternalLink size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
