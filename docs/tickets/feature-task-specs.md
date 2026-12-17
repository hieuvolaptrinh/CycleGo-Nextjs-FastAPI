# Feature & Task specs — CycleGo v1.0 · đợt 1: DB, PROD, INV, CHK (Hữu Huy)

Feature theo `feature.md`, Task theo `task.md`. Nguồn: PRD 2.0, README, Sheet, mã nguồn `main`.
Task tương ứng 1 PR, AC kiểm thử được độc lập. Đường lỗi ghi trong Acceptance criteria.

## DB-1 · Mô hình dữ liệu và dữ liệu mẫu · #50 · huuhuy

Nền tảng dữ liệu của cả dự án: ERD, migration và seed cho mọi module phía sau (đầu ra `HH01`, `HH02`).

**Scope**
- ERD 20 bảng (19 commerce + `users`) với PK/FK/UK và ràng buộc đa cột theo README.
- Migration Alembic chạy được trên database trống, chuỗi kết thúc `f4a2c6e81b30`.
- Seed 3 SKU mẫu đúng giá/tồn, có một SKU hết hàng sẵn.

**Out of scope**
- Dữ liệu production, tối ưu hiệu năng, module di sản.

**Acceptance criteria**
- **AC-1** Làm theo README từ môi trường sạch: `docker compose` (postgres + adminer) → `alembic upgrade head` → seed → DB đủ 20 bảng; 3 SKU đúng giá/tồn: `DEMO-X1-M-BLK` tồn 1, `DEMO-X1-L-RED` tồn 0, `DEMO-HELMET` tồn 8.
- **AC-2** Chạy seed lần thứ hai → không nhân đôi bản ghi, giá và tồn của SKU đã có giữ nguyên.
- Đường lỗi:
- **AC-3** Database cũ có email trùng sau khi chuẩn hóa → migration dừng với thông báo rõ từng tài khoản, không ghi dữ liệu nửa vời.

**Done when**
- Mọi Task con đã đóng.
- Kiểm tra thủ công: Hữu Huy dựng lại từ DB trống trên máy mình và chụp trạng thái Adminer.

Priority: P1 · Depends on: — · Milestone: CycleGo v1.0

## DB-1a · Vẽ ERD và chốt quan hệ dữ liệu · #114 · huuhuy

Lưu thiết kế dữ liệu đích (`HH01`): sơ đồ quan hệ đủ để migration `DB-1b` triển khai đúng.

**Scope**
- `docs/erd.mmd` + `docs/images/erd.png`: 20 bảng, PK/FK/UK, quan hệ `||`/`o{`/`|{` đúng README.
- Ghi chú ràng buộc đa cột (duy nhất `(auth_provider, provider_subject)`, `(cart_id, variant_id)`, `(order_id, variant_id)`, `(method, external_event_id)`…).

**Out of scope**
- Migration và seed — `DB-1b` (#115).

**Acceptance criteria**
- **AC-1** ERD hiển thị đủ 20 bảng, mỗi bảng có khóa chính và khóa ngoại đúng bảng đối chiếu trong README (manual: đối chiếu từng nhóm bảng tài khoản → ưu đãi).
- **AC-2** Mỗi ràng buộc duy nhất nhiều cột trong README xuất hiện dưới dạng ghi chú trên ERD.
- **AC-3** Vòng đời sản phẩm (xóa danh mục còn sản phẩm bị chặn; SKU đã mua chuyển ẩn bán) được ghi chú trên sơ đồ.

**Done when**
- Có test tự động: không áp dụng (artifact tài liệu, manual) — reviewer đối chiếu ERD với `be/app/commerce/*/model.py` hiện có trên `main`.

Priority: P1 · Depends on: — · Milestone: CycleGo v1.0

## DB-1b · Tạo migration và dữ liệu mẫu · #115 · huuhuy

Khởi tạo PostgreSQL từ đầu kèm dữ liệu mẫu dùng chung cho API và Checkout (`HH02`).

**Scope**
- Migration `be/migrations` kết thúc `f4a2c6e81b30`; khởi tạo qua `be/database/docker-compose.yml` (postgres + adminer 9118), cấu hình từ `be/.env`.
- Seed `python -m app.seed_shop`: hãng Trail Demo + ảnh, Trail X1 có `bicycle_specs` (29 inch, khung nhôm, phanh đĩa, 18 tốc độ), 3 SKU.

**Out of scope**
- Dữ liệu demo cho RAG — `RAG-1` (#96).

**Acceptance criteria**
- **AC-1** Database trống → `alembic upgrade head` + seed thành công; bảng `product_variants` có đúng 3 SKU với giá 4.500.000/4.600.000/300.000 và tồn 1/0/8 (kiểm qua Adminer).
- **AC-2** Chạy seed lần 2 → số bản ghi không đổi, giá/tồn giữ nguyên.
- Đường lỗi:
- **AC-3** Chạy seed khi thiếu `DB_PASSWORD` trong `be/.env` → lỗi cấu hình rõ ràng, không tạo bảng rác.
- **AC-4** Migration trên DB cũ có email trùng sau chuẩn hóa → dừng và liệt kê tài khoản xung đột, không tự gộp.

**Done when**
- Có test tự động: seed idempotent chạy được trong `pytest` với DB test.
- PR liệt kê tên test và lệnh dựng lại trong README khớp thực tế.

Priority: P1 · Depends on: #114 · Milestone: CycleGo v1.0

## PROD-1 · Duyệt và lọc danh mục sản phẩm · #51 · huuhuy

Khách ẩn danh xem danh mục, tìm và lọc sản phẩm (FR-2; mã `HH03`).

**Scope**
- `GET /api/v1/categories` trả `id`, tên, `slug`.
- `GET /api/v1/products` phân trang + lọc `q`, `category`, `product_type`, khoảng giá, `in_stock`.

**Out of scope**
- Tìm theo SKU, sắp xếp tùy chọn — để Phase sau.
- Chi tiết biến thể — `PROD-2` (#52).

**Acceptance criteria**
- **AC-1** `GET /api/v1/products` trả `items`, `page`, `page_size`, `total`; thứ tự ID giảm dần; mỗi sản phẩm chỉ một lần.
- **AC-2** `?q=Trail&category=demo-mtb&min_price=4550000&max_price=4650000` trên dữ liệu seed trả đúng Trail X1 với giá của SKU L đỏ; `in_stock=true` cho danh sách rỗng khi L đỏ hết hàng.
- **AC-3** `page_size` giới hạn tối đa 100; `page` bắt đầu từ 1.
- Đường lỗi:
- **AC-4** Từ khóa lạ → `items` rỗng, `total=0`, status 200.

**Done when**
- Mọi Task con đã đóng; `pytest` phủ các bộ lọc trên dữ liệu seed.

Priority: P1 · Depends on: #50 · Milestone: CycleGo v1.0

## PROD-1a · Làm API danh mục và tìm kiếm · #116 · huuhuy

API đọc danh mục và danh sách sản phẩm (`HH03`), một PR hoàn chỉnh.

**Scope**
- Router + repository + schemas cho `categories` và `products` trong `be/app/commerce/product/`, `category/`; đăng ký ở `be/app/api/v1/routes.py`.
- Phân trang, lọc theo đúng contract của `PROD-1`.

**Out of scope**
- Endpoint chi tiết `/{slug}` — `PROD-2a` (#117).

**Acceptance criteria**
- **AC-1** `GET /api/v1/categories` trả 200 với danh sách có `id`, `name`, `slug`.
- **AC-2** `GET /api/v1/products?q=Trail&category=demo-mtb&min_price=4550000&max_price=4650000` trả đúng dữ liệu seed như `PROD-1` AC-2.
- **AC-3** `product_type=bicycle` chỉ trả xe; `product_type=accessory` chỉ trả phụ kiện.
- Đường lỗi:
- **AC-4** `q` không khớp sản phẩm nào → 200 với `items: []`, `total: 0`.

**Done when**
- `pytest` có test cho từng bộ lọc và phân trang; PR có `Closes #116`.

Priority: P1 · Depends on: #115 · Milestone: CycleGo v1.0

## PROD-2 · Chi tiết sản phẩm theo biến thể · #52 · huuhuy

Khách xem chi tiết mẫu xe, chọn size/màu và thấy đúng giá/tồn (FR-2; mã `HH04`).

**Scope**
- `GET /api/v1/products/{slug}`: hãng, thông số xe, ảnh chung, danh sách SKU hiển thị, `selected_variant_id`.
- `matched_variant_id` nối danh sách → chi tiết; `available_quantity = on_hand − reserved`.

**Out of scope**
- CRUD admin — `ADMIN-3`/`ADMIN-4` (#92/#93).
- Thêm vào giỏ — `UI-5` (#86).

**Acceptance criteria**
- **AC-1** `GET /api/v1/products/{slug}` trả 200: hãng, thông số, ảnh chung, danh sách SKU kèm giá và `available_quantity`; SKU hết hàng vẫn có trong danh sách với số lượng 0.
- **AC-2** Gọi với `variant_id` từ `matched_variant_id` của danh sách → `selected_variant_id` đúng SKU đã thấy.
- **AC-3** Mở chi tiết trực tiếp → ưu tiên SKU còn bán, sau đó giá thấp hơn.
- Đường lỗi:
- **AC-4** `variant_id` thuộc mẫu khác hoặc đã ẩn → `404`, không lộ dữ liệu SKU.

**Done when**
- Mọi Task con đã đóng; `pytest` phủ 4 AC trên dữ liệu seed.

Priority: P1 · Depends on: #50 · Milestone: CycleGo v1.0

## PROD-2a · Lấy chi tiết theo biến thể · #117 · huuhuy

API chi tiết sản phẩm theo biến thể (`HH04`), một PR hoàn chỉnh.

**Scope**
- `GET /api/v1/products/{slug}` trong `be/app/commerce/product/`; dùng `inventory` để tính `available_quantity`.

**Out of scope**
- Sửa bảng tồn kho — Epic INV.

**Acceptance criteria**
- **AC-1** Đổi size hoặc màu (gọi với `variant_id` khác) → trả đúng SKU, ảnh riêng nếu có (fallback ảnh chung), đơn giá và `available_quantity`.
- **AC-2** SKU `DEMO-X1-L-RED` (tồn 0) xuất hiện trong danh sách biến thể với `available_quantity: 0`.
- Đường lỗi:
- **AC-3** `variant_id` của SKU đã ẩn hoặc mẫu khác → `404` với message rõ, không trả dữ liệu sản phẩm khác.

**Done when**
- `pytest` phủ 3 AC; PR có `Closes #117`.

Priority: P1 · Depends on: #115 · Milestone: CycleGo v1.0

## INV-1 · Giữ hàng theo SKU · #53 · huuhuy

Tồn kho có thể bán = `on_hand − reserved`; giữ hàng tranh chấp an toàn (FR-5; mã `HH05`).

**Scope**
- `inventory_reservations`: duy nhất `(order_id, variant_id)`, số lượng dương, `0 ≤ reserved ≤ on_hand`.
- Giữ đủ cả đơn trong cùng transaction với bên gọi, khóa SKU theo thứ tự ID.

**Out of scope**
- Chốt tồn sau thanh toán, nhả khi hết hạn — `INV-2` (#54).
- Đa kho, kiểm kê.

**Acceptance criteria**
- **AC-1** Hai yêu cầu giữ cùng SKU còn 1 → đúng một lượt giữ thành công, lượt kia báo thiếu hàng.
- **AC-2** Giỏ yêu cầu vượt tồn → lỗi kèm danh sách SKU, số lượng yêu cầu, số lượng còn bán; không ghi lượt giữ một phần.
- **AC-3** Sau giữ thành công, `available_quantity` của SKU giảm đúng số lượng giữ.

**Done when**
- Mọi Task con đã đóng; `pytest` có test tranh chấp đồng thời (2 luồng cùng SKU).

Priority: P1 · Depends on: #52 · Milestone: CycleGo v1.0

## INV-1a · Kiểm tra và giữ hàng theo SKU · #118 · huuhuy

Nghiệp vụ kiểm tra và giữ hàng (`HH05`), một PR trong `be/app/commerce/inventory/`.

**Scope**
- `service.py`: kiểm tra tồn theo dòng đơn, khóa SKU theo ID, tạo `inventory_reservations` trong transaction của bên gọi.
- Lỗi thiếu hàng trả cấu trúc `{sku, requested, available}`.

**Out of scope**
- Chốt/nhả tồn — `INV-2a` (#119).

**Acceptance criteria**
- **AC-1** Hai luồng giữ đồng thời cùng SKU còn 1 (test song song) → một lượt thành công, một lượt lỗi; `reserved` tổng bằng 1.
- **AC-2** Yêu cầu giữ 5 SKU còn 3 → lỗi kèm `{sku: DEMO-X1-M-BLK, requested: 5, available: 1}` dạng đúng; không có bản ghi reservation nào được tạo.
- **AC-3** Gọi lại với cùng đơn khi lượt giữ còn hiệu lực → trả hạn giữ ban đầu, không nhân đôi bản ghi.

**Done when**
- `pytest` gồm test race-condition; PR có `Closes #118`.

Priority: P1 · Depends on: #117 · Milestone: CycleGo v1.0

## INV-2 · Chốt và nhả tồn kho · #54 · huuhuy

Chốt tồn một lần sau thanh toán, nhả tồn khi hủy hoặc hết hạn 15 phút (FR-5; mã `HH06`).

**Scope**
- Chốt: trừ cả `on_hand` và `reserved`, cùng giao dịch với đổi trạng thái đơn.
- Nhả: giảm `reserved` khi hủy đơn hoặc hết hạn giữ; CLI `app.commerce.inventory.expire`.

**Out of scope**
- Đối chiếu thanh toán đến trễ — Epic PAY (`MH04`).
- Gửi thư khi hủy — Epic MAIL.

**Acceptance criteria**
- **AC-1** Thanh toán thành công → `on_hand` và `reserved` cùng giảm đúng số lượng mua, chỉ một lần.
- **AC-2** Đơn bỏ dở sau 15 phút → `python -m app.commerce.inventory.expire --limit 100` đưa `reserved` về 0, SKU bán lại được.
- **AC-3** Hủy đơn còn giữ → `reserved` giảm, `on_hand` không đổi.
- Đường lỗi:
- **AC-4** Webhook lặp gọi chốt lần hai → không trừ thêm; trạng thái xử lý ghi nhận đối soát.

**Done when**
- Mọi Task con đã đóng; `pytest` phủ chốt/nhả/hết hạn.

Priority: P1 · Depends on: #53 · Milestone: CycleGo v1.0

## INV-2a · Chốt tồn khi thanh toán được xác minh · #119 · huuhuy

Chốt tồn (`HH06`, phần capture), một PR trong `be/app/commerce/inventory/`. Tách từ INV-2a cũ ngày
16/12/2026 theo quy ước task nhỏ (~20–30 file/PR) — phần nhả/expire chuyển sang `INV-2b` (#204).

**Scope**
- `service.py`: capture — trừ cả `on_hand` + `reserved` theo số lượng đã mua, trong cùng giao dịch với bên gọi.
- Đối soát: capture khi `reserved` đã về 0 → ghi `needs_review`, không âm tồn.

**Out of scope**
- Nhả tồn khi hủy + expire — `INV-2b` (#204).
- Đổi trạng thái đơn — `ORD-2`/`ORD-5` (#66/#68).

**Acceptance criteria**
- **AC-1** Capture SKU còn 1 → `on_hand` 0, `reserved` 0; gọi lần hai cho cùng đơn → không đổi (idempotent).
- Đường lỗi:
- **AC-2** Capture khi `reserved` đã về 0 (hàng đã nhả) → không âm `on_hand`; ghi trạng thái `needs_review` để đối soát.

**Done when**
- `pytest` phủ 2 AC; PR có `Closes #119`.

Priority: P1 · Depends on: #118, #151 · Milestone: CycleGo v1.0

## INV-2b · Nhả tồn khi hủy và expire giữ hết hạn · #204 · huuhuy

Nhả tồn (`HH06`, phần release/expire), một PR trong `be/app/commerce/inventory/`. Tạo mới ngày
16/12/2026 khi tách INV-2a theo quy ước task nhỏ.

**Scope**
- `service.py`: release — giảm `reserved` về giá trị trước giữ, `on_hand` không đổi, trong giao dịch.
- `expire.py`: CLI `python -m app.commerce.inventory.expire --limit 100`, mỗi giao dịch một đơn, ghi log.

**Out of scope**
- Đổi trạng thái đơn — `ORD-2`/`ORD-5` (#66/#68).
- Tự động hóa lịch chạy expire — DEPLOY (`HI02`/`HI08`).

**Acceptance criteria**
- **AC-1** Release đơn giữ 2 SKU → `reserved` hai SKU về giá trị trước giữ; `on_hand` không đổi; SKU bán lại được.
- **AC-2** Hủy đơn còn giữ → `reserved` giảm, `on_hand` không đổi.
- **AC-3** Lượt giữ quá 15 phút → CLI expire nhả đúng lượt đó, ghi log đơn đã xử lý.
- Đường lỗi:
- **AC-4** Expire gặp lượt giữ đã được capture → không đổi gì, ghi log bỏ qua — chạy lại không phát sinh tác dụng phụ.

**Done when**
- `pytest` phủ release + expire (gồm test chạy lại 2 lần); PR có `Closes #204`.

Priority: P1 · Depends on: #118 · Milestone: CycleGo v1.0

## CHK-1 · Trang xác nhận đơn · #55 · huuhuy

Trang Checkout: đọc giỏ, chọn địa chỉ, xem phí giao trước khi xác nhận (FR-4; mã `HH07`).

**Scope**
- Trang `/checkout` đọc giỏ hiện tại, hiển thị món, tạm tính.
- Chọn địa chỉ mặc định hoặc nhập mới (dùng API hồ sơ/sổ địa chỉ của AU).
- Hiển thị phí giao trước nút xác nhận.

**Out of scope**
- Tính tổng ở server và mở Stripe — `CHK-2` (#56).
- CRUD sổ địa chỉ — `AU-4` (#60).

**Acceptance criteria**
- **AC-1** Giỏ có xe size M + mũ → Checkout hiển thị đúng hai dòng, số lượng, tạm tính.
- **AC-2** Chọn địa chỉ mặc định → form điền đúng; đổi địa chỉ mặc định ở hồ sơ rồi quay lại → Checkout điền địa chỉ mới.
- **AC-3** Phí giao hiển thị trước khi bấm xác nhận.
- Đường lỗi:
- **AC-4** Người chưa đăng nhập mở Checkout → được yêu cầu đăng nhập, không lộ dữ liệu giỏ người khác.

**Done when**
- Mọi Task con đã đóng; kiểm tra thủ công trên trình duyệt theo `HN02`.

Priority: P1 · Depends on: #52, #60 · Milestone: CycleGo v1.0

## CHK-1a · Dựng trang xác nhận đơn · #120 · huuhuy

Trang Checkout đọc giỏ + địa chỉ + phí giao (`HH07`), một PR frontend + glue API.

**Scope**
- Trang Checkout trong `fe/app` theo `design-system.md`; nối API giỏ và địa chỉ.
- Hiển thị phí giao từ cấu hình server.

**Out of scope**
- Tạo đơn và mở Stripe — `CHK-2a` (#121).

**Acceptance criteria**
- **AC-1** Giỏ seed (xe size M + mũ) → trang hiển thị đúng hai dòng, tạm tính khớp API giỏ.
- **AC-2** Địa chỉ mặc định điền sẵn; chọn địa chỉ khác cập nhật form.
- **AC-3** Phí giao hiển thị trước xác nhận; tổng tạm = tiền hàng + phí giao.
- Đường lỗi:
- **AC-4** Giỏ trống mở `/checkout` → thông báo + nút quay lại cửa hàng, không gọi API tạo đơn.

**Done when**
- Kiểm tra thủ công (manual) trên desktop 1366px và mobile 390px; `npm run build` xanh.

Priority: P1 · Depends on: #116, #132 · Milestone: CycleGo v1.0

## CHK-2 · Tính tổng tiền và mở thanh toán · #56 · huuhuy

Server tính lại tiền, tạo đơn idempotent, mở phiên Stripe (FR-4; mã `HH08`, `HH09`).

**Scope**
- FastAPI kiểm tra lại giá + tồn, tạo đơn `pending_payment` + giữ hàng trong cùng transaction.
- Idempotent theo `checkout_key`: cùng nội dung → cùng mã đơn; khác nội dung → xung đột.
- Áp ưu đãi vào số tiền phải trả, hiển thị giá gốc – giảm – phí giao – tổng cuối.
- Mở phiên Stripe test với số tiền đã lưu.

**Out of scope**
- Xử lý webhook — `PAY-3` (#73).
- Quy tắc ưu đãi — Epic PROMO (`DH01`–`DH05`).

**Acceptance criteria**
- **AC-1** Xác nhận một lần → nhận một mã đơn; bấm lại → vẫn mã đơn đó, không sinh đơn thứ hai.
- **AC-2** Tổng tiền = tiền hàng − giảm + phí giao, tính ở server; số tiền phiên Stripe trùng tổng đơn.
- **AC-3** Khi có combo/VIP → hiển thị tên ưu đãi + số tiền giảm, trùng khớp giữa Checkout, đơn và Stripe.
- Đường lỗi:
- **AC-4** Cùng `checkout_key` với nội dung giỏ khác → trả lỗi xung đột, không tạo đơn mới.
- **AC-5** Một dòng thiếu hàng lúc xác nhận → toàn bộ giao dịch hoàn tác, không có đơn, không có lượt giữ.

**Done when**
- Mọi Task con đã đóng; `pytest` phủ idempotent + hoàn tác thiếu hàng.

Priority: P1 · Depends on: #54, #64 · Milestone: CycleGo v1.0

## CHK-2a · Tính tổng ở FastAPI và mở Stripe · #121 · huuhuy

Tạo đơn + mở phiên Stripe từ Checkout (`HH08`), một PR backend.

**Scope**
- Endpoint tạo đơn: đọc lại giỏ, kiểm tra giá/tồn, tạo `orders` + `order_items` + reservations cùng giao dịch, gọi Inventory.
- Mở Stripe Checkout Session với mã đơn + số tiền đã lưu; lưu `method=stripe`, `external_session_id`.

**Out of scope**
- Webhook xác nhận — `PAY-3a` (#161).
- Ưu đãi vào tổng tiền — `CHK-2b` (#122).

**Acceptance criteria**
- **AC-1** Yêu cầu hợp lệ → 200 với mã đơn `pending_payment`; lượt giữ được tạo; gửi lại cùng yêu cầu (cùng `checkout_key`, cùng nội dung) → cùng mã đơn, không nhân đơn.
- **AC-2** Số tiền phiên Stripe bằng tổng tiền server đã lưu (đối chiếu `external_session_id` ↔ `orders.total`).
- Đường lỗi:
- **AC-3** Cùng `checkout_key` với nội dung khác → lỗi xung đột; đơn cũ giữ nguyên.
- **AC-4** SKU hết hàng giữa chừng → hoàn tác toàn bộ giao dịch, trả danh sách thiếu hàng.

**Done when**
- `pytest` với Stripe mock/test keys; PR có `Closes #121`.

Priority: P1 · Depends on: #118, #135 · Milestone: CycleGo v1.0

## CHK-2b · Áp dụng ưu đãi vào số tiền phải trả · #122 · huuhuy

Hiển thị và áp ưu đãi vào tổng tiền Checkout (`HH09`), một PR.

**Scope**
- Nối API tính giá của PROMO vào luồng tạo đơn: giá gốc, mức giảm, phí giao, tổng cuối.
- Đảm bảo số tiền lưu vào đơn = số tiền mở phiên Stripe.

**Out of scope**
- Quy tắc chọn ưu đãi — Epic PROMO (`DH01`–`DH05`).

**Acceptance criteria**
- **AC-1** Giỏ có combo hợp lệ → Checkout hiển thị giá gốc, tên ưu đãi, số tiền giảm, tổng cuối; ba giá trị này trùng giữa API đơn và phiên Stripe.
- **AC-2** Khách VIP → mức giảm VIP áp dụng theo hạng, trùng với API tính giá.
- Đường lỗi:
- **AC-3** Ưu đãi hết hạn ngay trước khi xác nhận → dùng giá gốc, không lỗi 500, ghi lý do trong đơn.

**Done when**
- `pytest` với dữ liệu ưu đãi seed; PR có `Closes #122`.

Priority: P1 · Depends on: #121, #155 · Milestone: CycleGo v1.0

---

## Phụ lục — Tách task theo quy ước nhỏ (16/12/2026)

Quy ước: Task = một chức năng nhỏ của Feature, ~20–30 file, vừa một PR; Feature 2–4 Task.
Các Task dưới đây tách mới (#205–#212) hoặc re-scope từ Task cũ; mã việc Sheet giữ trong body.

| Key | Ticket | Feature cha | Phạm vi | Blocked by |
| --- | --- | --- | --- | --- |
| `DB-1b` (re-scope) | #115 | DB-1 #50 | Migration schema 20 bảng (seed chuyển sang DB-1c) | #114 |
| `DB-1c` (mới) | #205 | DB-1 #50 | Seed idempotent + lỗi cấu hình | #115 |
| `PROD-1a` (re-scope) | #116 | PROD-1 #51 | API danh mục | #115 |
| `PROD-1b` (mới) | #206 | PROD-1 #51 | API danh sách + lọc sản phẩm | #115 |
| `PROD-2a` (re-scope) | #117 | PROD-2 #52 | Chi tiết mẫu + danh sách SKU + available_quantity | #115 |
| `PROD-2b` (mới) | #207 | PROD-2 #52 | Đổi biến thể + chặn SKU lạ/ẩn (404) | #117 |
| `INV-1a` (re-scope) | #118 | INV-1 #53 | Giữ hàng trong transaction + race test | #117 |
| `INV-1b` (mới) | #208 | INV-1 #53 | Lỗi thiếu hàng `{sku, requested, available}` + retry giữ | #118 |
| `WEB-1a` (re-scope) | #120 | WEB-1 #55 | Trang Checkout + hiển thị giỏ | #130, #137 |
| `WEB-1b` (mới) | #209 | WEB-1 #55 | Chọn địa chỉ + phí giao | #132, #120 |
| `CHK-2a` (re-scope) | #121 | CHK-2 #56 | Tạo đơn idempotent từ giỏ (Stripe chuyển sang CHK-2c) | #120, #152, #160 |
| `CHK-2c` (mới) | #210 | CHK-2 #56 | Mở phiên Stripe test từ đơn chờ | #121 |
| `WEB-6a` (re-scope) | #139 | WEB-6 #84 | Hiển thị danh sách + phân trang | #116, #137 |
| `WEB-6b` (mới) | #211 | WEB-6 #84 | Bộ lọc tên/loại/giá + giữ bộ lọc khi đổi trang | #116, #137, #139 |
| `WEB-7a` (re-scope) | #140 | WEB-7 #85 | Hiển thị trang chi tiết | #117 |
| `WEB-7b` (mới) | #212 | WEB-7 #85 | Đổi biến thể cập nhật giá/tồn + chặn hết hàng | #117, #140 |

Đã spec kèm: `CHK-2b` (#122) — Áp dụng ưu đãi vào số tiền phải trả (Depends on #171, #173).
Cần owner chốt sau: trùng phạm vi "tạo phiên Stripe" giữa `CHK-2c` (#210, Epic CHK) và `PAY-2a` (#160, Epic PAY).

## Phụ lục AU — Epic: Auth (#38) · tuankhanh · 16/12/2026

Epic ưu tiên ngay sau Database (owner chốt). Đặc tả đầy đủ nằm trên từng ticket FocusProject; bảng dưới tóm tắt.
Mọi task FE có mục "UI mẫu" (Figma + frame + `docs/design-system.md`).

| Key | Ticket | Phạm vi | Blocked by |
| --- | --- | --- | --- |
| `AU-1a` | #125 | Chốt bảng phân quyền (công khai/cần đăng nhập/chỉ admin) + seed User/Admin, mật khẩu băm (`TK01`) | — |
| `AU-1b` | #126 | Đăng ký + đăng nhập local, email chuẩn hóa duy nhất nhóm `local` (`TK02`) | #125 |
| `AU-1c` | #127 | Đăng xuất kết thúc phiên + middleware phân quyền (`TK03`) | #126 |
| `AU-2a` | #128 | Backend OAuth Google trên deploy, `provider_subject` duy nhất (`TK04`) | #126, #191 |
| `WEB-14` (cũ AU-2b) | #213 | Nút đăng nhập Google trên trang đăng nhập (FE) | #128, #137 |
| `AU-3a` | #129 | Backend OAuth Facebook trên deploy (`TK05`) | #126, #191 |
| `WEB-15` (cũ AU-3b) | #214 | Nút đăng nhập Facebook (FE) | #129, #137 |
| `AU-4a` (cũ WEB-2a) | #130 | API hồ sơ + địa chỉ, chỉ chủ tài khoản đọc/sửa (`TK06`) — task BE mang key module | #126 |
| `WEB-2a` (cũ WEB-2b) | #131 | Trang hồ sơ cá nhân sửa tên/SĐT (`TK07`) | #130 |
| `WEB-2b` (cũ WEB-2c) | #132 | Sổ địa chỉ CRUD + mặc định tối đa một (`TK08`) | #130, #120 |
| `AU-5a` | #133 | Soạn bảng kịch bản kiểm thử hai vai trò (`TK09`) | #127, #180 |
| `AU-5b` | #215 | Chạy kiểm tra hai vai trò trên URL demo (`TK09`) | #133, #191 |

Features: AU-1 #57 (Đăng ký, đăng nhập và phân quyền) · AU-2 #58 (Google) · AU-3 #59 (Facebook) ·
WEB-2 #60 (Hồ sơ và sổ địa chỉ, cũ AU-4) · AU-5 #61 (Kiểm tra phân quyền hai vai trò).
Out of scope epic: OTP, 2FA, xác thực email; vai trò nhân viên/kế toán.

## Phụ lục quy ước key theo bản chất việc (16/12/2026, chốt lại lần 2)

- Task **BE** → key module (kể cả khi feature cha là feature WEB): API hồ sơ trong WEB-2 → `AU-4a` #130.
- Task **FE** → key `WEB-*`: dưới feature WEB là `WEB-<n>a/b/c`; dưới feature module là số WEB toàn
  dự án tiếp theo: `WEB-14` #213 (nút Google), `WEB-15` #214 (nút Facebook).
- Feature trộn API + UI (VD RAG-3) tách theo bản chất: `RAG-3a` #195 (API — BE) + `WEB-13a` #216
  (giao diện chat — FE).
