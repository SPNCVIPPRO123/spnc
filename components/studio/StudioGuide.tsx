import { Lightbulb } from "lucide-react";

// hướng dẫn cho người mới dùng Xưởng truyện Mochi
// trang danh sách: mở sẵn khi chưa có truyện nào · trang sửa truyện: gập lại, bấm mới mở

const STEPS: { title: string; text: string }[] = [
  {
    title: "Bắt đầu",
    text: "Bấm “Tạo truyện mới” (có sẵn 3 khung đã nối để sửa), hoặc “Sửa từ truyện mẫu” để có sẵn truyện “Nhóm chat im lặng”.",
  },
  {
    title: "Thẻ 1 · Thông tin truyện",
    text: "Điền Tên truyện, Chủ đề, Giới thiệu ngắn và chọn nét mặt Mochi trên bìa. Bên phải hiện luôn thẻ truyện học sinh sẽ thấy.",
  },
  {
    title: "Thẻ 2 · Sơ đồ truyện",
    text: "Trên cùng là sơ đồ các khung. Mũi tên cho biết đọc xong khung này thì sang khung nào. Bấm vào một khung để sửa khung đó, nắm khung kéo đi để sắp xếp cho dễ nhìn (nút “Tự xếp lại” để xưởng xếp giúp).",
  },
  {
    title: "Vẽ khung",
    text: "Cột trái có 3 thẻ: Nền (phông nền theo nhóm: trường, nhà, bên ngoài), Nhân vật, Lời thoại. Bấm hoặc kéo vào khung. Bấm vào nhân vật hay bong bóng trong khung để đổi nét mặt, người nói, lời thoại ở cột phải.",
  },
  {
    title: "Nhân vật riêng",
    text: "Ở thẻ Nhân vật có sẵn “Nhóm Mochi” cho cảnh đông người. Bấm “Tạo nhân vật” để làm nhân vật mới cho truyện: đặt tên, chọn màu, phụ kiện, một bạn hay cả một nhóm.",
  },
  {
    title: "Nối khung",
    text: "Cách nhanh: trên sơ đồ, kéo chấm tròn ở mép phải khung (số tròn = lựa chọn mấy, dấu + = thêm mũi tên) thả vào khung khác; thả ra chỗ trống thì có luôn khung mới. Bấm vào mũi tên để bỏ. Hoặc dùng ô “Sau khung này” dưới khung tranh: “Đọc tiếp khung khác”, “Chọn 1 lựa chọn” (ghi câu hỏi và chữ cho từng lựa chọn), hay “Hết truyện”. Ví dụ: lựa chọn 1 sang khung 2, lựa chọn 2 sang khung 3.",
  },
  {
    title: "Cho chọn lại",
    text: "Lựa chọn chưa tốt thì ở khung cuối của nhánh đó, chọn “Đọc tiếp khung khác” quay về khung có câu hỏi. Sơ đồ sẽ vẽ mũi tên cam đứt quay lại.",
  },
  {
    title: "Thẻ 3 · Góc chuyên viên",
    text: "Ghi 2–3 ý ngắn hiện ở cuối truyện, và câu học sinh sẽ gửi khi bấm “Kể với Bạn Đồng Hành”. Bên phải có danh sách những chỗ còn thiếu trước khi đăng.",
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
        <Lightbulb size={18} aria-hidden="true" /> Hướng dẫn cho người mới: làm một truyện Mochi trong {STEPS.length} bước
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
