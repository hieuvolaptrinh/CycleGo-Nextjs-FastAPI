# HN11 · Kiểm thử lại từ chatbot đến trang sản phẩm

**Đạt trên frontend local kết nối API nhóm ở cả hai kích thước.** Cửa hàng nhóm vẫn cần triển khai bản sửa và kiểm tra lại trước khi demo.

Ngày 30/12/2026 · Cao Thị Hân · [Minh chứng trên Drive](https://drive.google.com/drive/folders/14klwGTWo-05UHY3KAAsJ7ZjFYE0K5tkb)

## Phạm vi

So sánh cửa hàng `cyclego.vndtech.vn` với bản Next.js production cục bộ
trên nhánh `fix/CycleGo_HN11_Product_Detail_Retest`, nền `main` tại `e9ff592`.
Bản sửa `60f2ed6` và kiểm thử `8cc6bd7` dùng API `https://api.cyclego.vndtech.vn`.
Thử trên Edge 159, màn hình cảm ứng giả lập 390 × 844 và desktop 1366 × 900.
Không triển khai lên máy chủ nhóm.

## Lỗi và bản sửa

Sau khi đồng bộ 20 tài liệu sản phẩm từ danh sách trống, chatbot đã trả thẻ thật.
Trên cửa hàng nhóm, cả ba URL có `variant_id` đều hiện “Đã xảy ra lỗi” ở cả hai kích thước.
API chọn đúng biến thể nhưng thiếu `combo_offers` và `final_price_minor`.
Trang chi tiết đọc trực tiếp `combo_offers.length`, còn thành phần giá không hiển thị khi thiếu giá cuối.

Bản sửa dùng danh sách combo rỗng khi không có dữ liệu, dùng giá gốc khi thiếu giá cuối
và giữ giá 0 nếu API trả về 0. Chỉ hiện nhãn khuyến mãi khi có giảm giá thực tế.
Build thành công, ESLint đạt trên ba tệp thay đổi, 111/111 kiểm thử frontend đạt.

| Sản phẩm | Biến thể | SKU | Cỡ | Giá tại lúc thử | Còn |
|---|---|---|---|---:|---:|
| Velnori Đỉnh Mây 29 | 1 | CG-D27-01 | M | 13.990.000 ₫ | 12 |
| Aeruvo Airflow | 17 | CG-D27-17 | M | 890.000 ₫ | 24 |
| Nimora Bến Bạc | 10 | CG-D27-10 | M | 7.490.000 ₫ | 12 |

## Kiểm tra đường dẫn trực tiếp

Cả 6 lượt trên bản sửa hiển thị đúng giá, cỡ M được chọn, nút thêm giỏ khả dụng và không tràn ngang.
Ở cả hai kích thước, khách chưa đăng nhập bấm thêm mũ được đưa tới trang đăng nhập với
`next=/products/aeruvo-airflow?variant_id=17`.

[12 ảnh trước và sau](https://drive.google.com/file/d/1x8y_QAU3tarz-Y3ELXVrxTPFIfN63XO2/view?usp=drivesdk) · [Video 390 px](https://drive.google.com/file/d/1OXWFAVZBE14UQkJ4xvFowgbhd-VSknuO/view?usp=drivesdk) · [Video 1366 px](https://drive.google.com/file/d/1G24ugDtCAN68eJMdhEvWzYJR3YIPhz4Y/view?usp=drivesdk)

Khi chạy local, đặt `AUTH_APP_ORIGIN` trùng chính xác địa chỉ mở trong trình duyệt
(lượt này là `http://127.0.0.1:3381`). Giữ nguyên kiểm tra Origin của route phiên đăng nhập.

## Từ trang chủ qua chatbot thật

1. Hỏi xe địa hình cỡ M dưới 15 triệu, Velnori Đỉnh Mây 29 và mũ Aeruvo Airflow.
   Bấm thẻ xe, mở lại trợ lý rồi bấm thẻ mũ. Đối chiếu đường dẫn, mã, cỡ, giá và tồn.
2. Hỏi nếu Velnori hết hàng thì Nimora Bến Bạc có phù hợp để đi phố không.
   Đây là tình huống giả định, không sửa tồn kho nhóm. Bấm thẻ xe thay thế.

Ở phiên khách, cả 4 câu hỏi trên hai màn hình trả HTTP 200, mỗi câu có 5 nguồn.
Đã bấm đúng 6/6 thẻ do chatbot trả về, không mô phỏng phản hồi. Thẻ mở lần lượt
`velnori-dinh-may-29?variant_id=1`, `aeruvo-airflow?variant_id=17`,
`nimora-ben-bac?variant_id=10` dưới `/products/`. Cả ba trang khớp bảng trên.
Trợ lý có lúc chờ hơn một phút mới trả lời.

[18 ảnh và 4 phản hồi rút gọn](https://drive.google.com/file/d/1M5D51Tpza2vWH8pyH3-ZA6DRmsKc5B_1/view?usp=drivesdk) · [Video 390 px](https://drive.google.com/file/d/1YQ9jwMqhDDiwMqXaP-h4FOtgkmFksSsy/view?usp=drivesdk) · [Video 1366 px](https://drive.google.com/file/d/1AFl6jRG-AipNtmVoS61loW05tMdCmUAU/view?usp=drivesdk)

## Giỏ hàng đã đăng nhập

Hân tự đăng nhập tài khoản admin. API quản trị trả 20 tài liệu danh mục.
Giỏ đã có 1 dòng, khác cả ba SKU. Mỗi lượt bắt đầu từ trang chủ, gửi lại hai câu hỏi,
bấm thẻ sản phẩm thật, chọn M và thêm từng món. Không đặt đơn hoặc thanh toán.

| Bước trong lượt hoàn chỉnh | 390 × 844 | 1366 × 900 |
|---|---|---|
| Bot gợi ý xe và mũ, sau đó gợi ý xe dự phòng | 2 × 200, mỗi câu 5 nguồn | 2 × 200, mỗi câu 5 nguồn |
| Thêm Velnori và Airflow | 2 × 201 | 2 × 201 |
| Tải lại và đối chiếu GET /cart | Đúng 2 SKU mới, mỗi loại 1 | Đúng 2 SKU mới, mỗi loại 1 |
| Gỡ xe và mũ, thêm Nimora rồi kiểm tra giỏ | 201, đúng 1 xe M | 201, đúng 1 xe M |
| Tổng số dòng thử đã gỡ trên mỗi màn hình | 3 × 204 | 3 × 204 |

Sau mỗi lượt, đối chiếu ID dòng, biến thể và số lượng với ban đầu. Món cũ giữ nguyên.
Hai món mới cộng lại 14.880.000 ₫. Tạm tính 15.570.000 ₫ trên ảnh desktop gồm cả món cũ.
Giỏ hiển thị “Chưa tính được ưu đãi”. Cần kiểm tra riêng phần tính ưu đãi trước checkout.

Ở lần chạy mobile đầu, một yêu cầu chatbot quá thời gian chờ 155 giây.
Sau khi thử lại, bộ kiểm thử dừng do tìm thấy hai thông báo thêm thành công.
Đã dọn hai dòng thử, giới hạn kiểm tra vào thông báo trong biểu mẫu đang hiển thị và chạy lại từ đầu.
Bảng trên ghi hai lượt hoàn chỉnh sau đó. Chưa kiểm tra với tài khoản có vai trò khách đã đăng nhập.

[28 ảnh và kết quả giỏ](https://drive.google.com/file/d/1uzRghIfzPPy0y0oZWGjYREDi1IHDoKYh/view?usp=drivesdk) · [Video 390 px](https://drive.google.com/file/d/13w9R3S44u0EGGZpE8Oo3ANJ-SCTtRceQ/view?usp=drivesdk) · [Video 1366 px](https://drive.google.com/file/d/1j8mH0ObHu4YQIp8bDjDK9GDzkJ4XiA7v/view?usp=drivesdk)

Video giỏ đã rút ngắn thời gian chờ và che đầu trang. Không ghi hình đăng nhập.
