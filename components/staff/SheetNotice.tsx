import { ExternalLink } from "lucide-react";

// lời nhắn sau khi bấm "Lưu vào Excel online" (code từ lib/sheetSync.ts)
const SHEET_MESSAGES: Record<string, { ok?: boolean; text: string }> = {
  ok: { ok: true, text: "Đã lưu {n} phiếu vào Excel online." },
  "chua-cai": {
    text: "Excel online chưa được nối với web. Làm theo hướng dẫn trong file google-sheets/HUONG-DAN.md (bước 1–4) rồi bấm lại.",
  },
  "ban-cu": {
    text: "Excel online đang chạy đoạn code cũ. Dán đoạn code mới trong google-sheets/Code.gs vào Apps Script (giữ nguyên mã bí mật cũ), chọn Triển khai > Quản lý > Phiên bản mới, rồi bấm lại nút này.",
  },
  "sai-ma": { text: "Mã bí mật trên Vercel (SHEET_WEBHOOK_SECRET) và trong Apps Script chưa khớp nhau." },
  cham: { text: "Nhiều phiếu nên Google ghi hơi lâu. Đợi 1–2 phút rồi mở Excel online xem, chưa đủ thì bấm lại." },
  "mat-ket-noi": { text: "Chưa gửi được tới Google. Thử lại sau ít phút, vẫn lỗi thì xem lại link Apps Script trên Vercel." },
  loi: { text: "Google báo lỗi khi ghi. Thử lại sau ít phút." },
};

export default function SheetNotice({ code, count, link }: { code: string; count?: string; link?: string }) {
  const msg = SHEET_MESSAGES[code] ?? SHEET_MESSAGES.loi;
  return (
    <div className={`staff-sheet ${msg.ok ? "is-ok" : "is-error"}`} role="status">
      <p>{msg.text.replace("{n}", String(Number(count) || 0))}</p>
      {msg.ok && link && (
        <a className="btn btn-soft btn-sm" href={link} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={16} aria-hidden="true" /> Mở Excel online
        </a>
      )}
    </div>
  );
}
