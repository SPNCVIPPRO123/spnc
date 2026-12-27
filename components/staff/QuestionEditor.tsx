import { ArrowLeft, Eye, Lock, RotateCcw } from "lucide-react";
import GuardedLink from "@/components/staff/GuardedLink";
import { saveQuestions } from "@/app/chuyen-vien/actions";
import { SAFETY } from "@/lib/pillars";
import { EDITABLE_GROUPS, QUESTION_MAX, type QuestionTexts } from "@/lib/questionText";

// trang /chuyen-vien/cau-hoi: mỗi chủ đề 1 form, sửa câu chữ rồi bấm Lưu
export type QuestionEditorParams = { nhom?: string; kq?: string; n?: string; id?: string };

function message(p: QuestionEditorParams): { ok: boolean; text: string } | null {
  const group = EDITABLE_GROUPS.find((g) => g.key === p.nhom);
  const name = group ? `chủ đề ${group.key}. ${group.name}` : "chủ đề này";
  const id = (p.id ?? "").slice(0, 80);
  switch (p.kq) {
    case "luu":
      return Number(p.n) > 0
        ? { ok: true, text: `Đã lưu ${Number(p.n)} câu của ${name}. Phiếu khảo sát dùng câu mới ngay từ bây giờ.` }
        : { ok: true, text: `Không có câu nào của ${name} thay đổi.` };
    case "goc":
      return { ok: true, text: `Câu ${id} đã dùng lại câu gốc.` };
    case "trong":
      return { ok: false, text: `Câu ${id} đang để trống nên chưa lưu gì. Muốn quay về câu cũ thì bấm “Dùng lại câu gốc”.` };
    case "dai":
      return { ok: false, text: `Câu ${id} dài quá ${QUESTION_MAX} ký tự nên chưa lưu gì.` };
    default:
      return null;
  }
}

export default function QuestionEditor({ texts, params }: { texts: QuestionTexts; params: QuestionEditorParams }) {
  const msg = message(params);
  const editedTotal = Object.keys(texts).length;

  return (
    <>
      <div className="staff-head">
        <div>
          <h1>Sửa câu hỏi khảo sát</h1>
          <p className="survey-muted">
            Sửa câu chữ của 10 chủ đề, bấm Lưu là phiếu khảo sát đổi ngay, không cần sửa code.
            {editedTotal > 0 && ` Đang có ${editedTotal} câu đã sửa.`}
          </p>
        </div>
        <div className="staff-head-actions">
          <GuardedLink href="/chuyen-vien" watch=".q-form" className="btn btn-outline btn-sm">
            <ArrowLeft size={16} aria-hidden="true" /> Về danh sách phiếu
          </GuardedLink>
          {/* mở ngay trong tab này: mở tab mới là bị đăng xuất. Xem xong bấm Quay lại của trình duyệt */}
          <GuardedLink href="/khao-sat" watch=".q-form" className="btn btn-soft btn-sm">
            <Eye size={16} aria-hidden="true" /> Xem phiếu khảo sát
          </GuardedLink>
        </div>
      </div>

      <div className="q-note">
        <p>
          <strong>Sửa được:</strong> câu chữ của từng câu hỏi. <strong>Giữ nguyên:</strong> mã câu, thứ tự, cách trả lời,
          câu đảo, đáp án và cách tính điểm, nên phiếu cũ vẫn xem và xuất Excel bình thường.
        </p>
        <p>
          Phiếu đã gửi trước đó là học sinh trả lời theo câu cũ. Sheet “Câu hỏi” trong file Excel ghi lại câu gốc của
          những câu đã sửa. Thêm, bớt câu hay đổi cách tính điểm thì vẫn cần sửa code.
        </p>
      </div>

      {msg && (
        <p className={`q-msg ${msg.ok ? "is-ok" : "is-error"}`} role="status">
          {msg.text}
        </p>
      )}

      {EDITABLE_GROUPS.map((g) => {
        const edited = g.items.filter((q) => texts[q.id]).length;
        return (
          <details key={g.key} id={`tru-${g.key}`} className="q-group" open={params.nhom === g.key}>
            <summary>
              <span>
                {g.key}. {g.name}
              </span>
              <span className="q-count">
                {g.items.length} câu{edited > 0 && <b> · {edited} đã sửa</b>}
              </span>
            </summary>
            <form action={saveQuestions} className="q-form">
              <input type="hidden" name="nhom" value={g.key} />
              <p className="survey-muted small">
                Cách trả lời: {g.scale}.{g.prefix && ` Mỗi câu hiện sau chữ “${g.prefix.replace("…", "")}”.`}
              </p>
              {g.items.map((q) => {
                const current = texts[q.id] ?? q.original;
                return (
                  <div key={q.id} className={`q-item ${texts[q.id] ? "is-edited" : ""}`}>
                    <label htmlFor={`q-${q.id}`} className="q-label">
                      <b>{q.id}</b>
                      {q.notes.map((n) => (
                        <span key={n} className="q-chip">
                          {n}
                        </span>
                      ))}
                      {texts[q.id] && <span className="q-chip is-edited">đã sửa</span>}
                    </label>
                    <textarea
                      id={`q-${q.id}`}
                      name={`q:${q.id}`}
                      defaultValue={current}
                      rows={2}
                      required
                      maxLength={QUESTION_MAX}
                    />
                    {texts[q.id] && (
                      <div className="q-original">
                        <span>Câu gốc: {q.original}</span>
                        <button
                          type="submit"
                          name="reset"
                          value={q.id}
                          formNoValidate
                          className="btn btn-outline btn-sm"
                        >
                          <RotateCcw size={14} aria-hidden="true" /> Dùng lại câu gốc
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              <div className="q-actions">
                <button type="submit" className="btn btn-primary btn-sm">
                  Lưu chủ đề {g.key}
                </button>
              </div>
            </form>
          </details>
        );
      })}

      <details className="q-group is-locked">
        <summary>
          <span>
            <Lock size={15} aria-hidden="true" /> {SAFETY.name}
          </span>
          <span className="q-count">không sửa trên web</span>
        </summary>
        <p className="survey-muted small">
          5 câu này lấy từ bộ câu hỏi sàng lọc ASQ đã được kiểm chứng. Đổi chữ có thể làm việc phát hiện học sinh có nguy
          cơ kém chính xác, nên muốn sửa thì hỏi ý kiến cô hướng dẫn rồi sửa trong code.
        </p>
        <ol className="q-locked-list">
          {SAFETY.items.map((q) => (
            <li key={q.id}>
              <b>{q.id}</b> {q.text}
            </li>
          ))}
        </ol>
      </details>
    </>
  );
}
