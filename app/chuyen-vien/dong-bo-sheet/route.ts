import { isStaff } from "@/lib/staffAuth";
import { syncAll } from "@/lib/sheetSync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// nút "Lưu vào Excel online" ở trang CV: ghi lại toàn bộ phiếu sang Google Sheets từ DB
// xong quay về trang CV, ?sheet=<code> để hiện lời nhắn (xem SheetNotice ở app/chuyen-vien/page.tsx)
export async function POST(req: Request) {
  if (!(await isStaff())) return Response.redirect(new URL("/dang-nhap?vai=chuyen-vien", req.url), 303);
  const res = await syncAll();
  const back = new URL("/chuyen-vien", req.url);
  back.searchParams.set("sheet", res.code);
  if (res.ok) back.searchParams.set("n", String(res.count ?? 0));
  if (res.ok && res.appointments !== undefined) back.searchParams.set("lh", String(res.appointments));
  return Response.redirect(back, 303);
}
