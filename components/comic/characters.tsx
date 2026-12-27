import type { ReactNode } from "react";
import type { CastMember } from "@/lib/comics";

// dàn nhân vật, ai cũng là bánh mochi (vẽ trong MoodBlob), khác màu với phụ kiện
// thêm nhân vật có sẵn thì thêm 1 dòng vào CHARACTERS
// CV còn tự tạo được nhân vật riêng cho từng truyện (màu trong CAST_COLORS, phụ kiện trong CAST_ACCS)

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

export type CharacterKey = "mochi" | "su" | "kien" | "ly" | "me" | "co" | "nhom";
type Colors = { body: string; shade: string };
// crowd: có thì vẽ thành 1 nhóm 3 bạn (2 bạn đứng sau mang màu trong crowd)
export type CharLook = { name: string; colors: Colors; accessory?: ReactNode; crowd?: Colors[] };

export const CHARACTERS: Record<CharacterKey, CharLook> = {
  mochi: { name: "Mochi", colors: { body: "#ffd9b0", shade: "#f6b885" }, accessory: sprout },
  su: { name: "Su", colors: { body: "#d8cbfa", shade: "#b9a6ee" }, accessory: bow("#ff7aa8") },
  kien: { name: "Kiên", colors: { body: "#b6d8f5", shade: "#8fbce6" }, accessory: cap },
  ly: { name: "Ly", colors: { body: "#f9c0d6", shade: "#ee9cbc" }, accessory: bow("#ffcf4a") },
  me: { name: "Mẹ", colors: { body: "#ffcfa0", shade: "#f2ad72" }, accessory: bun("#5a4560") },
  co: { name: "Cô Hạnh", colors: { body: "#a9e3d8", shade: "#7fcbbf" }, accessory: <>{bun("#3f3550")}{glasses}</> },
  nhom: {
    name: "Nhóm Mochi",
    colors: { body: "#ffd9b0", shade: "#f6b885" },
    accessory: sprout,
    crowd: [
      { body: "#d8cbfa", shade: "#b9a6ee" },
      { body: "#b6d8f5", shade: "#8fbce6" },
    ],
  },
};

export const CAST_COLORS: Record<string, { label: string } & Colors> = {
  dao: { label: "Cam đào", body: "#ffc9a8", shade: "#f3a47a" },
  vang: { label: "Vàng", body: "#ffe28f", shade: "#f4c552" },
  la: { label: "Xanh lá", body: "#c3e8b2", shade: "#97d184" },
  ngoc: { label: "Xanh ngọc", body: "#a6e4dc", shade: "#76cabd" },
  troi: { label: "Xanh trời", body: "#b3d4fb", shade: "#86b1ec" },
  tim: { label: "Tím", body: "#d5c6fb", shade: "#b29ced" },
  hong: { label: "Hồng", body: "#fbc2d8", shade: "#ef9abb" },
  do: { label: "Đỏ cam", body: "#f9b2a3", shade: "#ec8a77" },
  nau: { label: "Nâu", body: "#e3c6a6", shade: "#c9a17b" },
  xam: { label: "Xám", body: "#dcdbe6", shade: "#b8b6c9" },
};

export const CAST_ACCS: Record<string, { label: string; node: ReactNode }> = {
  khong: { label: "Không có", node: null },
  mam: { label: "Mầm cây", node: sprout },
  no: { label: "Nơ hồng", node: bow("#ff7aa8") },
  "no-vang": { label: "Nơ vàng", node: bow("#ffcf4a") },
  mu: { label: "Mũ lưỡi trai", node: cap },
  bui: { label: "Búi tóc", node: bun("#5a4560") },
  kinh: { label: "Kính", node: glasses },
  "bui-kinh": { label: "Búi tóc + kính", node: <>{bun("#3f3550")}{glasses}</> },
};

export const isBuiltInChar = (who: string): who is CharacterKey => Object.prototype.hasOwnProperty.call(CHARACTERS, who);

// vẻ ngoài + tên của 1 nhân vật (có sẵn hoặc CV tự tạo trong truyện)
export function charLook(who: string, cast?: CastMember[]): CharLook {
  if (isBuiltInChar(who)) return CHARACTERS[who];
  const m = cast?.find((c) => c.id === who);
  if (!m) return { name: who, colors: CHARACTERS.mochi.colors };
  const c = CAST_COLORS[m.color] ?? CAST_COLORS.dao;
  const colors = { body: c.body, shade: c.shade };
  return { name: m.name, colors, accessory: CAST_ACCS[m.acc]?.node ?? undefined, crowd: m.group ? [colors, colors] : undefined };
}
