// vị trí bong bóng chat và khung chat khi kéo thả (như bong bóng Messenger/Zalo)
// bong bóng thả ra thì tự bám vào mép trái hoặc phải, nhớ vị trí trong máy (localStorage)

export const BUBBLE_MARGIN = 14; // cách mép màn hình
export const BUBBLE_TOP = 76; // ko cho lên đè thanh menu trên cùng
export const DRAG_START = 6; // kéo quá mấy px mới tính là kéo (ít hơn là bấm)
export const BUBBLE_KEY = "chat-bubble";
export const PANEL_KEY = "chat-panel";

export type Side = "left" | "right";
// bottom = cách đáy màn hình bao nhiêu px (đáy ít đổi hơn đỉnh khi thanh địa chỉ điện thoại ẩn/hiện)
export type BubbleSpot = { side: Side; bottom: number };
export type XY = { x: number; y: number };

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

export function clampBottom(bottom: number, size: number, vh: number): number {
  return clamp(bottom, BUBBLE_MARGIN, vh - size - BUBBLE_TOP);
}

// thả bong bóng ở (x, y) -> bám vào mép gần hơn
export function snapBubble(x: number, y: number, size: number, vw: number, vh: number): BubbleSpot {
  const side: Side = x + size / 2 < vw / 2 ? "left" : "right";
  return { side, bottom: clampBottom(vh - y - size, size, vh) };
}

// vị trí góc trên bên trái của bong bóng
export function bubbleXY(spot: BubbleSpot, size: number, vw: number, vh: number): XY {
  const x = spot.side === "left" ? BUBBLE_MARGIN : vw - size - BUBBLE_MARGIN;
  return { x, y: vh - size - clampBottom(spot.bottom, size, vh) };
}

// đang kéo: giữ bong bóng trong màn hình
export function clampBubbleDrag(x: number, y: number, size: number, vw: number, vh: number): XY {
  return { x: clamp(x, 4, vw - size - 4), y: clamp(y, 4, vh - size - 4) };
}

// khung chat kéo tới đâu cũng phải nằm gọn trong màn hình
export function clampPanel(x: number, y: number, w: number, h: number, vw: number, vh: number, margin = 8): XY {
  return { x: clamp(x, margin, vw - w - margin), y: clamp(y, margin, vh - h - margin) };
}

export function readSpot(raw: string | null): BubbleSpot | null {
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (v && (v.side === "left" || v.side === "right") && Number.isFinite(v.bottom)) return { side: v.side, bottom: v.bottom };
  } catch {}
  return null;
}

export function readXY(raw: string | null): XY | null {
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) return { x: v.x, y: v.y };
  } catch {}
  return null;
}

export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
