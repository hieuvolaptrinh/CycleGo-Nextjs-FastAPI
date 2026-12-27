# MH02 • Kiểm thử tạo phiên Stripe Checkout

**Mục tiêu** — Đăng nhập bằng tài khoản chủ đơn, mở đúng phiên Stripe theo mã đơn và số tiền đã lưu, dùng lại phiên còn mở và chặn đơn đã trả tiền.

| Bạn cần làm gì? | Đọc phần | Cần khóa Stripe? | Cần migration MH02? |
|---|---|---|---|
| Chạy test tự động liên quan | 1–2 | Không | Không, fixture tự tạo bảng trong schema riêng |
| Thử API và thanh toán bằng thẻ test | 1, 3–6 | Có, chỉ dùng sandbox | Dùng migration chính thức tại mục 3 |

> **Không chạy pytest trên `cyclego`.** Fixture chung có thể xóa và tạo lại bảng. Chỉ dùng `cyclego_test` cho pytest. Các lệnh dưới đây dành cho PostgreSQL local, không áp dụng trên máy chủ dùng chung.

## 1. Chuẩn bị trên Windows

Mở PowerShell ở gốc repo. Cần Python 3.11, Docker Desktop và PostgreSQL có pgvector theo [README backend](README.md). Ví dụ dùng container `cyclego-postgres`, cổng host `15432`, user `cyclego`.

```powershell
git branch --show-current
Set-Location be
if (!(Test-Path .\.venv\Scripts\python.exe)) { py -3.11 -m venv .venv }
$py = ".\.venv\Scripts\python.exe"
& $py -m pip install -r requirements.txt
if ($LASTEXITCODE) { throw "Cài thư viện thất bại" }

docker port cyclego-postgres 5432/tcp
docker exec cyclego-postgres pg_isready -U cyclego -d cyclego
```

Chỉ tiếp tục khi thấy `127.0.0.1:15432` và `accepting connections`. Nếu máy dùng tên container khác, xác nhận đúng môi trường local với người phụ trách DB trước khi chạy lệnh ghi.

```powershell
$env:PYTHON_DOTENV_DISABLED = "1"
$env:DB = "postgresql"
$env:DB_HOST = "127.0.0.1"
$env:DB_PORT = "15432"
$env:DB_USER = "cyclego"
$env:PGPASSWORD = [Net.NetworkCredential]::new("", (Read-Host "Mật khẩu PostgreSQL local" -AsSecureString)).Password
$env:DB_PASSWORD = $env:PGPASSWORD
```

Các biến chỉ có hiệu lực trong cửa sổ PowerShell đang dùng. Giữ cửa sổ này cho các bước tiếp theo. Không đưa khóa, mật khẩu, JWT hoặc URL phiên vào Git hay ảnh chụp chia sẻ.

## 2. Chạy test tự động với Stripe giả lập

Kiểm tra DB test. Nếu lệnh đầu không trả về tên DB, chạy lệnh tạo DB một lần sau khi xác nhận được phép tạo trên máy local.

```powershell
docker exec cyclego-postgres psql -U cyclego -d cyclego -Atc "SELECT datname FROM pg_database WHERE datname='cyclego_test'"
# Chỉ chạy nếu chưa có DB test
# docker exec cyclego-postgres createdb -U cyclego cyclego_test
```

```powershell
$env:DB_NAME = "cyclego_test"
docker exec cyclego-postgres psql -U cyclego -d cyclego_test -c "SELECT current_database(), current_user;"
if ($LASTEXITCODE) { throw "Không kết nối được DB test" }
Write-Host "DB_NAME=$env:DB_NAME"
if ($env:DB_NAME -cne "cyclego_test") { throw "Sai DB test" }
& $py -m pytest --noconftest -q -rs --show-capture=no `
  tests/unit_tests/test_payment_session.py `
  tests/integration_tests/test_payment_checkout.py `
  tests/integration_tests/test_inventory_service.py `
  tests/integration_tests/test_order_snapshot.py
```

Kiểm tra số test đạt, lỗi và bỏ qua. Nếu thiếu schema hoặc không kết nối được, kiểm tra tên DB, host và quyền tạo schema.

## 3. Cập nhật schema local để thử API

Dùng DB demo local riêng, đã sao lưu. Không chạy trên DB của host. Kiểm tra `alembic heads` chỉ có một head và `alembic current` nhận diện được lịch sử DB trước khi nâng cấp.

```powershell
$env:DB_NAME = "cyclego"
& $py -m alembic heads
& $py -m alembic current
```

Migration chính thức `f34d8a26c015` bổ sung `orders.payment_status`. Migration `f61cb0e7a802` tạo bảng thư xác nhận sau `e02a4a947f11`. Nếu còn revision thử `af29b136ce80` trên máy hoặc DB, đối chiếu lịch sử và bản sao lưu trước khi tiếp tục. Không tạo lại revision thử hoặc dùng `stamp` để bỏ qua lỗi.

Sau khi kiểm tra đúng DB và một head, chạy `& $py -m alembic upgrade head` rồi `& $py -m alembic current`.

## 4. Tạo đơn cho đúng tài khoản thử

Chạy trên `cyclego` sau khi đã xác minh schema. Nếu chưa có sản phẩm demo, chạy `& $py -m app.seed_shop` sau khi sao lưu. Seed tạo danh mục và tồn kho, chưa tạo đơn cho người đăng nhập.

Trong cùng PowerShell, đặt khóa sandbox bằng ô nhập ẩn và chạy API. Hai URL dưới đây dùng tạm cho frontend local. Nếu frontend chưa chạy, xác nhận giao dịch trong Stripe Dashboard.

```powershell
if ($env:DB_NAME -cne "cyclego") { throw "Sai DB demo" }
$env:SECRET_KEY = [guid]::NewGuid().ToString("N")
$env:STRIPE_SECRET_KEY = [Net.NetworkCredential]::new("", (Read-Host "Stripe test secret" -AsSecureString)).Password
if (!$env:STRIPE_SECRET_KEY.StartsWith("sk_test_")) {
    Remove-Item Env:STRIPE_SECRET_KEY
    throw "Chỉ chấp nhận khóa Stripe test"
}
$env:STRIPE_SUCCESS_URL = "http://localhost:3333/checkout/result/{order_code}"
$env:STRIPE_CANCEL_URL = "http://localhost:3333/checkout/payment?order_code={order_code}&cancelled=1"
& $py -c "import logging,uvicorn; logging.disable(logging.CRITICAL); uvicorn.run('app.main:app',host='127.0.0.1',port=8888,access_log=False)"
```

1. Đăng nhập bằng tài khoản thử đã xác minh trên `http://localhost:3333`. Cấu hình `NEXT_PUBLIC_API_URL=http://localhost:8888` cho frontend.
2. Chọn một sản phẩm còn tồn, thêm vào giỏ, chọn địa chỉ và phương thức giao hàng. Xác nhận đơn qua Checkout để tạo lượt giữ hàng. Không tạo snapshot rời vì Stripe yêu cầu tồn kho đang được giữ.
3. Ghi lại mã đơn và tổng tiền trên màn hình thanh toán. Dùng cùng tài khoản trong Swagger nếu thử API trực tiếp. Để kiểm tra webhook, xem [MH03](README-MH03.md) và chuyển tiếp đến đúng cổng backend đang chạy.

## 5. Gọi API và đối chiếu Stripe

Trong Swagger, chọn **POST /api/v1/payments/stripe/checkout-session → Try it out**. Thay mã ví dụ bằng mã vừa tạo.

```json
{"order_code":"CG-17122026-K7M3QX"}
```

| Thử nghiệm | Kết quả cần thấy |
|---|---|
| Gọi lần đầu bằng JWT của chủ đơn | HTTP 200, có `data.session_id` và `data.url`. |
| Gọi lần hai trước khi thanh toán | HTTP 200, cùng ID phiên, chỉ một payment cho lần thử này. |
| Gửi thêm `"total_minor": 1` | HTTP 422. |
| Đăng nhập bằng tài khoản khác / bỏ JWT | Lần lượt 404 / 401. |
| Mở URL của phiên và kiểm tra số tiền | Đúng mã đơn và số đồng đã lưu, không nhân 100. |
| Thanh toán thành công rồi gọi lại bằng chủ đơn | HTTP 409, không tạo payment thứ hai. |

Dùng [thẻ Visa test của Stripe](https://docs.stripe.com/testing) **4242 4242 4242 4242**, hạn tương lai như **12/34**, CVC **123**. Chỉ nhập trên trang Checkout ở chế độ test. Đối chiếu mã đơn trong metadata và số tiền trên Dashboard sandbox.

Trong PowerShell thứ hai, truy vấn đơn vừa tạo. Thay mã ví dụ trước khi chạy.

```powershell
docker exec cyclego-postgres psql -U cyclego -d cyclego -c "SELECT o.order_code,o.status,o.payment_status,o.total_minor,p.method,p.status AS payment_state,p.amount_minor,p.currency,p.external_session_id FROM orders o LEFT JOIN payments p ON p.order_id=o.id WHERE o.order_code='CG-17122026-K7M3QX';"
```

**Phân biệt hai trường hợp chặn thanh toán.** Khi Stripe đã `complete` nhưng webhook MH03 chưa chạy, DB có thể vẫn là `PENDING_PAYMENT / UNPAID` và payment `PENDING`. API vẫn phải trả 409. Trường hợp DB đã là `PAID` được kiểm tra riêng trong phần 2. Không sửa tay DB để giả lập thành công.

## 6. Kết thúc

Dừng API bằng **Ctrl+C**, đóng hai cửa sổ PowerShell để xóa biến môi trường của phiên. Kiểm tra `git status --short` từ `be/`. Khi báo kết quả, chỉ gửi mã đơn, số tiền, mã HTTP và số test đạt hoặc lỗi. Che thông tin đăng nhập, URL Checkout và dữ liệu cá nhân.
