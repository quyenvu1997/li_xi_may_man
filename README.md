# Lì Xì May Mắn

Web bốc thăm lì xì: Next.js chạy trên Vercel, dữ liệu ở Firestore, mã đăng nhập gửi qua Zalo Bot.
Nghiệp vụ: `Tai-lieu-nghiep-vu-boc-tham-li-xi_v2.md`. Thiết kế: `docs/ke-hoach.md`.

## Chạy thử trên máy

Cần Node.js 20.9 trở lên và Java 21 trở lên. Không cần tài khoản Firebase hay Zalo.

```
npm install
npm run dev:local
```

Mở http://localhost:3000. Khi chưa có `ZALO_BOT_TOKEN`, trang đăng nhập hiện khung giả lập Zalo để lấy mã. Khung này không có trên bản đã đưa lên mạng. Dữ liệu thử nằm trong thư mục `.emulator`.

Kiểm thử các kịch bản nghiệm thu: `npm test`.

## Đưa lên mạng

1. **Firebase.** Tạo dự án, bật Firestore ở vùng `asia-southeast1`, chế độ production. Vào Project settings, Service accounts, tạo khóa mới và tải file JSON về. Dán nội dung `firestore.rules` vào tab Rules rồi Publish.
2. **Zalo Bot.** Trong Zalo, tìm OA “Zalo Bot Manager”, mở Zalo Bot Creator và tạo bot. Tên bot phải bắt đầu bằng “Bot”. Token được gửi vào Zalo của bạn.
3. **Vercel.** Import dự án, khai báo mọi biến trong `.env.example`. `FIREBASE_SERVICE_ACCOUNT` là toàn bộ nội dung file JSON. Deploy.
4. **Nối bot với web.** Chép các biến trên vào `.env.local`, rồi chạy `npm run zalo:webhook`. Kết quả phải có `"ok": true`.
5. **Thử thật.** Đăng nhập bằng số của bạn; sau vài ngày và sau 22h, thử lại để xem bot có tự gửi được mã không. Nếu không, nhắn “MA” cho bot vẫn lấy được mã.

Không đưa file JSON khóa hoặc `.env.local` lên Git.

## Giới hạn có thể đổi

Các con số (500 bao, 20 mệnh giá, 5 mã mỗi ngày, 90 ngày lưu trữ...) đổi bằng biến môi trường, xem `.env.example`.
