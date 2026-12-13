import type { ReactNode } from "react";

// Dàn nhân vật của truyện Mochi. Ai cũng là một chiếc bánh mochi (vẽ trong MoodBlob),
// khác nhau ở màu và phụ kiện. Muốn thêm nhân vật: thêm một dòng vào CHARACTERS.

const INK = "#3b3350";

const sprout = (
  <g>
    <path d="M50 17 V8" stroke="#2f9e7a" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    <path d="M50 11 c-2 -6 -9 -8 -14 -6 c2 5 8 7 14 6 z" fill="#2f9e7a" />
    <path d="M50 9 c2 -6 9 -8 14 -6 c-2 5 -8 7 -14 6 z" fill="#ffd166" />
  </g>
);

const glasses = (
  <g fill="#ffffff" fillOpacity="0.25" stroke={INK} strokeWidth="2">
    <circle cx="37" cy="46" r="8" />
    <circle cx="63" cy="46" r="8" />
    <path d="M45 46 h10" fill="none" />
  </g>
);

const bun = (color: string) => <circle cx="50" cy="14" r="8" fill={color} />;

const bow = (color: string) => (
  <g fill={color}>
    <path d="M74 22 l-10 -7 v14 z" />
    <path d="M74 22 l10 -7 v14 z" />
    <circle cx="74" cy="22" r="3" />
  </g>
);

const cap = (
  <g>
    <path d="M23 33 Q50 4 77 33 Z" fill="#4f7cff" />
    <path d="M70 30 q14 -3 19 3 q-10 3 -19 0 z" fill="#3b63db" />
  </g>
);

export type CharacterKey = "mochi" | "su" | "kien" | "ly" | "me" | "co";

export const CHARACTERS: Record<
  CharacterKey,
  { name: string; colors: { body: string; shade: string }; accessory?: ReactNode }
> = {
  mochi: { name: "Mochi", colors: { body: "#ffd9b0", shade: "#f6b885" }, accessory: sprout },
  su: { name: "Su", colors: { body: "#d8cbfa", shade: "#b9a6ee" }, accessory: bow("#ff7aa8") },
  kien: { name: "Kiên", colors: { body: "#b6d8f5", shade: "#8fbce6" }, accessory: cap },
  ly: { name: "Ly", colors: { body: "#f9c0d6", shade: "#ee9cbc" }, accessory: bow("#ffcf4a") },
  me: { name: "Mẹ", colors: { body: "#ffcfa0", shade: "#f2ad72" }, accessory: bun("#5a4560") },
  co: { name: "Cô Hạnh", colors: { body: "#a9e3d8", shade: "#7fcbbf" }, accessory: <>{bun("#3f3550")}{glasses}</> },
};
