import { ClipboardList } from "lucide-react";
import PillarSurvey from "@/components/PillarSurvey";
import { currentStudent } from "@/lib/studentAuth";
import { getQuestionTexts } from "@/lib/questionStore";

export const metadata = { title: "Khảo sát nhanh" };

export const dynamic = "force-dynamic";

export default async function SurveyPage() {
  // lỗi DB thì coi như chưa đăng nhập, ko làm hỏng trang khảo sát
  const student = await currentStudent().catch(() => null);
  const texts = await getQuestionTexts();
  return (
    <>
      <section className="page-hero tone-sun survey-hero">
        <div className="container">
          <span className="page-hero-icon">
            <ClipboardList size={32} aria-hidden="true" />
          </span>
          <h1>Khảo sát nhanh</h1>
          <p className="lead">
            Đôi khi mình không rõ vì sao mình thấy mệt, thấy buồn. Chọn vài chủ đề em quan tâm, trả lời trong vài phút
            và xem gợi ý dành riêng cho em.
          </p>
        </div>
      </section>

      <section className="section survey-section">
        <div className="container">
          <PillarSurvey nickname={student?.nickname} texts={texts} />
        </div>
      </section>
    </>
  );
}
