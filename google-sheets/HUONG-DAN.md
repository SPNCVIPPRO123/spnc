# Chép phiếu khảo sát sang Google Sheets

Mỗi khi học sinh gửi phiếu, web tự chép một dòng sang Google Sheets:

- Trang **Ẩn danh**: phiếu không để lại liên lạc (không có biệt danh, không có cách liên lạc).
- Trang **Liên lạc**: phiếu có để lại liên lạc. Học sinh xóa liên lạc thì dòng tự chuyển về trang Ẩn danh.
- Trang **Câu hỏi**: mã câu (A1, B9, AT1…) và nội dung câu hỏi, để tra khi đọc câu trả lời.

Bản chính vẫn nằm trong database Neon, Google Sheets chỉ là bản chép để nhóm và cô xem cho tiện.

Làm 1 lần, mất khoảng 10 phút.

## 1. Tạo Google Sheet

1. Đăng nhập Google bằng tài khoản của nhóm hoặc của cô, mở https://sheets.new
2. Đặt tên, ví dụ "Bạn Đồng Hành – phiếu khảo sát".
3. **Không** bật "Bất kỳ ai có đường liên kết". Chỉ chia sẻ đích danh cho chuyên viên và cô hướng dẫn.

## 2. Dán đoạn code

1. Trong Google Sheet, chọn **Tiện ích mở rộng → Apps Script** (Extensions → Apps Script).
2. Xóa hết code mẫu, dán toàn bộ nội dung file `Code.gs` (cùng thư mục với file này).
3. Sửa dòng `const SECRET = "DOI-THANH-MA-BI-MAT-CUA-NHOM";`: thay bằng một chuỗi dài, khó đoán, ít nhất 20 ký tự, chỉ dùng chữ không dấu và số. Ghi lại chuỗi này để dán vào Vercel ở bước 4.
4. Bấm biểu tượng lưu (hoặc Ctrl + S).

## 3. Triển khai thành Web app

1. Bấm **Triển khai → Tùy chọn triển khai mới** (Deploy → New deployment). Máy để tiếng Anh thì tên nút ghi trong ngoặc.
2. Bấm bánh răng cạnh "Chọn loại" (Select type), chọn **Ứng dụng web** (Web app).
3. Chọn:
   - Thực thi với tư cách (Execute as): **Tôi** (Me)
   - Người có quyền truy cập (Who has access): **Bất kỳ ai** (Anyone)
4. Bấm **Triển khai** (Deploy), rồi **Cấp quyền truy cập** (Authorize access) và chọn tài khoản Google.
5. Nếu Google báo "ứng dụng chưa được xác minh": bấm **Nâng cao → Đi tới … (không an toàn) → Cho phép** (Advanced → Go to … (unsafe) → Allow). Đây là code của nhóm mình nên không sao.
6. Copy **URL ứng dụng web** (Web app URL) (kết thúc bằng `/exec`).
7. Thử: mở URL đó trên trình duyệt, thấy dòng "Bạn Đồng Hành: Apps Script đang chạy." là được.

"Bất kỳ ai" chỉ có nghĩa là web gửi tới được mà không cần đăng nhập Google. Không có mã bí mật thì đoạn code từ chối, và link này cũng không cho ai đọc dữ liệu. Dù vậy vẫn nên giữ kín link và mã bí mật.

## 4. Thêm biến trên Vercel

Vào Vercel → project → **Settings → Environment Variables**, thêm:

| Tên biến | Giá trị |
| --- | --- |
| `SHEET_WEBHOOK_URL` | URL `/exec` ở bước 3 |
| `SHEET_WEBHOOK_SECRET` | chuỗi bí mật ở bước 2, y chang |
| `SHEET_LINK` | (không bắt buộc) link Google Sheet, để trang chuyên viên có nút "Mở Google Sheets" |

Thêm xong vào tab **Deployments**, bấm **Redeploy** bản mới nhất.

## 5. Chép các phiếu đã có

Vào trang chuyên viên `/chuyen-vien`, bấm **Chép lại toàn bộ**. Web ghi lại cả 2 trang Ẩn danh, Liên lạc và trang Câu hỏi. Từ giờ phiếu mới tự vào, không cần bấm nữa.

Bấm lại nút này khi:
- thấy Sheet thiếu phiếu (lúc Google lỗi thì phiếu vẫn lưu trong database, chỉ là chưa chép sang),
- vừa sửa câu hỏi hoặc thêm cột trên web.

## Đọc bảng thế nào

- Các cột đầu giống file Excel: mức độ, điểm từng chủ đề, cảnh báo, trạng thái, mã phiếu.
- Từ cột `A1` trở đi là câu trả lời từng câu. Thang tần suất ghi số 1–5 (1 Không bao giờ … 5 Luôn luôn), phần giới tính ghi Đúng / Sai / Em chưa chắc, phần an toàn ghi Có / Không. Ô trống là học sinh không làm chủ đề đó. Tra nội dung câu ở trang Câu hỏi.
- Màu nền: đỏ nhạt là khẩn cấp, cam là có nguy cơ, vàng là cần liên hệ sớm.
- Phiếu mới nằm trên cùng. Riêng lúc bấm "Chép lại toàn bộ" thì phiếu khẩn cấp và có nguy cơ được xếp lên đầu.

## Lưu ý

- Sheet chỉ là bản chép: sửa tay trong 3 trang Ẩn danh, Liên lạc, Câu hỏi sẽ bị ghi đè khi bấm "Chép lại toàn bộ". Muốn ghi chú hay làm biểu đồ thì tạo trang tính riêng.
- Trang Liên lạc có thông tin nhận ra học sinh, kèm dấu hiệu nguy cơ. Chỉ chuyên viên và cô xem, không tải về máy dùng chung, không gửi vào nhóm chat.
- Chuyên viên xóa phiếu trên web thì dòng đó cũng bị xóa trong Sheet.
- Sau này sửa code Apps Script: chọn **Triển khai → Quản lý các bản triển khai** (Manage deployments), bấm cây bút, ở mục "Phiên bản" chọn **Phiên bản mới** (New version), rồi Triển khai. Làm vậy thì URL giữ nguyên, không phải sửa trên Vercel.
- Muốn tắt: xóa biến `SHEET_WEBHOOK_URL` trên Vercel rồi Redeploy.
