import { THRESHOLDS } from "./surveyThresholds";

// phiếu 10 trụ cột: câu hỏi, cách chấm, lời khuyên
// câu chữ lấy y nguyên bản nháp "Bộ câu hỏi 10 trụ cột" gửi cô Vân Anh, đừng tự sửa câu hỏi
// ngưỡng xanh/vàng/đỏ nằm ở lib/surveyThresholds.ts
// mã câu (A1, F7, AT3...) giống bản nháp để CV tra cứu, HS ko thấy mã

export const FORMAT_VERSION = 2; // phiếu cũ 9 phần ko có _v

export type Value = string | number | string[];
export type PillarAnswers = Record<string, Value>;
export type PillarKey = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "K";
export type Level = "THCS" | "THPT";
export type Band = "ok" | "warn" | "red";

export const PILLAR_KEYS: PillarKey[] = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "K"];

export const FREQ = [
  { value: 1, label: "Không bao giờ" },
  { value: 2, label: "Hiếm khi" },
  { value: 3, label: "Thỉnh thoảng" },
  { value: 4, label: "Thường xuyên" },
  { value: 5, label: "Luôn luôn" },
] as const;

export const TRUE_FALSE = [
  { value: "d", label: "Đúng" },
  { value: "s", label: "Sai" },
  { value: "cc", label: "Em chưa chắc" },
] as const;

export const YES_NO = [
  { value: "co", label: "Có" },
  { value: "khong", label: "Không" },
] as const;

export const SAFETY_OPTIONS = [
  { value: "co", label: "Có" },
  { value: "khong", label: "Không" },
  { value: "kmtl", label: "Em không muốn trả lời" },
] as const;

const STEM = "Trong 2 tuần gần đây, em có thường như vậy không?";

export type Item = {
  id: string;
  text: string;
  reverse?: boolean; // câu đảo: tính 6 - điểm
  facet?: string; // mặt nhỏ trong trụ cột
  thptOnly?: boolean; // G11–G15
  key?: "d" | "s"; // đáp án phần G
  explain?: string; // lời giải ngắn phần G
};

export type Ref = { label: string; url?: string };
export type Step = { text: string; facets?: string[] };

export type Pillar = {
  key: PillarKey;
  name: string; // tên ngắn
  title: string; // tên dễ hiểu cho HS
  blurb?: string; // dòng mô tả ở bước chọn chủ đề (khi title trùng tên)
  source: string; // "Phỏng theo: thang đo, tác giả, năm"
  stem: string;
  kind: "freq" | "truefalse" | "profile";
  strength?: boolean; // đo điểm mạnh -> 100 trừ kết quả
  prefix?: string;
  facets?: { id: string; name: string }[];
  facetNote?: string; // cách nói mặt nổi nhất cho HS
  items: Item[];
  steps: Step[]; // lời khuyên khi ở mức vàng
  methods: string[];
  refs: Ref[];
};

// nguồn tham khảo dùng chung
const REF = {
  counselor: { label: "Góp ý của chuyên viên tham vấn học đường" },
  who2020: {
    label: "WHO (2020), Hướng dẫn nâng cao sức khỏe tâm thần cho vị thành niên 10–19 tuổi",
    url: "https://www.who.int/publications/i/item/9789240011854",
  },
  whoStress: {
    label: "WHO, Làm điều quan trọng khi căng thẳng",
    url: "https://www.who.int/publications/i/item/9789240003927",
  },
  bfi: { label: "Soto và John (2017), BFI-2", url: "https://doi.org/10.1016/j.jrp.2017.02.004" },
  tt18: {
    label: "Thông tư 18/2025/TT-BGDĐT về tư vấn học đường",
    url: "https://english.luatvietnam.vn/circular-no-18-2025-tt-bgddt-dated-september-15-2025-of-the-ministry-of-education-and-training-providing-guidance-on-school-counseling-and-social-wo-411445-doc1.html",
  },
  caas: { label: "Maggiori, Rossier và Savickas (2017), CAAS-SF", url: "https://doi.org/10.1177/1069072714565856" },
  mediaPlan: {
    label: "Viện Nhi khoa Hoa Kỳ, Kế hoạch dùng thiết bị cho gia đình",
    url: "https://www.healthychildren.org/English/fmp/Pages/MediaPlan.aspx",
  },
  unicefCyber: {
    label: "UNICEF, Bắt nạt trên mạng và cách ngăn chặn",
    url: "https://www.unicef.org/end-violence/how-to-stop-cyberbullying",
  },
} satisfies Record<string, Ref>;

const items = (prefix: string, list: (string | [string, Partial<Item>])[]): Item[] =>
  list.map((x, i) => (typeof x === "string" ? { id: `${prefix}${i + 1}`, text: x } : { id: `${prefix}${i + 1}`, text: x[0], ...x[1] }));

const R = { reverse: true };

export const PILLARS: Pillar[] = [
  {
    key: "A",
    name: "Nhận thức bản thân",
    title: "Em nhìn nhận bản thân thế nào",
    source: "Phỏng theo Thang lòng tự trọng Rosenberg (RSES), Rosenberg, 1965",
    stem: STEM,
    kind: "freq",
    strength: true,
    items: items("A", [
      "Nhìn chung, em hài lòng với bản thân.",
      ["Đôi khi em nghĩ mình chẳng giỏi gì cả.", R],
      "Em thấy mình có nhiều điểm tốt.",
      "Em có thể làm mọi việc tốt như phần lớn mọi người.",
      ["Em thấy mình không có nhiều điều đáng tự hào.", R],
      ["Có lúc em thật sự thấy mình vô dụng.", R],
      "Em thấy mình là người có giá trị, ít nhất cũng ngang bằng người khác.",
      ["Em ước mình có thể tôn trọng bản thân nhiều hơn.", R],
      ["Nhìn chung, em hay cảm thấy mình là người thất bại.", R],
      "Em có cái nhìn tích cực về bản thân.",
    ]),
    steps: [
      { text: "Viết ra 3 điều em làm tốt, 3 điều em muốn tốt hơn, 1 cơ hội đang có và 1 điều đang cản em." },
      { text: "Tự nhắc: điểm số không quyết định em là người thế nào." },
    ],
    methods: ["Phân tích SWOT bản thân"],
    refs: [REF.counselor],
  },
  {
    key: "B",
    name: "Quản lý cảm xúc",
    title: "Cảm xúc của em trong 2 tuần qua",
    source: "Phỏng theo PHQ-9, Kroenke, Spitzer và Williams, 2001 · GAD-7, Spitzer và cộng sự, 2006",
    stem: "Trong 2 tuần gần đây, em có hay gặp những điều dưới đây không?",
    kind: "freq",
    facets: [
      { id: "buon", name: "buồn chán, mệt mỏi" },
      { id: "lo", name: "lo lắng, căng thẳng" },
    ],
    facetNote: "Rõ hơn ở nhóm",
    items: items("B", [
      ["Ít hứng thú, hoặc không thấy vui khi làm những việc thường ngày", { facet: "buon" }],
      ["Thấy buồn, chán nản hoặc mất hy vọng", { facet: "buon" }],
      ["Khó ngủ, ngủ không yên giấc, hoặc ngủ quá nhiều", { facet: "buon" }],
      ["Thấy mệt mỏi hoặc thiếu sức", { facet: "buon" }],
      ["Ăn không ngon miệng, hoặc ăn nhiều hơn hẳn bình thường", { facet: "buon" }],
      ["Thấy mình tệ, thấy mình thất bại, hoặc nghĩ mình đã làm bản thân hay gia đình thất vọng", { facet: "buon" }],
      ["Khó tập trung, ví dụ khi học bài, đọc sách hoặc xem phim", { facet: "buon" }],
      [
        "Đi lại hoặc nói chậm hẳn đi đến mức người khác nhận ra. Hoặc ngược lại, bồn chồn, đứng ngồi không yên hơn hẳn bình thường",
        { facet: "buon" },
      ],
      ["Nghĩ rằng mình chết đi thì tốt hơn, hoặc nghĩ đến việc làm đau bản thân", { facet: "buon" }],
      ["Thấy hồi hộp, lo lắng hoặc căng thẳng", { facet: "lo" }],
      ["Không dừng được, hoặc không kiểm soát được việc lo lắng", { facet: "lo" }],
      ["Lo lắng quá nhiều về nhiều chuyện khác nhau", { facet: "lo" }],
      ["Khó thư giãn", { facet: "lo" }],
      ["Bồn chồn đến mức khó ngồi yên", { facet: "lo" }],
      ["Dễ bực bội hoặc cáu gắt", { facet: "lo" }],
      ["Thấy sợ như thể sắp có chuyện tồi tệ xảy ra", { facet: "lo" }],
    ]),
    steps: [
      { text: "Mỗi tối ghi 3 dòng: hôm nay em thấy gì, vì sao, em đã làm gì.", facets: ["buon"] },
      { text: "Khi hồi hộp: hít vào đếm 4, giữ đếm 4, thở ra đếm 6, lặp lại 5 lần.", facets: ["lo"] },
      { text: "Khi cảm xúc dâng lên quá mạnh: đặt hai bàn chân chạm sàn, rồi kể tên 5 thứ em đang nhìn thấy quanh mình.", facets: ["lo"] },
    ],
    methods: ["Nhật ký cảm xúc", "Thở chậm có kiểm soát", "Kỹ thuật neo (grounding)"],
    refs: [REF.counselor, REF.whoStress],
  },
  {
    key: "C",
    name: "Phục hồi tinh thần",
    title: "Nguồn sức giúp em vượt qua khó khăn",
    source:
      "Phỏng theo Thang phục hồi trẻ em và thanh thiếu niên (CYRM-R), Jefferies, McGarrigle và Ungar, 2018 · © 2019 Philip Jefferies, Lisa McGarrigle, Michael Ungar",
    stem: STEM,
    kind: "freq",
    strength: true,
    facets: [
      { id: "cn", name: "Bản thân em" },
      { id: "gd", name: "Gia đình" },
    ],
    items: items("C", [
      ["Em hợp tác với những người xung quanh.", { facet: "cn" }],
      ["Việc học hành là điều quan trọng với em.", { facet: "cn" }],
      ["Em biết cách cư xử phù hợp trong những hoàn cảnh khác nhau.", { facet: "cn" }],
      ["Bố mẹ hoặc người nuôi dưỡng thật sự quan tâm, chăm lo cho em.", { facet: "gd" }],
      ["Bố mẹ hoặc người nuôi dưỡng hiểu rõ về em.", { facet: "gd" }],
      ["Khi đói, em có đủ đồ ăn.", { facet: "gd" }],
      ["Mọi người thích dành thời gian với em.", { facet: "cn" }],
      ["Em chia sẻ cảm xúc của mình với gia đình hoặc người nuôi dưỡng.", { facet: "gd" }],
      ["Em thấy được bạn bè ủng hộ.", { facet: "cn" }],
      ["Em thấy mình là một phần của trường.", { facet: "cn" }],
      ["Gia đình hoặc người nuôi dưỡng ở bên em những lúc khó khăn.", { facet: "gd" }],
      ["Bạn bè ở bên em những lúc khó khăn.", { facet: "cn" }],
      ["Em được đối xử công bằng ở nơi em sống.", { facet: "cn" }],
      ["Em có cơ hội cho người khác thấy em đang lớn lên và biết sống có trách nhiệm.", { facet: "cn" }],
      ["Em thấy an toàn khi ở cùng gia đình hoặc người nuôi dưỡng.", { facet: "gd" }],
      ["Em có cơ hội rèn những kỹ năng có ích về sau, như kỹ năng làm việc hay chăm sóc người khác.", { facet: "cn" }],
      ["Em thích những truyền thống văn hóa và nếp nhà của gia đình mình.", { facet: "gd" }],
    ]),
    steps: [
      { text: "Khi gặp chuyện khó: viết vấn đề ra, nghĩ 3 cách xử lý, chọn 1 cách làm thử rồi xem kết quả." },
      { text: "Nhớ lại một lần em đã vượt qua chuyện khó." },
    ],
    methods: ["Giải quyết vấn đề theo từng bước"],
    refs: [REF.who2020],
  },
  {
    key: "D",
    name: "Tính cách",
    title: "Tính cách của em",
    blurb: "Em là người thế nào. Phần này không có đúng sai",
    source: "Phỏng theo BFI-2-XS, Soto và John, 2017 · © 2015 Oliver P. John, Christopher J. Soto",
    stem: `${STEM} Mỗi câu bắt đầu bằng “Em là người…”. Không có tính cách nào tốt hay xấu.`,
    kind: "profile",
    prefix: "Em là người…",
    facets: [
      { id: "E", name: "Hướng ngoại" },
      { id: "A", name: "Dễ chịu, hòa đồng" },
      { id: "C", name: "Tận tâm, ngăn nắp" },
      { id: "N", name: "Dễ xúc động" },
      { id: "O", name: "Cởi mở, sáng tạo" },
    ],
    items: items("D", [
      ["hay im lặng, ít nói.", { facet: "E", reverse: true }],
      ["biết thương người, dễ mềm lòng.", { facet: "A" }],
      ["hay bừa bộn, thiếu ngăn nắp.", { facet: "C", reverse: true }],
      ["hay lo lắng.", { facet: "N" }],
      ["say mê nghệ thuật, âm nhạc hoặc văn chương.", { facet: "O" }],
      ["thích dẫn dắt, hay đứng ra làm người dẫn đầu.", { facet: "E" }],
      ["đôi khi cư xử thiếu lịch sự với người khác.", { facet: "A", reverse: true }],
      ["thường khó bắt tay vào làm việc.", { facet: "C", reverse: true }],
      ["hay thấy buồn bã, chán nản.", { facet: "N" }],
      ["ít hứng thú với những ý tưởng trừu tượng, khó hình dung.", { facet: "O", reverse: true }],
      ["tràn đầy năng lượng.", { facet: "E" }],
      ["luôn nghĩ tốt về người khác.", { facet: "A" }],
      ["đáng tin cậy, người khác luôn trông cậy được.", { facet: "C" }],
      ["có cảm xúc ổn định, không dễ bực bội hay buồn lòng.", { facet: "N", reverse: true }],
      ["sáng tạo, hay nghĩ ra ý tưởng mới.", { facet: "O" }],
    ]),
    steps: [{ text: "Đọc mô tả 5 nét tính cách của em, nghĩ xem nét nào đang giúp em trong học tập và với bạn bè." }],
    methods: ["Mô hình 5 nét tính cách (Big Five)"],
    refs: [REF.bfi],
  },
  {
    key: "E",
    name: "Tự lập, tự chủ",
    title: "Em tự lo liệu và tự xử lý việc của mình",
    source: "Phỏng theo Thang tự tin vào năng lực bản thân (GSE), Schwarzer và Jerusalem, 1995",
    stem: STEM,
    kind: "freq",
    strength: true,
    items: items("E", [
      "Nếu cố gắng đủ, em luôn giải quyết được những vấn đề khó.",
      "Khi có người phản đối, em vẫn tìm được cách để đạt điều mình muốn.",
      "Em dễ dàng bám theo và hoàn thành mục tiêu của mình.",
      "Em tin mình xử lý tốt được những chuyện bất ngờ.",
      "Nhờ biết xoay xở, em ứng phó được với những tình huống không lường trước.",
      "Em giải quyết được hầu hết vấn đề nếu bỏ ra đủ công sức.",
      "Em giữ được bình tĩnh khi gặp khó khăn, vì tin vào khả năng ứng phó của mình.",
      "Khi gặp một vấn đề, em thường nghĩ ra được vài cách giải quyết.",
      "Khi gặp rắc rối, em thường nghĩ ra cách gỡ.",
      "Em thường tự xử lý được những chuyện xảy đến với mình.",
    ]),
    steps: [{ text: "Mỗi tuần chọn 1–2 việc nhỏ em tự làm, như tự lên lịch học hoặc tự chuẩn bị đồ đi học." }],
    methods: ["Đặt mục tiêu nhỏ, cụ thể"],
    refs: [REF.counselor],
  },
  {
    key: "F",
    name: "Áp lực học tập",
    title: "Áp lực học tập",
    blurb: "Điểm số, bài vở, kỳ vọng và chuyện đến lớp",
    source: "Phỏng theo Thang áp lực học tập cho thanh thiếu niên (ESSA), Sun và cộng sự, 2011",
    stem: STEM,
    kind: "freq",
    facets: [
      { id: "ap", name: "Áp lực việc học" },
      { id: "kl", name: "Khối lượng bài" },
      { id: "diem", name: "Lo về điểm" },
      { id: "kv", name: "Kỳ vọng bản thân" },
      { id: "chan", name: "Chán nản" },
    ],
    facetNote: "Mặt làm em áp lực nhất",
    items: items("F", [
      ["Em rất không hài lòng với điểm số của mình.", { facet: "chan" }],
      ["Em thấy việc học ở trường quá nhiều.", { facet: "kl" }],
      ["Em thấy bài tập về nhà quá nhiều.", { facet: "kl" }],
      ["Chuyện học lên và việc làm sau này khiến em thấy áp lực học tập rất lớn.", { facet: "ap" }],
      ["Bố mẹ quá quan tâm đến điểm số của em, làm em thấy áp lực.", { facet: "ap" }],
      ["Việc học hằng ngày làm em thấy rất áp lực.", { facet: "ap" }],
      ["Em thấy ở trường có quá nhiều bài kiểm tra và kỳ thi.", { facet: "kl" }],
      ["Em nghĩ điểm số rất quan trọng với tương lai, có thể quyết định cả cuộc đời em.", { facet: "diem" }],
      ["Khi điểm kiểm tra không tốt, em thấy mình làm bố mẹ thất vọng.", { facet: "diem" }],
      ["Khi điểm kiểm tra không như mong muốn, em thấy mình làm thầy cô thất vọng.", { facet: "diem" }],
      ["Sự cạnh tranh với bạn cùng lớp làm em thấy áp lực học tập nặng nề.", { facet: "ap" }],
      ["Em thiếu tự tin vào kết quả học tập của mình.", { facet: "chan" }],
      ["Em khó tập trung trong giờ học.", { facet: "chan" }],
      ["Em thấy căng thẳng khi không đạt được mức mình tự đặt ra.", { facet: "kv" }],
      ["Khi không đạt kỳ vọng của bản thân, em thấy mình chưa đủ giỏi.", { facet: "kv" }],
      ["Em mất ngủ vì lo lắng khi không đạt được mục tiêu mình đặt ra.", { facet: "kv" }],
    ]),
    steps: [
      {
        text: "Vẽ 2 vòng tròn. Vòng trong là việc em làm được, như ôn bài, ngủ đủ. Vòng ngoài là việc ngoài tầm tay, như đề khó hay điểm của bạn. Dồn sức vào vòng trong.",
        facets: ["ap", "kl", "chan"],
      },
      { text: "Khi nghĩ “được 8 điểm là bị chê”, tự hỏi: có bằng chứng không?", facets: ["diem", "kv"] },
    ],
    methods: ["Vòng tròn kiểm soát", "Nhận diện suy nghĩ tiêu cực tự động, thuộc liệu pháp nhận thức hành vi (CBT)"],
    refs: [REF.counselor, REF.who2020],
  },
  {
    key: "G",
    name: "Giới tính và sức khỏe sinh sản",
    title: "Hiểu biết về cơ thể và sức khỏe sinh sản",
    source:
      "Soạn theo chủ đề của Khảo sát thanh thiếu niên Việt Nam (SAVY), Bộ Y tế, 2003 và Bảng hỏi hiểu biết sức khỏe sinh sản tuổi 15–19, Vongxay và cộng sự, 2022",
    stem: "Em đọc mỗi câu và chọn Đúng, Sai hoặc Em chưa chắc. Phần này hỏi về hiểu biết, không hỏi về chuyện riêng của em.",
    kind: "truefalse",
    // lời giải ngắn nhóm tự viết, nhớ nhờ người làm y tế xem lại đáp án + lời giải
    items: items("G", [
      [
        "Dậy thì thường bắt đầu trong khoảng 8–13 tuổi ở bạn nữ và 9–14 tuổi ở bạn nam.",
        { key: "d", explain: "Mỗi bạn bắt đầu dậy thì vào một lúc khác nhau, thường trong khoảng tuổi này." },
      ],
      [
        "Bạn nào dậy thì sớm hơn hoặc muộn hơn bạn bè thì chắc chắn có vấn đề sức khỏe.",
        { key: "s", explain: "Sớm hay muộn hơn bạn bè một chút là bình thường. Nếu lo, em có thể hỏi nhân viên y tế trường hoặc bác sĩ." },
      ],
      [
        "Kinh nguyệt là hiện tượng bình thường, cho thấy cơ thể bạn nữ đang phát triển.",
        { key: "d", explain: "Kinh nguyệt là dấu hiệu cơ thể đang lớn lên, không có gì xấu hổ." },
      ],
      [
        "Bạn nam tuổi dậy thì đôi khi xuất tinh khi đang ngủ. Đây là điều bình thường.",
        { key: "d", explain: "Hiện tượng này gọi là mộng tinh, gặp ở nhiều bạn nam tuổi dậy thì, không phải bệnh." },
      ],
      [
        "Khi có kinh nguyệt, bạn nữ cần kiêng tắm gội.",
        { key: "s", explain: "Tắm gội bằng nước ấm và thay băng vệ sinh thường xuyên giúp sạch sẽ, dễ chịu hơn trong những ngày này." },
      ],
      [
        "Dễ buồn, dễ cáu hơn trước là chuyện thường gặp ở tuổi dậy thì.",
        { key: "d", explain: "Cơ thể thay đổi nên cảm xúc cũng dễ lên xuống. Nếu buồn kéo dài, em nên nói với người lớn em tin." },
      ],
      [
        "Không ai được chạm vào vùng kín của em khi em không đồng ý, kể cả người quen.",
        { key: "d", explain: "Cơ thể em là của em. Không ai được chạm vào vùng kín khi em không đồng ý, kể cả người quen hay người thân." },
      ],
      [
        "Nếu bị ai đó đụng chạm khiến em khó chịu, em nên giữ kín để không làm phiền ai.",
        { key: "s", explain: "Em không làm phiền ai cả. Hãy kể với một người lớn em tin, chuyện đó không phải lỗi của em." },
      ],
      [
        "Bạn nam thì không nên khóc hay thể hiện cảm xúc.",
        { key: "s", explain: "Khóc và nói ra cảm xúc là điều bình thường với tất cả mọi người, bạn nam cũng vậy." },
      ],
      [
        "Hình ảnh cơ thể trên mạng thường đã qua chỉnh sửa, không giống cơ thể thật.",
        { key: "d", explain: "Nhiều ảnh đã được chỉnh bằng ứng dụng hoặc chọn góc đẹp. Cơ thể thật của mỗi người đều khác nhau." },
      ],
      [
        "Bạn nữ có thể mang thai ngay từ lần quan hệ tình dục đầu tiên.",
        { key: "d", thptOnly: true, explain: "Chỉ cần một lần quan hệ không dùng biện pháp tránh thai là đã có thể mang thai, kể cả lần đầu." },
      ],
      [
        "Bao cao su dùng đúng cách vừa giúp tránh thai, vừa giúp phòng nhiều bệnh lây qua đường tình dục.",
        { key: "d", thptOnly: true, explain: "Dùng bao cao su đúng cách từ đầu đến cuối giúp tránh thai và giảm nguy cơ lây nhiều bệnh." },
      ],
      [
        "Thuốc tránh thai khẩn cấp có thể dùng thường xuyên thay cho các cách tránh thai khác.",
        { key: "s", thptOnly: true, explain: "Thuốc này chỉ dùng khi bất đắc dĩ. Dùng thường xuyên kém hiệu quả hơn và dễ làm rối loạn kinh nguyệt." },
      ],
      [
        "Nhìn bề ngoài là biết được một người có nhiễm HIV hay không.",
        { key: "s", thptOnly: true, explain: "Người nhiễm HIV có thể trông hoàn toàn khỏe mạnh trong nhiều năm. Chỉ xét nghiệm mới biết được." },
      ],
      [
        "Nhiều bệnh lây qua đường tình dục lúc đầu không có dấu hiệu rõ ràng.",
        { key: "d", thptOnly: true, explain: "Vì lúc đầu thường không có dấu hiệu, đi khám và xét nghiệm mới phát hiện được." },
      ],
    ]),
    steps: [
      { text: "Đọc thông tin từ nguồn y tế chính thống." },
      { text: "Có thắc mắc về cơ thể thì hỏi nhân viên y tế trường hoặc bác sĩ." },
    ],
    methods: ["Giáo dục sức khỏe sinh sản"],
    refs: [REF.tt18],
  },
  {
    key: "H",
    name: "Game và mạng xã hội",
    title: "Game và mạng xã hội",
    blurb: "Thời gian lướt mạng, chơi game và chuyện trên mạng",
    source: "Phỏng theo Thang nghiện mạng xã hội Bergen (BSMAS), Andreassen và cộng sự, 2016 · Bài test rối loạn chơi game (GDT), Pontes và cộng sự, 2021",
    stem: "Trong 2 tuần gần đây, em có hay gặp những điều dưới đây không? Mạng xã hội là những ứng dụng như TikTok, Facebook, Instagram, Zalo.",
    kind: "freq",
    facets: [
      { id: "mxh", name: "Mạng xã hội" },
      { id: "game", name: "Game" },
    ],
    facetNote: "Phần cao hơn",
    items: items("H", [
      ["Em dành nhiều thời gian nghĩ về mạng xã hội, hoặc tính trước lúc nào sẽ lên mạng.", { facet: "mxh" }],
      ["Em thấy muốn dùng mạng xã hội ngày càng nhiều hơn.", { facet: "mxh" }],
      ["Em dùng mạng xã hội để quên đi những chuyện riêng đang làm em buồn.", { facet: "mxh" }],
      ["Em đã cố bớt dùng mạng xã hội nhưng không được.", { facet: "mxh" }],
      ["Em thấy bứt rứt, khó chịu khi không được dùng mạng xã hội.", { facet: "mxh" }],
      ["Em dùng mạng xã hội nhiều đến mức ảnh hưởng xấu đến việc học.", { facet: "mxh" }],
      ["Em thấy khó kiểm soát việc chơi game của mình.", { facet: "game" }],
      ["Em ngày càng ưu tiên chơi game hơn những sở thích và việc hằng ngày khác.", { facet: "game" }],
      ["Em vẫn tiếp tục chơi game dù đã gặp hậu quả không tốt.", { facet: "game" }],
      ["Em gặp rắc rối lớn với gia đình, bạn bè hay việc học vì chơi game quá nhiều.", { facet: "game" }],
    ]),
    steps: [
      { text: "Đặt giờ dùng điện thoại, tắt máy 1 tiếng trước khi ngủ.", facets: ["mxh", "game"] },
      { text: "Nếu bị bắt nạt trên mạng: chụp màn hình, chặn, kể với người lớn tin cậy.", facets: ["mxh"] },
    ],
    methods: ["Kế hoạch sử dụng thiết bị"],
    refs: [REF.mediaPlan, REF.unicefCyber],
  },
  {
    key: "I",
    name: "Hướng nghiệp",
    title: "Em chuẩn bị cho nghề nghiệp tương lai",
    source: "Phỏng theo Thang thích ứng nghề nghiệp rút gọn (CAAS-SF), Maggiori, Rossier và Savickas, 2017",
    stem: "Trong 2 tuần gần đây, em có thường làm những việc dưới đây không?",
    kind: "freq",
    strength: true,
    facets: [
      { id: "qt", name: "Quan tâm đến tương lai" },
      { id: "lc", name: "Làm chủ" },
      { id: "tm", name: "Tò mò tìm hiểu" },
      { id: "tt", name: "Tự tin" },
    ],
    facetNote: "Mặt em còn ít làm nhất",
    items: items("I", [
      ["Nghĩ về tương lai của mình sẽ ra sao", { facet: "qt" }],
      ["Chuẩn bị cho tương lai", { facet: "qt" }],
      ["Nhận ra những lựa chọn về học tập và nghề nghiệp mà mình sẽ phải đưa ra", { facet: "qt" }],
      ["Tự mình đưa ra quyết định", { facet: "lc" }],
      ["Chịu trách nhiệm về việc mình làm", { facet: "lc" }],
      ["Dựa vào chính bản thân", { facet: "lc" }],
      ["Tìm cơ hội để phát triển bản thân", { facet: "tm" }],
      ["Tìm hiểu các lựa chọn trước khi quyết định", { facet: "tm" }],
      ["Quan sát những cách làm khác nhau", { facet: "tm" }],
      ["Cẩn thận để làm mọi việc thật tốt", { facet: "tt" }],
      ["Học kỹ năng mới", { facet: "tt" }],
      ["Làm hết khả năng của mình", { facet: "tt" }],
    ]),
    steps: [
      { text: "Ghi 3 nghề em tò mò, tìm một người đang làm nghề đó để hỏi.", facets: ["tm", "qt"] },
      { text: "Khi khác ý gia đình, chuẩn bị thông tin về nghề rồi mới nói chuyện.", facets: ["lc", "tt"] },
    ],
    methods: ["Khám phá nghề nghiệp, theo lý thuyết thích ứng nghề nghiệp"],
    refs: [REF.caas],
  },
  {
    key: "K",
    name: "Các mối quan hệ",
    title: "Những người ở bên em",
    source: "Phỏng theo Thang hỗ trợ xã hội cảm nhận (MSPSS), Zimet và cộng sự, 1988",
    stem: `${STEM} “Một người quan trọng” là người em tin cậy ngoài gia đình và bạn bè, như thầy cô, anh chị khóa trên hoặc người thân xa.`,
    kind: "freq",
    strength: true,
    facets: [
      { id: "gd", name: "Gia đình" },
      { id: "bb", name: "Bạn bè" },
      { id: "nqt", name: "Một người quan trọng" },
    ],
    facetNote: "Nguồn hỗ trợ em thấy ít nhất",
    items: items("K", [
      ["Có một người quan trọng luôn ở bên khi em cần.", { facet: "nqt" }],
      ["Có một người quan trọng để em chia sẻ niềm vui và nỗi buồn.", { facet: "nqt" }],
      ["Gia đình thật sự cố gắng giúp đỡ em.", { facet: "gd" }],
      ["Em nhận được sự an ủi, động viên mình cần từ gia đình.", { facet: "gd" }],
      ["Em có một người quan trọng thật sự là chỗ dựa tinh thần của mình.", { facet: "nqt" }],
      ["Bạn bè thật sự cố gắng giúp đỡ em.", { facet: "bb" }],
      ["Em có thể trông cậy vào bạn bè khi gặp chuyện không hay.", { facet: "bb" }],
      ["Em có thể nói về những khó khăn của mình với gia đình.", { facet: "gd" }],
      ["Em có những người bạn để chia sẻ niềm vui và nỗi buồn.", { facet: "bb" }],
      ["Có một người quan trọng trong cuộc sống của em quan tâm đến cảm xúc của em.", { facet: "nqt" }],
      ["Gia đình sẵn lòng giúp em đưa ra quyết định.", { facet: "gd" }],
      ["Em có thể nói về những khó khăn của mình với bạn bè.", { facet: "bb" }],
    ]),
    steps: [
      { text: "Nói theo mẫu “Mình thấy… khi… Mình mong…”.", facets: ["gd", "bb"] },
      { text: "Tập từ chối nhẹ nhàng.", facets: ["bb"] },
      { text: "Chọn một người tin cậy để kể chuyện.", facets: ["nqt", "gd"] },
    ],
    methods: ["Giao tiếp khẳng định"],
    refs: [REF.who2020],
  },
];

export const PILLAR_BY_KEY = Object.fromEntries(PILLARS.map((p) => [p.key, p])) as Record<PillarKey, Pillar>;

// mô tả 5 nét tính cách cho HS đọc
export const TRAIT_INFO: Record<string, string> = {
  E: "Thích trò chuyện, nhiều năng lượng khi ở cùng mọi người. Thanh ngắn nghĩa là em trầm hơn, thích yên tĩnh.",
  A: "Dễ thông cảm, hay nghĩ tốt và tôn trọng người khác.",
  C: "Gọn gàng, đáng tin, đã bắt tay vào việc thì làm đến nơi đến chốn.",
  N: "Dễ lo lắng, buồn hoặc bực khi gặp chuyện. Thanh ngắn nghĩa là cảm xúc của em khá ổn định.",
  O: "Tò mò, thích cái đẹp và những ý tưởng mới.",
};

// câu lọc phần H
export const GAME_FILTER = {
  id: "HG",
  text: "Trong 2 tuần gần đây em có chơi game không, trên máy tính, điện thoại hay máy chơi game?",
};

// phần an toàn (ASQ), luôn ở cuối phiếu
export const SAFETY = {
  name: "Câu hỏi về an toàn",
  title: "Vài câu về sự an toàn của em",
  source: "Phỏng theo Bộ câu hỏi sàng lọc ASQ, Viện Sức khỏe Tâm thần Hoa Kỳ (NIMH), 2012",
  stem: "Những câu tiếp theo hỏi về những suy nghĩ rất riêng tư. Nhiều bạn cũng từng có những suy nghĩ này. Em trả lời thật lòng để web biết cách hỗ trợ em tốt nhất.",
  items: [
    { id: "AT1", text: "Trong vài tuần gần đây, em có từng ước mình chết đi không?" },
    { id: "AT2", text: "Trong vài tuần gần đây, em có từng nghĩ rằng nếu em chết đi thì em hoặc gia đình sẽ tốt hơn không?" },
    { id: "AT3", text: "Trong tuần vừa qua, em có nghĩ đến việc tự tử không?" },
    { id: "AT4", text: "Em đã bao giờ cố tự tử chưa?" },
    { id: "AT5", text: "Ngay lúc này, em có đang nghĩ đến việc tự tử không?" },
  ],
};
const AT_BASE = ["AT1", "AT2", "AT3", "AT4"];

// ---------- câu giúp kiểm tra chất lượng bài làm (ko tính điểm) ----------
// KT: câu kiểm tra chú ý, chen giữa 1 chủ đề thang 1–5 · CL: HS tự nói đã làm bài thế nào, hỏi ở bước gửi
// _s: số giây từ lúc bắt đầu trả lời tới lúc gửi (máy HS tự đếm)
// cách dùng mấy câu này để đánh giá độ tin cậy: lib/surveyQuality.ts
export const ATTENTION = { id: "KT", text: "Ở câu này, em hãy chọn số 2.", answer: 2 } as const;
export const SELF_REPORT = {
  id: "CL",
  text: "Em làm bài này thế nào?",
  note: "Câu này không tính vào kết quả. Em chọn thật lòng nhé, chọn gì cũng không sao.",
} as const;
export const SELF_REPORT_OPTIONS = [
  { value: "nghiem-tuc", label: "Nghiêm túc" },
  { value: "chon-dai", label: "Có lúc chọn đại" },
  { value: "lam-thu", label: "Chỉ làm thử cho vui" },
] as const;
export const MAX_SECONDS = 7 * 24 * 3600;

// ---------- đọc câu trả lời ----------

export function isPillarForm(a: unknown): boolean {
  return typeof a === "object" && a !== null && (a as PillarAnswers)._v === FORMAT_VERSION;
}

export function chosenPillars(a: PillarAnswers): PillarKey[] {
  const raw = Array.isArray(a.tru) ? a.tru : [];
  return PILLAR_KEYS.filter((k) => raw.includes(k));
}

export const levelOf = (a: PillarAnswers): Level | null => (a.cap === "THCS" || a.cap === "THPT" ? a.cap : null);
export const wantsContact = (a: PillarAnswers) => a.lienlac === "de-lai";

// chủ đề chứa câu kiểm tra chú ý: chủ đề thang 1–5 nằm giữa các chủ đề đã chọn
// (chỉ chọn phần giới tính thì ko có, câu KT hỏi ở bước gửi phiếu)
export function attentionHost(a: PillarAnswers): PillarKey | null {
  const scale = chosenPillars(a).filter((k) => PILLAR_BY_KEY[k].kind !== "truefalse");
  return scale.length ? scale[Math.floor(scale.length / 2)] : null;
}

export function visibleItems(p: Pillar, a: PillarAnswers): Item[] {
  return p.items.filter((it) => {
    if (it.thptOnly && levelOf(a) !== "THPT") return false;
    if (p.key === "H" && it.facet === "game" && a[GAME_FILTER.id] !== "co") return false;
    return true;
  });
}

// mã các câu phải trả lời của 1 trụ cột (gồm cả câu lọc game)
export function requiredIds(p: Pillar, a: PillarAnswers): string[] {
  const ids = visibleItems(p, a).map((it) => it.id);
  if (p.key === "H") ids.splice(6, 0, GAME_FILTER.id);
  return ids;
}

// các câu hiện ở bước của 1 chủ đề: câu của chủ đề + câu kiểm tra chú ý chen vào giữa (nếu là chủ đề chứa)
export function stepIds(p: Pillar, a: PillarAnswers): string[] {
  const ids = requiredIds(p, a);
  if (attentionHost(a) === p.key) ids.splice(Math.ceil(ids.length / 2), 0, ATTENTION.id);
  return ids;
}

export function safetyIds(a: PillarAnswers): string[] {
  return AT_BASE.some((id) => a[id] === "co") ? [...AT_BASE, "AT5"] : AT_BASE;
}

const isScale = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5;

function validValue(p: Pillar | null, id: string, v: Value | undefined): boolean {
  if (v === undefined) return false;
  if (id === ATTENTION.id) return isScale(v);
  if (id === SELF_REPORT.id) return SELF_REPORT_OPTIONS.some((o) => o.value === v);
  if (id === GAME_FILTER.id) return v === "co" || v === "khong";
  if (id.startsWith("AT")) return v === "co" || v === "khong" || v === "kmtl";
  if (p?.kind === "truefalse") return v === "d" || v === "s" || v === "cc";
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5;
}

export function missingIn(p: Pillar, a: PillarAnswers): string[] {
  return stepIds(p, a).filter((id) => !validValue(p, id, a[id]));
}

// câu ở bước gửi phiếu: câu HS tự nói làm bài thế nào (+ câu kiểm tra nếu ko chủ đề nào chứa được)
export const finalIds = (a: PillarAnswers): string[] => (attentionHost(a) ? [SELF_REPORT.id] : [ATTENTION.id, SELF_REPORT.id]);
export function missingFinal(a: PillarAnswers): string[] {
  return finalIds(a).filter((id) => !validValue(null, id, a[id]));
}

export function missingSafety(a: PillarAnswers): string[] {
  return safetyIds(a).filter((id) => !validValue(null, id, a[id]));
}

// làm sạch phiếu: chỉ giữ câu đang hiện + đáp án hợp lệ
// strict = true (lúc lưu ở server): thiếu câu là trả null
export function cleanAnswers(raw: unknown, strict = true): PillarAnswers | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const input = raw as PillarAnswers;
  const level = levelOf(input);
  const tru = chosenPillars(input);
  if (!level || tru.length === 0) return null;

  const out: PillarAnswers = {
    _v: FORMAT_VERSION,
    cap: level,
    lienlac: input.lienlac === "de-lai" ? "de-lai" : "an-danh",
    tru,
  };
  for (const key of tru) {
    const p = PILLAR_BY_KEY[key];
    for (const id of requiredIds(p, input)) {
      if (validValue(p, id, input[id])) out[id] = input[id];
      else if (strict) return null;
    }
  }
  for (const id of safetyIds(input)) {
    if (validValue(null, id, input[id])) out[id] = input[id];
    else if (strict) return null;
  }
  // câu kiểm tra chất lượng: có thì giữ, thiếu cũng nhận (trang cũ còn mở trên máy HS ko có mấy câu này)
  for (const id of [ATTENTION.id, SELF_REPORT.id]) if (validValue(null, id, input[id])) out[id] = input[id];
  if (typeof input._s === "number" && Number.isFinite(input._s) && input._s >= 1) out._s = Math.min(Math.round(input._s), MAX_SECONDS);
  return out;
}

// ---------- chấm điểm ----------

const toPct = (vals: number[]) => (vals.length ? ((vals.reduce((s, v) => s + v, 0) / vals.length - 1) / 4) * 100 : null);

function itemValue(it: Item, a: PillarAnswers): number | null {
  const v = a[it.id];
  if (typeof v !== "number") return null;
  return it.reverse ? 6 - v : v;
}

function pctOf(list: Item[], a: PillarAnswers): number | null {
  const vals = list.map((it) => itemValue(it, a));
  if (vals.some((v) => v === null)) return null;
  return toPct(vals as number[]);
}

export type FacetScore = { id: string; name: string; score: number };
export type PillarScore = {
  key: PillarKey;
  name: string;
  title: string;
  score: number; // 0–100, càng cao càng cần quan tâm
  band: Band;
  facets: FacetScore[]; // càng cao càng cần quan tâm, xếp từ cao xuống
};

export function bandOf(key: PillarKey, score: number): Band {
  const red = THRESHOLDS.redFor[key] ?? THRESHOLDS.red;
  if (score >= red) return "red";
  if (score >= THRESHOLDS.warn) return "warn";
  return "ok";
}

export const BAND_LABEL: Record<Band, string> = { ok: "Đang ổn", warn: "Nên để ý", red: "Cần được quan tâm" };

export function scorePillar(p: Pillar, a: PillarAnswers): PillarScore | null {
  if (p.kind === "profile") return null;
  const list = visibleItems(p, a);
  let score: number | null;
  let facets: FacetScore[] = [];

  if (p.kind === "truefalse") {
    const answered = list.filter((it) => typeof a[it.id] === "string");
    if (answered.length < list.length || list.length === 0) return null;
    const notYet = list.filter((it) => a[it.id] !== it.key).length;
    score = (notYet / list.length) * 100;
  } else {
    facets = (p.facets ?? [])
      .map((f) => {
        const fl = list.filter((it) => it.facet === f.id);
        const v = fl.length ? pctOf(fl, a) : null;
        return v === null ? null : { id: f.id, name: f.name, score: Math.round(p.strength ? 100 - v : v) };
      })
      .filter((f): f is FacetScore => f !== null);
    if (p.key === "B") {
      // lấy nhóm cao hơn
      score = facets.length === 2 ? Math.max(facets[0].score, facets[1].score) : null;
    } else if (p.key === "H") {
      // lấy phần cao hơn giống B (trước lấy trung bình: nghiện game nặng mà ít lướt mạng thì bị kéo xuống vàng)
      // ko chơi game thì chỉ tính mạng xã hội
      score = facets.length ? Math.max(...facets.map((f) => f.score)) : null;
    } else {
      const v = pctOf(list, a);
      score = v === null ? null : p.strength ? 100 - v : v;
    }
    facets.sort((x, y) => y.score - x.score);
  }
  if (score === null) return null;
  const rounded = Math.round(score);
  return { key: p.key, name: p.name, title: p.title, score: rounded, band: bandOf(p.key, rounded), facets };
}

const BAND_RANK: Record<Band, number> = { red: 2, warn: 1, ok: 0 };

// các trụ cột đã làm (trừ tính cách), mặt đáng lo nhất lên đầu
export function pillarScores(a: PillarAnswers): PillarScore[] {
  return chosenPillars(a)
    .map((k) => scorePillar(PILLAR_BY_KEY[k], a))
    .filter((s): s is PillarScore => s !== null)
    .sort((x, y) => BAND_RANK[y.band] - BAND_RANK[x.band] || y.score - x.score);
}

export type Trait = { id: string; name: string; desc: string; score: number };

export function traitScores(a: PillarAnswers): Trait[] | null {
  if (!chosenPillars(a).includes("D")) return null;
  const p = PILLAR_BY_KEY.D;
  const out: Trait[] = [];
  for (const f of p.facets ?? []) {
    const v = pctOf(
      p.items.filter((it) => it.facet === f.id),
      a,
    );
    if (v === null) return null;
    out.push({ id: f.id, name: f.name, desc: TRAIT_INFO[f.id], score: Math.round(v) });
  }
  return out;
}

export type GReview = { item: Item; answer: string; correct: boolean };

export function gReview(a: PillarAnswers): GReview[] | null {
  if (!chosenPillars(a).includes("G")) return null;
  return visibleItems(PILLAR_BY_KEY.G, a).map((item) => {
    const answer = typeof a[item.id] === "string" ? (a[item.id] as string) : "";
    return { item, answer, correct: answer === item.key };
  });
}

// G7, G8 trả lời chưa đúng thì hiện thêm Tổng đài 111
export function gNeedsHotline(a: PillarAnswers): boolean {
  if (!chosenPillars(a).includes("G")) return false;
  return a.G7 !== "d" || a.G8 !== "s";
}

// lời khuyên: bước hợp với mặt nổi nhất lên trước
export function orderedSteps(p: Pillar, s: PillarScore | null): Step[] {
  const top = s?.facets[0]?.id;
  if (!top) return p.steps;
  return [...p.steps].sort((x, y) => Number(!!y.facets?.includes(top)) - Number(!!x.facets?.includes(top)));
}

// ---------- an toàn ----------

export type Risk = {
  risk: boolean; // có dấu hiệu nguy cơ: dừng mẹo tự làm, hiện 111, mời để lại liên lạc
  urgent: boolean; // AT5 "Có": màn hình khẩn cấp
  declinedOnly: boolean; // chỉ chọn "Em không muốn trả lời"
  ids: string[]; // câu làm bật cảnh báo
};

export function riskOf(a: PillarAnswers): Risk {
  const ids: string[] = [];
  for (const id of AT_BASE) if (a[id] === "co" || a[id] === "kmtl") ids.push(id);
  const b9 = chosenPillars(a).includes("B") && typeof a.B9 === "number" && a.B9 >= THRESHOLDS.b9Risk;
  if (b9) ids.push("B9");
  const urgent = a.AT5 === "co";
  if (urgent) ids.push("AT5");
  const saidYes = AT_BASE.some((id) => a[id] === "co");
  return {
    risk: ids.length > 0,
    urgent,
    declinedOnly: ids.length > 0 && !saidYes && !b9 && !urgent,
    ids,
  };
}

// nên để CV liên hệ sớm: có nguy cơ hoặc có trụ cột đỏ
export function needsFollowUp(a: PillarAnswers): boolean {
  return riskOf(a).risk || pillarScores(a).some((s) => s.band === "red");
}

// mấy ý tóm tắt cho khung mời để lại liên lạc (lời mềm, ko dán nhãn)
export function followUpPoints(a: PillarAnswers): string[] {
  const points = pillarScores(a)
    .filter((s) => s.band === "red")
    .map((s) => `${s.name}: mặt này đang cần được quan tâm`);
  if (riskOf(a).risk) points.push("Có lúc em mang những suy nghĩ rất nặng nề");
  return points;
}

// chữ hiện cho 1 câu trả lời (trang CV)
export function answerLabel(id: string, v: Value | undefined): string {
  if (v === undefined) return "";
  if (id === SELF_REPORT.id) return SELF_REPORT_OPTIONS.find((o) => o.value === v)?.label ?? String(v);
  if (id.startsWith("AT")) return SAFETY_OPTIONS.find((o) => o.value === v)?.label ?? String(v);
  if (id === GAME_FILTER.id) return YES_NO.find((o) => o.value === v)?.label ?? String(v);
  if (typeof v === "number") return `${v} – ${FREQ.find((o) => o.value === v)?.label ?? ""}`;
  if (typeof v === "string") return TRUE_FALSE.find((o) => o.value === v)?.label ?? v;
  return v.join(", ");
}
