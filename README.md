# Bạn Đồng Hành

Web tâm lý học đường của nhóm. Next.js, chạy trên Vercel, DB là Neon (Postgres).

## Chạy thử

```
npm install
cp .env.example .env.local
npm run dev
```

Mở http://localhost:3000

## Biến môi trường (Vercel → Settings → Environment Variables)

- `DATABASE_URL`: Neon, lưu phiếu, tài khoản, lịch hẹn, nhật ký, truyện
- `STAFF_PASSWORD`: mật khẩu chung của chuyên viên (ít nhất 10 ký tự)
- `GEMINI_API_KEY`: chatbot
- `CLOUDFLARE_TURN_KEY_ID`, `CLOUDFLARE_TURN_API_TOKEN`: không bắt buộc, cho gọi video qua mạng trường
- `ANTHROPIC_API_KEY`: không bắt buộc, có thì chatbot dùng Claude thay Gemini
- `SHEET_WEBHOOK_URL`, `SHEET_WEBHOOK_SECRET`, `SHEET_LINK`: không bắt buộc, lưu phiếu khảo sát và lịch hẹn sang Excel online (Google Sheets). Dễ hơn là dán link + mã ở mục "Nối Excel online" trên trang chuyên viên (xem `google-sheets/HUONG-DAN.md`)

Thêm/sửa biến xong nhớ Redeploy.

## Mấy chỗ hay sửa

- `lib/siteConfig.ts`: tên trường, số điện thoại, liên hệ
- `lib/pillars.ts`: câu hỏi, cách chấm và lời khuyên của phiếu 10 trụ cột. Chỉ đổi câu chữ thì chuyên viên sửa luôn trên web ở trang `/chuyen-vien/cau-hoi` (lưu trong database, đè lên câu trong file này)
- `lib/surveyThresholds.ts`: ngưỡng điểm xanh / vàng / đỏ (chờ cô Vân Anh duyệt)
- `lib/surveyQuality.ts`: cách web đánh giá độ tin cậy bài làm cho chuyên viên xem (làm quá nhanh, chọn cùng một đáp án, chọn theo quy luật, cặp câu mâu thuẫn, câu kiểm tra chú ý, câu tự nhận). Ngưỡng và cặp câu để ở đầu file (chờ cô Vân Anh duyệt)
- `lib/legacySurvey.ts`: phiếu cũ 9 phần, chỉ giữ để chuyên viên xem phiếu đã nộp
- `lib/systemPrompt.ts`: cách chatbot trả lời
- `lib/safety.ts`: từ khóa khủng hoảng
- `lib/intake.ts`: mấy câu hỏi nhanh trước buổi hẹn (sau khảo sát và khi bấm đặt lịch), lựa chọn, khi nào dừng hỏi và báo "cần chuyên viên xem ngay"
- `lib/booking.ts`: ngày, khung giờ đặt lịch
- Truyện Mochi: chuyên viên tự làm ở `/chuyen-vien/truyen`

Nhớ không đưa key hay mật khẩu lên GitHub.
