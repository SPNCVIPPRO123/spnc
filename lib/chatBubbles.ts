// tách câu trả lời của chatbot thành mấy tin nhắn ngắn, như bạn bè nhắn: gõ 1 đoạn ngắn, gửi, rồi gõ tiếp
// - mỗi dòng là 1 tin (lời dặn trong lib/systemPrompt.ts bảo AI xuống dòng giữa các tin)
// - dòng nào lỡ dài quá thì cắt theo câu
// - bỏ dấu markdown (**đậm**, gạch đầu dòng) vì khung chat ko hiện được

const LONG = 170; // dòng dài hơn thì cắt theo câu
const CHUNK = 130; // mỗi tin sau khi cắt dài khoảng chừng này
const MAX_BUBBLES = 6;

function tidy(line: string): string {
  return line
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/^#+\s*/, "")
    .trim();
}

// cắt 1 dòng dài thành mấy tin theo câu (. ! ? … rồi tới khoảng trắng), gom câu ngắn cho đủ ý
function byCount(line: string): string[] {
  if (line.length <= LONG) return [line];
  const sentences = line.match(/[^.!?…]+(?:[.!?…]+["”')\]]*|$)\s*/g)?.map((s) => s.trim()).filter(Boolean) ?? [line];
  const out: string[] = [];
  let cur = "";
  for (const s of sentences) {
    if (cur && cur.length + 1 + s.length > CHUNK) {
      out.push(cur);
      cur = s;
    } else cur = cur ? `${cur} ${s}` : s;
  }
  if (cur) out.push(cur);
  return out;
}

// done = AI đã trả lời xong. Chưa xong thì dòng cuối còn đang gõ dở, chưa tính
export function splitBubbles(text: string, done: boolean): { ready: string[]; typing: boolean } {
  const lines = text.split("\n");
  const unfinished = done ? "" : (lines.pop() ?? "");
  const ready = lines.map(tidy).filter(Boolean).flatMap(byCount);
  // quá nhiều tin thì gộp phần đuôi lại cho đỡ rối
  const capped = ready.length > MAX_BUBBLES ? [...ready.slice(0, MAX_BUBBLES - 1), ready.slice(MAX_BUBBLES - 1).join(" ")] : ready;
  return { ready: capped, typing: !done || unfinished.trim().length > 0 };
}

// chờ bao lâu trước khi hiện tin tiếp theo (giả như đang gõ): tin dài chờ lâu hơn chút
export function typingDelay(next: string, first: boolean): number {
  if (first) return 150;
  return Math.min(1600, 450 + next.length * 14);
}

// đường dẫn trong web mà AI hay nhắc -> biến thành nút bấm
export const CHAT_LINKS: Record<string, string> = {
  "/tham-van": "Tham vấn",
  "/dat-lich": "Đặt lịch hẹn",
  "/khao-sat": "Khảo sát nhanh",
  "/truyen": "Truyện Mochi",
  "/nhat-ky": "Nhật ký cảm xúc",
};

const LINK_RE = new RegExp(`(${Object.keys(CHAT_LINKS).map((p) => p.replace("/", "\\/")).join("|")})(?![\\w-])`, "g");

export type BubblePart = { text: string } | { href: string; label: string };

export function linkParts(text: string): BubblePart[] {
  const out: BubblePart[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK_RE)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ text: text.slice(last, i) });
    out.push({ href: m[1], label: CHAT_LINKS[m[1]] });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
