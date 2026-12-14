# CycleGo

CycleGo là cửa hàng xe đạp và phụ kiện. Dự án dùng Next.js cho giao diện, FastAPI cho API và PostgreSQL cho dữ liệu. Phần thiết kế này là đầu ra của **HH01** và mô tả schema đích cho migration **HH02**.

## ERD

![ERD CycleGo gồm tài khoản, sản phẩm, SKU, giỏ hàng, đơn hàng, tồn kho, Stripe và ưu đãi](docs/images/erd.png)

[Mở ảnh kích thước đầy đủ](docs/images/erd.png) · [Xem và chỉnh sửa nguồn Mermaid](docs/erd.mmd)

**Cách đọc sơ đồ.** `PK` là khóa chính, `FK` là khóa ngoại, `UK` là khóa duy nhất. `||` biểu thị đúng một, `o|` hoặc `|o` biểu thị không hoặc một, `o{` biểu thị không hoặc nhiều, và `|{` biểu thị một hoặc nhiều. Các khóa duy nhất nhiều cột và quy tắc cập nhật trong giao dịch được ghi bên dưới.

### Từ danh mục đến đơn hàng

| Nhóm | Thiết kế |
| --- | --- |
| Tài khoản | `users` dùng khóa số nguyên theo model hiện tại. `auth_identities` liên kết tài khoản với Google hoặc Facebook. `user_addresses` lưu sổ địa chỉ của từng tài khoản. Giao diện Checkout lấy địa chỉ thuộc tài khoản đang đăng nhập. |
| Danh mục và SKU | `products` phân biệt xe và phụ kiện. `product_variants` giữ mã SKU, size, màu và giá bán. Phụ kiện có một lựa chọn bán vẫn có một SKU. Ảnh dùng chung có `variant_id` để trống. Ảnh gắn SKU phải thuộc cùng sản phẩm với SKU đó. |
| Giỏ hàng | `cart_items` tham chiếu SKU. Cùng SKU thì cộng số lượng vào một dòng, còn SKU khác thì tạo dòng riêng. Khi xác nhận, FastAPI đọc lại giỏ, giá và tồn kho. |
| Đơn hàng | `orders` lưu tên, điện thoại, địa chỉ nhận và các khoản tiền tại thời điểm đặt. `order_items` lưu mã SKU, tên, size, màu, đơn giá và số lượng lúc mua. Việc sửa sổ địa chỉ hay đổi thông tin sản phẩm sau đó vẫn giữ nguyên nội dung đơn cũ. |
| Kho | `inventory` có một bản ghi cho mỗi SKU theo giả định một kho. `inventory_reservations` giữ số lượng cho từng cặp đơn–SKU, kèm hạn và trạng thái. Số lượng còn bán bằng `on_hand - reserved`. |
| Thanh toán | `payments` biểu diễn các lần thử thanh toán của một đơn. `payment_events` lưu định danh sự kiện Stripe để nhận ra sự kiện lặp. Một đơn chỉ được ghi nhận thanh toán thành công một lần. |
| Ưu đãi | `promotions` lưu cấu hình sale, combo và VIP. `promotion_products` gắn sản phẩm và số lượng tối thiểu. Hạng VIP dựa trên tổng chi tiêu của các đơn đã hoàn tất. `order_discounts` lưu tên, loại và số tiền giảm đã áp dụng để tra cứu lịch sử. |

### Khóa và ràng buộc cho migration

| Bảng | Ràng buộc cần áp dụng |
| --- | --- |
| `users`, `auth_identities`, `user_addresses` | Email duy nhất sau khi chuẩn hóa. Mỗi cặp `(provider, provider_subject)` là duy nhất. Mỗi tài khoản có tối đa một địa chỉ mặc định. |
| `product_variants`, `product_images` | Mã SKU duy nhất. Mỗi sản phẩm có tối đa một SKU cho mỗi cặp size/màu đã chuẩn hóa, kể cả khi một hoặc cả hai giá trị để trống. Nếu ảnh chỉ định SKU, dùng khóa ngoại ghép để kiểm tra SKU thuộc đúng sản phẩm. |
| `carts`, `cart_items` | Mỗi tài khoản có tối đa một giỏ đang hoạt động. Cặp `(cart_id, variant_id)` duy nhất và số lượng phải lớn hơn 0. |
| `orders`, `order_items` | `order_code` duy nhất. Cặp `(user_id, checkout_key)` duy nhất. `checkout_fingerprint` nhận biết khi cùng khóa được dùng với nội dung yêu cầu khác. Chỉ tạo đơn có ít nhất một dòng và số lượng mỗi dòng phải lớn hơn 0. |
| `inventory`, `inventory_reservations` | `0 ≤ reserved ≤ on_hand`. Mỗi lượt giữ có số lượng dương và duy nhất theo `(order_id, variant_id)`. Kho, đơn và các lượt giữ của một lần đặt được ghi trong cùng giao dịch. |
| `payments`, `payment_events` | Các mã phiên Stripe, PaymentIntent và sự kiện là duy nhất khi có giá trị. Mỗi đơn có tối đa một lần thanh toán được ghi nhận thành công. Thanh toán phải khớp mã đơn, số tiền và tiền tệ đã lưu. |
| `promotions`, `promotion_products` | Cặp `(promotion_id, product_id)` duy nhất. Số lượng tối thiểu phải dương. Ưu đãi VIP yêu cầu hạng VIP, và ưu đãi có thời gian kết thúc phải kết thúc sau thời điểm bắt đầu. |

**Vòng đời sản phẩm.** Chỉ xóa danh mục khi không còn sản phẩm. Sản phẩm hoặc SKU đã được mua chuyển sang trạng thái ẩn bán và giữ liên kết với đơn cũ.

**Đơn vị tiền.** Các trường `*_minor` là số nguyên theo đơn vị nhỏ nhất của tiền tệ. Đề xuất dùng VND cho dữ liệu demo và chốt cấu hình tiền tệ của Stripe trong `MH01`. Giảm theo phần trăm lưu bằng điểm cơ bản, trong đó 500 tương ứng 5%. Tổng tiền bằng tiền hàng trừ tiền giảm rồi cộng phí giao. FastAPI lưu các khoản này trước khi mở phiên thanh toán.

### Điểm chuyển trạng thái trong Checkout

1. Khách xác nhận. FastAPI kiểm tra địa chỉ, giá và số lượng còn bán, sau đó lưu đơn chờ thanh toán cùng lượt giữ hàng. Nếu một dòng thiếu hàng, giao dịch được hoàn tác. Hai yêu cầu tranh cùng SKU cuối chỉ có một lượt giữ thành công.
2. FastAPI mở phiên Stripe test từ đơn đã lưu. Gửi lại cùng yêu cầu nhận lại mã đơn đã tạo. Cùng khóa với nội dung khác được xử lý như yêu cầu xung đột. Thử lại thanh toán trong thời gian giữ hàng dùng cùng đơn.
3. Webhook được xác minh và đối chiếu với lần thanh toán. Khi đơn đủ điều kiện chốt, cập nhật đơn và lượt giữ, đồng thời giảm cả `on_hand` lẫn `reserved` theo số lượng đã mua. Việc ghi nhận sự kiện và chốt tồn phải chịu được webhook gửi lặp hoặc đến đồng thời.
4. Khi hủy đơn hoặc hết hạn giữ, giảm `reserved` để hàng bán lại được. Nếu thanh toán thành công được báo sau khi đã giải phóng hàng, ghi nhận để đối soát. Việc xuất hàng khi đó cần kiểm tra tồn và quy tắc xử lý đã thống nhất với nhóm đơn hàng và thanh toán.

Ví dụ SKU xe size M còn **1 chiếc**. Ban đầu tồn thực là 1, đang giữ là 0. Khách A đặt thành công thì tồn thực vẫn là 1, đang giữ là 1 và khách B thấy còn bán 0. Nếu A thanh toán, tồn thực và đang giữ cùng về 0. Nếu lượt giữ của A hết hạn, tồn thực vẫn là 1 và số lượng còn bán trở về 1.

### Điểm cần chốt với nhóm trước khi triển khai nghiệp vụ

| Đầu mối | Nội dung cần chốt |
| --- | --- |
| Tuấn Khanh · `TK01`, `TK06` | Vai trò, trường hồ sơ, cách liên kết tài khoản OAuth và cấu trúc địa chỉ Checkout. |
| Minh Chiến · `MC01`, `MC04`, `MC05` | Tên trạng thái đơn, cấu trúc dữ liệu tạo đơn, khóa nhận diện yêu cầu lặp và thời hạn giữ hàng. |
| Minh Hoàng · `MH01`, `MH02`, `MH03` | Tiền tệ Stripe test, cách đối chiếu phiên và sự kiện, xử lý thanh toán báo về sau khi lượt giữ hết hạn. |
| Mạnh Huy · `DH01`, `DH03`, `DH05` | Phạm vi sale theo sản phẩm, điều kiện combo, ngưỡng VIP và quy tắc chọn ưu đãi. Lấy mức giảm cao nhất là đề xuất của `DH01`. |

Phase 2 sẽ chuyển thiết kế đã duyệt thành migration và seed PostgreSQL. Bảng `users` trong ERD thể hiện các trường CycleGo cần dùng, trong khi migration hiện tại vẫn có các trường từ dự án hóa đơn. Việc chuyển đổi schema sẽ được xác minh trên PostgreSQL trống trong `HH02`.
