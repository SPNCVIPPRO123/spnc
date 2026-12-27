import { CalendarDays, ExternalLink, Newspaper } from "lucide-react";
import type { NewsItem } from "@/lib/news";

// tin lấy qua Google News ko có ảnh -> thẻ chữ: tên báo, tiêu đề, ngày
export default function NewsCard({ item }: { item: NewsItem }) {
  return (
    <a className="news-card" href={item.link} target="_blank" rel="noopener noreferrer">
      <div className="news-body">
        <div className="news-top">
          <span className="news-source">
            <Newspaper size={16} aria-hidden="true" /> {item.source}
          </span>
          {item.tag && <span className="news-tag">{item.tag}</span>}
        </div>
        <h3>{item.title}</h3>
        <div className="news-foot">
          <span className="news-date">
            <CalendarDays size={14} aria-hidden="true" /> {item.date}
          </span>
          <span className="news-more">
            Đọc bài <ExternalLink size={14} aria-hidden="true" />
          </span>
        </div>
      </div>
    </a>
  );
}
