"use client";

import { useEffect, useState } from "react";
import { Trash2, X } from "lucide-react";
import { ComicActor } from "@/components/comic/ComicPanel";
import { CAST_ACCS, CAST_COLORS } from "@/components/comic/characters";
import type { CastMember } from "@/lib/comics";
import { LIMITS } from "@/lib/comicStudio";
import type { MoodKey } from "@/lib/moods";

// bảng tạo / sửa nhân vật riêng của truyện (1 bạn hoặc 1 nhóm 3 bạn)

const PREVIEW_MOODS: MoodKey[] = ["binh-thuong", "vui-ve", "buon"];

export default function CastDialog({
  initial,
  isNew,
  onSave,
  onDelete,
  onClose,
}: {
  initial: CastMember;
  isNew: boolean;
  onSave: (m: CastMember) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [m, setM] = useState(initial);
  const set = (patch: Partial<CastMember>) => setM((v) => ({ ...v, ...patch }));
  const cast = [m];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="studio-modal" onClick={onClose}>
      <div className="studio-modal-box cast-dialog" role="dialog" aria-modal="true" aria-labelledby="cast-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="studio-icon studio-modal-close" onClick={onClose} aria-label="Đóng">
          <X size={18} />
        </button>
        <h2 id="cast-title">{isNew ? "Tạo nhân vật mới" : `Sửa nhân vật “${initial.name}”`}</h2>
        <p className="studio-hint">Nhân vật chỉ dùng trong truyện này. Ai cũng là một bánh mochi, bạn chọn tên, màu và phụ kiện.</p>

        <div className="cast-preview" aria-label="Xem trước">
          {PREVIEW_MOODS.map((mood) => (
            <ComicActor key={mood} actor={{ who: m.id, mood, at: "center" }} cast={cast} size={84} />
          ))}
        </div>

        <label>
          Tên nhân vật
          <input
            value={m.name}
            maxLength={LIMITS.castName}
            placeholder={m.group ? "Ví dụ: Cả lớp, Nhóm bạn thân" : "Ví dụ: Bạn Nam, Thầy chủ nhiệm"}
            onChange={(e) => set({ name: e.target.value })}
            autoFocus
          />
        </label>

        <div className="cast-field">
          <span className="studio-sec-label">Kiểu</span>
          <div className="studio-toggle">
            <button type="button" className={!m.group ? "is-active" : ""} aria-pressed={!m.group} onClick={() => set({ group: undefined })}>
              Một bạn
            </button>
            <button type="button" className={m.group ? "is-active" : ""} aria-pressed={!!m.group} onClick={() => set({ group: true })}>
              Một nhóm (3 bạn)
            </button>
          </div>
        </div>

        <div className="cast-field">
          <span className="studio-sec-label">Màu</span>
          <div className="cast-colors">
            {Object.entries(CAST_COLORS).map(([key, c]) => (
              <button
                key={key}
                type="button"
                className={`cast-color ${m.color === key ? "is-active" : ""}`}
                style={{ background: `linear-gradient(${c.body}, ${c.shade})` }}
                onClick={() => set({ color: key })}
                aria-pressed={m.color === key}
                aria-label={c.label}
                title={c.label}
              />
            ))}
          </div>
        </div>

        <div className="cast-field">
          <span className="studio-sec-label">Phụ kiện</span>
          <div className="cast-accs">
            {Object.entries(CAST_ACCS).map(([key, a]) => (
              <button key={key} type="button" className={`cast-acc ${m.acc === key ? "is-active" : ""}`} onClick={() => set({ acc: key })} aria-pressed={m.acc === key}>
                <ComicActor actor={{ who: m.id, mood: "binh-thuong", at: "center" }} cast={[{ ...m, acc: key, group: undefined }]} size={40} />
                <span>{a.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="cast-actions">
          {!isNew && (
            <button type="button" className="link-button studio-danger" onClick={onDelete}>
              <Trash2 size={15} aria-hidden="true" /> Xóa nhân vật
            </button>
          )}
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            Hủy
          </button>
          <button type="button" className="btn btn-primary btn-sm" disabled={!m.name.trim()} onClick={() => onSave({ ...m, name: m.name.trim() })}>
            {isNew ? "Tạo nhân vật" : "Lưu nhân vật"}
          </button>
        </div>
      </div>
    </div>
  );
}
