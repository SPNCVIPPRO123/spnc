import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import ComicReader from "@/components/comic/ComicReader";
import { STORIES, getStory } from "@/lib/comics";

export const dynamicParams = false;

export function generateStaticParams() {
  return STORIES.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const story = getStory((await params).slug);
  return { title: story ? `${story.title} · Chuyện của Mochi` : "Chuyện của Mochi" };
}

export default async function StoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const story = getStory((await params).slug);
  if (!story) notFound();

  return (
    <section className="section comic-page">
      <div className="container comic-container">
        <Link href="/truyen" className="comic-back">
          <ArrowLeft size={16} aria-hidden="true" /> Tất cả truyện
        </Link>
        <header className="comic-head">
          <span className="section-tag">{story.topic}</span>
          <h1>{story.title}</h1>
          <p>{story.summary}</p>
          {story.draft && <p className="comic-draft">Bản thử nghiệm, đang chờ chuyên viên tâm lý góp ý.</p>}
        </header>
        <ComicReader story={story} />
      </div>
    </section>
  );
}
