# HH11 · Xác nhận đơn và chuyển Stripe cho Đại Hiếu

Bộ tập dượt Checkout của Hữu Huy, nối tiếp [kịch bản chọn xe HN11](../../evidence/hn11/scenario.md). Không thay đổi dữ liệu hoặc tài liệu của Hân. Bộ này đã có test API trên database tạm; chưa có xác nhận nhận bàn giao của Đại Hiếu, ảnh/video browser mới hoặc giao dịch Stripe thật.

## Dữ liệu và số tiền chốt trước buổi demo

Tạo tài khoản demo bằng luồng đăng ký/xác thực email hiện tại rồi đăng nhập. Không có tài khoản hoặc mật khẩu cố định được commit. Dùng giỏ mới chỉ có hai dòng sau; tra ID theo SKU, không hardcode ID từ database người khác.

| SKU | Mô tả | SL | Đơn giá | Tồn seed ban đầu |
| --- | --- | --- | --- | --- |
| `DEMO-X1-M-BLK` | Trail X1, M, Đen | 1 | 4.500.000₫ | 1 |
| `DEMO-HELMET` | Mũ Trail | 1 | 300.000₫ | 8 |

Địa chỉ mẫu giả lập, không dùng để giao hàng thật:

```json
{
  "label": "Demo",
  "recipient_name": "Khach Demo HH11",
  "recipient_phone": "0900000000",
  "address_text": "1 Vo Van Ngan, Linh Chieu",
  "city": "Ho Chi Minh City",
  "is_default": true
}
```

Thêm địa chỉ bằng giao diện Checkout hoặc sổ địa chỉ tài khoản. Dữ liệu seed có trong `be/app/seed_shop.py`; chỉ chạy `python -m app.seed_shop` trên môi trường local/demo đã chọn và migrate. Seed thêm dữ liệu thiếu, **không reset tồn/giá hoặc gia hạn chương trình đã có**. Cửa sổ ưu đãi mẫu là 01/01/2026–31/12/2027 UTC; kiểm tra ngày trước khi trình diễn.

Với người mua mới, không có chi tiêu COMPLETED đạt VIP:

| Trạng thái ưu đãi | Ưu đãi được chọn | Tạm tính | Giảm | Giao thường | Tổng thường | Tổng nhanh |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Seed mặc định, còn hạn | Sale 10% Trail X1 | 4.800.000 | 450.000 | 60.000 | **4.410.000** | **4.470.000** |
| Sale hết hạn, combo còn hạn | Combo xe + mũ Trail | 4.800.000 | 200.000 | 60.000 | **4.660.000** | **4.720.000** |
| Tất cả hết hạn | Không có | 4.800.000 | 0 | 60.000 | **4.860.000** | **4.920.000** |

Phí giao nhanh là 120.000₫ cho mọi địa chỉ; cấu hình môi trường có thể đổi mặc định này. Chỉ lấy một ưu đãi giảm nhiều nhất, không cộng sale và combo. Không gọi ca mặc định là “áp combo”: combo có tồn tại nhưng sale đang tốt hơn. Muốn minh họa combo riêng, dùng database demo tách biệt và tắt/để hết hạn sale; test bên dưới tự thiết lập trường hợp này. Không sửa chương trình trên môi trường đang phục vụ khách chỉ để demo.

## Tập dượt theo thứ tự

1. **Kiểm tra môi trường.** FE theo domain đã cung cấp: [cyclego.vndtech.vn](https://cyclego.vndtech.vn/), BE [api.cyclego.vndtech.vn](https://api.cyclego.vndtech.vn/). Đây là địa chỉ cấu hình của nhóm, chưa được phase này xác minh deployment. Cùng một lần tập dượt phải dùng chung môi trường FE/API/database. `NEXT_PUBLIC_API_URL` là origin BE, không thêm `/api/v1`. Không chạy script reset DB test lên môi trường này.
2. **Chuẩn bị giỏ.** Mở xe/mũ từ tìm kiếm hoặc link sản phẩm thực tế, chọn đúng SKU và thêm mỗi món 1. Kiểm tra giỏ 4.800.000₫. Nếu không thêm được, đọc `on_hand - reserved`; xe seed chỉ có 1 nên có thể đang bị một đơn khác giữ. Hủy đơn pending của chính mình hoặc chờ hết hạn và worker release rồi kiểm tra lại.
3. **Mở `/checkout`.** Chọn địa chỉ mẫu, giao thường. Chờ quote tải xong. Đọc tên ưu đãi, giảm 450.000₫, phí 60.000₫ và tổng 4.410.000₫ nếu dữ liệu đúng seed. Nếu khác, dùng số từ quote hiện tại và tìm nguyên nhân trước khi bấm xác nhận.
4. **Đổi cách giao.** Chọn nhanh → tổng 4.470.000₫. Đổi lại thường → 4.410.000₫. Chỉnh địa chỉ thành `2 Nguyen Hue, Ben Nghe`, cùng city: phí thường vẫn 60.000₫ nhưng quote phải làm mới vì nội dung nhận hàng đổi.
5. **Xác nhận một lần.** FE gửi `checkout_key` và `expected_*`, nhận mã đơn thật `CG-...`, snapshot và `expires_at`. Ghi lại mã, không dùng mã mẫu. Giữ hàng 35 phút. Reload/thử lại khi còn hạn phải khôi phục cùng đơn, không tạo đơn thứ hai.
6. **Mở `/checkout/payment?order_code=<mã>`.** Đối chiếu tổng của đơn vẫn bằng Checkout. Bấm “Thanh toán qua Stripe test”. Session do BE tạo phải có `amount_total`/`unit_amount` đúng tổng đơn và currency VND. Không nhân tiền VND thêm 100. Nếu Stripe trả lỗi, giữ cùng mã và thử lại khi hold còn hạn.
7. **Thanh toán trong Stripe test.** Chỉ dùng phương thức kiểm thử trong dashboard test của nhóm. Webhook cần cấu hình đúng endpoint `/api/v1/payments/stripe/webhook` và signing secret của môi trường. Return URL về `/checkout/result/<mã>`; trang đọc trạng thái từ BE. Chờ `PAID` và `reservation_status=captured`, giỏ mua được xóa. Nếu còn pending, kiểm tra webhook, không tuyên bố thanh toán thành công chỉ vì URL success.
8. **Nếu bấm hủy trên Stripe.** Quay lại payment, đơn vẫn pending khi hold còn hạn. Có thể thử lại cùng đơn. Muốn giải phóng hàng ngay, hủy đơn từ trang chi tiết đơn. Nếu hết hạn, API từ chối mở session; tạo ý định mua mới sau khi kiểm tra lại giỏ/tồn và xác nhận quote mới.

Phiên Stripe đầu tiên dài 31 phút. Nếu cần, hạn giữ hàng được gia hạn một lần đến 4 phút sau khi phiên này hết hạn. Bấm lại không gia hạn. Nếu trả tiền sau khi hold đóng, kết quả có thể là `payment_needs_review`, không tự capture tồn hoặc xóa giỏ; ghi nhận mã đơn để nhóm kiểm tra. Không diễn giải trạng thái này là hoàn tất đơn hoặc tự hoàn tiền.

## Khi ưu đãi hết hạn giữa lúc xem và xác nhận

Trong môi trường demo riêng, mở quote sale 4.410.000₫ rồi để sale hết hạn trước xác nhận. Request cũ phải trả 409 `checkout_quote_changed`; không có đơn hoặc reserved mới. Tải lại quote: nếu combo còn hạn thì 4.660.000₫. Giải thích mức giảm thay đổi, xác nhận lại mới tạo đơn. Nếu mọi chương trình đều hết hạn thì dùng giá gốc 4.860.000₫. Đơn đã tạo giữ snapshot cũ, không bị tính lại khi ưu đãi hết hạn sau đó.

## Đối chiếu API và minh chứng cần lấy khi trình diễn

Response HTTP dùng envelope `data`. Xem DevTools Network, không đưa Authorization/cookie/secret vào ảnh hoặc file minh chứng.

| Điểm đối chiếu | Trường cần lưu |
| --- | --- |
| `POST /api/v1/orders/quote` | `data.items`, `discounts`, `subtotal_minor`, `discount_minor`, `shipping_fee_minor`, `total_minor`, `quote_fingerprint` |
| `POST /api/v1/orders` | `data.order_code`, `delivery_method`, snapshot địa chỉ/món, các số tiền, `expires_at` |
| `POST /api/v1/payments/stripe/checkout-session` | Request `order_code`; response session ID; không công khai URL session còn hiệu lực |
| Stripe dashboard test | Session thuộc mã đơn, currency, tổng tiền và trạng thái payment |
| `GET /api/v1/orders/{mã}` | `status`, `payment_status`, `reservation_status`, `payment_needs_review` |

Chụp trong cùng lần demo: giỏ hai món; Checkout thường; Checkout nhanh; đơn pending kèm mã/tổng; Stripe test kèm tổng; kết quả backend PAID; ca hết ưu đãi và thông báo yêu cầu xác nhận lại. Đây là danh sách minh chứng cần thu, **không phải các ảnh đã chụp**. [Kết quả tự động hiện có](verification.md) phân biệt rõ phạm vi đã kiểm tra.

## Chạy bộ test tái lập

PowerShell tại gốc repository; Docker Desktop phải đang chạy. Các lệnh dùng container test riêng, tmpfs và port loopback 25432. Nếu tên/port đã được dùng, chọn tên/port khác; không xóa container đang dùng của người khác.

```powershell
docker run -d --name cyclego-hh11-test --tmpfs /var/lib/postgresql/data -p 127.0.0.1:25432:5432 -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_USER=hh11 -e POSTGRES_DB=cyclego_hh11_test pgvector/pgvector:pg16
docker exec cyclego-hh11-test pg_isready -U hh11 -d cyclego_hh11_test
# Đợi pg_isready báo accepting connections rồi mới chạy pytest.
$env:DB_HOST = '127.0.0.1'
$env:DB_PORT = '25432'
$env:DB_USER = 'hh11'
$env:DB_PASSWORD = ''
$env:DB_NAME = 'cyclego_hh11_test'
Push-Location be
try {
    & ./.venv/Scripts/python.exe -m pytest -q --disable-warnings tests/integration_tests/test_checkout_demo_handoff.py
} finally {
    Pop-Location
    Remove-Item Env:DB_HOST,Env:DB_PORT,Env:DB_USER,Env:DB_PASSWORD,Env:DB_NAME -ErrorAction SilentlyContinue
}
docker rm -f cyclego-hh11-test
```

Lệnh xóa cuối chỉ áp dụng container test vừa tạo. Fixture reset schema nên database phải dùng riêng, tên kết thúc `_test`. Tạo Stripe session được mock, không cần gọi nhà cung cấp hay thanh toán thật. Webhook mẫu được ký HMAC và đi qua verifier thật của ứng dụng. Test điều chỉnh thời gian ưu đãi trong database tạm để ổn định kể cả sau năm 2027.
