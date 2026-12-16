"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LayoutDashboard, LogOut, Menu, MessageCircleHeart, UserRound, X } from "lucide-react";
import { logoutEverywhere } from "@/app/dang-nhap/actions";
import { OpenChatButton } from "@/components/ChatWidget";
import { LogoMark } from "@/components/Logo";
import { siteConfig } from "@/lib/siteConfig";

const NAV_LINKS = [
  { href: "/#tim-hieu", label: "Tìm hiểu" },
  { href: "/truyen", label: "Truyện Mochi" },
  { href: siteConfig.surveyPath, label: "Khảo sát nhanh" },
  { href: siteConfig.counselingPath, label: "Tham vấn" },
  { href: "/tin-tuc", label: "Tin tức" },
];

export default function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  // ai đang đăng nhập (HS: biệt danh, CV: true), hỏi lại server mỗi lần chuyển trang
  // vì đăng nhập/đăng xuất đều chuyển trang
  const [session, setSession] = useState<{ student: string | null; staff: boolean } | null>(null);

  // chuyển trang thì đóng menu điện thoại
  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    let alive = true;
    fetch("/api/phien", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => alive && setSession(s))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [pathname]);

  const loggedIn = session !== null && (session.staff || session.student !== null);

  function onLogout() {
    setMenuOpen(false);
    setSession(null);
    // máy dùng chung: xóa luôn bài khảo sát đang lưu tạm trong tab
    try {
      for (const key of Object.keys(sessionStorage)) if (key.startsWith("khao-sat")) sessionStorage.removeItem(key);
    } catch {}
  }

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand" aria-label={`${siteConfig.siteName} – trang chủ`}>
          <LogoMark />
          <span>
            <strong>{siteConfig.siteName}</strong>
            <small>Tâm lý học đường</small>
          </span>
        </Link>

        <nav className={`main-nav ${menuOpen ? "is-open" : ""}`} aria-label="Điều hướng chính">
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setMenuOpen(false)}>
              {l.label}
            </Link>
          ))}
          {loggedIn ? (
            <span className="nav-account">
              {session.staff ? (
                <Link href="/chuyen-vien" className="nav-staff" onClick={() => setMenuOpen(false)}>
                  <LayoutDashboard size={15} aria-hidden="true" /> Chuyên viên
                </Link>
              ) : (
                <Link href="/tai-khoan" className="nav-staff" onClick={() => setMenuOpen(false)}>
                  <UserRound size={15} aria-hidden="true" /> {session.student}
                </Link>
              )}
              <form action={logoutEverywhere} onSubmit={onLogout}>
                <button type="submit" className="nav-logout" title="Đăng xuất">
                  <LogOut size={15} aria-hidden="true" /> <span className="nav-logout-text">Đăng xuất</span>
                </button>
              </form>
            </span>
          ) : (
            <Link href="/dang-nhap" className="nav-staff" onClick={() => setMenuOpen(false)}>
              <UserRound size={15} aria-hidden="true" /> Đăng nhập
            </Link>
          )}
          <OpenChatButton className="btn btn-primary btn-sm nav-cta">
            <MessageCircleHeart size={18} aria-hidden="true" /> Trò chuyện ngay
          </OpenChatButton>
        </nav>

        <button
          type="button"
          className="menu-toggle"
          aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          {menuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>
    </header>
  );
}
