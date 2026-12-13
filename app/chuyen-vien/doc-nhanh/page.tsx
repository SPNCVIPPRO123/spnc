import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import QuickReadAdmin from "@/components/QuickReadAdmin";
import StaffSetupNotice from "@/components/StaffSetupNotice";
import { hasDatabase } from "@/lib/db";
import { hasGemini } from "@/lib/gemini";
import { listQuickReads } from "@/lib/quickReadData";
import { isStaff, isStaffConfigured } from "@/lib/staffAuth";
import { createQuickRead, deleteQuickRead, editQuickRead, publishQuickRead } from "./actions";

export const dynamic = "force-dynamic";
// Gemini cần khoảng 30 giây để viết nháp.
export const maxDuration = 60;

export default async function StaffQuickReadPage() {
  if (!hasDatabase() || !isStaffConfigured()) return <StaffSetupNotice />;
  if (!(await isStaff())) redirect("/dang-nhap?vai=chuyen-vien");

  const items = await listQuickReads();

  return (
    <>
      <Link href="/chuyen-vien" className="link-button staff-back">
        <ArrowLeft size={16} aria-hidden="true" /> Phiếu khảo sát
      </Link>
      <div className="staff-head">
        <div>
          <h1>Đọc nhanh cho tin tức</h1>
          <p className="survey-muted">
            Chọn bài của Bộ GD&amp;ĐT phù hợp với học sinh, bấm <b>Tạo bản Đọc nhanh</b> để AI viết nháp 3–5 thẻ ngắn,
            đọc lại và sửa nếu cần, rồi bấm <b>Đăng cho học sinh</b>. Học sinh chỉ thấy những bản đã đăng, ngay trên thẻ
            tin ở trang Tin tức và trang chủ.
          </p>
        </div>
      </div>
      <QuickReadAdmin
        initial={items}
        geminiReady={hasGemini()}
        actions={{ create: createQuickRead, edit: editQuickRead, publish: publishQuickRead, remove: deleteQuickRead }}
      />
    </>
  );
}
