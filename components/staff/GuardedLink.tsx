"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";

// link trong khu CV: chuyển trang ngay trong tab (mở tab mới hay tải lại trang là bị đăng xuất, xem proxy.ts)
// còn ô nào trong `watch` sửa mà chưa bấm Lưu thì hỏi trước khi rời trang
export default function GuardedLink({
  href,
  className,
  watch,
  children,
}: {
  href: string;
  className?: string;
  watch: string; // vd ".q-form": các ô trong những form này
  children: ReactNode;
}) {
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      `${watch} textarea, ${watch} input:not([type=hidden])`,
    );
    const unsaved = [...fields].some((f) => f.value !== f.defaultValue);
    if (unsaved && !window.confirm("Có câu bạn sửa mà chưa bấm Lưu. Vẫn rời trang này?")) e.preventDefault();
  }
  return (
    <Link href={href} className={className} onClick={onClick}>
      {children}
    </Link>
  );
}
