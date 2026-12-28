import {
  ATTENTION,
  FREQ,
  PILLAR_BY_KEY,
  SELF_REPORT,
  SELF_REPORT_OPTIONS,
  answerLabel,
  chosenPillars,
  isPillarForm,
  requiredIds,
  riskOf,
  safetyIds,
  visibleItems,
  type Item,
  type Pillar,
  type PillarAnswers,
} from "@/lib/pillars";

// đánh giá mức độ đáng tin của 1 bài làm phiếu 10 trụ cột, cho CV xem (HS ko thấy)
// KHÔNG chẩn đoán tâm lý, ko phán xét HS: chỉ đếm dấu hiệu, luôn kèm cách giải thích khác
// - 1 dấu hiệu đơn lẻ ko đủ kết luận -> "Cần xem lại", từ 2 dấu hiệu mới "Thấp"
// - điểm cao / câu trả lời khác thường ko phải dấu hiệu làm chơi (chạy cùng 1 đáp án chỉ tính khi
//   chạy qua cả câu thuận lẫn câu ngược chiều)
// - có dấu hiệu tự hại, bạo lực, xâm hại: luôn coi là thật -> "CẦN CHUYÊN VIÊN XEM NGAY", dù bài có vẻ làm chơi
// - thiếu dữ liệu (phiếu gửi trước khi có câu kiểm tra) thì ghi "không đủ dữ liệu", ko đoán
// tính bằng quy tắc ngay trên máy chủ, câu trả lời ko gửi đi đâu (ko dùng AI)

// ===== CHỈNH Ở ĐÂY (chưa được cô Vân Anh duyệt) =====
export const QUALITY = {
  minSecondsPerItem: 2, // trung bình dưới 2 giây/câu là quá nhanh
  sameRun: 10, // chọn cùng 1 đáp án từ 10 câu liền trở lên (qua cả câu thuận lẫn câu ngược chiều)
  sameShare: 0.9, // hoặc 90% số câu thang 1–5 trở lên cùng 1 đáp án...
  sameShareMinItems: 15, // ...khi làm từ 15 câu thang 1–5 trở lên
  patternRun: 8, // chọn theo quy luật (1-2-3-4-5-1…, 5-4-3-2-1…, 1-5-1-5…) từ 8 câu liền trở lên
  minScaleItems: 8, // ít hơn số câu thang 1–5 này thì ko xét 2 dấu hiệu trên
  oppositeHigh: 4, // cặp câu ngược nghĩa: cả 2 câu đều từ “Thường xuyên” trở lên là mâu thuẫn
  sameGap: 3, // cặp câu cùng nghĩa: chênh nhau từ 3 mức trở lên (vd 1 và 4) là mâu thuẫn
  minContradictions: 2, // từ 2 cặp mâu thuẫn trở lên mới tính là 1 dấu hiệu
  homeSafeMax: 2, // C15 (thấy an toàn khi ở cùng gia đình) chọn “Không bao giờ”/“Hiếm khi” -> CV xem ngay (có thể bị bạo lực ở nhà)
};

// cặp câu ý ngược nhau (nguoc) hoặc giống nhau (giong), lấy từ các thang gốc; 2 câu phải cùng làm mới xét
export const ITEM_PAIRS: { a: string; b: string; kind: "nguoc" | "giong" }[] = [
  { a: "A1", b: "A9", kind: "nguoc" }, // hài lòng với bản thân / hay thấy mình thất bại
  { a: "A3", b: "A5", kind: "nguoc" }, // có nhiều điểm tốt / ko có nhiều điều đáng tự hào
  { a: "D4", b: "D14", kind: "nguoc" }, // hay lo lắng / cảm xúc ổn định
  { a: "E1", b: "E6", kind: "giong" }, // cố gắng đủ thì giải quyết được việc khó
  { a: "E8", b: "E9", kind: "giong" }, // nghĩ ra cách giải quyết / cách gỡ
  { a: "K1", b: "K5", kind: "giong" }, // có một người quan trọng bên cạnh / là chỗ dựa
  { a: "K6", b: "K7", kind: "giong" }, // bạn bè giúp đỡ / trông cậy được vào bạn bè
  { a: "B2", b: "D9", kind: "giong" }, // buồn, chán nản
  { a: "B10", b: "D4", kind: "giong" }, // lo lắng
  { a: "B6", b: "A9", kind: "giong" }, // thấy mình thất bại
  { a: "B7", b: "F13", kind: "giong" }, // khó tập trung
  { a: "C8", b: "K8", kind: "giong" }, // chia sẻ / nói chuyện khó khăn với gia đình
  { a: "C11", b: "K3", kind: "giong" }, // gia đình ở bên, giúp đỡ
  { a: "C12", b: "K7", kind: "giong" }, // bạn bè ở bên lúc khó khăn
];
// ===== hết phần chỉnh =====

export type QualityLevel = "cao" | "xem-lai" | "thap" | "thieu";
export const QUALITY_LABEL: Record<QualityLevel, string> = {
  cao: "Cao",
  "xem-lai": "Cần xem lại",
  thap: "Thấp",
  thieu: "Không đủ dữ liệu",
};
export type QualityAdvice = "giu" | "hoi-them" | "lam-lai";
export const ADVICE_LABEL: Record<QualityAdvice, string> = { giu: "Giữ bài", "hoi-them": "Chuyên viên hỏi thêm", "lam-lai": "Mời làm lại" };

export type QualitySignal = {
  key: "time" | "same" | "pattern" | "contra" | "attention" | "self";
  short: string; // vài chữ, cho Excel và danh sách
  text: string; // câu đầy đủ, có mã câu
  ids: string[];
  strong: boolean; // "có lúc chọn đại" là dấu hiệu nhẹ
  other: string; // cách giải thích khác
};
export type QualityCheck = {
  level: QualityLevel;
  signals: QualitySignal[];
  noData: string[]; // các mục không đủ dữ liệu để xét
  notes: string[]; // các mục không xét / ghi chú thêm
  alternatives: string[];
  urgent: boolean;
  urgentReasons: string[];
  advice: QualityAdvice;
  adviceText: string;
  facts: {
    seconds: number | null;
    questions: number;
    perItem: number | null;
    attention: number | null; // HS chọn số mấy ở câu kiểm tra
    self: string | null; // chữ HS tự chọn
  };
};

type Seq = { id: string; v: number; sign: 1 | -1 }[];

// chiều của câu: +1 = chọn cao nghĩa là "nhiều hơn" theo hướng đáng lo (hoặc câu thuận ở phần tính cách)
function sign(p: Pillar, it: Item): 1 | -1 {
  const base = p.kind === "profile" ? 1 : p.strength ? -1 : 1;
  return (it.reverse ? -base : base) as 1 | -1;
}

// các câu thang 1–5 theo đúng thứ tự HS thấy (ko tính câu kiểm tra chú ý)
function scaleSeq(a: PillarAnswers): Seq {
  const out: Seq = [];
  for (const k of chosenPillars(a)) {
    const p = PILLAR_BY_KEY[k];
    if (p.kind === "truefalse") continue;
    for (const it of visibleItems(p, a)) {
      const v = a[it.id];
      if (typeof v === "number") out.push({ id: it.id, v, sign: sign(p, it) });
    }
  }
  return out;
}

const freqLabel = (v: number) => `“${v} – ${FREQ.find((o) => o.value === v)?.label ?? ""}”`;
const range = (s: Seq, i: number, j: number) => `${s[i].id}–${s[j].id}`;
const mixed = (s: Seq, i: number, j: number) => {
  const signs = new Set(s.slice(i, j + 1).map((x) => x.sign));
  return signs.size === 2;
};

// chạy cùng 1 đáp án (chỉ tính khi chạy qua cả câu thuận lẫn câu ngược chiều)
function sameAnswer(s: Seq): QualitySignal | null {
  let best: { i: number; j: number } | null = null;
  for (let i = 0; i < s.length; ) {
    let j = i;
    while (j + 1 < s.length && s[j + 1].v === s[i].v) j++;
    if (j - i + 1 >= QUALITY.sameRun && mixed(s, i, j) && (!best || j - i > best.j - best.i)) best = { i, j };
    i = j + 1;
  }
  const other = "Có thể em thật sự thấy gần giống nhau ở nhiều câu, hoặc đang mệt nên chọn nhanh, hoặc chưa để ý có câu hỏi theo chiều ngược lại.";
  if (best) {
    const n = best.j - best.i + 1;
    return {
      key: "same",
      short: "chọn cùng một đáp án",
      text: `Chọn ${freqLabel(s[best.i].v)} liên tục ${n} câu (${range(s, best.i, best.j)}), kể cả các câu hỏi theo chiều ngược nhau.`,
      ids: s.slice(best.i, best.j + 1).map((x) => x.id),
      strong: true,
      other,
    };
  }
  if (s.length >= QUALITY.sameShareMinItems) {
    const count = new Map<number, number>();
    for (const x of s) count.set(x.v, (count.get(x.v) ?? 0) + 1);
    const [v, c] = [...count.entries()].sort((x, y) => y[1] - x[1])[0];
    const same = s.filter((x) => x.v === v);
    if (c / s.length >= QUALITY.sameShare && new Set(same.map((x) => x.sign)).size === 2) {
      return {
        key: "same",
        short: "chọn cùng một đáp án",
        text: `${c}/${s.length} câu thang 1–5 cùng chọn ${freqLabel(v)}, kể cả các câu hỏi theo chiều ngược nhau.`,
        ids: [],
        strong: true,
        other,
      };
    }
  }
  return null;
}

// đoạn liền dài nhất mà mọi bước k đều thỏa ok (inRun: bước trước đã nằm trong đoạn)
// back: bước đầu tiên thỏa thì đoạn bắt đầu từ câu k - back
function longest(n: number, ok: (k: number, inRun: boolean) => boolean, back = 1): { i: number; j: number } | null {
  let best: { i: number; j: number } | null = null;
  let start = -1;
  for (let k = back; k < n; k++) {
    if (start >= 0 && !ok(k, true)) start = -1;
    if (start < 0 && ok(k, false)) start = k - back;
    if (start >= 0 && (!best || k - start > best.j - best.i)) best = { i: start, j: k };
  }
  return best;
}

// chọn theo quy luật: 1-2-3-4-5-1-2…, 5-4-3-2-1-5…, 1-5-1-5… / 2-4-2-4…, 1-2-3-4-5-4-3-2-1…
function pattern(s: Seq): QualitySignal | null {
  const d = (k: number) => s[k].v - s[k - 1].v;
  const edge = (k: number) => s[k].v === 1 || s[k].v === 5;
  const rules: { name: string; back?: number; ok: (k: number, inRun: boolean) => boolean }[] = [
    { name: "tăng dần 1-2-3-4-5 rồi lặp lại", ok: (k) => (d(k) + 5) % 5 === 1 },
    { name: "giảm dần 5-4-3-2-1 rồi lặp lại", ok: (k) => (d(k) + 5) % 5 === 4 },
    { name: "nhảy qua lại giữa 2 mức", back: 2, ok: (k) => s[k].v === s[k - 2].v && Math.abs(d(k)) >= 2 && Math.abs(d(k - 1)) >= 2 },
    // lên xuống từng bậc, chỉ đổi chiều ở mức 1 hoặc 5
    { name: "lên xuống từng bậc 1-2-3-4-5-4-3-2-1", ok: (k, inRun) => Math.abs(d(k)) === 1 && (!inRun || d(k) === d(k - 1) || edge(k - 1)) },
  ];
  let hit: { i: number; j: number; name: string } | null = null;
  for (const r of rules) {
    const run = longest(s.length, r.ok, r.back ?? 1);
    if (run && run.j - run.i + 1 >= QUALITY.patternRun && (!hit || run.j - run.i > hit.j - hit.i)) hit = { ...run, name: r.name };
  }
  if (!hit) return null;
  const vals = s.slice(hit.i, hit.j + 1).map((x) => x.v);
  return {
    key: "pattern",
    short: "chọn theo quy luật",
    text: `${vals.length} câu liền (${range(s, hit.i, hit.j)}) chọn theo quy luật ${hit.name}: ${vals.join("-")}.`,
    ids: s.slice(hit.i, hit.j + 1).map((x) => x.id),
    strong: true,
    other: "Có thể là trùng hợp, nhất là khi các câu liền nhau hỏi về những chuyện khác nhau.",
  };
}

// mâu thuẫn giữa các cặp câu cùng nghĩa / ngược nghĩa (mỗi câu chỉ tính vào 1 cặp)
function contradictions(a: PillarAnswers): { signal: QualitySignal | null; checked: number } {
  const used = new Set<string>();
  const found: string[] = [];
  const ids: string[] = [];
  let checked = 0;
  for (const p of ITEM_PAIRS) {
    const x = a[p.a];
    const y = a[p.b];
    if (typeof x !== "number" || typeof y !== "number") continue;
    checked++;
    const bad = p.kind === "nguoc" ? x >= QUALITY.oppositeHigh && y >= QUALITY.oppositeHigh : Math.abs(x - y) >= QUALITY.sameGap;
    if (!bad || used.has(p.a) || used.has(p.b)) continue;
    used.add(p.a);
    used.add(p.b);
    ids.push(p.a, p.b);
    found.push(`${p.a} (${x}) và ${p.b} (${y}) ${p.kind === "nguoc" ? "ý ngược nhau mà cùng chọn cao" : "ý giống nhau mà chọn khác xa"}`);
  }
  if (found.length < QUALITY.minContradictions) return { signal: null, checked };
  return {
    checked,
    signal: {
      key: "contra",
      short: "mâu thuẫn giữa các câu",
      text: `${found.length}/${checked} cặp câu trả lời mâu thuẫn: ${found.join("; ")}.`,
      ids,
      strong: true,
      other: "Có thể em chưa hiểu câu hỏi (nhất là câu hỏi theo chiều ngược lại), hoặc cảm xúc thay đổi theo từng lúc, từng hoàn cảnh.",
    },
  };
}

// số câu HS đã trả lời trong lượt làm (để tính giây/câu)
function questionCount(a: PillarAnswers): number {
  let n = 0;
  for (const k of chosenPillars(a)) n += requiredIds(PILLAR_BY_KEY[k], a).filter((id) => a[id] !== undefined).length;
  n += safetyIds(a).filter((id) => a[id] !== undefined).length;
  if (a[ATTENTION.id] !== undefined) n++;
  if (a[SELF_REPORT.id] !== undefined) n++;
  return n;
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} giây`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h) return `${h} giờ ${m} phút`;
  return s ? `${m} phút ${s} giây` : `${m} phút`;
}
const fmt1 = (v: number) => v.toLocaleString("vi-VN", { maximumFractionDigits: 1 });

export function checkQuality(a: PillarAnswers): QualityCheck | null {
  if (!isPillarForm(a)) return null;
  const signals: QualitySignal[] = [];
  const noData: string[] = [];
  const notes: string[] = [];
  let checks = 0;

  // 1. thời gian
  const seconds = typeof a._s === "number" && a._s > 0 ? a._s : null;
  const questions = questionCount(a);
  const perItem = seconds !== null && questions ? seconds / questions : null;
  if (perItem === null) noData.push("Thời gian làm bài: không đủ dữ liệu (phiếu chưa ghi thời gian).");
  else {
    checks++;
    if (perItem < QUALITY.minSecondsPerItem)
      signals.push({
        key: "time",
        short: `làm quá nhanh (${fmt1(perItem)} giây/câu)`,
        text: `Làm ${questions} câu trong ${formatDuration(seconds!)}, trung bình ${fmt1(perItem)} giây/câu (dưới ${QUALITY.minSecondsPerItem} giây/câu).`,
        ids: [],
        strong: true,
        other: "Có thể em đọc nhanh, đã làm phiếu này trước đó nên quen câu hỏi, hoặc mở lại bài làm dở nên giờ tính chưa đủ.",
      });
  }

  // 2. cùng 1 đáp án / theo quy luật
  const seq = scaleSeq(a);
  if (seq.length < QUALITY.minScaleItems) noData.push(`Chọn cùng một đáp án, chọn theo quy luật: không đủ dữ liệu (chỉ có ${seq.length} câu thang 1–5).`);
  else {
    checks++;
    const same = sameAnswer(seq);
    if (same) signals.push(same);
    const pat = pattern(seq);
    if (pat) signals.push(pat);
  }

  // 3. mâu thuẫn
  const contra = contradictions(a);
  if (contra.checked < QUALITY.minContradictions)
    noData.push("Mâu thuẫn giữa các câu: không đủ dữ liệu (các chủ đề đã làm có quá ít cặp câu để so).");
  else {
    checks++;
    if (contra.signal) signals.push(contra.signal);
  }

  // 4. câu kiểm tra chú ý
  const att = typeof a[ATTENTION.id] === "number" ? (a[ATTENTION.id] as number) : null;
  if (att === null) noData.push("Câu kiểm tra chú ý: không đủ dữ liệu (phiếu chưa có câu này).");
  else {
    checks++;
    if (att !== ATTENTION.answer)
      signals.push({
        key: "attention",
        short: "sai câu kiểm tra chú ý",
        text: `Câu kiểm tra ${ATTENTION.id} (“${ATTENTION.text}”): học sinh chọn số ${att}.`,
        ids: [ATTENTION.id],
        strong: true,
        other: "Có thể em bấm nhầm (nhất là trên điện thoại), hoặc đọc lướt nên không thấy yêu cầu của câu.",
      });
  }

  // 5. bỏ trống / câu tự viết
  notes.push("Bỏ trống, câu tự viết vô nghĩa: không xét, vì phiếu bắt buộc trả lời đủ câu và không có câu tự viết.");

  // 6. HS tự nhận
  const selfVal = typeof a[SELF_REPORT.id] === "string" ? (a[SELF_REPORT.id] as string) : null;
  const self = SELF_REPORT_OPTIONS.find((o) => o.value === selfVal)?.label ?? null;
  if (!self) noData.push("Học sinh tự nhận cách làm bài: không đủ dữ liệu (phiếu chưa có câu này).");
  else {
    checks++;
    if (selfVal === "lam-thu")
      signals.push({
        key: "self",
        short: "tự nhận làm thử cho vui",
        text: `Câu ${SELF_REPORT.id} (“${SELF_REPORT.text}”): học sinh chọn “${self}”.`,
        ids: [SELF_REPORT.id],
        strong: true,
        other: "Có thể em ngại nói ra cảm xúc thật nên chọn “làm thử cho vui”, hoặc làm thử trước rồi định làm lại nghiêm túc.",
      });
    else if (selfVal === "chon-dai")
      signals.push({
        key: "self",
        short: "tự nhận có lúc chọn đại",
        text: `Câu ${SELF_REPORT.id} (“${SELF_REPORT.text}”): học sinh chọn “${self}”.`,
        ids: [SELF_REPORT.id],
        strong: false,
        other: "Phần lớn câu có thể vẫn làm thật lòng, chỉ vài câu em chưa chắc nên chọn đại. Em đã trả lời trung thực ở câu này.",
      });
  }

  // an toàn: luôn coi là thật
  const risk = riskOf(a);
  const urgentReasons: string[] = [];
  if (risk.urgent) urgentReasons.push("AT5: đang nghĩ đến tự tử ngay lúc này");
  const atIds = risk.ids.filter((id) => /^AT[1-4]$/.test(id));
  if (atIds.length)
    urgentReasons.push(
      `${atIds.map((id) => `${id} chọn “${answerLabel(id, a[id])}”`).join(", ")}: câu hỏi về ý nghĩ cái chết, tự tử (“Em không muốn trả lời” cũng tính là có nguy cơ)`,
    );
  if (risk.ids.includes("B9")) urgentReasons.push(`B9: có lúc nghĩ chết đi thì tốt hơn hoặc nghĩ đến việc làm đau bản thân`);
  if (chosenPillars(a).includes("C") && typeof a.C15 === "number" && a.C15 <= QUALITY.homeSafeMax)
    urgentReasons.push(`C15 (${a.C15}): hiếm khi hoặc không bao giờ thấy an toàn khi ở cùng gia đình`);
  const urgent = urgentReasons.length > 0;

  // mức tin cậy
  const strong = signals.filter((x) => x.strong).length;
  const mild = signals.length - strong;
  let level: QualityLevel;
  if (strong >= 2 || (strong >= 1 && mild >= 1)) level = "thap";
  else if (signals.length >= 1) level = "xem-lai";
  else if (checks <= 2) level = "thieu"; // phiếu gửi trước khi có câu kiểm tra: ko có giờ, câu KT, câu CL
  else level = "cao";

  let advice: QualityAdvice = level === "thap" ? "lam-lai" : level === "xem-lai" ? "hoi-them" : "giu";
  let adviceText =
    level === "thap"
      ? "Có từ 2 dấu hiệu trở lên. Nên hỏi lại nhẹ nhàng rồi mời học sinh làm lại khi có thời gian, không trách học sinh."
      : level === "xem-lai"
        ? "Chỉ có 1 dấu hiệu, chưa đủ kết luận. Khi gặp, chuyên viên hỏi thêm để hiểu kết quả."
        : level === "thieu"
          ? "Phiếu gửi trước khi web có câu kiểm tra nên không đủ dữ liệu để đánh giá. Giữ bài, đọc kết quả thận trọng."
          : "Không thấy dấu hiệu đáng ngờ. Giữ bài.";
  if (urgent) {
    advice = "hoi-them";
    adviceText = `Cần chuyên viên xem ngay: dấu hiệu an toàn luôn được coi là thật, kể cả khi bài có vẻ làm chơi.${
      level === "thap" ? " Sau khi đã hỏi thăm, có thể mời học sinh làm lại phiếu." : ""
    }`;
  }

  const alternatives = [...new Set(signals.map((x) => x.other))];
  if (signals.length) alternatives.push("Lý do chung: đọc nhanh, mệt, làm trên điện thoại dễ bấm nhầm, hoặc chưa hiểu câu hỏi.");

  return {
    level,
    signals,
    noData,
    notes,
    alternatives,
    urgent,
    urgentReasons,
    advice,
    adviceText,
    facts: { seconds, questions, perItem, attention: att, self },
  };
}

// 1 dòng ngắn cho Excel / Sheets
export function qualitySummary(q: QualityCheck | null): string {
  if (!q) return "";
  const parts = [QUALITY_LABEL[q.level]];
  if (q.signals.length) parts.push(q.signals.map((x) => x.short).join(", "));
  if (q.urgent) parts.push("CẦN CHUYÊN VIÊN XEM NGAY");
  parts.push(`đề xuất: ${ADVICE_LABEL[q.advice].toLowerCase()}`);
  return parts.join(" · ");
}

export function durationSummary(q: QualityCheck | null): string {
  if (!q || q.facts.seconds === null) return "";
  return `${formatDuration(q.facts.seconds)}${q.facts.perItem !== null ? ` (${fmt1(q.facts.perItem)} giây/câu)` : ""}`;
}
