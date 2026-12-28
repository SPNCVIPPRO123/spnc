# Lưu phiếu khảo sát vào Excel online (Google Sheets)

Web lưu phiếu sang Google Sheets, chia trang giống file Excel tải về:

- Trang **Ẩn danh**: phiếu không để lại liên lạc (không có biệt danh, không có cách liên lạc).
- Trang **Liên lạc**: phiếu có để lại liên lạc. Học sinh xóa liên lạc thì dòng tự chuyển về trang Ẩn danh.
- **10 trang chủ đề** (A. Nhận thức bản thân … K. Các mối quan hệ): mỗi câu hỏi một cột, rồi điểm, mức và điểm từng mặt. Trang nào chỉ có những phiếu đã làm chủ đề đó.
- Trang **An toàn**: câu AT1–AT5, câu B9 và câu nào báo nguy cơ.
- Trang **Câu hỏi**: mã câu (A1, B9, AT1…), nội dung câu, cách trả lời.
- Trang **Lịch hẹn**: mỗi lịch hẹn tư vấn một dòng (ngày, giờ, hình thức, trạng thái, biệt danh, cách liên lạc, lời nhắn của học sinh và chuyên viên, phần hỏi trước buổi hẹn). Chờ xác nhận tô vàng, đã xác nhận tô xanh. Lịch mới đặt nằm trên cùng.
- Trang **Hỏi trước buổi hẹn**: mỗi lần học sinh trả lời mấy câu hỏi nhanh trước khi đặt lịch (sau khi làm khảo sát, hoặc khi bấm nút đặt lịch) một dòng: vấn đề chính, mức ảnh hưởng, mức an toàn, mong muốn, có cần chuyên viên xem ngay không. Cần xem ngay tô đỏ, chuyên viên bấm "Đã xem" trên web thì chuyển cam.
- Trang **Tài khoản**: mỗi tài khoản học sinh một dòng, chỉ có **biệt danh** (không có tên đăng nhập, không có mật khẩu): ngày tạo, số phiếu khảo sát và mức của phiếu gần nhất, cách liên lạc để lại gần nhất, số lịch hẹn và lịch sắp tới, lần hỏi trước buổi hẹn gần nhất.

Phiếu mới gửi thì tự lưu sang. Lịch hẹn cũng vậy: học sinh đặt hay hủy, chuyên viên xác nhận, nhắn, hủy hay bấm đã tư vấn là trang Lịch hẹn tự cập nhật. Ở trang chuyên viên có nút **Lưu vào Excel online** để ghi lại toàn bộ phiếu.

Bản chính vẫn nằm trong database Neon, Google Sheets chỉ là bản chép để nhóm và cô xem cho tiện.

**Đã cài bản cũ rồi (bản chỉ có trang Ẩn danh, Liên lạc)?** Xem mục "Cập nhật lên bản chia theo chủ đề" ở cuối file, không cần làm lại từ đầu.

Cài lần đầu: làm 1 lần, mất khoảng 10 phút.

## 1. Tạo Google Sheet

1. Đăng nhập Google bằng tài khoản của nhóm hoặc của cô, mở https://sheets.new
2. Đặt tên, ví dụ "Bạn Đồng Hành – phiếu khảo sát".
3. **Không** bật "Bất kỳ ai có đường liên kết". Chỉ chia sẻ đích danh cho chuyên viên và cô hướng dẫn.

## 2. Dán đoạn code

1. Trong Google Sheet, chọn **Tiện ích mở rộng → Apps Script** (Extensions → Apps Script).
2. Xóa hết code mẫu, dán toàn bộ nội dung file `Code.gs` (cùng thư mục với file này).
3. Sửa dòng `const SECRET = "DOI-THANH-MA-BI-MAT-CUA-NHOM";`: thay bằng một chuỗi dài, khó đoán, ít nhất 20 ký tự, chỉ dùng chữ không dấu và số. Ghi lại chuỗi này để dán vào trang chuyên viên ở bước 4.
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
7. Thử: mở URL đó trên trình duyệt, thấy dòng "Bạn Đồng Hành: Apps Script đang chạy (bản 2)." là được.

"Bất kỳ ai" chỉ có nghĩa là web gửi tới được mà không cần đăng nhập Google. Không có mã bí mật thì đoạn code từ chối, và link này cũng không cho ai đọc dữ liệu. Dù vậy vẫn nên giữ kín link và mã bí mật.

## 4. Nối web với Sheet

Cách dễ nhất, làm ngay trên web:

1. Đăng nhập trang chuyên viên `/chuyen-vien`.
2. Mở mục **Nối Excel online** (dưới nút "Lưu vào Excel online").
3. Dán **URL ứng dụng web** (bước 3, kết thúc bằng `/exec`) vào ô đầu, **mã bí mật** (bước 2) vào ô thứ hai. Ô cuối dán link Google Sheet nếu muốn có nút "Mở Excel online".
4. Bấm **Lưu và kiểm tra kết nối**. Thấy "Đã nối được với Excel online" là xong. Không thì web báo lỗi gì và cách sửa.

Mã bí mật được cất trong database của web, không hiện lại trên trang, không nằm trên GitHub. Không gửi mã này qua nhóm chat.

Cách khác (không bắt buộc): đặt biến trên Vercel (Settings → Environment Variables, tick All Environments, rồi Redeploy). Có biến trên Vercel thì web dùng biến đó thay cho mục trên trang chuyên viên.

| Tên biến | Giá trị |
| --- | --- |
| `SHEET_WEBHOOK_URL` | URL `/exec` ở bước 3 |
| `SHEET_WEBHOOK_SECRET` | chuỗi bí mật ở bước 2, y chang |
| `SHEET_LINK` | (không bắt buộc) link Google Sheet |

Kiểm tra nhanh lúc nào cũng được: mở `/api/kiem-tra-sheet` trên web, thấy `"noiDuoc":true` là đã nối.

## 5. Lưu các phiếu đã có

Vào trang chuyên viên `/chuyen-vien`, bấm **Lưu vào Excel online** (cạnh nút Xuất Excel). Web ghi lại tất cả phiếu vào các trang ở trên, phiếu khẩn cấp và có nguy cơ lên đầu. Nhiều phiếu thì đợi chừng nửa phút. Từ giờ phiếu mới tự vào, không cần bấm nữa.

Nút này luôn lưu **tất cả** phiếu, không theo bộ lọc đang chọn ở trang chuyên viên.

Bấm lại khi:
- thấy Sheet thiếu phiếu (lúc Google lỗi thì phiếu vẫn lưu trong database, chỉ là chưa chép sang),
- vừa sửa câu hỏi trên web (web cũng tự phát hiện và ghi lại toàn bộ ở phiếu kế tiếp).

Bấm xong, trang chuyên viên hiện một dòng báo: lưu được bao nhiêu phiếu, hoặc lỗi gì và cách sửa.

## Đọc bảng thế nào

- Trang Ẩn danh, Liên lạc: giống sheet Tổng hợp của file Excel (mức độ, điểm từng chủ đề, cảnh báo, trạng thái, mã phiếu).
- Trang chủ đề: cột đầu là **Mã phiếu**. Muốn biết phiếu đó có để lại liên lạc không thì tìm mã phiếu ở trang Liên lạc (Ctrl + F).
- Thang tần suất ghi số 1–5 (1 Không bao giờ … 5 Luôn luôn), phần giới tính ghi Đúng / Sai / Em chưa chắc, phần an toàn ghi Có / Không. Ô trống là câu học sinh không được hỏi (ví dụ G11–G15 với THCS). Tra nội dung câu ở trang Câu hỏi.
- Màu nền: đỏ nhạt là khẩn cấp, cam là có nguy cơ, vàng là cần liên hệ sớm, xanh là bình thường.
- Phiếu mới gửi nằm trên cùng. Riêng lúc bấm "Lưu vào Excel online" thì phiếu khẩn cấp và có nguy cơ được xếp lên đầu.

## Không thấy phiếu trong Sheet?

Vào trang chuyên viên `/chuyen-vien`, ngay dưới nút "Lưu vào Excel online" có một ô báo lần lưu gần nhất: thành công, hay lỗi gì và sửa ở đâu. Lỗi lúc web tự lưu phiếu mới cũng hiện ở đây. Hay gặp nhất:

| Trang chuyên viên báo | Sửa thế nào |
| --- | --- |
| chưa nối với web | Làm bước 4: dán link và mã bí mật ở mục "Nối Excel online" |
| đang chạy code cũ | Làm mục "Cập nhật lên bản chia theo chủ đề" ở dưới, nhớ bước tạo **Phiên bản mới** |
| mã bí mật không khớp | Dòng `const SECRET` trong Apps Script phải giống y chang mã đã dán ở mục "Nối Excel online" |
| Google bắt đăng nhập | Bản triển khai phải để Người có quyền truy cập: **Bất kỳ ai** (Anyone) |
| link chưa đúng | Phải là link Ứng dụng web kết thúc bằng `/exec`, không phải link Google Sheet |
| chưa chạy code đã dán | Dán code xong phải tạo **Phiên bản mới** trong Quản lý các bản triển khai |

Sửa xong bấm "Lưu vào Excel online" để thử lại. Phiếu luôn nằm an toàn trong database, lưu lại lúc nào cũng đủ.

## Lưu ý

- Sheet chỉ là bản chép: sửa tay trong các trang web tạo ra sẽ bị ghi đè khi bấm "Lưu vào Excel online". Muốn ghi chú hay làm biểu đồ thì tạo trang tính riêng (đặt tên khác) rồi lấy số từ các trang kia.
- Trang Liên lạc, Lịch hẹn, Hỏi trước buổi hẹn và Tài khoản có thông tin nhận ra học sinh (cách liên lạc, điều học sinh chia sẻ). Chỉ chuyên viên và cô xem, không tải về máy dùng chung, không gửi vào nhóm chat.
- Trang Lịch hẹn không cần cập nhật code Apps Script: bản 2 tự tạo trang khi có lịch hẹn đầu tiên. Bấm "Lưu vào Excel online" một lần để chép các lịch hẹn đã có từ trước.
- Học sinh xóa tài khoản thì lịch hẹn, các lần hỏi trước buổi hẹn và dòng ở trang Tài khoản của em đó cũng bị xóa khỏi Sheet.
- Trang Tài khoản và Hỏi trước buổi hẹn cũng không cần cập nhật code Apps Script: web tự tạo trang. Bấm "Lưu vào Excel online" một lần để chép các tài khoản đã có từ trước.
- Chuyên viên xóa phiếu trên web thì phiếu đó cũng bị xóa khỏi mọi trang trong Sheet.
- Muốn tắt: bấm **Ngắt kết nối** ở mục "Nối Excel online" (nếu dùng biến Vercel thì xóa biến rồi Redeploy).

## Cập nhật lên bản chia theo chủ đề

Dành cho nhóm đã cài bản cũ. Link giữ nguyên, chỉ thay code:

1. Mở Google Sheet → **Tiện ích mở rộng → Apps Script** (Extensions → Apps Script).
2. Tìm dòng `const SECRET = "...";` và **chép lại chuỗi bí mật** trong ngoặc kép (chuỗi nhóm đã đặt lúc trước).
3. Xóa hết code cũ, dán toàn bộ file `Code.gs` mới.
4. Ở dòng `const SECRET = "DOI-THANH-MA-BI-MAT-CUA-NHOM";`, thay bằng chuỗi bí mật cũ vừa chép. Bấm lưu (Ctrl + S).
5. Chọn **Triển khai → Quản lý các bản triển khai** (Deploy → Manage deployments), bấm cây bút, ở mục "Phiên bản" (Version) chọn **Phiên bản mới** (New version), rồi bấm **Triển khai** (Deploy).
6. Mở lại link `/exec` trên trình duyệt, thấy chữ "(bản 2)" là đúng bản mới.
7. Vào trang chuyên viên, bấm **Lưu vào Excel online**. Các trang cũ được ghi lại theo mẫu mới, 10 trang chủ đề và trang An toàn tự được tạo.

Nếu lỡ bấm "Tùy chọn triển khai mới" (New deployment) thì Google tạo link mới: phải dán link mới vào mục "Nối Excel online" ở trang chuyên viên.
