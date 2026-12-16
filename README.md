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
- `GEMINI_API_KEY`: chatbot + Đọc nhanh tin tức
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: đăng nhập Gmail
  (redirect URI: `https://tamlyhocduong.vercel.app/api/dang-nhap-google/callback`)
- `CLOUDFLARE_TURN_KEY_ID`, `CLOUDFLARE_TURN_API_TOKEN`: không bắt buộc, cho gọi video qua mạng trường
- `ANTHROPIC_API_KEY`: không bắt buộc, có thì chatbot dùng Claude thay Gemini

Thêm/sửa biến xong nhớ Redeploy.

## Mấy chỗ hay sửa

- `lib/siteConfig.ts`: tên trường, số điện thoại, liên hệ
- `lib/survey.ts`: câu hỏi khảo sát
- `lib/systemPrompt.ts`: cách chatbot trả lời
- `lib/safety.ts`: từ khóa khủng hoảng
- `lib/booking.ts`: ngày, khung giờ đặt lịch
- Truyện Mochi: chuyên viên tự làm ở `/chuyen-vien/truyen`
- Đọc nhanh tin tức: chuyên viên duyệt ở `/chuyen-vien/doc-nhanh`

Lưu ý: không gửi dữ liệu của học sinh qua Gemini ngoài chatbot. Không đưa key hay mật khẩu lên GitHub.
