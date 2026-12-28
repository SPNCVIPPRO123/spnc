import Link from "next/link";
import { redirect } from "next/navigation";
import { BookHeart, CalendarDays, ExternalLink, FileSpreadsheet, LogOut, PencilLine } from "lucide-react";
import StaffSetupNotice from "@/components/StaffSetupNotice";
import StaffFilterBar from "@/components/staff/StaffFilterBar";
import SheetConnect from "@/components/staff/SheetConnect";
import SheetPanel from "@/components/staff/SheetPanel";
import SheetSaveButton from "@/components/staff/SheetSaveButton";
import SubmissionList from "@/components/staff/SubmissionList";
import { hasDatabase } from "@/lib/db";
import { LEVELS } from "@/lib/exportRows";
import { isStaff, isStaffConfigured } from "@/lib/staffAuth";
import { filteredSubmissions, overallCounts } from "@/lib/staffData";
import {
  LEVEL_FILTERS,
  LEVEL_IDS,
  PAGE_SIZE,
  SORTS,
  TOPICS,
  applyFilters,
  dateLabel,
  datePresets,
  hasFilters,
  parseFilters,
  toQuery,
  todayVN,
  type StaffFilters,
} from "@/lib/staffFilters";
import { waitingCount } from "@/lib/bookingData";
import { urgentIntakeCount } from "@/lib/intakeData";
import { hasSavedSecret, sheetConfig, sheetStatus } from "@/lib/sheetSync";
import { logout } from "./actions";

export const dynamic = "force-dynamic";
// nút "Lưu vào Excel online" chạy trong trang này, nhiều phiếu thì Google ghi hơi lâu
export const maxDuration = 60;

type Params = Record<string, string | string[] | undefined>;

const FIELDS = [
  { name: "muc", label: "Mức độ", all: "Tất cả", options: LEVEL_FILTERS.map((x) => ({ id: x.id, label: x.label })) },
  {
    name: "tt",
    label: "Trạng thái",
    all: "Tất cả",
    options: [
      { id: "moi", label: "Chưa xử lý" },
      { id: "da-xu-ly", label: "Đã xử lý" },
    ],
  },
  {
    name: "ll",
    label: "Liên lạc",
    all: "Tất cả",
    options: [
      { id: "co", label: "Có để lại liên lạc" },
      { id: "khong", label: "Ẩn danh" },
    ],
  },
  {
    name: "cap",
    label: "Cấp học",
    all: "THCS và THPT",
    options: [
      { id: "THCS", label: "THCS (lớp 6–9)" },
      { id: "THPT", label: "THPT (lớp 10–12)" },
    ],
  },
  { name: "cd", label: "Chủ đề cần chú ý", all: "Mọi chủ đề", options: TOPICS },
  {
    name: "mau",
    label: "Mẫu phiếu",
    all: "Cả hai mẫu",
    options: [
      { id: "moi", label: "Phiếu 10 trụ cột" },
      { id: "cu", label: "Mẫu cũ 9 phần" },
    ],
  },
  { name: "xep", label: "Sắp xếp", all: "Nguy cơ lên đầu", options: SORTS.filter((s) => s.id !== "nguy-co") },
];

export default async function StaffPage({ searchParams }: { searchParams: Promise<Params> }) {
  if (!hasDatabase() || !isStaffConfigured()) return <StaffSetupNotice />;
  if (!(await isStaff())) redirect("/dang-nhap?vai=chuyen-vien");

  const params = await searchParams;
  const f = parseFilters(params);
  const page = Math.max(1, Math.floor(Number(Array.isArray(params.trang) ? params.trang[0] : params.trang)) || 1);
  const [raw, counts, waiting, urgentIntakes] = await Promise.all([
    filteredSubmissions(f),
    overallCounts(),
    waitingCount(),
    urgentIntakeCount(),
  ]);
  const { rows, levelCounts, total } = applyFilters(raw, f);
  const shown = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const link = (next: StaffFilters, extra: Record<string, string | number | undefined> = {}) =>
    `/chuyen-vien${toQuery(next, extra)}`;
  const today = todayVN();
  const sheet = typeof params.sheet === "string" ? params.sheet : undefined;
  const sheetCount = typeof params.n === "string" ? params.n : undefined;
  const sheetAppointments = typeof params.lh === "string" ? Number(params.lh) || 0 : undefined;
  const noi = typeof params.noi === "string" ? params.noi.slice(0, 40) : undefined;
  const sheetCfg = await sheetConfig();
  const sheetLink = sheetCfg?.link?.startsWith("https://docs.google.com/") ? sheetCfg.link : undefined;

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
                ·{" "}
                <Link className="staff-urgent-text" href={link({ muc: "khan", tt: "moi" })}>
                  <strong>{counts.urgent} phiếu nguy cơ khẩn chưa xử lý</strong>
                </Link>
              </>
            )}
            {urgentIntakes > 0 && (
              <>
                {" "}
                ·{" "}
                <Link className="staff-urgent-text" href="/chuyen-vien/lich-hen#xem-ngay">
                  <strong>{urgentIntakes} học sinh cần chuyên viên xem ngay (hỏi trước buổi hẹn)</strong>
                </Link>
              </>
            )}
            {counts.alerts > 0 && (
              <>
                {" "}
                · <Link href={link({ muc: "canh-bao", tt: "moi" })}>{counts.alerts} phiếu có dấu hiệu nguy cơ chưa xử lý</Link>
              </>
            )}
          </p>
        </div>
        <div className="staff-head-actions">
          <Link href="/chuyen-vien/lich-hen" className="btn btn-soft btn-sm">
            <CalendarDays size={16} aria-hidden="true" /> Lịch hẹn tư vấn{waiting > 0 ? ` (${waiting} chờ xác nhận)` : ""}
          </Link>
          <Link href="/chuyen-vien/cau-hoi" className="btn btn-soft btn-sm">
            <PencilLine size={16} aria-hidden="true" /> Sửa câu hỏi khảo sát
          </Link>
          <Link href="/chuyen-vien/truyen" className="btn btn-soft btn-sm">
            <BookHeart size={16} aria-hidden="true" /> Xưởng truyện Mochi
          </Link>
          <form action={logout}>
            <button type="submit" className="btn btn-outline btn-sm">
              <LogOut size={16} aria-hidden="true" /> Đăng xuất
            </button>
          </form>
        </div>
      </div>

      <StaffFilterBar
        values={Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined)) as Record<string, string>}
        fields={FIELDS}
        presets={datePresets().map((p) => ({
          label: p.label,
          href: link({ ...f, tu: p.tu, den: p.den }),
          active: p.tu === f.tu && p.den === f.den,
        }))}
        today={today}
        clearHref={hasFilters(f) ? "/chuyen-vien" : null}
      />

      <div className="staff-summary">
        <p>
          <strong>{total} phiếu</strong> · {dateLabel(f)}
          {raw.length >= 5000 && <span className="survey-muted"> (chỉ tính 5000 phiếu mới nhất, chọn khoảng ngày hẹp hơn)</span>}
        </p>
        <div className="staff-levels" aria-label="Lọc nhanh theo mức độ">
          {LEVEL_IDS.map((id, i) => (
            <Link
              key={id}
              href={link({ ...f, muc: f.muc === id ? undefined : id })}
              className={`staff-level lv-${i} ${f.muc === id ? "is-active" : ""}`}
            >
              {LEVELS[i]} <b>{levelCounts[i]}</b>
            </Link>
          ))}
        </div>
        <div className="staff-head-actions">
          {/* dùng <a> chứ ko dùng Link để tải file */}
          <a className="btn btn-primary btn-sm" href={`/chuyen-vien/xuat-excel${toQuery(f)}`} download>
            <FileSpreadsheet size={16} aria-hidden="true" /> Xuất Excel ({total} phiếu đang lọc)
          </a>
          {f.ll !== "co" && (
            <a className="btn btn-outline btn-sm" href={`/chuyen-vien/xuat-excel${toQuery({ ...f, ll: "co" })}`} download>
              <FileSpreadsheet size={16} aria-hidden="true" /> Chỉ phiếu có liên lạc
            </a>
          )}
          <SheetSaveButton />
          {sheetLink && (
            <a className="btn btn-soft btn-sm" href={sheetLink} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={16} aria-hidden="true" /> Mở Excel online
            </a>
          )}
        </div>
      </div>
      {/* vừa bấm nối thì ô nối đã báo kết quả, ko cần ô trạng thái nhắc lại "chưa nối" */}
      {!(noi && !sheetCfg) && (
        <SheetPanel
          enabled={!!sheetCfg}
          status={sheetCfg ? await sheetStatus() : null}
          pressed={sheet}
          count={sheetCount ? Number(sheetCount) || 0 : undefined}
          appointments={sheetAppointments}
          link={sheetLink}
        />
      )}
      <SheetConnect config={sheetCfg} savedSecret={await hasSavedSecret()} result={noi} />
      <p className="survey-muted small staff-export-note">
        File Excel có sheet Tổng hợp, mỗi chủ đề một sheet (mỗi câu hỏi một cột, kèm điểm và mức), sheet An toàn và sheet
        Câu hỏi để tra mã câu. “Lưu vào Excel online” ghi tất cả phiếu (không theo bộ lọc) sang Google Sheets cũng chia
        như vậy; phiếu mới gửi thì tự lưu sang.
        Thông tin liên lạc của học sinh chỉ để chuyên viên
        xem: không gửi file hay link qua nhóm chat, xóa file khi không cần nữa.
      </p>

      {shown.length === 0 ? (
        <div className="survey-card survey-center">
          <p>{counts.total === 0 ? "Chưa có phiếu nào." : "Không có phiếu nào khớp bộ lọc này."}</p>
          {hasFilters(f) && (
            <Link className="btn btn-outline btn-sm" href="/chuyen-vien">
              Xóa bộ lọc
            </Link>
          )}
        </div>
      ) : (
        <SubmissionList rows={shown} />
      )}

      {pages > 1 && (
        <div className="survey-nav">
          {page > 1 ? (
            <Link className="btn btn-outline btn-sm" href={link(f, { trang: page - 1 })}>
              Trang trước
            </Link>
          ) : (
            <span />
          )}
          <span className="survey-muted small">
            Trang {page}/{pages}
          </span>
          {page < pages ? (
            <Link className="btn btn-outline btn-sm" href={link(f, { trang: page + 1 })}>
              Trang sau
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </>
  );
}
