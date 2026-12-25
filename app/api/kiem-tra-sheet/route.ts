import { sheetMessage } from "@/lib/sheetMessages";
import { pingSheet, sheetConfig } from "@/lib/sheetSync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// mở /api/kiem-tra-sheet để biết web đã nối được Excel online (Google Sheets) chưa
// chỉ gõ cửa Apps Script, ko ghi gì, ko trả dữ liệu HS. Kết quả được giữ 1 phút để ko ai bấm liên tục làm tốn lượt của Google
export async function GET() {
  const r = await pingSheet();
  const ketQua = r.ok
    ? "Đã nối được với Excel online. Bấm “Lưu vào Excel online” ở trang chuyên viên để lưu các phiếu đã có."
    : sheetMessage(r.code, { detail: r.code === "loi" ? r.error?.slice(0, 200) : undefined });
  const cfg = r.code === "chua-cai" ? null : await sheetConfig();
  // chưa có biến thì kèm vài thông tin để biết vì sao (chỉ tên biến, ko bao giờ có giá trị)
  const chanDoan =
    r.code === "chua-cai"
      ? {
          moiTruong: process.env.VERCEL_ENV ?? "không rõ", // production / preview: biến phải tick đúng môi trường này
          nhanh: process.env.VERCEL_GIT_COMMIT_REF ?? "không rõ",
          tenMienChinhCuaProject: process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "không rõ",
          bienTenGanGiong: Object.keys(process.env).filter((k) => /sheet|webhook/i.test(k)),
        }
      : undefined;
  return Response.json(
    {
      noiDuoc: r.ok,
      ma: r.code,
      ketQua,
      noiQua: cfg ? (cfg.source === "vercel" ? "biến trên Vercel" : "trang chuyên viên") : undefined,
      chanDoan,
      luc: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } },
  );
}
