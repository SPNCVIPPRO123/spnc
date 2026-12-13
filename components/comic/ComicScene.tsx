import type { JSX } from "react";

// Bối cảnh của từng khung truyện, vẽ bằng SVG đơn giản (khung 4:3).
// Nhân vật và lời thoại được đặt chồng lên trên bằng HTML (xem ComicPanel).

export type SceneKey = "lop-hoc" | "phong-ngu" | "nha" | "phong-tu-van" | "san-truong" | "nen-dien-thoai";

const W = 400;
const H = 300;

function Classroom() {
  return (
    <>
      <rect width={W} height={H} fill="#fbf3e4" />
      <rect y="215" width={W} height="85" fill="#e9d8bd" />
      <rect x="70" y="40" width="190" height="110" rx="6" fill="#2f5d50" stroke="#a7764a" strokeWidth="6" />
      <path d="M95 75 h70 M95 95 h110 M95 115 h50" stroke="#e8f1ec" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      <rect x="290" y="45" width="80" height="90" rx="4" fill="#cfe9f7" stroke="#fff" strokeWidth="5" />
      <path d="M330 45 v90 M290 90 h80" stroke="#fff" strokeWidth="4" />
      <rect x="0" y="236" width={W} height="14" fill="#c89b6d" />
      <rect x="0" y="250" width={W} height="50" fill="#b98a5c" opacity="0.35" />
    </>
  );
}

function Bedroom() {
  return (
    <>
      <defs>
        <radialGradient id="phone-glow" cx="0.5" cy="0.75" r="0.45">
          <stop offset="0" stopColor="#9fc4ff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#9fc4ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="#262844" />
      <rect x="250" y="35" width="110" height="95" rx="6" fill="#1a1c33" stroke="#4a4d78" strokeWidth="5" />
      <circle cx="330" cy="65" r="14" fill="#fff4c2" />
      <circle cx="336" cy="61" r="12" fill="#1a1c33" />
      <g fill="#fff4c2">
        <circle cx="270" cy="55" r="1.8" />
        <circle cx="290" cy="100" r="1.4" />
        <circle cx="345" cy="108" r="1.6" />
      </g>
      <rect x="0" y="205" width={W} height="95" fill="#3a3d63" />
      <rect x="0" y="200" width="300" height="30" rx="12" fill="#5d6198" />
      <rect width={W} height={H} fill="url(#phone-glow)" />
    </>
  );
}

function Home() {
  return (
    <>
      <rect width={W} height={H} fill="#fff1df" />
      <rect y="225" width={W} height="75" fill="#f0d3ae" />
      <rect x="40" y="45" width="100" height="85" rx="6" fill="#d8efff" stroke="#fff" strokeWidth="5" />
      <circle cx="115" cy="70" r="12" fill="#ffd36b" />
      <rect x="290" y="70" width="70" height="155" rx="4" fill="#c98d5c" />
      <circle cx="350" cy="150" r="4" fill="#8a5a35" />
      <rect x="150" y="185" width="120" height="12" rx="4" fill="#b67b4c" />
      <rect x="160" y="197" width="8" height="40" fill="#a06a40" />
      <rect x="252" y="197" width="8" height="40" fill="#a06a40" />
    </>
  );
}

function CounselingRoom() {
  return (
    <>
      <rect width={W} height={H} fill="#e8f6f1" />
      <rect y="225" width={W} height="75" fill="#cfe6dc" />
      <rect x="165" y="40" width="80" height="60" rx="4" fill="#fff" stroke="#b8d9cc" strokeWidth="4" />
      <path d="M180 85 l18 -22 l14 14 l10 -10 l14 18 z" fill="#9fd3bd" />
      <circle cx="225" cy="58" r="6" fill="#ffd36b" />
      <rect x="25" y="170" width="34" height="40" rx="5" fill="#d98a5f" />
      <path d="M42 170 c-25 -20 -20 -55 0 -70 c20 15 25 50 0 70 z" fill="#5fb98f" />
      <path d="M42 170 c-30 -5 -38 -30 -28 -45 c15 5 25 25 28 45 z" fill="#4aa57c" />
      <rect x="175" y="200" width="60" height="10" rx="4" fill="#c39a73" />
      <rect x="198" y="188" width="14" height="12" rx="3" fill="#fff" />
    </>
  );
}

function Schoolyard() {
  return (
    <>
      <rect width={W} height={H} fill="#d7efff" />
      <circle cx="350" cy="45" r="20" fill="#ffd36b" />
      <rect x="150" y="70" width="230" height="140" fill="#ffe6c4" />
      <rect x="150" y="60" width="230" height="16" fill="#f2a46b" />
      <g fill="#cfe9f7" stroke="#fff" strokeWidth="3">
        <rect x="170" y="95" width="34" height="30" />
        <rect x="225" y="95" width="34" height="30" />
        <rect x="280" y="95" width="34" height="30" />
        <rect x="335" y="95" width="34" height="30" />
      </g>
      <rect y="205" width={W} height="95" fill="#bfe3a8" />
      <rect x="62" y="120" width="16" height="95" fill="#a3734a" />
      <circle cx="70" cy="105" r="48" fill="#6cc08a" />
      <circle cx="40" cy="125" r="28" fill="#5cb07b" />
    </>
  );
}

function PhoneBackdrop() {
  return (
    <>
      <defs>
        <linearGradient id="phone-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef2ff" />
          <stop offset="1" stopColor="#fdeef4" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#phone-bg)" />
      <g fill="#ffffff" opacity="0.6">
        <circle cx="40" cy="40" r="18" />
        <circle cx="370" cy="260" r="26" />
        <circle cx="360" cy="50" r="8" />
      </g>
    </>
  );
}

const SCENES: Record<SceneKey, () => JSX.Element> = {
  "lop-hoc": Classroom,
  "phong-ngu": Bedroom,
  nha: Home,
  "phong-tu-van": CounselingRoom,
  "san-truong": Schoolyard,
  "nen-dien-thoai": PhoneBackdrop,
};

export const DARK_SCENES: SceneKey[] = ["phong-ngu"];

export default function ComicScene({ scene }: { scene: SceneKey }) {
  const Scene = SCENES[scene];
  return (
    <svg className="comic-scene" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <Scene />
    </svg>
  );
}
