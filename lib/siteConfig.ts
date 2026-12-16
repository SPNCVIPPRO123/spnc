// thông tin của trường, chatbot cũng đọc mấy cái này để trả lời
export const siteConfig = {
  siteName: "Bạn Đồng Hành",
  schoolName: "Trường THCS – THPT ABC",
  botName: "Bạn Đồng Hành",

  // địa chỉ phòng tham vấn (hiện cho HS), chưa có thì để "" -> chỗ nào có địa chỉ sẽ tự ẩn
  counselingRoom: "" as string,

  // cách liên lạc CV, hiện ở khung mời sau khi làm khảo sát, ô nào để trống thì ko hiện
  // đang dùng thông tin giả (demo: true thì hiện thêm dòng "thông tin minh họa")
  // dùng thật thì điền số/email/Zalo thật rồi đặt demo: false
  contact: {
    phone: "0900 000 000" as string,
    email: "tuvan.hocduong@example.com" as string,
    zalo: "0900 000 000" as string,
    demo: true as boolean,
  },

  // link tới các trang khác, làm xong trang nào thì đổi link ở đây
  surveyPath: "/khao-sat",
  counselingPath: "/tham-van",

  // số khẩn cấp (miễn phí, 24/7)
  hotlines: [
    { number: "111", label: "Tổng đài quốc gia bảo vệ trẻ em, gọi miễn phí cả ngày lẫn đêm" },
    { number: "115", label: "Cấp cứu y tế" },
    { number: "113", label: "Công an" },
  ],
} as const;

// chỗ nào cần nhắc tới phòng mà chưa có địa chỉ thì ghi chung chung
export const roomLabel = siteConfig.counselingRoom || "phòng tư vấn của trường";
