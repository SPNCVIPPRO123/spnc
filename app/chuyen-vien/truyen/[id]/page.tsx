import { notFound, redirect } from "next/navigation";
import ComicStudio from "@/components/studio/ComicStudio";
import StaffSetupNotice from "@/components/StaffSetupNotice";
import { hasDatabase } from "@/lib/db";
import { getComic } from "@/lib/comicData";
import { toFreeTemplate } from "@/lib/comicStudio";
import { isStaff, isStaffConfigured } from "@/lib/staffAuth";
import { deleteComicAction, publishComicAction, saveComicAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Xưởng truyện Mochi" };

export default async function ComicEditPage({ params }: { params: Promise<{ id: string }> }) {
  if (!hasDatabase() || !isStaffConfigured()) return <StaffSetupNotice />;
  if (!(await isStaff())) redirect("/dang-nhap?vai=chuyen-vien");
  const { id } = await params;
  const row = await getComic(id);
  if (!row) notFound();

  return (
    <ComicStudio
      id={row.id}
      initial={toFreeTemplate(row.story)}
      initialPublished={row.published}
      actions={{ save: saveComicAction, publish: publishComicAction, remove: deleteComicAction }}
    />
  );
}
