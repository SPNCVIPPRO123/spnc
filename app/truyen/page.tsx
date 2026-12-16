import Link from "next/link";
import { ArrowRight, BookHeart } from "lucide-react";
import { ComicActor } from "@/components/comic/ComicPanel";
import { STORIES, UPCOMING_TOPICS, toStory } from "@/lib/comics";
import { publishedComics } from "@/lib/comicData";

export const metadata = { title: "Chuyện của Mochi" };

// 1 phút làm mới 1 lần, đăng/gỡ truyện cũng làm mới luôn
export const revalidate = 60;

export default async function StoriesPage() {
  // truyện CV làm (mới nhất trước) rồi tới truyện mẫu
  const stories = [...(await publishedComics()).map((c) => toStory(c.id, c.story)), ...STORIES];
  return (
    <>
      <section className="page-hero tone-lavender">
        <div className="container">
          <span className="page-hero-icon">
            <BookHeart size={32} aria-hidden="true" />
          </span>
          <h1>Chuyện của Mochi</h1>
          <p className="lead">
            Những chuyện học sinh hay gặp, kể bằng truyện tranh. Đến đoạn khó, bạn chọn Mochi sẽ làm gì và xem chuyện gì
            xảy ra tiếp theo.
          </p>
        </div>
      </section>

      <section className="section comic-list-section">
        <div className="container">
          <div className="comic-list">
            {stories.map((s) => (
              <Link key={s.slug} href={`/truyen/${s.slug}`} className="comic-card">
                <span className="comic-card-cover" aria-hidden="true">
                  <ComicActor actor={{ who: "mochi", mood: s.coverMood, at: "center" }} size={120} />
                </span>
                <span className="comic-card-body">
                  <span className="comic-card-topic">{s.topic}</span>
                  <strong>{s.title}</strong>
                  <span>{s.summary}</span>
                  <span className="comic-card-read">
                    Đọc truyện <ArrowRight size={16} aria-hidden="true" />
                  </span>
                </span>
              </Link>
            ))}
          </div>

          <div className="comic-upcoming">
            <p>Sắp có truyện về:</p>
            <ul>
              {UPCOMING_TOPICS.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
