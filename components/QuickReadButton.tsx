"use client";

import { useRef, useState } from "react";
import { Zap } from "lucide-react";
import QuickReadViewer from "@/components/QuickReadViewer";
import type { QuickCard } from "@/lib/quickRead";

// Nút "Đọc nhanh" trên thẻ tin tức (chỉ hiện với bài đã có thẻ được chuyên viên đăng).
export default function QuickReadButton({ title, link, cards }: { title: string; link: string; cards: QuickCard[] }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button ref={buttonRef} type="button" className="qr-trigger" onClick={() => setOpen(true)}>
        <Zap size={15} aria-hidden="true" /> Đọc nhanh 1 phút
      </button>
      {open && (
        <QuickReadViewer
          title={title}
          link={link}
          cards={cards}
          onClose={() => {
            setOpen(false);
            buttonRef.current?.focus();
          }}
        />
      )}
    </>
  );
}
