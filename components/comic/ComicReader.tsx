"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CalendarHeart, MessageCircleHeart, Phone, RotateCcw, Shuffle, Undo2 } from "lucide-react";
import { OpenChatButton } from "@/components/ChatWidget";
import ComicPanel from "@/components/comic/ComicPanel";
import { siteConfig } from "@/lib/siteConfig";
import type { Story } from "@/lib/comics";

// đi theo next tới khi gặp đoạn có lựa chọn hoặc hết truyện
function follow(story: Story, id: string): string[] {
  const ids: string[] = [];
  let cur: string | undefined = id;
  while (cur && story.nodes[cur] && !ids.includes(cur)) {
    ids.push(cur);
    cur = story.nodes[cur].next;
  }
  return ids;
}

// picked = số thứ tự lựa chọn đã bấm ở bước đó
type Step = { node: string; picked?: number };

export default function ComicReader({ story }: { story: Story }) {
  const [steps, setSteps] = useState<Step[]>(() => follow(story, story.start).map((node) => ({ node })));
  const [scrollTo, setScrollTo] = useState<number | null>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (scrollTo === null) return;
    stepRefs.current[scrollTo]?.scrollIntoView({ behavior: "smooth", block: "start" });
    setScrollTo(null);
  }, [scrollTo]);

  function choose(index: number, picked: number, next: string) {
    const kept = steps.slice(0, index + 1).map((s, i) => (i === index ? { ...s, picked } : s));
    const added = follow(story, next).map((node) => ({ node }));
    setSteps([...kept, ...added]);
    setScrollTo(kept.length);
  }

  function reopen(index: number) {
    setSteps(steps.slice(0, index + 1).map((s, i) => (i === index ? { node: s.node } : s)));
    setScrollTo(index);
  }

  function restart() {
    setSteps(follow(story, story.start).map((node) => ({ node })));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (!steps.length) return <p className="survey-muted">Truyện này chưa có khung nào.</p>;

  const last = steps[steps.length - 1];
  const lastNode = story.nodes[last.node];
  // dừng ở khung ko có lựa chọn = hết truyện (kể cả lỡ nối vòng, để học sinh ko bị kẹt)
  const finished = !lastNode.choices;
  const lastChoiceIndex = steps.map((s) => !!story.nodes[s.node].choices).lastIndexOf(true);

  return (
    <div className="comic-reader">
      {steps.map((step, i) => {
        const node = story.nodes[step.node];
        // quay lại khung có câu hỏi đã đọc rồi (chọn lại): ko vẽ lại khung, chỉ hiện các lựa chọn
        const earlier = steps.slice(0, i).filter((s) => s.node === step.node);
        const revisit = !!node.choices && earlier.length > 0;
        const tried = new Set(earlier.map((s) => s.picked));
        return (
          <div key={`${step.node}-${i}`} className="comic-step" ref={(el) => void (stepRefs.current[i] = el)}>
            {revisit ? (
              <p className="comic-revisit">
                <Undo2 size={16} aria-hidden="true" /> Quay lại lúc Mochi phải chọn
              </p>
            ) : (
              node.panels.map((panel, j) => <ComicPanel key={j} panel={panel} cast={story.cast} />)
            )}

            {node.choices &&
              (step.picked !== undefined ? (
                <div className="comic-picked">
                  <span>Bạn đã chọn: <b>{node.choices[step.picked]?.label}</b></span>
                  <button type="button" className="link-button" onClick={() => reopen(i)}>
                    Chọn lại
                  </button>
                </div>
              ) : (
                <div className="comic-choices" role="group" aria-label={node.prompt}>
                  <p className="comic-prompt">{revisit ? "Mochi vẫn còn những lựa chọn khác. Thử lại nhé:" : node.prompt}</p>
                  {node.choices.map((c, k) => (
                    <button key={k} type="button" className={`comic-choice ${tried.has(k) ? "is-tried" : ""}`} onClick={() => choose(i, k, c.next)}>
                      {c.label}
                      {tried.has(k) && <span className="comic-choice-tried">đã thử</span>}
                    </button>
                  ))}
                </div>
              ))}
          </div>
        );
      })}

      {finished && (
        <div className="comic-end">
          <p className="comic-end-title">Hết truyện</p>

          <div className="comic-counselor">
            <h2>Góc của chuyên viên</h2>
            <ul>
              {story.counselorNote.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>

          <div className="comic-cta">
            <h2>Nếu bạn cũng đang giống Mochi</h2>
            <p>Bạn không phải đi qua chuyện này một mình. Chọn cách nào bạn thấy thoải mái nhất:</p>
            <div className="comic-cta-buttons">
              <OpenChatButton className="btn btn-primary" message={story.chatMessage}>
                <MessageCircleHeart size={18} aria-hidden="true" /> Kể với {siteConfig.botName}
              </OpenChatButton>
              <Link className="btn btn-outline" href={siteConfig.counselingPath}>
                <CalendarHeart size={18} aria-hidden="true" /> Gặp chuyên viên tâm lý
              </Link>
              <a className="btn btn-outline" href="tel:111">
                <Phone size={18} aria-hidden="true" /> Gọi 111
              </a>
            </div>
          </div>

          <div className="comic-again">
            {lastChoiceIndex >= 0 && (
              <button type="button" className="link-button" onClick={() => reopen(lastChoiceIndex)}>
                <Shuffle size={15} aria-hidden="true" /> Thử lựa chọn khác
              </button>
            )}
            <button type="button" className="link-button" onClick={restart}>
              <RotateCcw size={15} aria-hidden="true" /> Đọc lại từ đầu
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
