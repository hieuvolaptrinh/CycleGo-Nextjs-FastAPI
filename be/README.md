# CycleGo Backend

FastAPI phục vụ API của CycleGo. Code dùng SQLModel và PostgreSQL, với Alembic quản lý schema. Xem các router đã đăng ký trong [API v1](app/api/v1/routes.py) và hợp đồng hiện hành tại `/api/openapi.json`.

Khi chạy Python trực tiếp, backend đọc `.env.local` tại gốc repo nếu có, nếu không sẽ đọc `be/.env`. Biến môi trường của tiến trình được ưu tiên. Không lưu secret vào `be/.env.local` vì Git theo dõi file này. Frontend dùng `fe/.env.local` với `NEXT_PUBLIC_API_URL=http://localhost:8888`. Compose trên host tiếp tục dùng `be/.env`.

## Chuẩn triển khai backend

Luồng chuẩn khi viết endpoint mới hoặc chỉnh luồng theo phạm vi đã chốt là `route → service → repository → PostgreSQL`. Schema API định nghĩa request và response ở ranh giới HTTP.

| Thành phần | Trách nhiệm |
| --- | --- |
| `router.py` | Khai báo endpoint, nhận dữ liệu đã được kiểm tra theo request schema, gọi service qua dependency injection và khai báo response schema, mã HTTP. |
| `service.py` | Xử lý quy tắc nghiệp vụ, kiểm tra điều kiện nghiệp vụ và phối hợp repository hoặc dịch vụ ngoài. Khi một thao tác ghi qua nhiều repository, dùng chung session và đặt ranh giới commit/rollback ở bên điều phối. |
| `repository.py` | Đọc và ghi dữ liệu qua SQLModel/SQLAlchemy. Tập trung query, cập nhật và khóa bản ghi tại đây. |
| `schemas.py` hoặc `app/schema/` | Dùng Pydantic mô tả request, kiểm tra kiểu và định dạng, mô tả response API. |
| `model.py` hoặc `app/model/` | Dùng SQLModel mô tả bảng, quan hệ và ràng buộc trong DB. |

- Đọc route, schema, service, repository và các nơi đang gọi trước khi sửa. Nếu chưa rõ yêu cầu, dữ liệu hoặc hành vi mong đợi, hỏi đúng chỗ vướng và chờ người dùng xác nhận trước khi viết phần code liên quan.
- Với tính năng mới hoặc thay đổi luồng nghiệp vụ/API, tóm tắt `request → kiểm tra nghiệp vụ → đọc/ghi dữ liệu → response` và các trường hợp lỗi cần chốt. Chờ người dùng xác nhận luồng trước khi code.
- Ưu tiên gọi lại hàm và dùng lại schema hiện có khi chúng đúng với hành vi cần dùng. Chỉ thêm hàm hoặc lớp khi phục vụ yêu cầu hiện tại. Giữ hợp đồng API, quyền truy cập, mã lỗi và hành vi hiện có ngoài phạm vi đã xác nhận.
- Sau khi sửa, kiểm tra qua endpoint được thay đổi và các nơi phụ thuộc có thể bị ảnh hưởng. Ghi rõ đường dẫn đã kiểm tra và các trường hợp chưa chạy được.

## Lần theo request

[app/main.py](app/main.py) khởi tạo FastAPI, gắn middleware và mount hai router tổng hợp [v1](app/api/v1/routes.py) và [v2](app/api/v2/routes.py). [Container](app/core/container.py) cấp repository, service và session PostgreSQL cho các endpoint đã wiring.

Hai router catalog dùng chung [CatalogService](app/services/catalog_service.py). Router khai báo schema HTTP, còn service gọi repository tương ứng để đọc danh mục hoặc sản phẩm.

| Luồng | Đọc theo thứ tự |
| --- | --- |
| Danh mục | [category.py](app/api/v1/endpoints/category.py) khai báo response bằng [category_schema.py](app/schema/category_schema.py) → `CatalogService.list_categories()` → [category_repository.py](app/repository/category_repository.py). |
| Danh sách và chi tiết sản phẩm | [product.py](app/api/v1/endpoints/product.py) dùng [product_schema.py](app/schema/product_schema.py) cho request và response → `CatalogService.list_products()` hoặc `get_product()` → [product_repository.py](app/repository/product_repository.py) truy vấn sản phẩm, SKU, tồn và ảnh. |
| Giữ, chốt và trả tồn kho | [inventory_service.py](app/services/inventory_service.py) → [inventory_repository.py](app/repository/inventory_repository.py). Bên gọi truyền cùng một `Session` với đơn hàng và chịu trách nhiệm commit hoặc rollback. Service khóa đơn và các dòng tồn theo thứ tự SKU. |
| Đăng nhập và hồ sơ | [v1/auth.py](app/api/v1/endpoints/auth.py) → [auth_service.py](app/services/auth_service.py) → [user_repository.py](app/repository/user_repository.py). [dependencies.py](app/core/dependencies.py) đọc JWT và lấy người dùng cho route yêu cầu đăng nhập. Đối chiếu schema của đúng phiên bản khi dùng route auth v2. |

Middleware bọc JSON thành công theo dạng `{success, message, data, errors}`. Exception handler dùng cùng cấu trúc với `success: false`, `data: null` và mã HTTP tương ứng. Validation trả `422`, với chi tiết theo trường trong `errors`. OpenAPI giữ cấu trúc chuẩn. Xem [middleware.py](app/core/middleware.py) và [exceptions_handler.py](app/core/exceptions_handler.py).

## Hợp đồng API danh mục và sản phẩm

| GET | Trường `data` |
| --- | --- |
| `/api/v1/categories` | Mảng danh mục gồm `id`, `name`, `slug`. |
| `/api/v1/products` | `items`, `page`, `page_size`, `total`. Mỗi sản phẩm xuất hiện một lần, theo ID giảm dần. |
| `/api/v1/products/{slug}` | Thông tin sản phẩm, thông số xe, ảnh chung, `variants` và `selected_variant_id`. Truyền `?variant_id=...` để chọn trước SKU. |

- Danh sách nhận `q`, `category` (slug), `product_type` (`bicycle` hoặc `accessory`), `min_price`, `max_price`, `in_stock`, `page` và `page_size`. `page` bắt đầu từ 1, `page_size` mặc định 12 và tối đa 100. Giá lọc tính bằng VND, lấy cả hai đầu mút. Với `in_stock=true`, cùng một SKU phải vừa khớp giá vừa còn hàng.
- Giá trên thẻ là khoảng giá của SKU khớp bộ lọc. `in_stock` xét toàn bộ SKU đang hiển thị của sản phẩm. `matching_in_stock` xét SKU khớp bộ lọc. Khi mở chi tiết từ thẻ, chuyển `matched_variant_id` thành query `variant_id`.
- Chi tiết ưu tiên SKU còn bán rồi đến giá thấp hơn khi thiếu `variant_id`. `available_quantity = on_hand - reserved`. SKU hết hàng vẫn có trong danh sách với số lượng 0. ID SKU thuộc sản phẩm khác hoặc đã ẩn trả `404`.

## Chạy local trên Windows

Chạy các lệnh PowerShell từ thư mục `be/`. Kiểm tra `python --version` trả Python 3.11, sau đó dùng Docker Compose và [requirements.txt](requirements.txt). Lệnh khởi tạo local dùng `be/database/docker-compose.yml`.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Điền `DB_PASSWORD` trong `.env`. Nếu dùng lại volume có sẵn, điền đúng `DB_NAME`, `DB_USER` và `DB_PASSWORD` của volume. Xác nhận `DB_HOST` và `DB_NAME` trỏ tới database local trước khi chạy migration hoặc seed. Thêm `SECRET_KEY` khi kiểm tra JWT.

```powershell
docker compose --env-file .env -f database/docker-compose.yml up -d --wait postgres
python -m venv .venv
$bePython = ".\.venv\Scripts\python.exe"
& $bePython -m pip install -r requirements.txt
& $bePython -m alembic upgrade head
& $bePython -m app.seed_shop
& $bePython -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8888
```

Trên shell POSIX, dùng `test -f .env || cp .env.example .env`, tạo môi trường bằng `python3.11 -m venv .venv` và dùng `.venv/bin/python` thay cho `& $bePython` trong các lệnh trên. Các lệnh Docker Compose dùng cùng tham số.

PostgreSQL local dùng cổng mặc định `15432`. Nếu cổng API `8888` đã được dùng, chọn cổng khác khi chạy Uvicorn và cập nhật URL kiểm tra. Tính năng upload logo cần MinIO, khởi động bằng `docker compose --env-file .env -f database/docker-compose.yml up -d minio`.

## MH03 · Webhook Stripe test

Xem [hướng dẫn kiểm thử MH03 trên Windows và bàn giao deploy](README-MH03.md).

1. Cấu hình [Checkout MH02](README-MH02.md) và đặt `STRIPE_WEBHOOK_SECRET` trong
   `be/.env` theo đúng endpoint test. Khởi động lại backend. Không ghi khóa vào Git.
2. Chuyển tiếp `checkout.session.completed`, `payment_intent.succeeded`, `payment_intent.payment_failed` và `checkout.session.expired` đến
   `POST /api/v1/payments/stripe/webhook`. Giữ nguyên nội dung yêu cầu và header
   `Stripe-Signature`. Endpoint không cần JWT. Nếu PaymentIntent đến trước, khóa API test
   cần có quyền đọc Checkout Sessions để xác định phiên tương ứng.
3. Dùng đơn có giữ hàng còn hiệu lực. Webhook đối chiếu mã đơn, số tiền VND và phiên
   trước khi chốt kho, trừ số lượng đã mua khỏi giỏ và đổi trạng thái sang `PAID`.
   Trang chuyển hướng thành công không xác nhận thanh toán.

HTTP 200 xác nhận đã nhận sự kiện. Tra `payment_events` theo `external_event_id` để
phân biệt `processed` (đã xử lý sự kiện, kiểm tra trạng thái đơn để xác nhận thanh toán), `already_processed` (đã chốt qua sự kiện khác),
`ignored` (ngoài phạm vi) và `needs_review` (cần đối soát, kể cả giữ hàng hết hạn).
Gửi lại cùng ID không tạo thêm bản ghi. Chữ ký sai trả 400, thiếu cấu hình trả 503.
Lỗi xử lý trả 500 và hoàn tác cả giao dịch để Stripe có thể gửi lại.

Từ `be/`, dùng PostgreSQL local riêng với `DB_NAME=cyclego_test` theo
[hướng dẫn kiểm thử MH02](README-MH02.md). Chạy
`python -m pytest --noconftest -q tests/integration_tests/test_payment_webhook.py`.
Các ca này ký nội dung tại chỗ và giả lập truy vấn Stripe, không cần khóa thật.

## MH06–MH08 · Thư xác nhận đơn

Chạy migration `f61cb0e7a802` trước khi bật backend mới. Dùng `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` và `MAILTRAP_SENDER` cho hộp thử Mailtrap. Không lưu credential trong Git.

Webhook xác nhận thanh toán ghi một yêu cầu gửi thư cho mỗi đơn, lấy email tài khoản tại thời điểm thanh toán. Sau commit, tác vụ nền khóa yêu cầu, chuyển sang `SENDING`, gửi thư rồi lưu `SENT` hoặc `FAILED`. Trạng thái và thời điểm gửi nằm trong `GET /api/v1/orders/{order_code}`. Chủ đơn có thể gọi `POST /api/v1/orders/{order_code}/resend-email` khi `can_resend_email` là true. HTTP 202 xác nhận tiếp nhận yêu cầu. Đơn thiếu email cần hỗ trợ thủ công.

Tác vụ chạy trong tiến trình ứng dụng. Nếu tiến trình dừng khi đang gửi, đối chiếu Mailtrap theo mã đơn trước khi xử lý bản ghi treo. Không tự phát lại thư khi chưa rõ SMTP đã nhận chưa. Xem [kịch bản nghiệm thu](../docs/handoff/mh09-mh10/README.md).

## Chatbot RAG

Đặt `GEMINI_API_KEY` trong `.env` trước khi chạy FastAPI. Chạy migration trên PostgreSQL có pgvector. Đăng nhập admin rồi mở `http://localhost:3333/admin/rag` để nạp văn bản hoặc JSON, xem đoạn đã tách và xóa tài liệu. Nạp lại cùng tên sẽ thay bản cũ. Nút Đồng bộ sản phẩm (`POST /api/v1/admin/rag/sync`) tạo embedding cho từng sản phẩm đang bán, bỏ qua sản phẩm không đổi và gỡ sản phẩm đã ẩn. API quản lý nằm ở `/api/v1/admin/rag/documents` và chỉ nhận admin. Khách hỏi bằng nút Tư vấn ở mọi trang cửa hàng, gọi `POST /api/v1/rag/chat`. Phản hồi có `answer`, `sources` và `products` (giá, tồn kho lấy trực tiếp từ DB theo tên hoặc SKU xuất hiện trong câu trả lời). Nếu đổi `RAG_EMBEDDING_MODEL`, cần tạo lại embedding cho các tài liệu cũ bằng cùng model.

## Kiểm tra thay đổi

Swagger UI ở `http://127.0.0.1:8888/docs`, OpenAPI JSON ở `/api/openapi.json`. Sau khi seed, kiểm tra lần lượt danh mục, danh sách và chi tiết từ terminal khác.

```powershell
$apiBase = "http://127.0.0.1:8888/api/v1"
(Invoke-RestMethod "$apiBase/categories").data
(Invoke-RestMethod "$apiBase/products?category=demo-mtb").data
(Invoke-RestMethod "$apiBase/products/demo-trail-x1").data
```

Với dữ liệu seed mới, lọc `min_price=4550000&max_price=4650000` sẽ khớp SKU L đỏ của Trail X1. Kết quả có `in_stock=true` vì SKU M đen vẫn còn hàng, và `matching_in_stock=false` vì SKU L đỏ đã hết. Thêm `in_stock=true` vào cùng bộ lọc thì danh sách rỗng.

- Để đổi schema DB của shop, sửa model trong [app/model/](app/model/), đăng ký model mới trong [app/model/shop.py](app/model/shop.py), rồi tạo và rà soát revision mới trong [migrations/versions/](migrations/versions/). Kiểm tra revision bằng `& $bePython -m alembic heads` và `& $bePython -m alembic current`.
- Khi tạo đơn `pending_payment`, gọi `InventoryService(session).reserve(order_id)` trong cùng giao dịch với đơn và các dòng đơn. Hạn mặc định là 35 phút tính theo giờ PostgreSQL sau khi khóa tồn kho. Bên gọi vẫn có thể truyền `expires_at` kèm múi giờ. Gọi lại cùng đơn và số lượng khi lượt giữ còn hiệu lực trả về hạn cũ.
- Checkout báo phí bằng `POST /api/v1/orders/shipping-quote` với `address_id` và `delivery_method` (`standard` hoặc `express`). Địa chỉ phải thuộc tài khoản và có đủ thông tin nhận hàng, gồm tỉnh/thành. Phí mặc định cho mọi địa chỉ là 60.000₫ giao thường và 120.000₫ giao nhanh, cấu hình qua `SHIPPING_STANDARD_FEE_MINOR` và `SHIPPING_EXPRESS_FEE_MINOR`.
- Khi tạo đơn, gửi thêm `delivery_method` và `expected_shipping_fee_minor` từ kết quả báo phí. Backend tính lại phí; nếu đã đổi thì trả `409 shipping_quote_changed` để khách xác nhận lại. Đơn thử lại cùng khóa giữ phương thức và phí đã lưu. Migration `d9c45be21a10` bổ sung phương thức giao hàng, gán `standard` cho đơn cũ và giữ nguyên số tiền của đơn cũ.
- `POST /api/v1/orders/quote` nhận cùng địa chỉ và phương thức giao, trả giá gốc từng dòng, tạm tính, ưu đãi được chọn, phí giao và tổng phải trả. Báo giá chỉ đọc giỏ, không giữ tồn. Checkout chọn một ưu đãi giảm nhiều nhất theo [promotion-rules.md](../docs/promotion-rules.md), hòa thì lấy ID nhỏ hơn. Combo cần đủ các sản phẩm và số lượng tối thiểu; VIP xét tổng `total_minor` của đơn `COMPLETED` cùng tài khoản. Phần trăm làm tròn xuống trên tiền hàng được áp dụng; phí giao giữ nguyên.
- Gửi `expected_total_minor` từ báo giá khi tạo đơn. Tổng thay đổi thì backend trả `409 checkout_quote_changed` để khách xem và xác nhận lại. Lượt tạo đơn thành công lưu mức giảm và tên ưu đãi tại thời điểm mua trong `order_discounts`. Thử lại cùng khóa giữ nguyên tổng và ưu đãi của đơn, kể cả khi chương trình đã hết hạn hoặc đổi tên.
- Báo giá còn có `quote_fingerprint` gắn với tài khoản, địa chỉ nhận hàng, SKU, số lượng, đơn giá, ưu đãi và phí giao. Frontend gửi lại dưới tên `expected_quote_fingerprint` để yêu cầu xác nhận khi nội dung đổi, kể cả tổng tiền giữ nguyên. Khách gọi lại cùng khóa sau khi đơn đã đóng nhận `409` kèm `errors[].order_code` để khôi phục đúng đơn.
- Giữ hàng cố định 35 phút từ khi đặt. Mở Stripe không gia hạn giữ hàng. Phiên hết hạn tự nhiên tại mốc muộn hơn giữa hạn giữ và 31 phút sau yêu cầu, tối đa 24 giờ. Khi hủy hoặc hết hạn, backend đóng phiên trước khi nhả kho. Nếu Stripe đã thu đủ tiền và hàng vẫn đang giữ, backend chốt đơn một lần, kể cả khi webhook đến muộn.
- Mở Stripe yêu cầu lượt giữ hàng còn hiệu lực, nếu hết hạn trả `409 order_reservation_expired`. `STRIPE_SUCCESS_URL` và `STRIPE_CANCEL_URL` hỗ trợ `{order_code}` để quay lại đúng đơn; URL cấu hình cũ vẫn được giữ khi không có mẫu này. Ví dụ production dùng `https://cyclego.vndtech.vn/account/orders?order_code={order_code}` và `https://cyclego.vndtech.vn/account/orders/{order_code}?cancelled=1`. Trạng thái trả tiền lấy từ API đơn hàng sau webhook.
- Chạy `& $bePython -m app.expire_inventory --limit 100` trên DB dev để giải phóng lượt giữ hết hạn. Mỗi giao dịch của lệnh xử lý một đơn.
- Compose gốc có tiến trình `inventory-expiry` chạy lệnh dọn hạn mỗi 30 giây sau khi backend sẵn sàng. Khởi động từ gốc repo bằng `docker compose --env-file be/.env up -d --build inventory-expiry`. Tiến trình tiếp tục thử ở lượt sau nếu một lượt dọn gặp lỗi. Nếu Stripe chưa xác nhận, giữ nguyên hàng và thử lại ở vòng sau. Sau 5 phút quá hạn, kiểm tra log `expiry_deferred` mức ERROR, đối chiếu mã đơn trong Stripe Sandbox và kiểm tra kết nối. Không nhả kho thủ công khi chưa xác minh. Nếu tiền về sau khi kho đã nhả, đối chiếu `needs_review` và xử lý hoàn tiền thủ công khi phù hợp.
- Khách có thể gọi `POST /api/v1/orders/{order_code}/cancel` để hủy đơn `PENDING_PAYMENT` và nhả tồn trong cùng giao dịch. Gọi lặp trả lại trạng thái `CANCELLED`; đơn đã trả tiền trả `409`, mã đơn của người khác trả `404`. Chi tiết đơn có thêm `reservation_status`, `expires_at` và `payment_needs_review`. Trạng thái `expired` có thể xuất hiện trước khi lượt dọn tiếp theo giải phóng tồn. Thanh toán đến muộn được giữ ở trạng thái chờ đối soát.
- Để kiểm tra riêng tồn kho, trỏ cấu hình DB tới PostgreSQL test có tên kết thúc bằng `_test` rồi chạy `& $bePython -m pytest --noconftest -q tests/integration_tests/test_inventory_service.py` từ `be/`. Mỗi ca tạo và dọn một schema riêng, không cần seed hay fixture của ứng dụng.
- Khi dùng `pytest`, kiểm tra `DB_HOST` và đặt `DB_NAME` thành database test local riêng đã tạo sẵn, ví dụ `cyclego_test`. Thiết lập này chỉ dùng cho phiên chạy test. [tests/conftest.py](tests/conftest.py) có fixture drop và tạo lại bảng.

[README dự án](../README.md) và [ERD](../docs/erd.mmd) ghi các quy tắc nghiệp vụ dự kiến cho Checkout, thanh toán và ưu đãi.

## TK02 / TK03: backend authentication

Configure a random `SECRET_KEY` in `be/.env` or the backend container environment.
Run `python -m alembic upgrade head` before starting the updated API. Migration
`c81d4a902e11` adds `auth_sessions`. Old tokens have no session ID: sign in again.

| Endpoint | Input / behavior |
| --- | --- |
| `POST /api/v1/auth/sign-up` | Form: `email`, `password`, `phone_number`; optional `full_name` and logo. Returns 201 with token and user. Role defaults to `customer`. |
| `POST /api/v1/auth/sign-in` | JSON: `email`, `password`. Returns token, expiry and user with `role`. |
| `GET /api/v1/auth/me` | Requires `Authorization: Bearer <token>`. |
| `POST /api/v1/auth/sign-out` | Revokes the bearer token's login session. Replaying it is rejected; other sessions remain valid. |
| `GET /api/v1/auth/admin/me` | Requires a valid session and database role `admin`. Customer gets 403. |

The existing `/api/v1/user/{user_id}` management routes use the same admin guard.
Public signup and profile updates cannot assign roles. Admin accounts must be
provisioned by a database administrator. V2 auth tokens use the same sessions and
can be revoked through v1 sign-out; V2 sign-up keeps JSON input and HTTP 200.

Duplicate local email returns 400 (`Email is already registered`); matching ignores
case and surrounding whitespace. Incorrect credentials return 403 (`Incorrect email
or password`). Invalid, expired and revoked tokens return 403. Missing credentials
are rejected by HTTPBearer. Passwords require at least 6 characters and at most 72
UTF-8 bytes and are stored as bcrypt hashes. Expired sessions are removed at login.

Run `python -m pytest tests/integration_tests/test_auth_router.py` against a dedicated
PostgreSQL database whose `DB_NAME` contains `test`. The fixture drops and recreates
its tables. Checks cover duplicate email, wrong credentials, password validation,
session revocation and isolation, guest access, admin permissions and role changes,
and v2/OpenAPI contracts.

## TK06: hồ sơ và địa chỉ

API self-service, migration, UI tài khoản/Checkout và hướng dẫn kiểm thử được mô tả trong [README-TK06.md](README-TK06.md).

## TK07: chỉnh sửa hồ sơ cá nhân

Validation tên/số điện thoại, lỗi theo trường, trạng thái lưu và bằng chứng tải lại được mô tả trong [README-TK07.md](README-TK07.md).

## VH02 admin categories

Run `python -m alembic upgrade head` before using the admin category API.
Migration `a177c0de0001` adds a unique index on `lower(btrim(categories.name))`.
If existing names collide after trimming and case folding, the migration fails.
Review and resolve those names before retrying.

All routes require an admin bearer token. Responses use the existing API envelope.

| Method | Route | Request / response |
| --- | --- | --- |
| GET | `/api/v1/admin/categories?page=1&page_size=12` | `items, page, page_size, total`, each item includes `product_count` |
| POST | `/api/v1/admin/categories` | JSON `name, slug`, returns the created category with HTTP 200 |
| PATCH | `/api/v1/admin/categories/{id}` | JSON `name` and/or `slug`, returns the updated category with HTTP 200 |
| DELETE | `/api/v1/admin/categories/{id}` | HTTP 200 with `id, deleted` for an empty category |

Slug values use lowercase ASCII letters, digits and single hyphens between segments.
Names are trimmed and compared case-insensitively. Duplicate names or slugs return
409. Product counts include inactive products. Deleting a category with products
returns 409 with the count. Empty categories are physically deleted as agreed for
#177. Successful writes log only the admin ID, action, resource and record ID.

On a dedicated test database, run
`python -m pytest tests/integration_tests/test_admin_category.py tests/unit_tests/test_admin_category_schema.py -q`.
The integration fixture recreates tables. Tests cover the public catalog response,
permissions, rollback, pagination and concurrent writes.

## VH03 admin products

All routes require an admin bearer token and use the existing API envelope.

| Method | Route | Request / response |
| --- | --- | --- |
| GET | `/api/v1/admin/brands` | Read-only brand list for product forms |
| GET | `/api/v1/admin/products?page=1&page_size=12` | Paginated product list with price range, stock totals and `has_orders`. Optional filters include `q`, `category_id`, `brand_id`, `product_type` and `is_active`. |
| GET | `/api/v1/admin/products/{id}` | Full admin product detail with `bicycle_specs` and shared `image_urls` |
| POST | `/api/v1/admin/products` | Creates a `bicycle` (optional `bicycle_specs`) or `accessory`, default SKU + inventory row and shared image URLs (HTTP 200) |
| PATCH | `/api/v1/admin/products/{id}` | Updates product fields, `unit_price_minor`, `bicycle_specs`, `is_active` or shared `image_urls` (HTTP 200) |
| DELETE | `/api/v1/admin/products/{id}` | Soft-deletes (`is_active = false`) if referenced by orders/reservations/carts/promotions; otherwise hard-deletes (HTTP 200) |

Successful creates, updates and deletes log only `admin_id`, action, resource and
record ID via `app.util.admin_audit.log_admin_change`.

On a dedicated test database, run
`python -m pytest tests/integration_tests/test_admin_product.py tests/unit_tests/test_admin_product_schema.py -v`.
