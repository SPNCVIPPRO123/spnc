import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Check, RotateCcw, Trash2 } from "lucide-react";
import StaffSetupNotice from "@/components/StaffSetupNotice";
import { AlertBadges, StatusBadge, formatTime } from "@/components/StaffBadges";
import LegacySubmission from "@/components/staff/LegacySubmission";
import PillarSubmission from "@/components/staff/PillarSubmission";
import { hasDatabase } from "@/lib/db";
import { isPillarForm, levelOf } from "@/lib/pillars";
import { isStaff, isStaffConfigured } from "@/lib/staffAuth";
import { getSubmission } from "@/lib/staffData";
import { removeSubmission, setStatus } from "../../actions";
import { getQuestionTexts } from "@/lib/questionStore";

export const dynamic = "force-dynamic";

export default async function SubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  if (!hasDatabase() || !isStaffConfigured()) return <StaffSetupNotice />;
  if (!(await isStaff())) redirect("/dang-nhap?vai=chuyen-vien");

  const { id } = await params;
  const row = await getSubmission(id);
  if (!row) notFound();

  const { answers } = row;
  const isNew = isPillarForm(answers);

  return (
    <>
      <Link href="/chuyen-vien" className="link-button staff-back">
        <ArrowLeft size={16} aria-hidden="true" /> Danh sách phiếu
      </Link>

      <div className="survey-card">
        <div className="staff-row-top">
          <h1>
            {row.nickname ? `${row.nickname} · ` : ""}
            {isNew ? `Phiếu 10 trụ cột · ${levelOf(answers) ?? "?"}` : `Phiếu mẫu cũ · lớp ${String(answers.A1 ?? "?")}`}
          </h1>
          <StatusBadge status={row.status} />
        </div>
        <p className="survey-muted">
          Gửi lúc {formatTime(row.created_at)}
          {new Date(row.updated_at).getTime() - new Date(row.created_at).getTime() > 1000 &&
            ` · học sinh sửa lại lúc ${formatTime(row.updated_at)}`}
        </p>
        <AlertBadges row={row} />
        <p className="survey-muted small">
          {row.nickname
            ? `Biệt danh “${row.nickname}” là tên học sinh tự đặt khi tạo tài khoản, không phải tên thật.`
            : "Học sinh gửi phiếu khi chưa đăng nhập tài khoản."}
        </p>
        <p className="staff-contact">
          {row.contact ? (
            <>
              Cách liên lạc học sinh để lại: <strong>{row.contact}</strong>
            </>
          ) : (
            "Học sinh chọn ẩn danh hoặc không để lại cách liên lạc."
          )}
        </p>
        <div className="staff-actions">
          <form action={setStatus}>
            <input type="hidden" name="id" value={row.id} />
            <input type="hidden" name="status" value={row.status === "moi" ? "da-xu-ly" : "moi"} />
            <button type="submit" className="btn btn-primary btn-sm">
              {row.status === "moi" ? (
                <>
                  <Check size={16} aria-hidden="true" /> Đánh dấu đã xử lý
                </>
              ) : (
                <>
                  <RotateCcw size={16} aria-hidden="true" /> Chuyển lại thành chưa xử lý
                </>
              )}
            </button>
          </form>
          <details className="staff-delete">
            <summary className="btn btn-outline btn-sm">
              <Trash2 size={16} aria-hidden="true" /> Xóa phiếu
            </summary>
            <form action={removeSubmission}>
              <input type="hidden" name="id" value={row.id} />
              <p>Xóa vĩnh viễn phiếu này? Không thể khôi phục.</p>
              <button type="submit" className="btn btn-sm staff-danger">
                Xóa vĩnh viễn
              </button>
            </form>
          </details>
        </div>
      </div>

      {isPillarForm(answers) ? <PillarSubmission answers={answers} texts={await getQuestionTexts()} /> : <LegacySubmission row={row} />}
    </>
  );
}
