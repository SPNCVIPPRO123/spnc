"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, ExternalLink, Loader2, RefreshCw, Save, Send, Sparkles, Trash2, TriangleAlert } from "lucide-react";
import QuickReadViewer from "@/components/QuickReadViewer";
import { MOODS } from "@/lib/moods";
import { NEWS_SOURCE } from "@/lib/news";
import { CARD_TEXT_MAX, CARD_TITLE_MAX, type QuickCard, type QuickRead } from "@/lib/quickRead";
import type { QuickReadResult } from "@/app/chuyen-vien/doc-nhanh/actions";

type Article = { id: number; title: string; link: string; date: string; text: string };

type Actions = {
  create: (postId: number, title: string, link: string, article: string) => Promise<QuickReadResult>;
  edit: (postId: number, cards: QuickCard[]) => Promise<QuickReadResult>;
  publish: (postId: number, published: boolean) => Promise<QuickReadResult>;
  remove: (postId: number) => Promise<QuickReadResult>;
};

// Bài mới của "Tin tức" và "Kiến thức tâm lý". Trình duyệt của chuyên viên lấy trực tiếp từ trang của Bộ
// (máy chủ Vercel ở nước ngoài không vào được trang này).
const CATEGORY_IDS = [69, 97];

function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
}

async function loadArticles(): Promise<Article[]> {
  const lists = await Promise.all(
    CATEGORY_IDS.map(async (cat) => {
      const res = await fetch(
        `${NEWS_SOURCE.url}/wp-json/wp/v2/posts?categories=${cat}&per_page=15&_fields=id,date,link,title,content`,
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as { id: number; date: string; link: string; title: { rendered: string }; content: { rendered: string } }[];
    }),
  );
  const seen = new Map<number, Article>();
  for (const p of lists.flat()) {
    if (seen.has(p.id)) continue;
    seen.set(p.id, {
      id: p.id,
      title: htmlToText(p.title.rendered),
      link: p.link,
      date: p.date.slice(0, 10).split("-").reverse().join("/"),
      text: htmlToText(p.content.rendered),
    });
  }
  return [...seen.values()].sort((a, b) => b.date.split("/").reverse().join("").localeCompare(a.date.split("/").reverse().join("")));
}

export default function QuickReadAdmin({
  initial,
  geminiReady,
  actions,
}: {
  initial: QuickRead[];
  geminiReady: boolean;
  actions: Actions;
}) {
  const [items, setItems] = useState(initial);
  const [articles, setArticles] = useState<Article[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [edits, setEdits] = useState<Record<number, QuickCard[]>>({});
  const [busy, setBusy] = useState<{ id: number; label: string } | null>(null);
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [preview, setPreview] = useState<{ title: string; link: string; cards: QuickCard[] } | null>(null);

  function reload() {
    setLoadFailed(false);
    setArticles(null);
    loadArticles()
      .then(setArticles)
      .catch(() => setLoadFailed(true));
  }
  useEffect(reload, []);

  async function act(id: number, label: string, task: () => Promise<QuickReadResult>, after?: () => void) {
    setBusy({ id, label });
    setErrors((e) => ({ ...e, [id]: "" }));
    try {
      const r = await task();
      if (r.ok) {
        setItems(r.items);
        after?.();
      } else setErrors((e) => ({ ...e, [id]: r.error }));
    } catch {
      setErrors((e) => ({ ...e, [id]: "Mất kết nối, bạn thử lại nhé." }));
    } finally {
      setBusy(null);
    }
  }

  const byId = new Map(items.map((q) => [q.postId, q]));
  const listed = new Set(articles?.map((a) => a.id) ?? []);
  const older = items.filter((q) => !listed.has(q.postId));

  function renderItem(id: number, title: string, link: string, date: string | null, article: Article | null) {
    const qr = byId.get(id);
    const cards = edits[id] ?? qr?.cards ?? [];
    const dirty = !!edits[id];
    const isBusy = busy?.id === id;
    const setCard = (i: number, patch: Partial<QuickCard>) =>
      setEdits((e) => ({ ...e, [id]: cards.map((c, j) => (j === i ? { ...c, ...patch } : c)) }));
    const clearEdit = () =>
      setEdits((e) => {
        const next = { ...e };
        delete next[id];
        return next;
      });

    return (
      <article key={id} className="qa-item">
        <div className="qa-head">
          <div>
            {date && <span className="qa-date">{date}</span>}
            <h2>{title}</h2>
            <a href={link} target="_blank" rel="noopener noreferrer" className="qa-link">
              Bài gốc <ExternalLink size={13} aria-hidden="true" />
            </a>
          </div>
          <span className={`qa-status ${qr ? (qr.published ? "is-live" : "is-draft") : ""}`}>
            {qr ? (qr.published ? "Đã đăng" : "Bản nháp") : "Chưa có"}
          </span>
        </div>

        {qr && !qr.forStudents && (
          <p className="qa-hint">
            <TriangleAlert size={16} aria-hidden="true" /> AI đánh giá bài này chủ yếu dành cho thầy cô (công văn, tập
            huấn…). Bạn cân nhắc trước khi đăng cho học sinh.
          </p>
        )}

        {qr && (
          <div className="qa-cards">
            {cards.map((c, i) => (
              <div key={i} className="qa-card">
                <div className="qa-card-top">
                  <span>Thẻ {i + 1}</span>
                  <select value={c.mood} onChange={(e) => setCard(i, { mood: e.target.value as QuickCard["mood"] })} aria-label="Nét mặt Mochi">
                    {MOODS.map((m) => (
                      <option key={m.key} value={m.key}>
                        Mochi {m.label.toLowerCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  value={c.title}
                  maxLength={CARD_TITLE_MAX}
                  onChange={(e) => setCard(i, { title: e.target.value })}
                  aria-label={`Tiêu đề thẻ ${i + 1}`}
                />
                <textarea
                  value={c.text}
                  maxLength={CARD_TEXT_MAX}
                  rows={4}
                  onChange={(e) => setCard(i, { text: e.target.value })}
                  aria-label={`Nội dung thẻ ${i + 1}`}
                />
              </div>
            ))}
          </div>
        )}

        <div className="qa-actions">
          {!qr && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!geminiReady || !article || !!busy}
              onClick={() => article && act(id, "Gemini đang viết nháp… (khoảng 30 giây)", () => actions.create(id, title, link, article.text))}
            >
              <Sparkles size={16} aria-hidden="true" /> Tạo bản Đọc nhanh
            </button>
          )}
          {qr && dirty && (
            <>
              <button type="button" className="btn btn-primary btn-sm" disabled={!!busy} onClick={() => act(id, "Đang lưu…", () => actions.edit(id, cards), clearEdit)}>
                <Save size={16} aria-hidden="true" /> Lưu chỉnh sửa
              </button>
              <button type="button" className="btn btn-outline btn-sm" disabled={!!busy} onClick={clearEdit}>
                Hủy sửa
              </button>
            </>
          )}
          {qr && !dirty && (
            <>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setPreview({ title, link, cards })}>
                <Eye size={16} aria-hidden="true" /> Xem thử
              </button>
              {qr.published ? (
                <button type="button" className="btn btn-outline btn-sm" disabled={!!busy} onClick={() => act(id, "Đang gỡ…", () => actions.publish(id, false))}>
                  <EyeOff size={16} aria-hidden="true" /> Gỡ đăng
                </button>
              ) : (
                <button type="button" className="btn btn-primary btn-sm" disabled={!!busy} onClick={() => act(id, "Đang đăng…", () => actions.publish(id, true))}>
                  <Send size={16} aria-hidden="true" /> Đăng cho học sinh
                </button>
              )}
              {article && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={!geminiReady || !!busy}
                  onClick={() => {
                    if (confirm("Tạo lại sẽ thay các thẻ hiện tại bằng bản nháp mới (và gỡ đăng). Tiếp tục?"))
                      act(id, "Gemini đang viết lại… (khoảng 30 giây)", () => actions.create(id, title, link, article.text));
                  }}
                >
                  <RefreshCw size={16} aria-hidden="true" /> Tạo lại
                </button>
              )}
              <button
                type="button"
                className="btn btn-outline btn-sm qa-delete"
                disabled={!!busy}
                onClick={() => confirm("Xóa các thẻ Đọc nhanh của bài này?") && act(id, "Đang xóa…", () => actions.remove(id))}
              >
                <Trash2 size={16} aria-hidden="true" /> Xóa
              </button>
            </>
          )}
          {isBusy && (
            <span className="qa-busy" role="status">
              <Loader2 size={16} className="qa-spin" aria-hidden="true" /> {busy?.label}
            </span>
          )}
        </div>
        {errors[id] && (
          <p className="qa-error" role="alert">
            {errors[id]}
          </p>
        )}
      </article>
    );
  }

  return (
    <>
      {!geminiReady && (
        <p className="qa-hint">
          <TriangleAlert size={16} aria-hidden="true" /> Chưa đặt <code>GEMINI_API_KEY</code> trên Vercel nên chưa tạo được
          bản Đọc nhanh mới. Các thẻ đã có vẫn sửa và đăng được.
        </p>
      )}

      {articles === null && !loadFailed && (
        <p className="survey-muted">
          <Loader2 size={16} className="qa-spin" aria-hidden="true" /> Đang tải bài mới từ trang của Bộ…
        </p>
      )}
      {loadFailed && (
        <p className="qa-hint">
          <TriangleAlert size={16} aria-hidden="true" /> Không tải được bài từ trang của Bộ (trang có thể đang bảo trì).
          Các thẻ đã tạo vẫn ở bên dưới.{" "}
          <button type="button" className="link-button" onClick={reload}>
            Thử lại
          </button>
        </p>
      )}

      <div className="qa-list">
        {articles?.map((a) => renderItem(a.id, a.title, a.link, a.date, a))}
        {older.length > 0 && <h2 className="qa-older">Bài cũ hơn đã có thẻ</h2>}
        {older.map((q) => renderItem(q.postId, q.title, q.link, null, null))}
      </div>

      {preview && <QuickReadViewer {...preview} onClose={() => setPreview(null)} />}
    </>
  );
}
