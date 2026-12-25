import Link from "next/link";
import { redirect } from "next/navigation";
import { BookHeart, CalendarDays, ExternalLink, FileSpreadsheet, LogOut, RefreshCw } from "lucide-react";
import StaffSetupNotice from "@/components/StaffSetupNotice";
import { AlertBadges, StatusBadge, formatTime } from "@/components/StaffBadges";
import { hasDatabase } from "@/lib/db";
import { isStaff, isStaffConfigured } from "@/lib/staffAuth";
import { listSubmissions, type Filter } from "@/lib/staffData";
import { waitingCount } from "@/lib/bookingData";
import { DASS_INFO, LEVEL_LABELS, legacyNeedsFollowUp, scoreDass, type DassKey } from "@/lib/legacySurvey";
import { chosenPillars, isPillarForm, levelOf, needsFollowUp, pillarScores } from "@/lib/pillars";
import { sheetEnabled } from "@/lib/sheetSync";
import { logout } from "./actions";

export const dynamic = "force-dynamic";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "tat-ca", label: "Tất cả" },
  { id: "canh-bao", label: "Có cảnh báo" },
  { id: "moi", label: "Chưa xử lý" },
];

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<{ loc?: string; trang?: string; sheet?: string; n?: string }>;
}) {
  if (!hasDatabase() || !isStaffConfigured()) return <StaffSetupNotice />;
  if (!(await isStaff())) redirect("/dang-nhap?vai=chuyen-vien");

  const params = await searchParams;
  const filter: Filter = FILTERS.some((f) => f.id === params.loc) ? (params.loc as Filter) : "tat-ca";
  const page = Math.max(1, Math.floor(Number(params.trang)) || 1);
  const [{ rows, hasMore, counts }, waiting] = await Promise.all([listSubmissions(filter, page), waitingCount()]);
  const href = (f: Filter, p = 1) => `/chuyen-vien?loc=${f}${p > 1 ? `&trang=${p}` : ""}`;

  return (
    <>
      <div className="staff-head">
        <div>
          <h1>Phiếu khảo sát của học sinh</h1>
          <p className="survey-muted">
            {counts.total} phiếu · {counts.open} chưa xử lý
            {counts.urgent > 0 && (
              <>
                {" "}
                · <strong className="staff-urgent-text">{counts.urgent} phiếu nguy cơ khẩn</strong>
              </>
            )}
            {counts.alerts > 0 && <> · {counts.alerts} phiếu có dấu hiệu nguy cơ chưa xử lý</>}
          </p>
        </div>
        <div className="staff-head-actions">
          <Link href="/chuyen-vien/lich-hen" className="btn btn-soft btn-sm">
            <CalendarDays size={16} aria-hidden="true" /> Lịch hẹn tư vấn{waiting > 0 ? ` (${waiting} chờ xác nhận)` : ""}
          </Link>
          <Link href="/chuyen-vien/truyen" className="btn btn-soft btn-sm">
            <BookHeart size={16} aria-hidden="true" /> Xưởng truyện Mochi
          </Link>
          {/* dùng <a> chứ ko dùng Link để tải file */}
          <a className="btn btn-primary btn-sm" href="/chuyen-vien/xuat-excel" download>
            <FileSpreadsheet size={16} aria-hidden="true" /> Xuất Excel liên lạc
          </a>
          <a className="btn btn-outline btn-sm" href="/chuyen-vien/xuat-excel?loai=tat-ca" download>
            <FileSpreadsheet size={16} aria-hidden="true" /> Xuất tất cả phiếu
          </a>
          <form action={logout}>
            <button type="submit" className="btn btn-outline btn-sm">
              <LogOut size={16} aria-hidden="true" /> Đăng xuất
            </button>
          </form>
        </div>
      </div>
      <p className="survey-muted small staff-export-note">
        File Excel có thông tin liên lạc của học sinh: chỉ lưu trên máy của chuyên viên, không gửi qua nhóm chat, và xóa
        khi không cần nữa.
      </p>
      {sheetEnabled() && <SheetBox result={params.sheet} count={params.n} />}

      <nav className="staff-filters" aria-label="Lọc phiếu">
        {FILTERS.map((f) => (
          <Link key={f.id} href={href(f.id)} className={`staff-filter ${f.id === filter ? "is-active" : ""}`}>
            {f.label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <div className="survey-card survey-center">
          <p>Chưa có phiếu nào{filter !== "tat-ca" ? " trong mục này" : ""}.</p>
        </div>
      ) : (
        <ul className="staff-list">
          {rows.map((row) => {
            const isNew = isPillarForm(row.answers);
            const follow = isNew ? needsFollowUp(row.answers) : legacyNeedsFollowUp(row.answers);
            return (
              <li key={row.id}>
                <Link
                  href={`/chuyen-vien/phieu/${row.id}`}
                  className={`staff-row ${row.urgent ? "is-urgent" : row.safety || row.protection ? "is-alert" : ""} ${
                    row.status === "da-xu-ly" ? "is-done" : ""
                  }`}
                >
                  <div className="staff-row-top">
                    <strong>
                      {row.nickname ? `${row.nickname} · ` : ""}
                      {isNew
                        ? `${levelOf(row.answers) ?? "?"} · ${chosenPillars(row.answers).length} chủ đề`
                        : `Lớp ${String(row.answers.A1 ?? "?")} · mẫu cũ`}{" "}
                      · {formatTime(row.created_at)}
                    </strong>
                    <StatusBadge status={row.status} />
                  </div>
                  <AlertBadges row={row} />
                  <div className="staff-row-meta">
                    {isNew ? <PillarChips answers={row.answers} /> : <LegacyChips answers={row.answers} />}
                    {!row.urgent && follow && <span className="dass-chip level-3">Cần liên hệ sớm</span>}
                    <span>
                      {row.contact
                        ? row.contact_later
                          ? "Để lại liên lạc ở khung mời sau kết quả"
                          : "Có để lại liên lạc"
                        : "Không để lại liên lạc"}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {(page > 1 || hasMore) && (
        <div className="survey-nav">
          {page > 1 ? (
            <Link className="btn btn-outline btn-sm" href={href(filter, page - 1)}>
              Trang trước
            </Link>
          ) : (
            <span />
          )}
          {hasMore && (
            <Link className="btn btn-outline btn-sm" href={href(filter, page + 1)}>
              Trang sau
            </Link>
          )}
        </div>
      )}
    </>
  );
}

// mấy trụ cột cao nhất của phiếu mới (đỏ, vàng trước)
function PillarChips({ answers }: { answers: Parameters<typeof pillarScores>[0] }) {
  const scores = pillarScores(answers);
  const shown = scores.filter((s) => s.band !== "ok").slice(0, 4);
  if (shown.length === 0)
    return <span className="dass-chip level-0">{scores.length ? "Các chủ đề đều ở mức ổn" : "Chỉ làm phần tính cách"}</span>;
  return (
    <>
      {shown.map((s) => (
        <span key={s.key} className={`dass-chip level-${s.band === "red" ? 3 : 1}`}>
          {s.name}: {s.score}
        </span>
      ))}
    </>
  );
}

function LegacyChips({ answers }: { answers: Parameters<typeof scoreDass>[0] }) {
  const dass = scoreDass(answers);
  return (
    <>
      {(Object.keys(dass) as DassKey[]).map((k) => (
        <span key={k} className={`dass-chip level-${dass[k].level}`}>
          {DASS_INFO[k].name}: {LEVEL_LABELS[dass[k].level]}
        </span>
      ))}
    </>
  );
}

// Google Sheets: phiếu mới tự chép sang, nút này để chép lại toàn bộ (lần đầu cài, hoặc khi thấy thiếu)
function SheetBox({ result, count }: { result?: string; count?: string }) {
  const link = process.env.SHEET_LINK;
  return (
    <div className="staff-sheet">
      <p>
        <strong>Google Sheets:</strong> phiếu mới tự chép sang, trang “Ẩn danh” và trang “Liên lạc”.
        {result === "ok" && <span className="staff-sheet-ok"> Đã chép lại {Number(count) || 0} phiếu.</span>}
        {result === "loi" && (
          <span className="staff-urgent-text"> Chưa chép được, xem lại link Apps Script và mã bí mật trên Vercel.</span>
        )}
      </p>
      <div className="staff-head-actions">
        {link?.startsWith("https://docs.google.com/") && (
          <a className="btn btn-soft btn-sm" href={link} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={16} aria-hidden="true" /> Mở Google Sheets
          </a>
        )}
        <form action="/chuyen-vien/dong-bo-sheet" method="post">
          <button type="submit" className="btn btn-outline btn-sm">
            <RefreshCw size={16} aria-hidden="true" /> Chép lại toàn bộ
          </button>
        </form>
      </div>
    </div>
  );
}
