import { redirect } from "next/navigation";
import StaffSetupNotice from "@/components/StaffSetupNotice";
import QuestionEditor, { type QuestionEditorParams } from "@/components/staff/QuestionEditor";
import { hasDatabase } from "@/lib/db";
import { getQuestionTexts } from "@/lib/questionStore";
import { isStaff, isStaffConfigured } from "@/lib/staffAuth";

export const metadata = { title: "Sửa câu hỏi khảo sát" };
export const dynamic = "force-dynamic";

// CV sửa câu chữ của 10 chủ đề, lưu trong DB (xem lib/questionText.ts, lib/questionStore.ts)
export default async function QuestionEditorPage({ searchParams }: { searchParams: Promise<QuestionEditorParams> }) {
  if (!hasDatabase() || !isStaffConfigured()) return <StaffSetupNotice />;
  if (!(await isStaff())) redirect("/dang-nhap?vai=chuyen-vien");
  return <QuestionEditor texts={await getQuestionTexts()} params={await searchParams} />;
}
