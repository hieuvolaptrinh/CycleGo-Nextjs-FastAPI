# MH03 · Xác nhận thanh toán qua Stripe Webhook

**Mục tiêu** — Với một đơn có giữ hàng, chứng minh webhook hợp lệ chốt đúng tiền, trừ kho và giỏ đúng một lần. Trang chuyển hướng thành công và HTTP 200 riêng lẻ chưa chứng minh đơn đã trả tiền.

| Bạn cần làm gì? | Thực hiện | Dữ liệu bị thay đổi |
|---|---|---|
| Chạy 6 test webhook, không cần tài khoản Stripe | Mục 1–2 | Schema tạm trong `cyclego_test` |
| Thanh toán thử qua Stripe Sandbox | Mục 1, 3–7 | Tạo đơn demo, giữ rồi trừ kho và cập nhật giỏ trong `cyclego` local |
| Cấu hình bản deploy | Mục 8 | Cấu hình riêng của môi trường demo |
| Tìm nguyên nhân khi chưa thấy `PAID` | Mục 9 | Chỉ đọc dữ liệu |

[Hợp đồng thanh toán](../docs/tickets/payment-spec.md) · [Mở phiên MH02](README-MH02.md) · [Mã xử lý](app/services/payment_service.py) · [Kiểm thử MH03](tests/integration_tests/test_payment_webhook.py)

## 1. Chuẩn bị PowerShell trên Windows

Mở mỗi cửa sổ tại **gốc repo** đang có mã MH03. Dùng ba cửa sổ cho phần Sandbox. A chạy Stripe CLI, B chạy FastAPI, C tạo đơn và xem PostgreSQL. Các biến môi trường chỉ có hiệu lực trong cửa sổ đã đặt.

**Chạy đoạn dưới ở B và C**. Nếu chỉ chạy test tự động, dùng một cửa sổ. Cổng `8893` dành cho API từ source hiện tại, tránh nhầm với backend Docker ở `8888`.

```powershell
git branch --show-current
Set-Location be
$py = ".\.venv\Scripts\python.exe"
if (!(Test-Path $py)) {
    $py = Read-Host "Duong dan day du den python.exe trong venv backend"
}
if (!(Test-Path -LiteralPath $py)) { throw "Khong tim thay Python" }
& $py -c "import stripe, fastapi, pytest, psycopg2; print(stripe.VERSION)"
if ($LASTEXITCODE) { throw "Kiem tra venv va requirements.txt" }
docker port cyclego-postgres 5432/tcp
docker exec cyclego-postgres pg_isready -U cyclego -d cyclego
```

Nếu máy chưa có venv, xem [cài backend](README.md#chạy-local-trên-windows), cài `requirements.txt` rồi chạy lại. Khi dùng chung venv giữa các worktree, nhập đường dẫn tới Python, ví dụ `E:\6-TTCM-CNM-CycleGo\be\.venv\Scripts\python.exe`. Giữ thư mục làm việc là `be` của nhánh cần thử.

Chỉ tiếp tục khi đúng PostgreSQL local, cổng `127.0.0.1:15432` và `accepting connections`. Chạy tiếp ở **B và C**. Nhập mật khẩu database local khi được hỏi. Đừng dán mật khẩu vào dòng lệnh.

```powershell
$env:PYTHON_DOTENV_DISABLED = "1"
$env:PYTHONUTF8 = "1"
$env:DB = "postgresql"
$env:DB_HOST = "127.0.0.1"
$env:DB_PORT = "15432"
$env:DB_USER = "cyclego"
$env:DB_PASSWORD = ""
$env:PGPASSWORD = [Net.NetworkCredential]::new("", (Read-Host "PostgreSQL local" -AsSecureString)).Password
```

## 2. Chạy test tự động

**Không chạy pytest trên `cyclego`.** Fixture chung có thể xóa và tạo lại bảng. Dùng riêng `cyclego_test`. Nếu chưa có DB test, xem mục 2 của [MH02](README-MH02.md).

```powershell
$env:ENV = "test"
$env:DB_NAME = "cyclego_test"
docker exec cyclego-postgres psql -U cyclego -d cyclego_test -c "SELECT current_database(), current_user;"
if ($LASTEXITCODE -or $env:DB_NAME -cne "cyclego_test") { throw "Kiem tra DB test" }
& $py -m pytest --noconftest -v -rs --show-capture=no tests/integration_tests/test_payment_webhook.py
```

Kỳ vọng **6 passed, 0 skipped**. Bộ test tự ký nội dung, dùng SDK Stripe để xác minh và giả lập truy vấn Stripe. Các ca kiểm tra chữ ký và OpenAPI, gửi đồng thời, PaymentIntent đến trước, sai dữ liệu, hết hạn giữ hàng và rollback rồi thử lại.

Để kiểm tra thêm MH02, kho và dữ liệu đơn lúc mua, chạy trong cùng cửa sổ với DB test.

```powershell
if ($env:DB_NAME -cne "cyclego_test" -or $env:DB_HOST -ne "127.0.0.1") { throw "Sai DB test" }
& $py -m pytest --noconftest -q -rs --show-capture=no `
  tests/unit_tests/test_payment_session.py `
  tests/integration_tests/test_payment_checkout.py `
  tests/integration_tests/test_payment_webhook.py `
  tests/integration_tests/test_inventory_service.py `
  tests/integration_tests/test_order_snapshot.py
```

Kỳ vọng **48 passed** ở phiên bản MH03, đã bao gồm 6 test trên. Nếu chỉ cần test tự động, dừng tại đây.

## 3. Kiểm tra database demo trước khi tạo đơn

Ở **B và C**, sau mục 1, chọn DB demo local. Từ bước này không chạy pytest trong hai cửa sổ này.

```powershell
$env:ENV = "dev"
$env:DB_NAME = "cyclego"
```

Ở **C**, chạy các truy vấn chỉ đọc sau.

```powershell
docker exec cyclego-postgres psql -U cyclego -d cyclego -v ON_ERROR_STOP=1 `
  -c "SELECT current_database(), version_num FROM alembic_version;" `
  -c "SELECT status, payment_status, total_minor, currency FROM orders LIMIT 0;" `
  -c "SELECT payment_id, external_event_id, processing_status, processed_at FROM payment_events LIMIT 0;" `
  -c "SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint WHERE conname IN ('ck_orders_status','ck_orders_payment_status','ck_payments_status','uq_payment_events_external','uq_payments_session','uq_payments_transaction');" `
  -c "SELECT indexdef FROM pg_indexes WHERE schemaname='public' AND indexname='uq_payments_successful_order';" `
  -c "SELECT v.id, v.sku, i.on_hand, i.reserved, i.on_hand-i.reserved AS available FROM product_variants v JOIN inventory i ON i.variant_id=v.id WHERE v.sku='DEMO-HELMET' AND v.is_active;"
if ($LASTEXITCODE) { throw "Kiem tra schema truoc khi tao don" }
```

Kiểm tra đủ 6 ràng buộc, trạng thái viết hoa và index duy nhất theo `order_id` khi `status = 'PAID'`. Ghi lại **ID thực tế** của `DEMO-HELMET` và số kho ban đầu. Cần `available >= 1`. Nếu thiếu sản phẩm, kiểm tra dữ liệu demo trước khi tạo đơn.

> **Lưu ý về migration.** Tại commit `bca8e2f`, bộ migration trong Git lên đến `e9c6a1d0b8f2` nhưng DB tạo mới vẫn thiếu `orders.payment_status`. Máy từng thử MH02 có thể có revision local `af29b136ce80` ngoài Git. Nếu thiếu cột, index hoặc xuất hiện nhiều head, dừng phần thanh toán và đối chiếu với người phụ trách DB. Không tự dùng `stamp`, xóa migration hay chạy migration thử trên deploy.

## 4. Kết nối Stripe và mở API

### A · Chuyển tiếp webhook

```powershell
stripe.cmd --version
```

Nếu chưa có CLI, chạy `npm.cmd install -g @stripe/cli` rồi mở lại PowerShell. Dùng đuôi `.cmd` nếu PowerShell chặn `npm.ps1`. Nếu cài bản độc lập, thay `stripe.cmd` bằng `stripe.exe`. Xem [cài đặt Stripe CLI](https://docs.stripe.com/cli/install).

```powershell
stripe.cmd login
stripe.cmd listen --events "checkout.session.completed,payment_intent.succeeded" --forward-to http://127.0.0.1:8893/api/v1/payments/stripe/webhook
```

Chọn đúng tài khoản sandbox của MH02. Giữ A chạy và lấy khóa `whsec_…` do [stripe listen](https://docs.stripe.com/cli/listen) hiển thị. Không đưa khóa vào ảnh, Git hoặc tin nhắn.

### B · Khởi động FastAPI

Dùng khóa bí mật **test** của cùng sandbox và khóa ký từ A. Hai URL dưới dùng frontend local cổng `3333`. Đổi cổng nếu frontend chạy ở nơi khác.

```powershell
if ($env:DB_NAME -cne "cyclego" -or $env:DB_HOST -ne "127.0.0.1" -or $env:DB_PORT -ne "15432") { throw "Sai DB demo" }
$env:SECRET_KEY = [guid]::NewGuid().ToString("N")
$env:STRIPE_SECRET_KEY = [Net.NetworkCredential]::new("", (Read-Host "Stripe test secret" -AsSecureString)).Password
$env:STRIPE_WEBHOOK_SECRET = [Net.NetworkCredential]::new("", (Read-Host "Webhook secret tu A" -AsSecureString)).Password
if (!$env:STRIPE_SECRET_KEY.StartsWith("sk_test_") -or !$env:STRIPE_WEBHOOK_SECRET.StartsWith("whsec_")) { throw "Kiem tra khoa test" }
$env:STRIPE_SUCCESS_URL = "http://localhost:3333/checkout/result/{order_code}"
$env:STRIPE_CANCEL_URL = "http://localhost:3333/checkout/payment?order_code={order_code}&cancelled=1"
& $py -m uvicorn app.main:app --host 127.0.0.1 --port 8893 --no-access-log
```

### Trình duyệt · Swagger

1. Mở [Swagger của MH03](http://127.0.0.1:8893/docs). Trong `payments` phải có cả `checkout-session` và `webhook`.
2. Chọn `POST /api/v1/payments/stripe/webhook` → **Try it out**. Nhập `invalid-signature` vào `Stripe-Signature`, gửi `{}`. Kỳ vọng **400** với `invalid_stripe_webhook`. Webhook không yêu cầu JWT.
3. Dùng tài khoản **local dành cho thử nghiệm**. Nếu chưa có, đăng ký qua `POST /api/v1/auth/sign-up` với email, mật khẩu và số điện thoại thử. Đăng nhập qua `POST /api/v1/auth/sign-in`, dán `data.access_token` vào **Authorize**. Kiểm tra `GET /api/v1/auth/me` trả **200**.
4. Xem `GET /api/v1/cart`. Nếu chưa có mũ, gọi `POST /api/v1/cart/items` với `{"variant_id":3,"quantity":1}`, thay `3` bằng ID ở mục 3. Ghi lại số lượng thực tế trong giỏ sau khi thêm. Nếu gặp 401/403, kiểm tra lại phiên đăng nhập trước khi tạo đơn.

## 5. Tạo đơn và giữ hàng ở C

Chạy **một lần** khi A và B đã sẵn sàng. Dùng email vừa đăng nhập. Đoạn này tạo đơn qua service của CycleGo rồi giữ một mũ trong 36 phút. Mỗi lần chạy tạo một mã đơn mới. Nếu giữ hàng thất bại, đơn có thể đã được lưu. Kiểm tra mã vừa in trước khi thử lại.

```powershell
$env:MH03_EMAIL = Read-Host "Email tai khoan local tren Swagger"
@'
import os
from datetime import timedelta
from uuid import uuid4
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker
from app.core.config import configs as c
from app.model.shop import Inventory, ProductVariant, User
from app.repository.inventory_repository import InventoryRepository
from app.repository.order_repository import OrderRepository
from app.schema.order_schema import OrderSnapshotCreate, OrderSnapshotItemCreate
from app.services.inventory_service import InventoryService
from app.services.order_service import OrderSnapshotService

if (c.DB_HOST, c.DB_PORT, c.DB_NAME, c.DB_USER) != ("127.0.0.1", 15432, "cyclego", "cyclego"):
    raise SystemExit("Unexpected DB")
sessions = sessionmaker(create_engine(c.DATABASE_URI, hide_parameters=True))
with sessions() as db:
    uid = db.scalar(select(User.id).where(
        User.auth_provider == "local", func.lower(User.email) == os.environ["MH03_EMAIL"].strip().lower()))
    variant = db.scalar(select(ProductVariant.id).join(Inventory, Inventory.variant_id == ProductVariant.id)
                        .where(ProductVariant.sku == "DEMO-HELMET", ProductVariant.is_active,
                               Inventory.on_hand > Inventory.reserved))
if uid is None or variant is None:
    raise SystemExit("Check local account and DEMO-HELMET stock")
order = OrderSnapshotService(OrderRepository(sessions)).create_snapshot(uid, OrderSnapshotCreate(
    checkout_key="mh03-" + uuid4().hex, recipient_name="MH03 Test", recipient_phone="0000000000",
    shipping_address_text="CycleGo local", items=[OrderSnapshotItemCreate(variant_id=variant, quantity=1)]))
print(order.order_code, order.total_minor, order.currency, order.status)
with sessions.begin() as db:
    deadline = InventoryRepository(db).database_time() + timedelta(minutes=36)
    expiry = InventoryService(db).reserve(order.id, expires_at=deadline)
print("Held until", expiry)
'@ | & $py -
if ($LASTEXITCODE) { throw "Chua xac nhan giu hang" }
```

Ghi lại **mã đơn, tổng tiền VND và hạn giữ**. Cần thấy `PENDING_PAYMENT` và `Held until`. Mở phiên ngay để hạn giữ bao phủ thời gian Checkout.

## 6. Thanh toán và đối chiếu

### C · Chuẩn bị truy vấn dùng trước và sau thanh toán

Nhập mã vừa in. Chạy cả khối trong C để tạo hàm chỉ đọc. Giữ cửa sổ này mở.

```powershell
$orderCode = Read-Host "Ma don MH03"
function Show-MH03Order {
    if ($orderCode -cnotmatch '^CG-[0-9]{8}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$') { throw "Sai ma don" }
    docker exec cyclego-postgres psql -U cyclego -d cyclego -v ON_ERROR_STOP=1 `
      -c "SELECT o.order_code,o.status,o.payment_status,o.total_minor,o.currency,p.status AS payment,p.amount_minor,p.external_transaction_id IS NOT NULL AS has_transaction FROM orders o LEFT JOIN payments p ON p.order_id=o.id WHERE o.order_code='$orderCode';" `
      -c "SELECT r.variant_id,r.quantity,r.status,r.expires_at,i.on_hand,i.reserved FROM inventory_reservations r JOIN orders o ON o.id=r.order_id JOIN inventory i ON i.variant_id=r.variant_id WHERE o.order_code='$orderCode';" `
      -c "SELECT e.external_event_id,e.event_type,e.processing_status,e.processed_at FROM payment_events e JOIN payments p ON p.id=e.payment_id JOIN orders o ON o.id=p.order_id WHERE o.order_code='$orderCode' ORDER BY e.received_at;" `
      -c "SELECT count(*) AS paid_count FROM payments p JOIN orders o ON o.id=p.order_id WHERE o.order_code='$orderCode' AND p.status='PAID';"
}
Show-MH03Order
```

Trước khi trả tiền, kiểm tra đơn `PENDING_PAYMENT / UNPAID`, một dòng giữ `held` có hạn trong tương lai và `paid_count = 0`. Nếu không có dòng giữ, dừng tại đây.

### Swagger và Stripe Checkout

1. Trong Swagger, chọn `POST /api/v1/payments/stripe/checkout-session` → **Try it out**. Gửi `{"order_code":"CG-21122026-K7M3QX"}` sau khi thay bằng mã của bạn.
2. Kỳ vọng **200**, có `data.session_id` và `data.url`. Chạy `Show-MH03Order` ở C. Payment phải là `PENDING`. Mở `data.url` và so mã đơn, tổng tiền với mục 5. Số đồng VND phải khớp, không nhân 100.
3. Chỉ trên Checkout **test**, dùng [thẻ thử Stripe](https://docs.stripe.com/testing) `4242 4242 4242 4242`, hạn tương lai và CVC `123`. Chọn **Pay**. Không dùng thẻ thật.
4. Quan sát A nhận hai loại sự kiện, theo thứ tự bất kỳ. Ghi lại ID `evt_…` để tra cứu. B ghi `order_code`, `external_event_id` và `processing_status`. Không dùng `stripe trigger` với dữ liệu mẫu để kết luận về đơn vừa tạo.
5. Chờ webhook phản hồi rồi chạy lại ở C.

```powershell
Show-MH03Order
```

| Điểm kiểm tra | Kết quả đạt |
|---|---|
| Đơn và thanh toán | `status`, `payment_status` và `payment` đều `PAID`. Hai số tiền khớp, `has_transaction = t`, `paid_count = 1`. |
| Kho | `held` chuyển thành `captured`. Với đơn một mũ, `on_hand` và `reserved` mỗi cột giảm 1 so với ngay sau giữ hàng nếu không có giao dịch khác. |
| Sự kiện | Đúng một `processed`. Sự kiện thành công thứ hai của cùng giao dịch có thể là `already_processed`. Gửi lại cùng ID không thêm dòng. |
| Giỏ | Gọi lại `GET /api/v1/cart`. Mũ giảm 1, dòng hết số lượng biến mất, món khác giữ nguyên. |
| Chặn trả tiền lần hai | Gọi lại API tạo phiên với cùng mã và chủ đơn. Kỳ vọng **409** `order_not_payable`. Kiểm tra lại `paid_count = 1`. |

Nếu chỉ nhận **409**, vẫn phải xem DB. Phiên Stripe đã hoàn thành nhưng webhook chưa chốt cũng có thể trả 409.

## 7. Lưu minh chứng và kết thúc

- Lưu kết quả pytest, mã đơn, số tiền, phản hồi 400 khi sai chữ ký, trạng thái gửi webhook ở A và kết quả `Show-MH03Order` trước/sau. Che khóa, JWT, URL Checkout, dữ liệu cá nhân và thông tin thẻ.
- Dừng A và B bằng **Ctrl+C**, đóng các cửa sổ để xóa biến môi trường của phiên. Đơn đã thanh toán vẫn tồn tại trong DB demo.
- Nếu bỏ dở, ghi lại mã đơn và hạn giữ. Kiểm tra tiến trình giải phóng hàng hết hạn của môi trường trước khi tạo thêm đơn. Không sửa trạng thái thanh toán hoặc tồn kho bằng SQL.

## 8. Bàn giao cho người deploy

1. Kiểm tra schema như mục 3 bằng kết nối **đúng môi trường**. Dùng migration chính thức của nhóm. Không sao chép lệnh Docker local sang máy chủ. Kiểm tra luồng Checkout thực tế đã giữ hàng đến sau hạn phiên.
2. Trong Stripe Sandbox, đăng ký endpoint HTTPS công khai `https://<api-domain>/api/v1/payments/stripe/webhook`, nhận `checkout.session.completed` và `payment_intent.succeeded`. Proxy phải giữ nguyên body và header `Stripe-Signature`. Không yêu cầu JWT cho đường dẫn này.
3. Đặt `STRIPE_SECRET_KEY` của sandbox, `STRIPE_WEBHOOK_SECRET` **của endpoint vừa đăng ký** và hai URL `STRIPE_SUCCESS_URL`, `STRIPE_CANCEL_URL` của frontend demo trong cấu hình bảo mật của backend. Khóa ký của CLI local không dùng cho endpoint deploy. Khóa API cần tạo và đọc phiên Checkout, kể cả tra phiên theo PaymentIntent.
4. Khởi động lại backend. Tạo một đơn thử qua Checkout trên bản deploy, đối chiếu Stripe Dashboard, lịch sử đơn và kết quả mục 6. Bước này xác minh tích hợp trên deploy, tách riêng với kiểm thử local.

## 9. Xử lý tình huống thường gặp

| Dấu hiệu | Cách kiểm tra |
|---|---|
| Swagger thiếu webhook hoặc CLI báo lỗi kết nối | Kiểm tra B đang chạy đúng nhánh, cổng `8893` và đường dẫn `/api/v1/payments/stripe/webhook`. |
| 400 `invalid_stripe_webhook` | So nguồn khóa ký với nơi gửi. Kiểm tra chữ ký, đồng hồ máy, body gốc và JSON. Sau khi đổi biến môi trường, khởi động lại B. |
| 503 | Kiểm tra `STRIPE_WEBHOOK_SECRET` và khóa API test. Khi PaymentIntent đến trước, backend có thể cần tra cứu phiên Stripe. |
| 401/403 hoặc 404 khi tạo phiên | Đăng nhập lại ở đúng API sau khi khởi động B. Tài khoản phải là chủ đơn tạo tại C. |
| 200 nhưng đơn chưa `PAID` | `ignored` có thể do sự kiện ngoài phạm vi hoặc chưa trả tiền. `needs_review` có thể do sai phiên, mã, tiền, tiền tệ hoặc giữ hàng hết hạn. Đối chiếu trước khi thử lại. |
| 500 | Giao dịch bị rollback. Kiểm tra lỗi DB, quyền đọc phiên và kết nối Stripe. Sau khi sửa, kiểm tra lần gửi lại và xác nhận chỉ có một payment `PAID`. |

Nếu truy vấn theo mã đơn không có sự kiện, có thể sự kiện chưa liên kết được với payment. Ở C, tra trực tiếp bằng ID từ A. Thay `evt_EXAMPLE` bằng ID thực tế.

```powershell
docker exec cyclego-postgres psql -U cyclego -d cyclego -c "SELECT external_event_id,event_type,payment_id,processing_status,processed_at FROM payment_events WHERE method='stripe' AND external_event_id='evt_EXAMPLE';"
```

Một sự kiện `needs_review` đã ghi vào DB sẽ bị nhận diện là trùng khi gửi lại cùng ID. Cần đối soát với người phụ trách thanh toán, tránh yêu cầu khách trả tiền lần nữa khi Stripe đã ghi nhận giao dịch.
