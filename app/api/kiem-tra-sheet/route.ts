import { missingVars, sheetMessage } from "@/lib/sheetMessages";
import { pingSheet } from "@/lib/sheetSync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// mở /api/kiem-tra-sheet để biết web đã nối được Excel online (Google Sheets) chưa
// chỉ gõ cửa Apps Script, ko ghi gì, ko trả dữ liệu HS. Kết quả được giữ 1 phút để ko ai bấm liên tục làm tốn lượt của Google
export async function GET() {
  const r = await pingSheet();
  const ketQua = r.ok
    ? "Đã nối được với Excel online. Bấm “Lưu vào Excel online” ở trang chuyên viên để lưu các phiếu đã có."
    : sheetMessage(r.code, { missing: missingVars(process.env), detail: r.code === "loi" ? r.error?.slice(0, 200) : undefined });
  return Response.json(
    { noiDuoc: r.ok, ma: r.code, ketQua, luc: new Date().toISOString() },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } },
  );
}
