"use client";

import { CloudUpload, LoaderCircle } from "lucide-react";
import { useState } from "react";

// nút "Lưu vào Excel online": gửi form thường (POST) rồi trang tự tải lại kèm lời nhắn
// nhiều phiếu thì Google ghi hơi lâu nên hiện "Đang lưu…" cho CV khỏi bấm nhiều lần
export default function SheetSaveButton() {
  const [busy, setBusy] = useState(false);
  return (
    <form action="/chuyen-vien/dong-bo-sheet" method="post" onSubmit={() => setBusy(true)}>
      <button type="submit" className="btn btn-outline btn-sm" disabled={busy} aria-busy={busy}>
        {busy ? (
          <>
            <LoaderCircle size={16} className="sheet-spin" aria-hidden="true" /> Đang lưu, đợi chút…
          </>
        ) : (
          <>
            <CloudUpload size={16} aria-hidden="true" /> Lưu vào Excel online
          </>
        )}
      </button>
    </form>
  );
}
