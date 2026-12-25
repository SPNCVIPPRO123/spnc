import { hasDatabase } from "@/lib/db";
import { EXPORT_HEADER, EXPORT_WIDTHS, TZ, exportRows } from "@/lib/exportRows";
import { isStaff } from "@/lib/staffAuth";
import { exportSubmissions } from "@/lib/staffData";
import { buildXlsx } from "@/lib/xlsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// file Excel cho CV: ai để lại liên lạc, mức cần hỗ trợ, điểm từng chủ đề, phiếu có nguy cơ lên đầu
// /chuyen-vien/xuat-excel             -> chỉ phiếu có liên lạc
// /chuyen-vien/xuat-excel?loai=tat-ca -> tất cả
// cột nào, xếp thế nào thì sửa ở lib/exportRows.ts

export async function GET(req: Request) {
  if (!hasDatabase() || !(await isStaff())) return new Response("Chưa đăng nhập chuyên viên", { status: 401 });

  const all = new URL(req.url).searchParams.get("loai") === "tat-ca";
  const rows = await exportSubmissions(!all);
  const file = buildXlsx(all ? "Tất cả phiếu" : "Liên lạc học sinh", EXPORT_HEADER, exportRows(rows), EXPORT_WIDTHS);
  const date = new Date().toLocaleDateString("sv-SE", { timeZone: TZ });
  const name = `${all ? "tat-ca-phieu" : "lien-lac-hoc-sinh"}-${date}.xlsx`;

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
