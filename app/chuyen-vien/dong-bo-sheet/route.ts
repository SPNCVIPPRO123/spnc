import { isStaff } from "@/lib/staffAuth";
import { syncAll } from "@/lib/sheetSync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// nút "Chép lại toàn bộ" ở trang CV: ghi lại cả 2 trang Google Sheets từ DB
export async function POST(req: Request) {
  const back = new URL("/chuyen-vien", req.url);
  if (!(await isStaff())) return Response.redirect(new URL("/dang-nhap?vai=chuyen-vien", req.url), 303);
  const res = await syncAll();
  back.searchParams.set("sheet", res.ok ? "ok" : "loi");
  if (res.ok) back.searchParams.set("n", String(res.count ?? 0));
  return Response.redirect(back, 303);
}
