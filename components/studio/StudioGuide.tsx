import { Lightbulb } from "lucide-react";

// hướng dẫn cho người mới dùng Xưởng truyện Mochi
// trang danh sách: mở sẵn khi chưa có truyện nào · trang sửa truyện: gập lại, bấm mới mở

const STEPS: { title: string; text: string }[] = [
  {
    title: "Bắt đầu",
    text: "Bấm “Tạo truyện mới” để làm từ đầu, hoặc “Sửa từ truyện mẫu” để có sẵn truyện “Nhóm chat im lặng” rồi sửa lại cho nhanh.",
  },
  {
    title: "Đặt tên",
    text: "Ở cột bên trái, điền Tên truyện, Chủ đề và Giới thiệu ngắn. Mấy dòng này hiện ở trang Truyện Mochi cho học sinh chọn đọc.",
  },
  {
    title: "Hiểu khung truyện",
    text: "Truyện nào cũng có 3 phần: Mở đầu → Ngã rẽ (học sinh chọn Mochi sẽ làm gì) → Kết. Bấm vào từng phần ở cột trái để làm khung cho phần đó.",
  },
  {
    title: "Làm một khung",
    text: "Bấm “Thêm khung”. Chọn một phông nền, kéo nhân vật vào khung (hoặc bấm vào nhân vật), rồi kéo bong bóng “Lời nói” hay “Suy nghĩ…” vào và gõ lời thoại.",
  },
  {
    title: "Sửa chi tiết",
    text: "Bấm vào nhân vật hay bong bóng trong khung để chọn, rồi đổi nét mặt, độ xám, cỡ, người nói ở cột bên phải. Kéo để đổi chỗ. Bấm ra chỗ trống của khung để sửa nhãn thời gian, lời dẫn hoặc bật màn hình điện thoại.",
  },
  {
    title: "Làm ngã rẽ",
    text: "Ghi câu hỏi cho người đọc và chữ trên từng nút lựa chọn. Mỗi lựa chọn chọn là “Lựa chọn tốt → đi tới Kết” hoặc “Chưa tốt → mời chọn lại”. Bấm chữ “0 khung” (số khung) cạnh lựa chọn để kể thêm chuyện gì xảy ra sau khi chọn.",
  },
  {
    title: "Góc chuyên viên",
    text: "Ghi 2–3 ý ngắn hiện ở cuối truyện, và câu học sinh sẽ gửi khi bấm “Kể với Bạn Đồng Hành”.",
  },
  {
    title: "Xem thử, lưu, đăng",
    text: "“Xem thử” để đọc như học sinh. “Lưu” giữ bản nháp, học sinh chưa thấy. “Đăng cho học sinh” thì truyện hiện ở trang Truyện Mochi. Muốn cất đi thì bấm “Gỡ đăng”.",
  },
];

export default function StudioGuide({ open = false }: { open?: boolean }) {
  return (
    <details className="studio-guide" open={open}>
      <summary>
        <Lightbulb size={18} aria-hidden="true" /> Hướng dẫn cho người mới: làm một truyện Mochi trong 8 bước
      </summary>
      <ol>
        {STEPS.map((s) => (
          <li key={s.title}>
            <strong>{s.title}.</strong> {s.text}
          </li>
        ))}
      </ol>
      <p className="survey-muted small">
        Mẹo: mỗi khung chỉ nên có 1–2 nhân vật và 1–2 bong bóng ngắn, học sinh đọc trên điện thoại sẽ dễ hơn. Thay đổi chưa
        lưu sẽ hiện chữ “Chưa lưu” ở thanh trên cùng.
      </p>
    </details>
  );
}
