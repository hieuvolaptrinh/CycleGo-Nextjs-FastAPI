**MC11 · Kiểm tra giỏ hàng và tìm lại đơn**

Bộ kiểm tra này dành cho phần của Trần Minh Chiến và hướng dẫn Đại Hiếu tìm lại mã đơn khi demo. Đã chạy trên Next.js production build, FastAPI và PostgreSQL local ngày 30/12/2026, ở chiều rộng 1440px và 390px.

Đăng nhập, cookie phiên, API giỏ, tạo đơn, xử lý webhook, lịch sử và tồn kho chạy qua ứng dụng thật trên máy. Stripe Checkout và gửi email được mô phỏng. Kết quả này chưa xác nhận thanh toán qua Stripe test trên bản deploy hoặc thư đến Mailtrap. Dòng “Đã gửi email xác nhận” trong ảnh phản ánh mô phỏng gửi thành công.

**Dữ liệu và số tiền đã đối chiếu**

Giá xe Trail X1 là 1.500.000đ, mũ Helmet là 300.000đ. Ưu đãi giảm 10% cho xe, phí giao thường 60.000đ.

| Tình huống | Tạm tính | Giảm | Phí giao | Tổng |
| --- | ---: | ---: | ---: | ---: |
| Giỏ gồm 1 xe và 1 mũ | 1.800.000đ | 150.000đ | Chưa tính | 1.650.000đ |
| Giỏ gồm 2 xe và 1 mũ | 3.300.000đ | 300.000đ | Chưa tính | 3.000.000đ |
| Đơn gồm 2 xe và 1 mũ | 3.300.000đ | 300.000đ | 60.000đ | 3.060.000đ |
| Đơn trước khi có ưu đãi | 3.300.000đ | 0đ | 60.000đ | 3.360.000đ |

Đây là dữ liệu riêng của bộ kiểm tra. Khi demo với dữ liệu nhóm, dùng giá và ưu đãi hiện tại trên API.

**Thao tác khi demo**

1. Đăng nhập tài khoản khách đã xác minh. Thêm xe và phụ kiện vào giỏ, đổi số lượng và đọc lại tạm tính cùng tiền giảm.
2. Mở Checkout, chọn địa chỉ và giao thường. Kiểm tra tổng có cộng phí giao, rồi bấm “Xác nhận và giữ hàng”.
3. Ghi lại mã đơn trên màn hình chi tiết. Chọn “Thanh toán” và hoàn tất Stripe test nếu đang tập dượt trên môi trường đã cấu hình Stripe.
4. Khi quay về web, chờ thông báo thanh toán thành công. Kiểm tra giỏ đã trống.
5. Mở Tài khoản → Đơn hàng hoặc đường dẫn `/account/orders`. Chọn mã vừa ghi lại. Nếu còn giữ mã, có thể mở trực tiếp `/account/orders/<mã đơn>`.
6. Tải lại trang chi tiết. Đối chiếu mã, trạng thái, tên món, biến thể, số lượng, tên ưu đãi và tổng tiền với lúc đặt.
7. Nếu chưa có xác nhận thanh toán, xem lại chi tiết cùng mã đơn. Kết quả trên trang phải được cập nhật từ backend trước khi tiếp tục phần admin.

Ảnh minh chứng lấy từ tài khoản thử và dữ liệu local.

| Ảnh | Nội dung |
| --- | --- |
| [Giỏ trên máy tính](screenshots/01-cart-desktop.png) | Hai xe, một mũ, tạm tính và ưu đãi |
| [Đơn trên máy tính](screenshots/02-order-desktop.png) | Ảnh đúng biến thể, mũ có ảnh lỗi được thay bằng biểu tượng, tên ưu đãi và tổng |
| [Đơn trên điện thoại](screenshots/03-order-mobile.png) | Chi tiết đơn ở chiều rộng 390px |
| [Đơn sau thanh toán mô phỏng](screenshots/04-paid-mobile.png) | Trạng thái đã thanh toán và dữ liệu sau tải lại |
| [Đơn không có ưu đãi](screenshots/05-no-promotion-mobile.png) | Tổng đã lưu được hiển thị khi không có bản ghi giảm giá |
| [Lịch sử đơn](screenshots/06-order-history-mobile.png) | Tìm lại đơn theo mã |

**Kết quả kỹ thuật**

- 63 test backend đạt, gồm giỏ, ưu đãi, ảnh trong đơn, quyền đọc đơn và tồn kho.
- 106 test frontend và production build đạt.
- Trình duyệt đăng nhập qua form thật, đổi số lượng 2 → 1 → 2 và đối chiếu bảng tiền.
- Tạo một đơn từ giao diện, mở Stripe mô phỏng, gửi cùng sự kiện webhook hợp lệ hai lần. Kho trừ đúng một lần và giỏ trống sau thanh toán.
- Đổi tên và tắt ưu đãi sau mua, sau đó tải lại đơn. Tên ưu đãi và số tiền lúc đặt vẫn giữ nguyên.
- Tài khoản thứ hai gọi chi tiết đơn nhận 404.
- Kiểm tra ảnh hỏng, đơn không ưu đãi và màn hình điện thoại không tràn ngang. Không có lỗi JavaScript chưa xử lý.

BS-11 đã có ảnh và tên ưu đãi từ các thay đổi trước trên main. [PR #98](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/pull/98) bổ sung xử lý sản phẩm ngừng bán và các test về ảnh. API giữ ảnh minh họa còn trong thư viện, ưu tiên ảnh biến thể rồi ảnh chung theo thứ tự. Nếu ảnh đã bị xóa hoặc không tải được, giao diện dùng biểu tượng dự phòng. Ảnh lấy từ thư viện hiện tại, còn tên, SKU, giá, số lượng và ưu đãi lấy từ dữ liệu đã lưu lúc đặt. Sản phẩm hoặc biến thể ngừng bán không có liên kết mở trang mua.

**Chạy lại bộ kiểm tra**

Script Python ở [be/tests/manual/verify_order_handoff.py](../../../be/tests/manual/verify_order_handoff.py) điều khiển FastAPI và gọi [script trình duyệt](../../../fe/scripts/verify-order-handoff.mjs). Cần Python 3.11 với dependencies backend, PostgreSQL có pgvector, frontend đã cài dependencies, Edge và Playwright.

Chỉ dùng database local tên `cyclego_order_handoff_test`. Script xóa và tạo lại các bảng của database này để chuẩn bị dữ liệu. Database phải tồn tại trước khi chạy. Script từ chối tên khác hoặc host ngoài máy local.

Trong PowerShell ở gốc repo, khai báo kết nối PostgreSQL thử nghiệm rồi build với API local đúng cổng.

```powershell
$env:DB_HOST = "127.0.0.1"
$env:DB_PORT = "15449"
$env:DB_NAME = "cyclego_order_handoff_test"
$env:DB_USER = "postgres"
$env:DB_PASSWORD = (docker exec cyclego-bs11-qa-db printenv POSTGRES_PASSWORD)
$env:SECRET_KEY = [guid]::NewGuid().ToString("N")
$env:NEXT_PUBLIC_API_URL = "http://127.0.0.1:8899"
$env:MC_PLAYWRIGHT_MODULE = "C:/duong-dan/playwright-core/index.mjs"
Set-Location fe
npm.cmd run build
Set-Location ../be
python tests/manual/verify_order_handoff.py
```

Lệnh đọc mật khẩu ở trên dùng container thử nghiệm của phiên kiểm tra này. Nếu dùng PostgreSQL local khác, thay cấu hình kết nối bằng thông tin database thử nghiệm đó. Chỉnh đường dẫn Playwright cho đúng máy hoặc bỏ `MC_PLAYWRIGHT_MODULE` nếu package `playwright` đã có sẵn.

Script tự chạy FE ở `127.0.0.1:3899`, BE ở `127.0.0.1:8899` và dừng hai tiến trình khi kết thúc. Hai cổng cần trống. Ảnh được lưu lại vào thư mục `screenshots` của tài liệu này. Có thể đặt `MC_OUTPUT` thành đường dẫn tuyệt đối khác để giữ ảnh của lần chạy trước.

Trước buổi demo của nhóm, cần chạy thêm một lượt Stripe test trên bản deploy và xác nhận email thực tế. Tài liệu và ảnh đã sẵn sàng để bàn giao, chưa có xác nhận của người nhận.
