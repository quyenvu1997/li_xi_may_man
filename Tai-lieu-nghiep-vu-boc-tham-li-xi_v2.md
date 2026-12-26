# Tài liệu nghiệp vụ: Web bốc thăm lì xì

26 thg 12, 2026 · @Quyên Vũ

## Tóm tắt và các quyết định chính

Trang web cho phép một người chủ trì tạo cuộc bốc thăm lì xì, chia sẻ một link hoặc mã QR chung, rồi xem kết quả và đánh dấu đã trao hay chưa trao. Mỗi trình duyệt bốc một lần; kết quả do máy chủ quyết định và lưu lại, nên tải lại trang chỉ thấy kết quả cũ.

Hệ thống chỉ quản lý ai được bao nhiêu và đã trao hay chưa. Việc xác định người nhận và trao thưởng do chủ trì làm bên ngoài hệ thống.

| Chủ đề | Quyết định |
| --- | --- |
| Đăng nhập của chủ trì | Nhập số điện thoại, nhận mã qua Zalo, nhập mã trên màn hình |
| Kênh gửi mã | Zalo Bot gói miễn phí. Lần đầu chủ trì mở bot và nhắn một tin để liên kết |
| Cách tham gia | Một link chung kèm mã QR, nhiều người cùng truy cập |
| Chia sẻ | Chia sẻ link và mã QR qua Zalo, Messenger |
| Chống bốc lại | Chặn bốc lần hai trên cùng trình duyệt. Thiết bị khác vẫn bốc được |
| Màn hình kết quả | Hiện mệnh giá kèm một lời chúc vui vẻ, may mắn |
| Quản lý kết quả | Chủ trì xem trên web và bấm để đổi giữa Chưa trao và Đã trao. Không cần xét duyệt, không gửi kết quả qua Zalo |

## Phạm vi và vai trò

Hệ thống có hai vai trò. Chủ trì đăng nhập bằng số điện thoại và mã gửi qua Zalo; người tham gia không cần tài khoản.

| Quyền | Chủ trì | Người tham gia |
| --- | --- | --- |
| Xác thực | Số điện thoại và mã qua Zalo | Nhập tên |
| Tạo, sửa, đóng cuộc bốc thăm | Có, với cuộc của mình | Không |
| Bốc thăm | Không bốc trong cuộc của mình | Một lần mỗi cuộc trên một trình duyệt |
| Xem kết quả | Tất cả lượt bốc trong cuộc của mình | Chỉ kết quả của mình |
| Đổi trạng thái Chưa trao, Đã trao | Có | Không |

**Ngoài phạm vi phiên bản đầu:** gửi kết quả qua Zalo, thu thập thông tin nhận tiền, chuyển tiền, bán lượt bốc, link mời riêng từng người, ứng dụng di động riêng, nhiều người cùng quản lý một cuộc.

## Luồng nghiệp vụ

### Chủ trì

1. Nhập số điện thoại. Lần đầu thì mở Zalo Bot và nhắn chính số đó; các lần sau bot tự gửi mã.
2. Nhập mã 6 số nhận trong Zalo vào màn hình web để vào trang quản lý.
3. Tạo cuộc bốc thăm: đặt tên, nhập các mệnh giá và số lượng, thêm lời chúc riêng nếu muốn.
4. Xem lại tổng số bao và tổng tiền, rồi bấm mở bốc thăm. Hệ thống sinh link và mã QR.
5. Chia sẻ link hoặc mã QR qua Zalo, Messenger.
6. Theo dõi người bốc và kết quả trên web.
7. Trao lì xì bên ngoài hệ thống, rồi bấm vào trạng thái để đổi từ Chưa trao sang Đã trao.

### Người tham gia

**Luồng của người tham gia**

```mermaid
flowchart TD
    A["Quét QR, mở link"] --> B{"Đã bốc cuộc này?"}
    B -->|rồi| C["Hiện lại kết quả đã bốc"]
    B -->|chưa| D{"Đang mở, còn bao?"}
    D -->|không| E["Báo đã kết thúc"]
    D -->|có| F["Nhập tên"]
    F --> G["Bấm bốc thăm"]
    G --> H["Máy chủ chọn một bao, trừ số lượng và lưu"]
    H -->|bao cuối vừa hết| E
    H --> I["Hiện kết quả và lời chúc"]
    I --> K["Chủ trì thấy trên web"]
```

Hệ thống kiểm tra “đã bốc chưa” trước khi kiểm tra “còn bao không”. Nhờ vậy người đã trúng vẫn xem lại được kết quả sau khi cuộc kết thúc.

## Quy tắc bốc thăm và trạng thái

Mỗi bao còn lại có cơ hội được bốc như nhau, nên mệnh giá còn nhiều bao thì dễ trúng hơn. Ví dụ một cuộc có 20 bao, tổng 1.300.000đ:

| Mệnh giá | Số bao | Tỷ lệ ở lượt đầu | Tỷ lệ sau khi bao 500.000đ đã ra |
| --- | --- | --- | --- |
| 20.000đ | 10 | 50% | 52,6% |
| 50.000đ | 6 | 30% | 31,6% |
| 100.000đ | 3 | 15% | 15,8% |
| 500.000đ | 1 | 5% | 0% |

**Quy tắc**

- **QT-01.** Máy chủ chọn kết quả; hiệu ứng quay trên màn hình chỉ để hiển thị.
- **QT-02.** Chọn bao, trừ số lượng và lưu kết quả là một thao tác không tách rời. Hai người bấm cùng lúc không thể nhận cùng một bao.
- **QT-03.** Kết quả có hiệu lực ngay khi bốc, không qua xét duyệt. Không ai đổi được mệnh giá đã bốc, kể cả chủ trì.
- **QT-04.** Mỗi lượt bốc có trạng thái trao, mặc định là Chưa trao. Chủ trì bấm để đổi sang Đã trao, và bấm lại để đổi về nếu nhầm.
- **QT-05.** Khi đã có người bốc, chủ trì chỉ được thêm bao, không được sửa hay bớt mệnh giá.
- **QT-06.** Cuộc tự kết thúc khi hết bao hoặc đến giờ kết thúc đã đặt.
- **QT-07.** Cuộc đã kết thúc không mở lại được, nhưng vẫn đổi được trạng thái trao. Muốn làm tiếp, chủ trì nhân bản thành cuộc mới có link và mã QR mới.

**Bốn trạng thái của một cuộc bốc thăm**

```mermaid
flowchart LR
    N["Nháp"] -->|chủ trì mở| M["Đang mở"]
    M -->|tạm dừng| P["Tạm dừng"]
    P -->|mở lại| M
    M -->|"hết bao, hết giờ hoặc chủ trì đóng"| K["Đã kết thúc"]
    P -->|"hết giờ hoặc chủ trì đóng"| K
```

Link của cuộc ở trạng thái Nháp chưa hoạt động. Khi Tạm dừng, người mở link thấy thông báo tạm dừng thay vì đã kết thúc.

## Chống bốc lại

Hệ thống chặn một máy quét mã hoặc mở link nhiều lần trên cùng trình duyệt. Thiết bị khác vẫn được bốc.

| Tình huống | Hệ thống xử lý |
| --- | --- |
| Tải lại trang, bấm quay lại, bấm nút nhiều lần | Chặn, hiện kết quả cũ |
| Quét lại mã QR bằng cùng ứng dụng, cùng máy | Chặn, hiện kết quả cũ |
| Nhập tên khác trên cùng trình duyệt | Chặn, hiện kết quả cũ |
| Cùng máy nhưng đổi ứng dụng, ví dụ quét bằng Zalo rồi mở bằng Chrome | Cho bốc, gắn nhãn nghi trùng nếu có dấu hiệu giống nhau |
| Cùng máy nhưng mở ẩn danh hoặc xóa dữ liệu trình duyệt | Cho bốc, gắn nhãn nghi trùng nếu có dấu hiệu giống nhau |
| Thiết bị khác | Cho bốc |

**Cách nhận ra máy đã bốc.** Lần đầu mở link, máy chủ cấp cho trình duyệt một mã nhận diện và gắn lượt bốc vào mã đó. Trang web không đọc được số máy thật, nên hai ứng dụng trên cùng một điện thoại được xem như hai trình duyệt.

**Nhãn nghi trùng.** Lượt bốc được gắn nhãn khi tên gần giống một lượt trước, hoặc vừa cùng mạng vừa cùng loại máy. Nhãn chỉ để chủ trì tham khảo khi trao; kết quả vẫn có hiệu lực, vì cả nhà thường dùng chung một mạng Wi-Fi.

## Yêu cầu chức năng

Các giới hạn bằng số là giá trị đề xuất, nên để trong cấu hình để đổi mà không phải sửa mã. “Bắt buộc” là phần phải có khi ra mắt.

### Chủ trì

| Mã | Chức năng | Mô tả và ràng buộc | Mức |
| --- | --- | --- | --- |
| CT-01 | Nhập số điện thoại | Số di động Việt Nam. Số đã liên kết thì bot gửi mã ngay; số mới thì hiện nút và mã QR mở bot | Bắt buộc |
| CT-02 | Nhập mã | Màn hình hiện ô nhập mã 6 số, thời gian còn lại và nút gửi lại. Lần đầu thì tạo tài khoản. Giữ đăng nhập 30 ngày | Bắt buộc |
| CT-03 | Tạo cuộc | Tên cuộc, lời nhắn mở đầu, giờ kết thúc (tùy chọn) | Bắt buộc |
| CT-04 | Nhập mệnh giá | Mỗi dòng gồm mệnh giá (bội số của 1.000đ) và số lượng từ 1. Không trùng mệnh giá. Tối đa 20 mệnh giá, 500 bao mỗi cuộc. Mỗi dòng hiện tỉ lệ phần trăm số bao trên tổng | Bắt buộc |
| CT-14 | Sửa thông tin | Sửa tên cuộc, tên người lì xì, lời nhắn mở đầu và lời chúc ở trang chi tiết, kể cả khi cuộc đã mở | Bắt buộc |
| CT-05 | Xác nhận trước khi mở | Hiện tổng số bao và tổng tiền | Bắt buộc |
| CT-06 | Chia sẻ link | Nút Zalo, Messenger và nút sao chép. Link có ảnh và tiêu đề xem trước | Bắt buộc |
| CT-07 | Chia sẻ mã QR | Hiện QR toàn màn hình để mọi người quét. Trên điện thoại, gửi ảnh QR sang Zalo, Messenger bằng menu chia sẻ của máy; trên máy tính, tải ảnh về để gửi | Bắt buộc |
| CT-08 | Danh sách cuộc | Tên, trạng thái, số bao đã bốc trên tổng, số lượt chưa trao. Lọc theo trạng thái | Bắt buộc |
| CT-09 | Xem kết quả | Tên, mệnh giá, giờ bốc, mã lượt bốc, nhãn nghi trùng, trạng thái trao. Tự cập nhật khi có lượt mới. Lọc theo Chưa trao, Đã trao | Bắt buộc |
| CT-10 | Đổi trạng thái trao | Bấm vào trạng thái ở từng dòng để đổi giữa Chưa trao và Đã trao | Bắt buộc |
| CT-11 | Điều khiển cuộc | Tạm dừng, mở lại, đóng sớm, thêm bao | Bắt buộc |
| CT-12 | Lời chúc | Chọn câu trong bộ có sẵn và thêm câu của mình, tối đa 120 ký tự mỗi câu. Không chọn câu nào thì dùng cả bộ có sẵn | Nên có |
| CT-13 | Nhân bản, xuất Excel | Tạo cuộc mới từ cuộc cũ; tải danh sách kết quả | Nên có |

### Người tham gia

| Mã | Chức năng | Mô tả và ràng buộc | Mức |
| --- | --- | --- | --- |
| TG-01 | Mở link hoặc quét QR | Thấy tên cuộc, tên chủ trì, lời nhắn mở đầu và các mệnh giá. Không hiện số bao còn lại của từng mệnh giá | Bắt buộc |
| TG-02 | Nhập tên | 2 đến 40 ký tự. Nhắc ghi tên để chủ trì nhận ra | Bắt buộc |
| TG-03 | Bốc thăm | Nút bị khóa ngay sau lần bấm đầu. Mất mạng giữa chừng thì mở lại link vẫn ra đúng kết quả đã lưu | Bắt buộc |
| TG-04 | Xem kết quả | Mệnh giá trúng, lời chúc, hiệu ứng pháo giấy, giờ bốc, mã lượt bốc và trạng thái Chưa trao hoặc Đã trao | Bắt buộc |
| TG-05 | Khi không bốc được | Thông báo riêng cho từng trường hợp ở bảng dưới | Bắt buộc |

### Lời chúc trên màn hình kết quả

Màn hình kết quả hiện tên người bốc, mệnh giá và một lời chúc. Ví dụ: “Chúc mừng Lan! Bạn bốc được 50.000đ. Tay mát thế này, cả năm hái lộc!”

| Nhóm | Khi nào dùng | Lời chúc có sẵn |
| --- | --- | --- |
| Dùng chung | Mọi mệnh giá | Năm mới an khang, cười vang cả xóm! |
| Dùng chung | Mọi mệnh giá | Sức khỏe dẻo dai, niềm vui kéo dài! |
| Dùng chung | Mọi mệnh giá | Cả năm may mắn, muộn phiền né xa! |
| Dùng chung | Mọi mệnh giá | Ăn Tết thật no, cả năm khỏi lo! |
| Dùng chung | Mọi mệnh giá | Tay mát thế này, cả năm hái lộc! |
| Dùng chung | Mọi mệnh giá | Đi đâu cũng gặp người thương, làm gì cũng gặp đường thông! |
| Bao nhỏ | Mệnh giá thấp nhất | Lộc nhỏ mở hàng, lộc to xếp hàng phía sau! |
| Bao nhỏ | Mệnh giá thấp nhất | Nhỏ mà có võ, may mắn cả năm! |
| Bao nhỏ | Mệnh giá thấp nhất | Bao này nhẹ ví nhưng nặng tình! |
| Bao lớn | Mệnh giá cao nhất | Thần Tài vừa gọi đúng tên bạn đấy! |
| Bao lớn | Mệnh giá cao nhất | Đỏ quá! Nhớ khao cả nhà ly trà nhé! |
| Bao lớn | Mệnh giá cao nhất | Trúng đậm rồi, năm nay ai chơi lại bạn! |

- **LC-01.** Hệ thống chọn ngẫu nhiên một câu trong nhóm Dùng chung và nhóm hợp với mệnh giá.
- **LC-02.** Câu đã chọn được lưu cùng lượt bốc, nên tải lại trang vẫn thấy đúng câu đó.
- **LC-03.** Cuộc chỉ có một mệnh giá thì chỉ dùng nhóm Dùng chung.

### Thông báo cho người mở link

| Trường hợp | Nội dung hiển thị |
| --- | --- |
| Vừa bốc xong | “Chúc mừng Lan! Bạn bốc được 50.000đ.” kèm một lời chúc |
| Mở lại link sau khi đã bốc | Bao đã mở có mệnh giá, kèm lời chúc cũ |
| Hết bao hoặc đã đóng | “Cuộc bốc thăm đã kết thúc. Chúc bạn năm mới an khang!” |
| Bao cuối vừa hết khi đang bấm | “Tiếc quá, bao cuối cùng vừa có người bốc.” |
| Tạm dừng | “Cuộc bốc thăm đang tạm dừng, bạn quay lại sau nhé.” |
| Link sai | “Link không đúng. Bạn kiểm tra lại với người gửi nhé.” |

## Đăng nhập bằng mã qua Zalo, không mất phí

Mã đăng nhập do Zalo Bot gói miễn phí gửi vào Zalo của chủ trì. Đổi lại, chủ trì phải nhắn cho bot một lần ở lần đăng nhập đầu tiên.

### Các bước đăng nhập

**Lần đầu**

1. Chủ trì nhập số điện thoại trên web.
2. Web nhắc nhắn số đó cho bot, kèm nút và mã QR mở Zalo Bot.
3. Chủ trì nhắn số điện thoại cho bot. Bot trả lời bằng mã đăng nhập 6 số.
4. Chủ trì nhập mã 6 số vào màn hình web. Số điện thoại được liên kết với Zalo đó.

**Các lần sau**

1. Chủ trì nhập số điện thoại, bot tự gửi mã 6 số vào Zalo.
2. Chủ trì nhập mã vào màn hình web.
3. Nếu không nhận được mã, chủ trì mở bot và nhắn “MA” để lấy mã.

### So sánh các cách đăng nhập

| Cách | Phí mỗi mã | Mã đến Zalo | Hạn chế | Kết luận |
| --- | --- | --- | --- | --- |
| Zalo Bot | Miễn phí | Có | Phải nhắn bot một lần; gói Basic tối đa 50 người dùng mỗi bot, 3.000 tin mỗi tháng ([SSD Nodes, 11/12/2026](https://www.ssdnodes.com/learn/lang/vi/zalo-bot-in-n8n-bot-token-oa-or-qr-login)) | Chọn |
| Đăng nhập Google | Miễn phí | Không | Không dùng số điện thoại và Zalo | Dự phòng |
| Dịch vụ OTP trả phí | 1.200đ ([eOTP](https://eotp.com.vn/vi/)) | Có | Mất phí | Không dùng |

50 người dùng là số chủ trì, vì người tham gia không nhắn với bot. Tối đa 3 bot nên đủ cho khoảng 150 chủ trì.

**Giới hạn cần biết.** Bot chỉ thấy tài khoản Zalo, không thấy số điện thoại ([tài liệu Zalo Bot](https://context7.com/websites/bot_zaloplatforms/llms.txt?tokens=10000)). Vì vậy hệ thống không chứng minh được số đã nhập là của người đó. Mã chỉ bảo đảm rằng người đăng nhập đang giữ đúng Zalo đã liên kết.

### Việc cần thử trước khi lập trình

- [ ] Tạo Zalo Bot bằng tài khoản Zalo cá nhân, qua OA “Zalo Bot Manager” trong ứng dụng Zalo. Tài liệu đã xem không nói rõ tài khoản cá nhân có được tạo hay không.
- [ ] Nhắn cho bot và kiểm tra bot trả lời được mã.
- [ ] Cho bot chủ động gửi mã sau vài ngày không trò chuyện và sau 22h. Nếu không gửi được, mọi lần đăng nhập đều dùng cách nhắn “MA”.

Nếu không tạo được bot, chuyển sang đăng nhập bằng Google.

### Quy tắc mã đăng nhập

- **ZL-01.** Mã đăng nhập dùng một lần, hiệu lực 5 phút. Nhập sai 5 lần thì khóa 15 phút.
- **ZL-02.** Gửi lại mã sau 60 giây, tối đa 5 mã mỗi số mỗi ngày.
- **ZL-03.** Mỗi số điện thoại liên kết với một Zalo. Số đã liên kết thì mã chỉ gửi đến Zalo đó; người khác nhập số này không chiếm được tài khoản.
- **ZL-04.** Mã đăng nhập chỉ dùng được trên trình duyệt đã yêu cầu mã. Tin của bot nhắc không gửi mã cho người khác.
- **ZL-05.** Khi bot hết hạn mức tin trong tháng, màn hình đăng nhập báo rõ. Người đang đăng nhập vẫn dùng bình thường.

## Dữ liệu và yêu cầu phi chức năng

| Đối tượng | Thông tin chính | Ràng buộc |
| --- | --- | --- |
| Chủ trì | Số điện thoại, tên hiển thị, ID Zalo đã liên kết | Mỗi số điện thoại một tài khoản, một Zalo |
| Mã đăng nhập | Số điện thoại, mã, giờ hết hạn, số lần nhập sai | Dùng một lần |
| Cuộc bốc thăm | Tên, lời nhắn mở đầu, trạng thái, giờ kết thúc, mã link | Mã link ngẫu nhiên, không đoán được; mã QR sinh từ link |
| Mệnh giá | Giá trị, số lượng ban đầu, số còn lại | Số còn lại không bao giờ âm |
| Lời chúc | Nội dung, nhóm, có sẵn hoặc do chủ trì thêm | Tối đa 120 ký tự |
| Lượt bốc | Tên, mệnh giá trúng, lời chúc, giờ bốc, mã nhận diện trình duyệt, nhãn nghi trùng, Chưa trao hoặc Đã trao | Mỗi trình duyệt một lượt trong một cuộc |

- **Tốc độ:** kết quả trả về trong 2 giây khi 100 người bốc cùng lúc.
- **Thiết bị:** ưu tiên điện thoại; chạy được trong trình duyệt của Messenger, Facebook và Zalo.
- **Riêng tư:** người tham gia không thấy tên và kết quả của người khác. Trang nhập tên nói rõ thu thập gì và để làm gì.
- **Lưu trữ:** đề xuất xóa dữ liệu người tham gia sau 90 ngày kể từ khi cuộc kết thúc; chủ trì xóa sớm hơn được.
- **Pháp lý:** tham gia luôn miễn phí, vì thu tiền để được bốc thăm có thể bị xem là cờ bạc. Nên nhờ luật sư xem điều khoản sử dụng và phần dữ liệu cá nhân trước khi ra mắt.

## Tiêu chí nghiệm thu

Phiên bản đầu đạt khi tất cả kịch bản dưới đây chạy đúng.

1. Số điện thoại mới: nhắn số đó cho bot, nhận mã 6 số trong Zalo, nhập đúng thì đăng nhập được.
2. Số đã liên kết: nhắn “MA” cho bot luôn lấy được mã, kể cả khi bot không tự gửi.
3. Người khác nhập số đã liên kết từ Zalo của họ: không đăng nhập được.
4. Nhập mã sai, hết hạn hoặc đã dùng: không đăng nhập được và có thông báo rõ.
5. Chia sẻ link và ảnh QR từ điện thoại sang Zalo, Messenger: người nhận mở đúng cuộc bốc thăm.
6. Bốc xong rồi tải lại trang 10 lần: luôn thấy cùng một kết quả và cùng một lời chúc, số bao chỉ giảm 1.
7. Quét lại mã QR nhiều lần bằng cùng ứng dụng trên một máy: luôn thấy kết quả cũ.
8. Quét cùng mã QR bằng hai điện thoại khác nhau: cả hai đều bốc được.
9. Bấm nút bốc liên tục nhiều lần: chỉ ghi nhận một lượt.
10. Còn 1 bao, 50 người bấm cùng lúc: đúng 1 người trúng, 49 người thấy thông báo bao cuối vừa hết.
11. Mất mạng ngay sau khi bấm bốc: mở lại link thấy đúng kết quả đã lưu.
12. Cuộc 20 bao được bốc hết: số bao đã ra của từng mệnh giá khớp với số đã nhập, trạng thái tự chuyển sang Đã kết thúc.
13. Người mới mở link sau khi hết bao thấy thông báo kết thúc; người đã bốc vẫn thấy kết quả của mình.
14. Lượt vừa bốc ở trạng thái Chưa trao. Chủ trì bấm một lần thành Đã trao, bấm lần nữa về Chưa trao; tải lại trang vẫn giữ đúng.
15. Chủ trì A không xem được cuộc của chủ trì B, kể cả khi biết đường dẫn.
