import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Copy, Eye, Pencil, Plus } from "lucide-react";
import StaffSetupNotice from "@/components/StaffSetupNotice";
import StudioGuide from "@/components/studio/StudioGuide";
import { formatTime } from "@/components/StaffBadges";
import { hasDatabase } from "@/lib/db";
import { listComics } from "@/lib/comicData";
import { isStaff, isStaffConfigured } from "@/lib/staffAuth";
import { newComicAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function ComicListPage() {
  if (!hasDatabase() || !isStaffConfigured()) return <StaffSetupNotice />;
  if (!(await isStaff())) redirect("/dang-nhap?vai=chuyen-vien");
  const comics = await listComics();

  return (
    <>
      <Link href="/chuyen-vien" className="link-button staff-back">
        <ArrowLeft size={16} aria-hidden="true" /> Phiếu khảo sát
      </Link>
      <div className="staff-head">
        <div>
          <h1>Xưởng truyện Mochi</h1>
          <p className="survey-muted">
            Tự làm truyện tranh tình huống cho học sinh bằng cách kéo thả phông nền, nhân vật và bong bóng thoại. Truyện
            chỉ hiện ở trang Truyện Mochi sau khi bạn bấm <b>Đăng</b>.
          </p>
        </div>
        <div className="staff-head-actions">
          <form action={newComicAction}>
            <button type="submit" className="btn btn-primary btn-sm">
              <Plus size={16} aria-hidden="true" /> Tạo truyện mới
            </button>
          </form>
          <form action={newComicAction}>
            <input type="hidden" name="mau" value="1" />
            <button type="submit" className="btn btn-outline btn-sm">
              <Copy size={16} aria-hidden="true" /> Sửa từ truyện mẫu
            </button>
          </form>
        </div>
      </div>

      <StudioGuide open={comics.length === 0} />

      {comics.length === 0 ? (
        <div className="survey-card survey-center">
          <p>Chưa có truyện nào. Bấm “Tạo truyện mới”, hoặc “Sửa từ truyện mẫu” để bắt đầu từ truyện “Nhóm chat im lặng”.</p>
        </div>
      ) : (
        <ul className="staff-list">
          {comics.map((c) => (
            <li key={c.id} className="studio-row">
              <div>
                <strong>{c.story.title || "(Chưa đặt tên)"}</strong>
                <span className="survey-muted small">
                  {" "}
                  · {c.story.topic || "Chưa có chủ đề"} · sửa lúc {formatTime(c.updatedAt)}
                </span>
              </div>
              <span className={`studio-status ${c.published ? "is-live" : "is-draft"}`}>{c.published ? "Đã đăng" : "Bản nháp"}</span>
              <Link href={`/chuyen-vien/truyen/${c.id}`} className="btn btn-soft btn-sm">
                <Pencil size={15} aria-hidden="true" /> Sửa
              </Link>
              {c.published && (
                // mở ngay trong tab này: mở tab mới là bị đăng xuất (xem proxy.ts)
                <Link href={`/truyen/${c.id}`} className="btn btn-outline btn-sm">
                  <Eye size={14} aria-hidden="true" /> Xem
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
