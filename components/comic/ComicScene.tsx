import type { JSX } from "react";

// phông nền từng khung, vẽ SVG đơn giản (4:3)
// nhân vật + lời thoại đặt chồng lên bằng HTML (xem ComicPanel)

export type SceneKey =
  | "lop-hoc"
  | "phong-ngu"
  | "nha"
  | "phong-tu-van"
  | "san-truong"
  | "nen-dien-thoai"
  | "hanh-lang"
  | "thu-vien"
  | "can-tin"
  | "cong-truong"
  | "cong-vien"
  | "phong-khach"
  | "ban-hoc"
  | "duong-ve";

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

function Corridor() {
  return (
    <>
      <rect width={W} height={H} fill="#f3eee4" />
      <rect width={W} height="22" fill="#e6dfd2" />
      <rect x="120" y="8" width="160" height="7" rx="3.5" fill="#fffdf6" />
      <rect y="210" width={W} height="90" fill="#dccbb0" />
      <path d="M0 250 H400 M0 278 H400" stroke="#cdb894" strokeWidth="2" />
      <rect y="204" width={W} height="8" fill="#c4ae8b" />
      {[0, 1, 2, 3].map((i) => {
        const x = 18 + i * 44;
        return (
          <g key={i}>
            <rect x={x} y="88" width="40" height="118" rx="3" fill="#9cc3e6" stroke="#79a3cc" strokeWidth="2" />
            <path d={`M${x + 9} 102 h22 M${x + 9} 108 h22 M${x + 9} 114 h22`} stroke="#79a3cc" strokeWidth="2" strokeLinecap="round" />
            <rect x={x + 29} y="146" width="4" height="16" rx="2" fill="#5a83b0" />
          </g>
        );
      })}
      <rect x="208" y="60" width="86" height="64" rx="4" fill="#d6a46f" stroke="#b9864f" strokeWidth="4" />
      <rect x="218" y="70" width="24" height="20" fill="#fff" transform="rotate(-4 230 80)" />
      <rect x="250" y="68" width="28" height="22" fill="#ffe28f" transform="rotate(3 264 79)" />
      <rect x="230" y="96" width="30" height="20" fill="#fbc2d8" transform="rotate(-2 245 106)" />
      <circle cx="230" cy="71" r="2.5" fill="#e2694f" />
      <circle cx="264" cy="70" r="2.5" fill="#4f7cff" />
      <rect x="312" y="74" width="70" height="132" rx="4" fill="#c98d5c" />
      <rect x="326" y="88" width="42" height="34" rx="3" fill="#d8efff" />
      <circle cx="372" cy="146" r="4" fill="#8a5a35" />
    </>
  );
}

const BOOK_COLORS = ["#e2694f", "#4f7cff", "#ffd36b", "#5fb98f", "#b29ced", "#f39ac0", "#c98d5c"];

// kệ sách 4 tầng, sách xếp theo công thức cố định (ko random để server/client vẽ giống nhau)
function Shelf({ x }: { x: number }) {
  return (
    <g>
      <rect x={x} y="40" width="120" height="176" rx="4" fill="#a8774c" />
      {[0, 1, 2, 3].map((r) => {
        const y = 48 + r * 42;
        const books = [];
        let bx = x + 8;
        for (let i = 0; ; i++) {
          const w = 8 + ((i * 7 + r * 3 + x) % 3) * 3;
          if (bx + w > x + 112) break;
          const h = 24 + ((i * 5 + r) % 3) * 4;
          books.push(<rect key={i} x={bx} y={y + 34 - h} width={w} height={h} rx="1.5" fill={BOOK_COLORS[(i + r * 2 + x) % BOOK_COLORS.length]} />);
          bx += w + 2;
        }
        return (
          <g key={r}>
            <rect x={x + 6} y={y} width="108" height="34" fill="#7d5231" />
            {books}
            <rect x={x + 4} y={y + 34} width="112" height="5" fill="#c89a6a" />
          </g>
        );
      })}
    </g>
  );
}

function Library() {
  return (
    <>
      <rect width={W} height={H} fill="#f6efe2" />
      <rect y="216" width={W} height="84" fill="#e3cfae" />
      <Shelf x={22} />
      <Shelf x={258} />
      <rect x="163" y="48" width="74" height="84" rx="6" fill="#d8efff" stroke="#fff" strokeWidth="5" />
      <path d="M200 48 v84 M163 90 h74" stroke="#fff" strokeWidth="4" />
      <rect x="150" y="180" width="100" height="10" rx="3" fill="#b67b4c" />
      <rect x="160" y="190" width="7" height="34" fill="#a06a40" />
      <rect x="233" y="190" width="7" height="34" fill="#a06a40" />
      <rect x="172" y="172" width="30" height="8" rx="2" fill="#4f7cff" />
    </>
  );
}

function Canteen() {
  return (
    <>
      <rect width={W} height={H} fill="#fff3df" />
      <rect y="140" width={W} height="76" fill="#ffe2b8" />
      <path
        d="M0 165 H400 M0 190 H400 M25 140 V216 M75 140 V216 M125 140 V216 M175 140 V216 M225 140 V216 M275 140 V216 M325 140 V216 M375 140 V216"
        stroke="#f5cf98"
        strokeWidth="2"
      />
      <rect x="40" y="30" width="130" height="80" rx="6" fill="#3e4a5c" stroke="#a7764a" strokeWidth="5" />
      <path d="M58 52 h62 M58 70 h84 M58 88 h50" stroke="#ffe28f" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
      <circle cx="150" cy="52" r="5" fill="#f39ac0" />
      <circle cx="150" cy="88" r="5" fill="#5fb98f" />
      <rect x="205" y="118" width="180" height="98" rx="6" fill="#f2a46b" />
      <rect x="200" y="110" width="190" height="14" rx="5" fill="#e98d50" />
      <path d="M219 106 q16 16 32 0 z" fill="#fff" />
      <ellipse cx="235" cy="106" rx="16" ry="4" fill="#fff4c2" />
      <path d="M259 106 q16 16 32 0 z" fill="#fff" />
      <ellipse cx="275" cy="106" rx="16" ry="4" fill="#ffd9b0" />
      <rect x="306" y="84" width="38" height="24" rx="4" fill="#9aa4b5" />
      <path d="M314 78 q5 -6 0 -12 M325 78 q5 -6 0 -12 M336 78 q5 -6 0 -12" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="352" y="96" width="30" height="4" rx="2" fill="#b8c4d6" />
      <rect x="352" y="101" width="30" height="4" rx="2" fill="#a3b1c6" />
      <rect y="216" width={W} height="84" fill="#e9d2b0" />
    </>
  );
}

function SchoolGate() {
  return (
    <>
      <rect width={W} height={H} fill="#d7efff" />
      <g fill="#fff">
        <ellipse cx="200" cy="26" rx="30" ry="10" />
        <ellipse cx="222" cy="20" rx="18" ry="10" />
        <ellipse cx="360" cy="40" rx="22" ry="8" />
      </g>
      <rect x="110" y="104" width="180" height="104" fill="#ffe6c4" />
      <rect x="110" y="96" width="180" height="12" fill="#f2a46b" />
      <g fill="#cfe9f7" stroke="#fff" strokeWidth="3">
        <rect x="126" y="124" width="28" height="24" />
        <rect x="166" y="124" width="28" height="24" />
        <rect x="206" y="124" width="28" height="24" />
        <rect x="246" y="124" width="28" height="24" />
      </g>
      <rect y="205" width={W} height="95" fill="#ddd6cb" />
      <path d="M0 240 H400 M0 272 H400" stroke="#cbc2b4" strokeWidth="2" />
      <circle cx="22" cy="118" r="36" fill="#6cc08a" />
      <rect x="16" y="140" width="12" height="68" fill="#a3734a" />
      <circle cx="380" cy="122" r="34" fill="#5cb07b" />
      <rect x="374" y="144" width="12" height="64" fill="#a3734a" />
      <g stroke="#7a7f8e" strokeWidth="3">
        <path d="M92 126 H142 M258 126 H308" />
        {[100, 109, 118, 127, 136].map((x) => (
          <path key={x} d={`M${x} 126 V206 M${x + 158} 126 V206`} />
        ))}
      </g>
      <rect x="58" y="70" width="34" height="140" fill="#efe3cf" stroke="#d8c6a8" strokeWidth="3" />
      <rect x="308" y="70" width="34" height="140" fill="#efe3cf" stroke="#d8c6a8" strokeWidth="3" />
      <rect x="48" y="38" width="304" height="38" rx="8" fill="#2f7d68" />
      <path d="M130 52 h140 M160 64 h80" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
    </>
  );
}

function Park() {
  return (
    <>
      <rect width={W} height={H} fill="#dff3ff" />
      <circle cx="60" cy="50" r="22" fill="#ffd36b" />
      <g fill="#fff">
        <ellipse cx="190" cy="40" rx="28" ry="10" />
        <ellipse cx="212" cy="33" rx="18" ry="10" />
      </g>
      <path d="M0 190 Q100 150 200 185 T400 172 V300 H0 Z" fill="#a9dc93" />
      <rect y="205" width={W} height="95" fill="#bfe3a8" />
      <path d="M150 300 Q190 250 228 205 H262 Q240 250 252 300 Z" fill="#efdcb8" />
      <rect x="62" y="132" width="12" height="78" fill="#a3734a" />
      <circle cx="68" cy="116" r="38" fill="#6cc08a" />
      <circle cx="44" cy="134" r="22" fill="#5cb07b" />
      <rect x="342" y="120" width="14" height="92" fill="#a3734a" />
      <circle cx="349" cy="100" r="44" fill="#5cb07b" />
      <circle cx="378" cy="124" r="24" fill="#6cc08a" />
      <rect x="270" y="162" width="70" height="7" rx="3" fill="#b67b4c" />
      <rect x="266" y="180" width="78" height="8" rx="3" fill="#b67b4c" />
      <rect x="274" y="188" width="6" height="20" fill="#8a5a35" />
      <rect x="330" y="188" width="6" height="20" fill="#8a5a35" />
      <g>
        <circle cx="30" cy="250" r="5" fill="#f39ac0" />
        <circle cx="50" cy="262" r="5" fill="#ffd36b" />
        <circle cx="110" cy="246" r="5" fill="#b29ced" />
        <circle cx="330" cy="258" r="5" fill="#f39ac0" />
        <circle cx="370" cy="244" r="5" fill="#ffd36b" />
      </g>
    </>
  );
}

function LivingRoom() {
  return (
    <>
      <rect width={W} height={H} fill="#fdf0e3" />
      <rect y="220" width={W} height="80" fill="#e6c9a3" />
      <ellipse cx="200" cy="262" rx="150" ry="22" fill="#f3a9a0" opacity="0.5" />
      <rect x="150" y="40" width="100" height="64" rx="4" fill="#fff" stroke="#c98d5c" strokeWidth="5" />
      <path d="M160 94 l24 -28 l18 18 l12 -12 l26 22 z" fill="#9fd3bd" />
      <circle cx="226" cy="60" r="7" fill="#ffd36b" />
      <rect x="28" y="122" width="134" height="46" rx="14" fill="#a8c9ea" />
      <rect x="20" y="152" width="150" height="56" rx="14" fill="#8fb8de" />
      <rect x="10" y="140" width="24" height="70" rx="10" fill="#7aa6cf" />
      <rect x="156" y="140" width="24" height="70" rx="10" fill="#7aa6cf" />
      <rect x="44" y="140" width="34" height="22" rx="8" fill="#ffd36b" transform="rotate(-8 61 151)" />
      <rect x="262" y="170" width="122" height="44" rx="5" fill="#c98d5c" />
      <path d="M262 192 H384" stroke="#a06a40" strokeWidth="2" />
      <rect x="278" y="104" width="90" height="58" rx="5" fill="#2d2a3e" />
      <rect x="284" y="110" width="78" height="46" rx="3" fill="#4a5177" />
      <rect x="316" y="162" width="14" height="8" fill="#2d2a3e" />
    </>
  );
}

function StudyDesk() {
  return (
    <>
      <defs>
        <radialGradient id="lamp-glow" cx="0.82" cy="0.45" r="0.5">
          <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.5" />
          <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill="#2c2f4f" />
      <rect x="40" y="38" width="110" height="90" rx="6" fill="#1a1c33" stroke="#4a4d78" strokeWidth="5" />
      <circle cx="118" cy="66" r="13" fill="#fff4c2" />
      <circle cx="124" cy="62" r="11" fill="#1a1c33" />
      <g fill="#fff4c2">
        <circle cx="62" cy="56" r="1.6" />
        <circle cx="80" cy="100" r="1.4" />
        <circle cx="134" cy="110" r="1.6" />
      </g>
      <circle cx="214" cy="62" r="20" fill="#f3efe6" stroke="#4a4d78" strokeWidth="4" />
      <path d="M214 62 V48 M214 62 l8 5" stroke="#2c2f4f" strokeWidth="3" strokeLinecap="round" />
      <rect y="230" width={W} height="70" fill="#3a3d63" />
      <rect x="200" y="160" width="190" height="12" rx="4" fill="#8a5d36" />
      <rect x="212" y="172" width="10" height="62" fill="#6e4a2b" />
      <rect x="368" y="172" width="10" height="62" fill="#6e4a2b" />
      <rect x="228" y="148" width="58" height="12" fill="#e2694f" />
      <rect x="234" y="138" width="50" height="10" fill="#4f7cff" />
      <rect x="230" y="128" width="56" height="10" fill="#5fb98f" />
      <path d="M292 158 l24 -4 l24 4 v2 h-48 z" fill="#f3efe6" />
      <rect x="338" y="150" width="34" height="10" rx="4" fill="#e9e3d6" />
      <path d="M355 150 L340 112 L360 94" stroke="#e9e3d6" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M350 88 l28 10 l-9 15 z" fill="#ffd36b" />
      <rect width={W} height={H} fill="url(#lamp-glow)" />
    </>
  );
}

function WayHome() {
  return (
    <>
      <defs>
        <linearGradient id="sunset-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffcf9f" />
          <stop offset="1" stopColor="#ffb3b8" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#sunset-sky)" />
      <circle cx="300" cy="150" r="34" fill="#ffe28f" opacity="0.9" />
      <path
        d="M0 170 H40 V140 L60 124 L80 140 V170 H110 V120 H154 V170 H180 V146 L198 132 L216 146 V170 H250 V130 H290 V170 H320 V150 L344 132 L368 150 V170 H400 V220 H0 Z"
        fill="#c98a9e"
        opacity="0.8"
      />
      <g fill="#ffe9a8">
        <rect x="120" y="132" width="8" height="8" />
        <rect x="136" y="132" width="8" height="8" />
        <rect x="262" y="142" width="8" height="8" />
        <rect x="54" y="146" width="8" height="8" />
      </g>
      <rect y="208" width={W} height="34" fill="#e8d4c4" />
      <rect y="240" width={W} height="6" fill="#c9b2a2" />
      <rect y="246" width={W} height="54" fill="#8e8aa3" />
      <path d="M10 274 h40 M90 274 h40 M170 274 h40 M250 274 h40 M330 274 h40" stroke="#fff" strokeWidth="4" opacity="0.8" />
      <rect x="60" y="100" width="6" height="110" fill="#5a5470" />
      <path d="M63 102 q0 -12 16 -12 h10" stroke="#5a5470" strokeWidth="5" fill="none" />
      <rect x="84" y="86" width="22" height="9" rx="3" fill="#5a5470" />
      <circle cx="95" cy="100" r="7" fill="#fff4c2" />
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
  "hanh-lang": Corridor,
  "thu-vien": Library,
  "can-tin": Canteen,
  "cong-truong": SchoolGate,
  "cong-vien": Park,
  "phong-khach": LivingRoom,
  "ban-hoc": StudyDesk,
  "duong-ve": WayHome,
};

export const DARK_SCENES: SceneKey[] = ["phong-ngu", "ban-hoc"];

export default function ComicScene({ scene }: { scene: SceneKey }) {
  const Scene = SCENES[scene];
  return (
    <svg className="comic-scene" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <Scene />
    </svg>
  );
}
