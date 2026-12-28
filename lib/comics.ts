// truyện Mochi
// truyện mới thì CV tự làm ở /chuyen-vien/truyen (các khung nối với nhau, xem StudioStory),
// dưới đây có truyện mẫu viết theo khuôn cũ: mở đầu -> ngã rẽ -> kết
//
// who: mochi, su, kien, ly, me, co, nhom (xem components/comic/characters.tsx) hoặc id nhân vật CV tự tạo (nv...)
// mood: hao-huc, vui-ve, binh-yen, binh-thuong, met-moi, buon, gian-du, lo-lang
// scene: xem SCENE_KEYS trong lib/comicStudio.ts
// gray: 0 -> 1, càng cao Mochi càng xám
// x, y: % tính từ góc trên trái, scale: cỡ nhân vật (dùng lúc kéo thả)

import type { SceneKey } from "@/components/comic/ComicScene";
import type { MoodKey } from "@/lib/moods";

export type Actor = {
  who: string;
  mood: MoodKey;
  at: "left" | "center" | "right";
  gray?: number;
  x?: number;
  y?: number;
  scale?: number;
};
export type Bubble = { who: string; text: string; kind?: "say" | "think"; x?: number; y?: number; w?: number };
export type PhoneMessage = { from: string; text: string };
export type Phone = {
  app: "post" | "chat";
  title: string;
  owner?: string; // tin nhắn của người này nằm bên phải
  messages: PhoneMessage[];
  status?: string;
};
export type Panel = {
  caption?: string;
  scene: SceneKey;
  actors?: Actor[];
  bubbles?: Bubble[];
  phone?: Phone;
  note?: string;
};
export type Choice = { label: string; next: string };
export type StoryNode = { panels: Panel[]; next?: string; prompt?: string; choices?: Choice[] };
// nhân vật CV tự tạo trong 1 truyện: màu + phụ kiện lấy từ CAST_COLORS / CAST_ACCS (characters.tsx)
export type CastMember = { id: string; name: string; color: string; acc: string; group?: boolean };
export type Story = {
  slug: string;
  title: string;
  topic: string;
  summary: string;
  coverMood: MoodKey;
  draft?: boolean;
  start: string;
  nodes: Record<string, StoryNode>;
  counselorNote: string[];
  chatMessage: string;
  cast?: CastMember[];
};

// --- truyện làm ở Xưởng: mỗi khung tự chọn sau nó đi đâu ---
// go = "next": đi tiếp sang khung `next` · "choice": hỏi `prompt`, mỗi lựa chọn sang 1 khung · "end": hết truyện
export type FrameChoice = { label: string; to: string };
export type Frame = {
  id: string;
  panel: Panel;
  go: "next" | "choice" | "end";
  next?: string;
  prompt?: string;
  choices?: FrameChoice[];
  // chỗ đặt khung trên sơ đồ trong xưởng (px), chưa kéo thì xưởng tự xếp
  x?: number;
  y?: number;
};
export type StudioStory = {
  v: 2;
  title: string;
  topic: string;
  summary: string;
  coverMood: MoodKey;
  start: string;
  frames: Frame[];
  cast: CastMember[];
  counselorNote: string[];
  chatMessage: string;
};

export function toStory(slug: string, s: StudioStory, draft = false): Story {
  const ids = new Set(s.frames.map((f) => f.id));
  const nodes: Record<string, StoryNode> = {};
  for (const f of s.frames) {
    const node: StoryNode = { panels: [f.panel] };
    const choices = (f.choices ?? []).filter((c) => ids.has(c.to)).map((c) => ({ label: c.label, next: c.to }));
    if (f.go === "choice" && choices.length) {
      node.prompt = f.prompt;
      node.choices = choices;
    } else if (f.go === "next" && f.next && ids.has(f.next)) node.next = f.next;
    nodes[f.id] = node;
  }
  return {
    slug,
    title: s.title,
    topic: s.topic,
    summary: s.summary,
    coverMood: s.coverMood,
    draft,
    start: ids.has(s.start) ? s.start : (s.frames[0]?.id ?? ""),
    nodes,
    counselorNote: s.counselorNote.filter((n) => n.trim()),
    chatMessage: s.chatMessage,
    cast: s.cast,
  };
}

// --- khuôn cũ (truyện mẫu + truyện CV làm trước khi có nối khung) ---
// lựa chọn chưa tốt (good = false): đọc vài khung rồi cho chọn lại
// lựa chọn tốt: đọc vài khung riêng rồi sang đoạn kết
export type StoryOption = { label: string; good: boolean; panels: Panel[] };
export type LegacyStudioStory = {
  title: string;
  topic: string;
  summary: string;
  coverMood: MoodKey;
  intro: Panel[];
  prompt: string;
  options: StoryOption[];
  retryPrompt: string;
  ending: Panel[];
  counselorNote: string[];
  chatMessage: string;
};

export function legacyToStory(slug: string, t: LegacyStudioStory, draft = false): Story {
  const good = t.options.map((o, i) => ({ o, i })).filter(({ o }) => o.good);
  const nodes: Record<string, StoryNode> = {
    "mo-dau": {
      panels: t.intro,
      prompt: t.prompt,
      choices: t.options.map((o, i) => ({ label: o.label, next: `lua-chon-${i}` })),
    },
    ket: { panels: t.ending },
  };
  t.options.forEach((o, i) => {
    nodes[`lua-chon-${i}`] = o.good
      ? { panels: o.panels, next: "ket" }
      : { panels: o.panels, prompt: t.retryPrompt, choices: good.map(({ o: g, i: j }) => ({ label: g.label, next: `lua-chon-${j}` })) };
  });
  return {
    slug,
    title: t.title,
    topic: t.topic,
    summary: t.summary,
    coverMood: t.coverMood,
    draft,
    start: "mo-dau",
    nodes,
    counselorNote: t.counselorNote.filter((n) => n.trim()),
    chatMessage: t.chatMessage,
  };
}

// --- truyện mẫu: Nhóm chat im lặng ---

export const SAMPLE_TEMPLATE: LegacyStudioStory = {
  title: "Nhóm chat im lặng",
  topic: "Bị bắt nạt trên mạng",
  summary: "Một tấm ảnh bị chế, một nhóm chat không ai trả lời. Mochi sẽ làm gì khi mọi thứ dồn lên mỗi ngày?",
  coverMood: "buon",
  intro: [
    {
      caption: "Thứ Hai",
      scene: "nen-dien-thoai",
      actors: [{ who: "mochi", mood: "binh-thuong", at: "left" }],
      phone: {
        app: "post",
        title: "Mochi · 2 giờ trước",
        owner: "mochi",
        messages: [
          { from: "mochi", text: "Ngày đầu đi học lại 🌱" },
          { from: "kien", text: "mặt như cái bánh bao 😂😂" },
          { from: "ly", text: "bánh bao nhân gì vậy 🤣" },
        ],
      },
      bubbles: [{ who: "mochi", text: "Chắc tụi nó đùa thôi mà…", kind: "think" }],
    },
    {
      caption: "Thứ Tư",
      scene: "lop-hoc",
      actors: [
        { who: "kien", mood: "vui-ve", at: "left" },
        { who: "ly", mood: "vui-ve", at: "center" },
        { who: "mochi", mood: "buon", at: "right", gray: 0.2 },
      ],
      bubbles: [
        { who: "kien", text: "Ê, bánh bao tới kìa!" },
        { who: "mochi", text: "Sao cả lớp đều biết tấm ảnh đó…", kind: "think" },
      ],
    },
    {
      caption: "Thứ Tư, buổi tối",
      scene: "nen-dien-thoai",
      actors: [{ who: "mochi", mood: "lo-lang", at: "left", gray: 0.35 }],
      phone: {
        app: "chat",
        title: "Lớp 10A2 (35)",
        owner: "mochi",
        messages: [
          { from: "kien", text: "[ảnh chế] 😂" },
          { from: "ly", text: "hahaha" },
          { from: "mochi", text: "Mai có ai đi thư viện chung không?" },
        ],
        status: "Đã xem bởi 32 người",
      },
      bubbles: [{ who: "mochi", text: "Không ai trả lời mình.", kind: "think" }],
    },
    {
      caption: "Thứ Sáu",
      scene: "nha",
      actors: [
        { who: "me", mood: "lo-lang", at: "left" },
        { who: "mochi", mood: "met-moi", at: "right", gray: 0.5 },
      ],
      bubbles: [
        { who: "me", text: "Sao hôm nay con chưa đi học?" },
        { who: "mochi", text: "Con… đau bụng." },
      ],
      note: "Mochi không đau bụng. Mochi chỉ không muốn gặp ai cả.",
    },
    {
      caption: "Chủ nhật, 1 giờ sáng",
      scene: "phong-ngu",
      actors: [{ who: "mochi", mood: "buon", at: "center", gray: 0.7 }],
      bubbles: [{ who: "mochi", text: "Hay là tại mình thật… Chắc mình đáng bị cười.", kind: "think" }],
    },
  ],
  prompt: "Nếu là Mochi, bạn sẽ làm gì?",
  options: [
    {
      label: "Im lặng, tự chịu đựng một mình",
      good: false,
      panels: [
        {
          caption: "Một tuần sau",
          scene: "phong-ngu",
          actors: [{ who: "mochi", mood: "met-moi", at: "center", gray: 0.9 }],
          bubbles: [{ who: "mochi", text: "Cứ chịu vậy thôi. Nói ra cũng chẳng thay đổi gì…", kind: "think" }],
          note: "Im lặng không làm chuyện này biến mất. Cảm xúc nặng nề cứ dồn thêm mỗi ngày.",
        },
      ],
    },
    {
      label: "Nhắn cho Su, bạn thân",
      good: true,
      panels: [
        {
          scene: "nen-dien-thoai",
          actors: [{ who: "mochi", mood: "buon", at: "left", gray: 0.5 }],
          phone: {
            app: "chat",
            title: "Su 🎀",
            owner: "mochi",
            messages: [
              { from: "mochi", text: "Mình mệt lắm. Tụi lớp cứ lấy ảnh mình ra chế." },
              { from: "su", text: "Trời ơi, sao giờ cậu mới kể! Đó không phải lỗi của cậu đâu." },
              { from: "su", text: "Mai mình đi cùng cậu gặp cô tư vấn nha?" },
            ],
          },
          bubbles: [{ who: "mochi", text: "Có người đứng về phía mình…", kind: "think" }],
        },
      ],
    },
    {
      label: "Nhắn Bạn Đồng Hành trên web",
      good: true,
      panels: [
        {
          scene: "nen-dien-thoai",
          actors: [{ who: "mochi", mood: "lo-lang", at: "left", gray: 0.5 }],
          phone: {
            app: "chat",
            title: "Bạn Đồng Hành",
            owner: "mochi",
            messages: [
              { from: "mochi", text: "Mình bị cả lớp chế ảnh. Mình thấy mình tệ lắm." },
              { from: "Bạn Đồng Hành", text: "Nghe chuyện này chắc bạn buồn và mệt lắm. Bị chế giễu không phải lỗi của bạn." },
              { from: "Bạn Đồng Hành", text: "Bạn có muốn đặt lịch gặp cô tư vấn không? Bạn có thể giấu tên." },
            ],
          },
          bubbles: [{ who: "mochi", text: "Giấu tên được à… vậy thì mình dám.", kind: "think" }],
        },
      ],
    },
    { label: "Đến gặp cô tư vấn tâm lý", good: true, panels: [] },
  ],
  retryPrompt: "Mochi vẫn còn những lựa chọn khác. Thử lại nhé:",
  ending: [
    {
      caption: "Phòng tư vấn",
      scene: "phong-tu-van",
      actors: [
        { who: "co", mood: "binh-yen", at: "left" },
        { who: "mochi", mood: "buon", at: "right", gray: 0.35 },
      ],
      bubbles: [
        { who: "co", text: "Cảm ơn em đã kể với cô. Chuyện em gặp là bắt nạt qua mạng, và đó không phải lỗi của em." },
      ],
    },
    {
      scene: "phong-tu-van",
      actors: [
        { who: "co", mood: "vui-ve", at: "left" },
        { who: "mochi", mood: "binh-thuong", at: "right", gray: 0.15 },
      ],
      bubbles: [
        {
          who: "co",
          text: "Mình làm 3 việc nhé: chụp màn hình giữ làm bằng chứng, chặn và báo cáo những bình luận đó, rồi cô sẽ cùng nhà trường nói chuyện với các bạn.",
        },
      ],
    },
    {
      caption: "Hai tuần sau",
      scene: "san-truong",
      actors: [
        { who: "su", mood: "vui-ve", at: "left" },
        { who: "mochi", mood: "hao-huc", at: "right" },
      ],
      bubbles: [
        { who: "su", text: "Đi căng tin không?" },
        { who: "mochi", text: "Đi! Hôm nay mình bao 😄" },
      ],
      note: "Mochi đã không phải đi qua chuyện này một mình.",
    },
  ],
  counselorNote: [
    "Bắt nạt qua mạng (chế ảnh, nói xấu, cô lập trong nhóm chat) có thể khiến người bị bắt nạt buồn, lo âu và sợ đến lớp.",
    "Người bị bắt nạt hay tự trách mình. Hãy nhớ: lỗi là ở người bắt nạt, không phải ở bạn.",
    "Lưu bằng chứng, chặn và báo cáo, rồi kể với một người lớn bạn tin tưởng là những bước đầu tiên.",
  ],
  chatMessage: "Mình vừa đọc truyện của Mochi. Mình cũng đang bị trêu chọc trên mạng, mình nên làm gì?",
};

export const SAMPLE_SLUG = "nhom-chat-im-lang";

export const STORIES: Story[] = [legacyToStory(SAMPLE_SLUG, SAMPLE_TEMPLATE, true)];

// chủ đề định làm tiếp (theo nhóm vấn đề trong phiếu khảo sát)
export const UPCOMING_TOPICS = ["Áp lực điểm số", "Thức khuya lướt mạng", "Bị trêu ngoại hình", "Bố mẹ cãi nhau", "Lạc lõng trong lớp"];

export function getStory(slug: string): Story | undefined {
  return STORIES.find((s) => s.slug === slug);
}
