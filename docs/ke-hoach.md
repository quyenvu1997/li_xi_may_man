# Kế hoạch: Web bốc thăm lì xì

Nguồn yêu cầu: `Tai-lieu-nghiep-vu-boc-tham-li-xi_v2.md`, `Cong_nghe.md`.

## Kiến trúc

- Next.js (App Router) chạy trên Vercel. Giao diện và API chung một dự án.
- Firestore chỉ được truy cập từ máy chủ qua `firebase-admin`; `firestore.rules` chặn mọi truy cập từ trình duyệt.
- Zalo Bot gửi sự kiện tới `/api/zalo/webhook` (Vercel không chạy được tiến trình nghe liên tục).

## Dữ liệu

| Collection | Nội dung |
| --- | --- |
| `hosts/{số ĐT}` | Chủ trì, Zalo đã liên kết |
| `phones/{số ĐT}` | Số lần nhập sai, khóa, hạn mức gửi mã |
| `logins`, `links`, `zaloUsers` | Phiên đăng nhập, mã liên kết, chống spam bot |
| `campaigns/{mã link}` | Cuộc bốc thăm |
| `campaigns/*/bags/{id ngẫu nhiên}` | Mỗi bao một document: `value`, `taken` |
| `campaigns/*/draws/{băm mã trình duyệt}` | Lượt bốc; ID theo trình duyệt nên không thể có lượt thứ hai |

## Cách bốc (QT-01, QT-02)

1. Lấy vài bao còn trống từ một vị trí ngẫu nhiên. ID bao ngẫu nhiên và độc lập với mệnh giá, nên mọi bao còn lại có cơ hội như nhau.
2. Ghi một batch: tạo lượt bốc (thất bại nếu đã có) và đánh dấu bao (thất bại nếu người khác vừa lấy).
3. Thất bại vì bao thì chọn bao khác; thất bại vì đã bốc thì trả kết quả cũ.

Không có document chung bị mọi người cùng ghi, nên 100 người bốc cùng lúc không phải xếp hàng.

## Các bước

1. Lõi máy chủ: cấu hình, Firestore, phiên, đăng nhập, bot, bốc thăm.
2. API.
3. Giao diện chủ trì và người tham gia.
4. Kiểm thử 15 kịch bản nghiệm thu với Firestore emulator và Zalo giả lập; chụp màn hình trên khổ điện thoại và máy tính.
