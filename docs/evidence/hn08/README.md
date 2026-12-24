# HN08 · Rà soát mobile và desktop · Cao Thị Hân

**Đã sửa các vấn đề bố cục. Chờ tích hợp để nghiệm thu luồng mua thật.** Trên cả hai kích thước, giỏ API có xe nhưng checkout hiện giỏ trống. Bản mẫu có nút “Continue to payment”. Chưa xác nhận nút đặt hàng cuối cùng trên HH07, chưa gửi đơn hay thanh toán.

Mở [trang đối chiếu](index.html) từ bản tải về để chọn thiết bị và xem 14 cặp ảnh mỗi thiết bị. Hai ảnh bổ sung ghi phí giao nhanh. Trên GitHub, có thể xem trực tiếp theo thư mục.

| Edge 159.0.4402.78 · 24/12/2026 | Trước | Sau | Video sau sửa |
|---|---|---|---|
| 390 × 844, giả lập cảm ứng | [Mobile](before/mobile/) | [Mobile](after/mobile/) | [32 giây](videos/mobile.webm) |
| 1366 × 900 | [Desktop](before/desktop/) | [Desktop](after/desktop/) | [32 giây](videos/desktop.webm) |

## Môi trường và cách tái hiện

- [HN08 dòng 12](https://docs.google.com/spreadsheets/d/10JQLNPoqo7M8GFLemMO2iW3Emdh7SjEia1h3Z7O6CgY/edit?gid=1578011523#gid=1578011523&range=A12:P12) phụ thuộc HN06 và HH07. Kiểm tra main 3363fc4, [HN06 #40](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/pull/40) đã merge. HH07 trên Sheet ghi Chưa làm, chưa có link bàn giao. Chưa tìm thấy nhánh hoặc PR HH07 riêng. [MC05 #24](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/pull/24) là API tạo đơn.
- [API nhóm](team-api.json) trả HTTP 200, total 0. Chỉ đọc trên nhóm. Ghi hình bản build Next.js local, FastAPI và PostgreSQL riêng, dữ liệu seed_shop cộng 12 xe mẫu để phân trang. Dùng khách thử đăng nhập, không giả lập phản hồi HTTP.
- Đầu video đi từ trang chủ đến Trail X1. Chi tiết API thiếu nút mua và chọn size như HN05. Mở L đỏ bằng URL, chuẩn bị xe M và mũ qua POST /cart/items, tải lại giỏ, tăng giảm và xoá mũ bằng giao diện. Bấm “Tiếp tục xác nhận đơn”.
- Sau khi checkout báo trống, mở riêng /products/ridge-gravel-1, chọn M, đổi Pine Green sang Slate và bấm Add to Bag. Mở /checkout trực tiếp để kiểm tra giỏ mẫu. Thử gửi form trống, nhập địa chỉ thử và đổi giao thường sang nhanh. Không xác nhận đơn hợp lệ. Ảnh tóm tắt mobile sau sửa được căn giữa toàn khối để thấy cả tiêu đề.
- Giả lập cảm ứng trên Edge chưa bao gồm bàn phím ảo của thiết bị vật lý. Không có dữ liệu sale thật để nghiệm thu lại HN-QA-07.

## Các phát hiện

| Mã | Trước sửa | Sau sửa / hướng xử lý |
|---|---|---|
| HN-QA-08 | Nút mua trong nội dung mẫu bị co còn 22px trên mobile. Màu và size cao 34px | [Trước](before/mobile/09-size.png) → [sau](after/mobile/09-size.png). Các nút cao 44px. Mở rộng vùng bấm tài khoản và xoá bộ lọc. Commit fda0d79 |
| HN-QA-09 | Ảnh giỏ 326px chiếm nhiều chỗ, tăng giảm 28px, xoá 32px | [Trước](before/mobile/06-cart.png) → [sau](after/mobile/06-cart.png). Ảnh 96px nằm cạnh tên, nút 44px. Commit deea0b4 |
| HN-QA-10 | Edit cart cao 20px | [Trước](before/mobile/14-checkout.png) → [sau](after/mobile/14-checkout.png). Cao 44px, tiêu đề cho phép xuống dòng. Commit 7d4d20f |
| HN-QA-11 | [Giỏ còn xe](after/mobile/07-summary.png) nhưng [checkout trống](after/mobile/08-disconnect.png) | Còn mở. CartSection đọc useCart, Checkout đọc shop.lines từ useShop. Cần đối chiếu HH07 với giỏ MC02/MC03 rồi thử lại trên cùng tài khoản. [Desktop](after/desktop/08-disconnect.png) |

## Kiểm tra lại ở cả 390 và 1366 px

| Ca | Kết quả ở cả hai kích thước | Ảnh |
|---|---|---|
| TC01 Điều hướng | Từ trang chủ bấm Xe đạp thành công | 01–02 |
| TC02 Danh sách | 13 xe, không tràn ngang trang | 02–03 |
| TC03 Phân trang và lọc | Sang trang 2, lọc Trail X1 còn 1 xe | 03–04 |
| TC04 Ảnh và tên | Tên đọc được, dữ liệu Trail X1 thiếu ảnh thật. Kiểm tra thêm ảnh mẫu | 04, 06, 12–14 |
| TC05 Giá | Đọc được giá gốc và giá biến thể. Chờ xác nhận giá sale | 04–05, 09–10 |
| TC06 Màu và size | Mẫu chọn M rồi Slate, giá từ 18.490.000 lên 18.990.000đ. Chờ điều khiển trên sản phẩm API | 09–10 |
| TC07 Hết hàng | Trail X1 L đỏ báo hết hàng qua URL | 05 |
| TC08 Nút mua | Bấm được trên mẫu, sản phẩm API chưa có nút | 04, 10 |
| TC09 Phản hồi thêm | Mẫu báo Added. Bộ đếm header thuộc giỏ API, không dùng để xác nhận giỏ mẫu | 11 |
| TC10 Giỏ API | Tải lại thấy hai dòng. Số món 2 → 3 → 2 → 1 sau tăng, giảm và xoá | 06–07 |
| TC11 Tóm tắt | 4.800.000đ còn 4.500.000đ. Chuyển trang được nhưng mất nội dung giỏ ở checkout | 07–08 |
| TC12 Địa chỉ | Form mẫu báo thiếu dữ liệu, nhập được các trường | 12–13 |
| TC13 Phí giao | Phí mẫu 60.000 → 120.000đ, tổng 19.050.000 → 19.110.000đ. Chưa xác nhận phí API theo địa chỉ | 14–15 |
| TC14 Hành động cuối | Nút tiếp tục thanh toán của mẫu hiển thị, cao 48px. Chờ HH07 để xác nhận đặt hàng thật | 14–15 |

**Xác minh kỹ thuật.** Mỗi thư mục ảnh có metrics.json ghi chiều rộng trang và kích thước phần tử hiển thị theo CSS pixel. Không ghi nhận trang rộng hơn viewport tại các mốc chụp. FE build và lint đạt, 51/51 unit test đạt. Đã mở kiểm tra 28 cặp ảnh trong trang đối chiếu và xác nhận hai video đọc được.
