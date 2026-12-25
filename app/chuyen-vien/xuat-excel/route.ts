import { hasDatabase } from "@/lib/db";
import { EXPORT_HEADER, EXPORT_WIDTHS, exportRow } from "@/lib/exportRows";
import { isStaff } from "@/lib/staffAuth";
import { filteredSubmissions } from "@/lib/staffData";
import { applyFilters, parseFilters, todayVN } from "@/lib/staffFilters";
import { buildXlsx } from "@/lib/xlsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// file Excel cho CV, xuất đúng những phiếu đang lọc ở trang /chuyen-vien (cùng tham số trên link)
// phiếu khẩn cấp -> có nguy cơ -> cần liên hệ sớm -> bình thường, cùng mức thì mới nhất trước
// cột nào thì sửa ở lib/exportRows.ts

export async function GET(req: Request) {
  if (!hasDatabase() || !(await isStaff())) return new Response("Chưa đăng nhập chuyên viên", { status: 401 });

  const params = Object.fromEntries(new URL(req.url).searchParams);
  const f = parseFilters(params);
  const { rows } = applyFilters(await filteredSubmissions(f), { ...f, xep: "moi-nhat" });
  rows.sort((a, b) => a.level - b.level); // sort ổn định: cùng mức vẫn giữ mới nhất trước
  const data = rows.map(exportRow);

  const range = f.tu || f.den ? `${f.tu ?? "dau"}-den-${f.den ?? todayVN()}` : `tat-ca-${todayVN()}`;
  const name = `${f.ll === "co" ? "lien-lac-hoc-sinh" : "phieu-khao-sat"}-${range}.xlsx`;
  const file = buildXlsx(f.ll === "co" ? "Liên lạc học sinh" : "Phiếu khảo sát", EXPORT_HEADER, data, EXPORT_WIDTHS);

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
