import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ClipboardList } from "lucide-react";
import PillarResults from "@/components/PillarResults";
import { DASS_INFO, LEVEL_LABELS, scoreDass, type Answers, type DassKey } from "@/lib/legacySurvey";
import { isPillarForm } from "@/lib/pillars";
import { currentStudent, ownSubmission } from "@/lib/studentAuth";
import { getQuestionTexts } from "@/lib/questionStore";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kết quả khảo sát", robots: { index: false, follow: false } };

export default async function OwnResultPage({ params }: { params: Promise<{ id: string }> }) {
  const student = await currentStudent();
  if (!student) redirect("/dang-nhap?next=/tai-khoan");
  const { id } = await params;
  const row = await ownSubmission(student.id, id);
  if (!row) notFound();
  const answers = row.answers as Answers;
  const date = new Date(row.created_at).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

  return (
    <section className="section survey-section">
      <div className="container survey-shell">
        <Link href="/tai-khoan" className="link-button staff-back">
          <ArrowLeft size={16} aria-hidden="true" /> Tài khoản của em
        </Link>
        {isPillarForm(answers) ? <PillarResults answers={answers} texts={await getQuestionTexts()} sent date={date} /> : <LegacyResult answers={answers} date={date} />}
      </div>
    </section>
  );
}

// phiếu làm theo mẫu cũ: chỉ tóm tắt ngắn, chuyên viên vẫn xem được đầy đủ
function LegacyResult({ answers, date }: { answers: Answers; date: string }) {
  const dass = scoreDass(answers);
  return (
    <div className="survey-card">
      <h2 className="results-title">Phiếu ngày {date}</h2>
      <p>
        Phiếu này em làm theo mẫu cũ, trước khi web đổi sang phiếu mới chia theo chủ đề. Chuyên viên tâm lý vẫn xem được
        đầy đủ câu trả lời của em. Dưới đây là phần cảm xúc em đã trả lời lúc đó:
      </p>
      <div className="staff-row-meta">
        {(Object.keys(dass) as DassKey[]).map((k) => (
          <span key={k} className={`dass-chip level-${dass[k].level}`}>
            {DASS_INFO[k].name}: {LEVEL_LABELS[dass[k].level]}
          </span>
        ))}
      </div>
      <p className="survey-muted small">Kết quả chỉ để tham khảo, không phải chẩn đoán.</p>
      <Link className="btn btn-primary" href="/khao-sat">
        <ClipboardList size={18} aria-hidden="true" /> Làm phiếu mới
      </Link>
    </div>
  );
}
