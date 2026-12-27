// lưới an toàn thứ 2, ko phụ thuộc AI: tin nhắn có từ khóa tự hại/tự tử/bạo hành
// thì luôn hiện số điện thoại khẩn cấp, kể cả khi AI trả lời chưa ổn
// danh sách còn sơ sài, nhờ các cô bổ sung thêm

// có dấu
const CRISIS_KEYWORDS = [
  "tự tử",
  "tự sát",
  "tự vẫn",
  "tự hại",
  "tự làm đau",
  "tự làm hại",
  "muốn chết",
  "chết đi cho xong",
  "không muốn sống",
  "chán sống",
  "kết thúc cuộc đời",
  "kết liễu",
  "rạch tay",
  "cắt tay",
  "nhảy lầu",
  "nhảy cầu",
  "uống thuốc ngủ",
  "bị bạo hành",
  "bị xâm hại",
  "bị hiếp",
  "bị quấy rối",
  "bị đánh đập",
  // teen code (chatbot nhắn teen code nên HS cũng hay nhắn lại kiểu này)
  "mún chết",
  "muốn chớt",
  "mún chớt",
  "chết quách",
  "treo cổ",
  "hông muốn sống",
  "hổng muốn sống",
  "hông mún sống",
  "khum muốn sống",
  "khum mún sống",
  "không mún sống",
];

// không dấu: chỉ dùng cụm dài, cụm ngắn dễ nhầm
// (vd "tu tu" có thể là "tự tử" hoặc "từ từ")
const CRISIS_KEYWORDS_NO_DIACRITICS = [
  "tu sat",
  "muon chet",
  "khong muon song",
  "ko muon song",
  "k muon song",
  "hong muon song",
  "chang muon song",
  "tu lam dau",
  "chan song",
  "rach tay",
  "nhay lau",
  "bi bao hanh",
  "bi xam hai",
  // teen code ko dấu
  "mun chet",
  "chet quach",
  "khong mun song",
  "ko mun song",
  "k mun song",
  "khum muon song",
  "khum mun song",
  "hok muon song",
  "hok mun song",
  "hem muon song",
];

function normalize(text: string): string {
  return text.normalize("NFC").toLowerCase().replace(/\s+/g, " ");
}

function removeDiacritics(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");
}

export function detectCrisis(text: string): boolean {
  const normalized = normalize(text);
  if (CRISIS_KEYWORDS.some((k) => normalized.includes(k))) return true;

  const plain = ` ${removeDiacritics(normalized).replace(/[^a-z0-9]+/g, " ")} `;
  return CRISIS_KEYWORDS_NO_DIACRITICS.some((k) => plain.includes(` ${k} `));
}
