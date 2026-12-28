import Link from "next/link";
import { Phone, UserRound } from "lucide-react";
import { AlertBadges, StatusBadge, formatTime } from "@/components/StaffBadges";
import { DASS_INFO, LEVEL_LABELS, scoreDass, type DassKey } from "@/lib/legacySurvey";
import { LEVELS } from "@/lib/exportRows";
import { chosenPillars, isPillarForm, levelOf, pillarScores } from "@/lib/pillars";
import type { SubmissionRow } from "@/lib/staffData";
import { QUALITY_LABEL, checkQuality } from "@/lib/surveyQuality";

// danh sách phiếu ở trang CV, mỗi dòng: cấp, mức độ, trạng thái, lúc gửi, liên lạc, các mặt cần chú ý

export default function SubmissionList({ rows }: { rows: (SubmissionRow & { level: number })[] }) {
  return (
    <ul className="staff-list">
      {rows.map((row) => {
        const isNew = isPillarForm(row.answers);
        return (
          <li key={row.id}>
            <Link
              href={`/chuyen-vien/phieu/${row.id}`}
              className={`staff-row ${row.level === 0 ? "is-urgent" : row.level === 1 ? "is-alert" : ""} ${
                row.status === "da-xu-ly" ? "is-done" : ""
              }`}
            >
              <div className="staff-row-top">
                <strong>
                  {isNew
                    ? `${levelOf(row.answers) ?? "?"} · ${chosenPillars(row.answers).length} chủ đề`
                    : `Lớp ${String(row.answers.A1 ?? "?")} · mẫu cũ`}
                </strong>
                <span className="staff-badges">
                  <span className={`staff-level-badge lv-${row.level}`}>{LEVELS[row.level]}</span>
                  <StatusBadge status={row.status} />
                </span>
              </div>
              <div className="staff-row-facts">
                <span>Gửi {formatTime(row.created_at)}</span>
                <span>
                  {row.contact ? (
                    <>
                      <Phone size={14} aria-hidden="true" />{" "}
                      {row.contact_later ? "Để lại liên lạc sau khi xem kết quả" : "Có để lại liên lạc"}
                    </>
                  ) : (
                    "Ẩn danh"
                  )}
                </span>
                {row.nickname && (
                  <span>
                    <UserRound size={14} aria-hidden="true" /> {row.nickname}
                  </span>
                )}
                <span className="staff-row-id">Mã {row.id.slice(0, 8)}</span>
              </div>
              {row.level <= 1 && <AlertBadges row={row} />}
              <div className="staff-row-meta">
                {isNew && <QualityChip answers={row.answers} />}
                {isNew ? <PillarChips answers={row.answers} /> : <LegacyChips answers={row.answers} />}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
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

// độ tin cậy bài làm: chỉ hiện khi "Cần xem lại" hoặc "Thấp" cho đỡ rối
function QualityChip({ answers }: { answers: Parameters<typeof checkQuality>[0] }) {
  const q = checkQuality(answers);
  if (!q || (q.level !== "thap" && q.level !== "xem-lai")) return null;
  return (
    <span className={`quality-chip q-${q.level}`} title={q.signals.map((s) => s.short).join(", ")}>
      Độ tin cậy: {QUALITY_LABEL[q.level].toLowerCase()}
    </span>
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
