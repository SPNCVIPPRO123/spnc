import { hasDatabase } from "@/lib/db";
import { exportWorkbook } from "@/lib/exportWorkbook";
import { getQuestionTexts } from "@/lib/questionStore";
import { isStaff } from "@/lib/staffAuth";
import { filteredSubmissions } from "@/lib/staffData";
import { applyFilters, parseFilters, todayVN } from "@/lib/staffFilters";
import { buildWorkbook } from "@/lib/xlsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// file Excel cho CV, xuất đúng những phiếu đang lọc ở trang /chuyen-vien (cùng tham số trên link)
// nhiều sheet: Tổng hợp, mỗi trụ cột 1 sheet (từng câu 1 cột), An toàn, Câu hỏi -> xem lib/exportWorkbook.ts
// cột của sheet Tổng hợp sửa ở lib/exportRows.ts

export async function GET(req: Request) {
  if (!hasDatabase() || !(await isStaff())) return new Response("Chưa đăng nhập chuyên viên", { status: 401 });

  const params = Object.fromEntries(new URL(req.url).searchParams);
  const f = parseFilters(params);
  const { rows } = applyFilters(await filteredSubmissions(f), f);

  const range = f.tu || f.den ? `${f.tu ?? "dau"}-den-${f.den ?? todayVN()}` : `tat-ca-${todayVN()}`;
  const name = `${f.ll === "co" ? "lien-lac-hoc-sinh" : "phieu-khao-sat"}-${range}.xlsx`;
  const file = buildWorkbook(exportWorkbook(rows, await getQuestionTexts()));

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
