import { Link2 } from "lucide-react";
import { connectSheet } from "@/app/chuyen-vien/actions";
import { sheetMessage } from "@/lib/sheetMessages";
import type { SheetConfig } from "@/lib/sheetSync";

// mục "Nối Excel online" ở trang CV: dán link Web app + mã bí mật, ko cần đụng tới Vercel
// mã bí mật ko bao giờ hiện lại, để trống = giữ mã cũ
const FORM_MESSAGES: Record<string, string> = {
  "link-sheet":
    "Đây là link Google Sheet. Ô đầu cần link Ứng dụng web của Apps Script (kết thúc bằng /exec). Link Google Sheet thì dán vào ô cuối.",
  "ma-mau": "Mã bí mật vẫn là chữ mẫu. Đổi dòng const SECRET trong Apps Script thành chuỗi của nhóm, rồi dán chuỗi đó vào đây.",
  "thieu-ma": "Chưa nhập mã bí mật.",
  "qua-dai": "Link hoặc mã bí mật dài bất thường, kiểm tra lại xem có dán thừa không.",
  "da-ngat": "Đã ngắt kết nối Excel online. Phiếu vẫn còn nguyên trong database.",
  ok: "Đã nối được với Excel online. Giờ bấm “Lưu vào Excel online” ở trên để lưu các phiếu đã có.",
};

type Props = { config: SheetConfig | null; savedSecret: boolean; result?: string };

export default function SheetConnect({ config, savedSecret, result }: Props) {
  if (config?.source === "vercel")
    return (
      <p id="excel-online" className="survey-muted small staff-sheet-line">
        Excel online đang dùng link và mã bí mật đặt trên Vercel.
      </p>
    );
  const msg = result ? (FORM_MESSAGES[result] ?? sheetMessage(result)) : null;
  const good = result === "ok" || result === "da-ngat";
  return (
    <details id="excel-online" className="sheet-connect" open={!config || !!result}>
      <summary>
        <Link2 size={16} aria-hidden="true" /> {config ? "Đổi link / mã bí mật Excel online" : "Nối Excel online"}
      </summary>
      {msg && (
        <p className={`sheet-connect-msg ${good ? "is-ok" : "is-error"}`} role="status">
          {msg}
        </p>
      )}
      <form action={connectSheet} className="sheet-connect-form">
        <label>
          <span>Link Ứng dụng web (URL kết thúc bằng /exec)</span>
          <input
            name="url"
            type="url"
            required
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://script.google.com/macros/s/…/exec"
            defaultValue={config?.url ?? ""}
          />
          <small>Lấy ở Apps Script: Triển khai → Quản lý các bản triển khai → copy URL ứng dụng web.</small>
        </label>
        <label>
          <span>Mã bí mật (giống y chang dòng const SECRET trong Apps Script)</span>
          <input
            name="secret"
            type="password"
            autoComplete="off"
            spellCheck={false}
            required={!savedSecret}
            placeholder={savedSecret ? "Đã lưu. Để trống nếu không đổi" : ""}
          />
        </label>
        <label>
          <span>Link Google Sheet (không bắt buộc, để có nút “Mở Excel online”)</span>
          <input
            name="link"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://docs.google.com/spreadsheets/d/…"
            defaultValue={config?.link ?? ""}
          />
        </label>
        <div className="sheet-connect-actions">
          <button type="submit" className="btn btn-primary btn-sm">
            Lưu và kiểm tra kết nối
          </button>
          {config && (
            <button type="submit" name="ngat" value="1" formNoValidate className="btn btn-outline btn-sm">
              Ngắt kết nối
            </button>
          )}
        </div>
        <p className="survey-muted small">
          Mã bí mật được cất trong database của web, không hiện lại ở đây và không nằm trên GitHub. Đừng gửi mã này qua
          nhóm chat.
        </p>
      </form>
    </details>
  );
}
