"use client";

import { CloudUpload, LoaderCircle } from "lucide-react";
import { useFormStatus } from "react-dom";
import { saveAllToSheet } from "@/app/chuyen-vien/actions";

// nút "Lưu vào Excel online", xong trang tự hiện lời nhắn
// nhiều phiếu thì Google ghi hơi lâu nên hiện "Đang lưu…" cho CV khỏi bấm nhiều lần
function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-outline btn-sm" disabled={pending} aria-busy={pending}>
      {pending ? (
        <>
          <LoaderCircle size={16} className="sheet-spin" aria-hidden="true" /> Đang lưu, đợi chút…
        </>
      ) : (
        <>
          <CloudUpload size={16} aria-hidden="true" /> Lưu vào Excel online
        </>
      )}
    </button>
  );
}

export default function SheetSaveButton() {
  return (
    <form action={saveAllToSheet}>
      <SaveButton />
    </form>
  );
}
