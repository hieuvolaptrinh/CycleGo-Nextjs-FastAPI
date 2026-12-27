# MH02 • Kiểm thử tạo phiên Stripe Checkout

**Mục tiêu** — Đăng nhập bằng tài khoản chủ đơn, mở đúng phiên Stripe theo mã đơn và số tiền đã lưu, dùng lại phiên còn mở và chặn đơn đã trả tiền.

| Bạn cần làm gì? | Đọc phần | Cần khóa Stripe? | Cần migration MH02? |
|---|---|---|---|
| Chạy 42 test tự động liên quan | 1–2 | Không | Không, fixture tự tạo bảng trong schema riêng |
| Thử API và thanh toán bằng thẻ test | 1, 3–6 | Có, chỉ dùng sandbox | Có, tạo từ mục 3.2 nếu DB chưa có schema tương đương |

> **Không chạy pytest trên `cyclego`.** Fixture chung có thể xóa và tạo lại bảng. Chỉ dùng `cyclego_test` cho pytest. Các lệnh dưới đây dành cho PostgreSQL local, không áp dụng trên máy chủ dùng chung.

## 1. Chuẩn bị trên Windows

Mở PowerShell ở gốc repo trên nhánh `feat/CycleGo_07_Stripe_Checkout_Session`. Cần Python 3.11, Docker Desktop và PostgreSQL có pgvector theo [README backend](README.md). Ví dụ dùng container `cyclego-postgres`, cổng host `15432`, user `cyclego`.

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
$env:DB_PASSWORD = ""
$env:PGPASSWORD = [Net.NetworkCredential]::new("", (Read-Host "Mật khẩu PostgreSQL local" -AsSecureString)).Password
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

**Kỳ vọng 42 passed, 0 failed, 0 skipped.** Gồm 22 test API với mock, 8 test thanh toán trên PostgreSQL, 7 test kho và 5 test đơn hàng. Các test API kiểm tra cả việc thử lại sau `FAILED` hoặc `EXPIRED` và từ chối phiên đang mở nếu sai mã đơn, số tiền hoặc tiền tệ. Nếu có ca bị bỏ qua, xem lý do sau `SKIPPED` và kiểm tra tên DB, host, quyền tạo schema. Nếu chỉ cần kiểm tra code tự động, có thể dừng ở đây.

## 3. Cập nhật schema local để thử API

### 3.1. Chọn đúng revision

Nhánh Git có migration auth `c81d4a902e11`. Bản thử MH02 nối tiếp bằng `af29b136ce80`. **Chạy `alembic upgrade head` ngay sau khi lấy nhánh về có thể vẫn thiếu `orders.payment_status`** vì migration thử không được đưa lên Git.

```powershell
$env:DB_NAME = "cyclego"
docker exec cyclego-postgres psql -U cyclego -d cyclego -c "SELECT current_database(), current_user;"
& $py -m alembic heads
& $py -m alembic current
```

| Tình trạng | Cách xử lý |
|---|---|
| Head là `c81d4a902e11`, chưa có file MH02 | Làm bước 3.2. |
| Head và current đều là `af29b136ce80` | Bỏ qua việc nâng cấp, kiểm tra theo bước 3.4. |
| Head là `af29b136ce80`, current là `bef417db3210` hoặc `c81d4a902e11` | Làm bước 3.3. Alembic sẽ chạy migration auth còn thiếu nếu cần. |
| DB báo không tìm thấy revision `af29b136ce80` | Tạo lại đúng file local ở bước 3.2 rồi kiểm tra lại `current`. |
| DB báo không tìm thấy revision `e9c6a1d0b8f2` (hoặc revision từ nhánh khác trên `main`) | DB đã chạy migration sau điểm tách nhánh. Dùng DB local sạch cho nhánh này (hoặc ở nhánh kia hạ về `c81d4a902e11` trước); không tự đổi `down_revision` hay dùng `stamp`. |
| Nhiều head, DB chưa khởi tạo hoặc nhóm đã có migration chính thức | Dừng và xác nhận với Hữu Huy. Không tạo nhánh migration thứ hai, không dùng `stamp` để bỏ qua thay đổi schema. |

### 3.2. Tạo migration thử ngoài Git

File `migrations/versions/af29b136ce80_local_payment_status.py` chỉ lưu trên máy local của từng thành viên, không đưa vào Git. Không tạo revision rỗng mang cùng ID. Nội dung đầy đủ của file migration:

```python
# LOCAL ONLY, KHONG COMMIT, se thay bang migration chinh thuc cua nhom
"""local payment status"""

import sqlalchemy as sa
from alembic import op

revision = "af29b136ce80"
down_revision = "c81d4a902e11"
branch_labels = None
depends_on = None

CHECKS = (
    ("orders", "ck_orders_currency", "currency = 'VND'"),
    ("payments", "ck_payments_currency", "currency = 'VND'"),
    ("orders", "ck_orders_status",
     "status IN ('PENDING_PAYMENT', 'PAID', 'PROCESSING', 'SHIPPING', 'COMPLETED', 'CANCELLED')"),
    ("orders", "ck_orders_payment_status",
     "payment_status IN ('UNPAID', 'PAID', 'FAILED', 'EXPIRED', 'REFUNDED')"),
    ("payments", "ck_payments_status",
     "status IN ('PENDING', 'PAID', 'FAILED', 'EXPIRED', 'REFUNDED')"),
)
INDEX = "uq_payments_successful_order"


def upgrade() -> None:
    op.execute("UPDATE orders SET status = upper(status)")
    op.execute("UPDATE payments SET status = CASE WHEN status = 'succeeded' "
               "THEN 'PAID' ELSE upper(status) END")
    op.add_column("orders", sa.Column("payment_status", sa.String(), nullable=False,
                                      server_default="UNPAID"))
    op.execute("UPDATE orders SET payment_status = 'PAID' WHERE EXISTS "
               "(SELECT 1 FROM payments WHERE order_id = orders.id AND status = 'PAID')")
    for table, name, condition in CHECKS:
        op.create_check_constraint(name, table, condition)
    op.drop_index(INDEX, table_name="payments")
    op.create_index(INDEX, "payments", ["order_id"], unique=True,
                    postgresql_where=sa.text("status = 'PAID'"))


def downgrade() -> None:
    op.drop_index(INDEX, table_name="payments")
    for table, name, _ in reversed(CHECKS):
        op.drop_constraint(name, table, type_="check")
    op.drop_column("orders", "payment_status")
    op.execute("UPDATE payments SET status = CASE WHEN status = 'PAID' "
               "THEN 'succeeded' ELSE lower(status) END")
    op.execute("UPDATE orders SET status = lower(status)")
    op.create_index(INDEX, "payments", ["order_id"], unique=True,
                    postgresql_where=sa.text("status = 'succeeded'"))
```

Chạy lệnh sau từ `be/` để tự động thêm đường dẫn vào `.git/info/exclude`, tạo đúng file migration từ khối code trên (hoặc đối chiếu nếu bạn đã tự dán tay) và kiểm tra với Git, Python, Alembic:

```powershell
$dst = "migrations/versions/af29b136ce80_local_payment_status.py"
$m = [regex]::Match((Get-Content -Raw -Encoding UTF8 README-MH02.md), '(?ms)^```python\r?\n(# LOCAL ONLY.+?)^```')
if (!$m.Success) { throw "Không đọc được khối migration trong README-MH02.md" }
$code = $m.Groups[1].Value
$exclude = git rev-parse --git-path info/exclude
$rule = "/be/$dst"
if (!(Test-Path $exclude) -or !(Select-String -LiteralPath $exclude -SimpleMatch $rule -Quiet)) {
    Add-Content -LiteralPath $exclude -Value ([Environment]::NewLine + $rule) -Encoding Ascii
}
if (Test-Path $dst) {
    $existing = (Get-Content -Raw -Encoding UTF8 $dst).Replace("`r`n", "`n").TrimEnd()
    if ($existing -ne $code.Replace("`r`n", "`n").TrimEnd()) {
        throw "File $dst đã tồn tại với nội dung khác. Kiểm tra trước, không ghi đè."
    }
} else {
    [IO.File]::WriteAllText((Join-Path $PWD $dst), $code, [Text.UTF8Encoding]::new($false))
}
git check-ignore -v -- $dst
if ($LASTEXITCODE) { throw "Migration chưa được Git bỏ qua" }
& $py -m py_compile $dst
if ($LASTEXITCODE) { throw "File migration lỗi cú pháp Python" }
& $py -m alembic heads
& $py -m alembic current
```

Phải có đúng một head `af29b136ce80` (`down_revision = "c81d4a902e11"`). Nếu `current` đã bằng `head`, đi thẳng tới bước 3.4.

### 3.3. Sao lưu rồi nâng cấp

Chỉ thao tác trên DB local được phép thay đổi. Kiểm tra trạng thái và tiền tệ trước khi chạy. Nếu dữ liệu khác hai bảng trống hoặc các giá trị cũ dự kiến (`pending_payment` ở orders, `succeeded` ở payments, tiền tệ `VND`), dừng để xác nhận cách chuyển dữ liệu với nhóm DB.

```powershell
docker exec cyclego-postgres psql -U cyclego -d cyclego -v ON_ERROR_STOP=1 `
  -c "SELECT status,currency,count(*) FROM orders GROUP BY status,currency;" `
  -c "SELECT status,currency,count(*) FROM payments GROUP BY status,currency;"
```

```powershell
if ($env:DB_NAME -cne "cyclego" -or $env:DB_HOST -ne "127.0.0.1" -or $env:DB_PORT -ne "15432") {
    throw "Sai DB local"
}
$dump = "cyclego_before_mh02_$(Get-Date -Format yyyyMMdd_HHmmss).dump"
docker exec cyclego-postgres pg_dump -U cyclego -d cyclego -Fc -f "/tmp/$dump"
if ($LASTEXITCODE) { throw "Sao lưu thất bại" }
docker cp "cyclego-postgres:/tmp/$dump" "$HOME\$dump"
if ($LASTEXITCODE -or !(Test-Path "$HOME\$dump") -or (Get-Item "$HOME\$dump").Length -le 0) {
    throw "Chưa có bản sao lưu hợp lệ"
}
Write-Host "Đã lưu $HOME\$dump"
& $py -m alembic upgrade head
if ($LASTEXITCODE) { throw "Migration lỗi. Dừng, giữ nguyên dữ liệu và bản sao lưu." }
```

### 3.4. Xác minh schema

```powershell
docker exec cyclego-postgres psql -U cyclego -d cyclego -v ON_ERROR_STOP=1 `
  -c "SELECT version_num FROM alembic_version;" `
  -c "SELECT is_nullable,column_default FROM information_schema.columns WHERE table_schema='public' AND table_name='orders' AND column_name='payment_status';" `
  -c "SELECT conname,pg_get_constraintdef(oid) FROM pg_constraint WHERE conname IN ('ck_orders_currency','ck_payments_currency','ck_orders_status','ck_orders_payment_status','ck_payments_status') ORDER BY conname;" `
  -c "SELECT indexdef FROM pg_indexes WHERE schemaname='public' AND indexname='uq_payments_successful_order';"
```

Kiểm tra revision `af29b136ce80`, cột `payment_status` có `is_nullable=NO` và mặc định `UNPAID`, đủ 5 CHECK theo [đặc tả thanh toán](../docs/tickets/payment-spec.md), unique index trên `order_id` với điều kiện `status = 'PAID'`.

### 3.5. Hoàn tác khi nhóm có migration chính thức

Không xóa file `af29b136ce80_local_payment_status.py` khi `alembic_version` trong DB vẫn đang ở `af29b136ce80`. Khi nhóm phát hành migration chính thức, hạ cấp trên DB local dùng để thử trước rồi mới xóa file local (lưu ý: hạ cấp sẽ xóa cột `orders.payment_status` và đổi trạng thái về dạng cũ; dùng bản sao lưu `.dump` ở bước 3.3 nếu cần khôi phục nguyên trạng):

```powershell
$env:DB_NAME = "cyclego"
if ($env:DB_HOST -ne "127.0.0.1" -or $env:DB_PORT -ne "15432") { throw "Sai DB local" }
& $py -m alembic downgrade c81d4a902e11
if ($LASTEXITCODE) { throw "Hạ cấp thất bại, giữ nguyên file migration để kiểm tra" }
Remove-Item -LiteralPath "migrations/versions/af29b136ce80_local_payment_status.py"
```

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

1. Mở [Swagger local](http://127.0.0.1:8888/docs). Đăng ký tài khoản thử bằng `POST /api/v1/auth/sign-up` với email, mật khẩu thử và số điện thoại giả. Bỏ trống logo.
2. Đăng nhập bằng `POST /api/v1/auth/sign-in`. Sao chép `data.access_token` vào **Authorize** rồi kiểm tra `GET /api/v1/auth/me` trả 200.
3. Mở PowerShell thứ hai tại gốc repo, chạy lại phần 1 và đặt `$env:DB_NAME = "cyclego"`. Dùng email vừa đăng nhập để tạo một đơn qua service đơn hàng. Không cần file `scripts_local`.

```powershell
$env:DB_NAME = "cyclego"
$env:MH02_EMAIL = Read-Host "Email tài khoản thử vừa đăng nhập"
@'
import os
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker
from app.core.config import configs as c
from app.model.shop import User, ProductVariant, Inventory
from app.repository.order_repository import OrderRepository
from app.schema.order_schema import OrderSnapshotCreate, OrderSnapshotItemCreate
from app.services.order_service import OrderSnapshotService

if (c.DB_HOST, c.DB_PORT, c.DB_NAME, c.DB_USER) != ("127.0.0.1", 15432, "cyclego", "cyclego"):
    raise SystemExit("Unexpected DB")
sessions = sessionmaker(create_engine(c.DATABASE_URI, echo=False, hide_parameters=True))
with sessions() as db:
    uid = db.scalar(select(User.id).where(
        User.auth_provider == "local", func.lower(User.email) == os.environ["MH02_EMAIL"].strip().lower()))
    sku = db.scalar(select(ProductVariant.id).join(Inventory, Inventory.variant_id == ProductVariant.id)
                    .where(ProductVariant.sku == "DEMO-HELMET", ProductVariant.is_active,
                           Inventory.on_hand > Inventory.reserved))
if uid is None or sku is None:
    raise SystemExit("Check the local account and DEMO-HELMET stock")
order = OrderSnapshotService(OrderRepository(sessions)).create_snapshot(uid, OrderSnapshotCreate(
    checkout_key="mh02-api-demo-1", recipient_name="MH02 Test", recipient_phone="0000000000",
    shipping_address_text="CycleGo local", items=[OrderSnapshotItemCreate(variant_id=sku, quantity=1)]))
print(order.order_code, order.total_minor, order.currency, order.status)
'@ | & $py -
```

Ghi lại **mã đơn và tổng tiền thực tế**. Với dữ liệu seed mặc định, một mũ có giá 300.000 VND. Chạy lại cùng `checkout_key` cho cùng người dùng sẽ dùng lại đơn. Muốn thử một đơn độc lập, đổi hậu tố khóa sau khi đã kiểm tra đơn trước.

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

Dừng API bằng **Ctrl+C**, đóng hai cửa sổ PowerShell để xóa biến môi trường của phiên. Kiểm tra `git status --short` và `git check-ignore -v migrations/versions/af29b136ce80_local_payment_status.py` từ `be/`. Khi báo kết quả, chỉ gửi mã đơn, số tiền, mã HTTP và số test đạt hoặc lỗi. Che thông tin đăng nhập, URL Checkout và dữ liệu cá nhân.
