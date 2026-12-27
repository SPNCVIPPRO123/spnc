import { ExternalLink } from "lucide-react";
import { time } from "@/lib/exportRows";
import { sheetMessage } from "@/lib/sheetMessages";
import type { SheetStatus } from "@/lib/sheetSync";

// ô Excel online ở trang CV: lần lưu gần nhất thành công hay lỗi gì, lỗi thì sửa ở đâu
// status lấy từ DB (bảng sheet_sync_status), nên lỗi lúc tự lưu phiếu mới cũng hiện ở đây
type Props = {
  enabled: boolean;
  status: SheetStatus | null;
  pressed?: string; // ?sheet=<code> sau khi bấm nút
  count?: number;
  appointments?: number; // số lịch hẹn vừa lưu (trang "Lịch hẹn")
  link?: string;
};

const KIND = { "tu-dong": "tự lưu phiếu mới", nut: "bấm nút" } as Record<string, string>;

export default function SheetPanel({ enabled, status, pressed, count, appointments, link }: Props) {
  const open = link && (
    <a className="btn btn-soft btn-sm" href={link} target="_blank" rel="noopener noreferrer">
      <ExternalLink size={16} aria-hidden="true" /> Mở Excel online
    </a>
  );

  if (!enabled)
    return (
      <div className="staff-sheet is-error" role="status">
        <p>{sheetMessage("chua-cai")}</p>
      </div>
    );

  // vừa bấm nút nhưng ko đọc được DB thì dùng code trên link
  const code = status?.code ?? pressed;
  if (!code)
    return (
      <div className="staff-sheet" role="status">
        <p>Excel online đã nối với web nhưng chưa lưu lần nào. Bấm “Lưu vào Excel online” để lưu các phiếu đã có.</p>
      </div>
    );

  const when = status ? `${time(status.at)} (${KIND[status.kind] ?? status.kind})` : "";
  if (status ? status.ok : code === "ok") {
    if (pressed === "ok")
      return (
        <div className="staff-sheet is-ok" role="status">
          <p>{sheetMessage("ok", { n: count ?? status?.count ?? 0, appointments })}</p>
          {open}
        </div>
      );
    return <p className="survey-muted small staff-sheet-line">Excel online: lưu gần nhất lúc {when}, thành công.</p>;
  }

  return (
    <div className="staff-sheet is-error" role="status">
      <div>
        <p>
          <strong>{when ? `Lần lưu sang Excel online lúc ${when} bị lỗi.` : "Chưa lưu được sang Excel online."}</strong>{" "}
          {sheetMessage(code, { detail: status?.detail ?? undefined })}
        </p>
        {status && (
          <p className="small survey-muted">
            Lần lưu thành công gần nhất: {status.last_ok_at ? time(status.last_ok_at) : "chưa có"}. Sửa xong bấm “Lưu vào
            Excel online” để thử lại.
          </p>
        )}
      </div>
      {open}
    </div>
  );
}
