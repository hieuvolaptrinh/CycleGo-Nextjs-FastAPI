# CHK · Spec Epic Checkout (#37) và ticket con

Nguồn: PRD 2.0 FR-4 (`HH07`–`HH09`), README (điểm chuyển trạng thái 1–2), Sheet,
`docs/tickets/epics-spec.md`, `docs/tickets/feature-task-specs.md`, mã `main`.
Cập nhật: đặc tả mức worker-ready theo khuôn mẫu `inventory-spec.md`.

## Trạng thái mã trên `main` (đối chiếu)

| Thành phần | Trạng thái | Dẫn chứng |
| --- | --- | --- |
| Model `orders` + `order_items` (totals, snapshot, idempotency) | Đã có | `be/app/commerce/order/model.py:9-46`, `order_item/model.py:7-20` |
| Model `carts` (1 giỏ active/user) + `cart_items` | Đã có | `cart/model.py:8-16`, `cart_item/model.py:7-13` |
| Router/service/repository cho cart, order, address, promotion | **Chưa có** | Chỉ `category/`, `product/` có `router.py` (đăng ký ở `api/v1/routes.py:7-19`) |
| Package `stripe` trong `be/requirements.txt` | **Chưa có** | grep `stripe` → 0 kết quả |
| Cấu hình phí giao (`SHIPPING*` trong `core/config.py`) | **Chưa có** | grep → 0 kết quả |
| API giỏ hàng (đọc giỏ cho Checkout) | **Chưa có** | Epic CART (`MC02`/`MC03`) chưa spec task con |
| `InventoryService.reserve` để giữ hàng khi tạo đơn | Đã có, chưa caller | `inventory-spec.md` — `CHK-2a` là caller đầu tiên |

Hệ quả: **toàn bộ backend Checkout phải viết mới**; phần giữ hàng đã có sẵn và được kiểm
đivorng bộ test của `INV-1a` (#118).

## Hợp đồng dùng chung (mọi ticket BE của CHK)

### 1. Dữ liệu đơn — `orders` + `order_items`

- Tiền: mọi trường `*_minor` là `BigInteger` theo đơn vị nhỏ nhất, `currency="VND"` (3 ký tự).
- Ràng buộc DB `ck_orders_totals`: `subtotal ≥ 0`, `0 ≤ discount ≤ subtotal`,
  `shipping_fee ≥ 0`, `total = subtotal − discount + shipping_fee` (`order/model.py:12-17`) —
  **vi phạm constraint = lỗi 500**, service phải tự đảm bảo trước khi insert.
- Snapshot lúc mua trong `order_items`: `sku_at_purchase`, `product_name_at_purchase`,
  `size/color_at_purchase`, `unit_price_minor`, `quantity > 0` — đọc giá từ
  `product_variants.unit_price_minor` tại thời điểm tạo đơn, không tin giá do FE gửi.
- Địa chỉ chụp dạng text: `recipient_name`, `recipient_phone`, `shipping_address_text` — đổi
  sổ địa chỉ sau đó không ảnh hưởng đơn cũ.
- Trạng thái tạo đơn: `pending_payment` (bộ mã trạng thái đầy đủ thuộc `MC01` — Epic ORD).

### 2. Idempotency theo `checkout_key`

- Duy nhất `(user_id, checkout_key)` (`order/model.py:12`).
- Cùng key + **cùng nội dung** (`checkout_fingerprint` khớp) → trả lại mã đơn đã tạo, không
  tạo đơn thứ hai, không gọi Stripe lần hai.
- Cùng key + **khác nội dung** → lỗi xung đột **409**, đơn cũ giữ nguyên.
- `checkout_fingerprint` = hash SHA-256 chuẩn hóa: danh sách `(variant_id, quantity)` sắp xếp
  tăng dần + `address_id` — tính phía server, không nhận từ FE.
- Lần thử lại/thay đổi trong thời gian giữ hàng: dùng **cùng đơn**; mở phiên thanh toán mới
  chỉ khi lần trước đã kết thúc hoặc bị vô hiệu hóa (chi tiết phiên thuộc `CHK-2c`/PAY).

### 3. Luồng transaction tạo đơn (tất cả trong MỘT `session.begin()`)

1. Đọc giỏ active của user + `cart_items` (join SKU đang `is_active`).
2. Tính lại tiền server: `subtotal` từ giá SKU hiện tại; ưu đãi qua API PROMO (#155) — `CHK-2b`;
   phí giao từ cấu hình (chưa có — xem Cần chốt 4).
3. Kiểm + giữ hàng: `InventoryService(session).reserve(order_id, expires_at=now+15m)` sau khi
   insert `orders` (service tự khóa dòng đơn — `repository.py:17`).
4. Insert `order_items` snapshot; thiếu hàng → **rollback toàn bộ**, trả 409 với
   `shortages` theo hợp đồng `INV-1b` (#208).
5. Commit — đơn `pending_payment` + holds `held` tồn tại cùng lúc hoặc không có gì cả.

### 4. Hạ tầng test

Như `inventory-spec.md` mục "Hạ tầng test": `client` fixture (TestClient + reset_db), seed
commerce tự viết; thêm fixture `checkout_seed` (user + JWT + giỏ 2 dòng + địa chỉ mặc định).
Đăng nhập lấy token qua router auth có sẵn (`api/v1/endpoints/auth.py`). Lệnh:
`cd be && pytest tests/integration_tests/test_checkout_orders.py -v`.

---

## Epic CHK · Epic: Checkout · #37 · huuhuy

Checkout biến giỏ thành đơn chờ thanh toán: server tính lại tiền, giữ hàng, mở phiên Stripe.

**Scope**
- Trang xác nhận đơn: đọc đúng món trong giỏ, nhập hoặc chọn địa chỉ (nối `TK06`/`TK08`),
  hiển thị phí giao trước khi xác nhận (`HH07`).
- FastAPI kiểm tra lại giá và tồn, tạo đơn `pending_payment` + lượt giữ trong cùng transaction;
  thiếu hàng thì hoàn tác toàn bộ (`HH08`).
- Idempotent: gửi lại cùng yêu cầu nhận lại mã đơn đã tạo; cùng `checkout_key` với nội dung
  khác xử lý như xung đột (`HH08`).
- Áp ưu đãi vào số tiền phải trả: giá gốc, mức giảm, phí giao, tổng cuối; số tiền trùng giữa
  đơn và Stripe khi áp combo hoặc VIP (`HH09`).

**Out of scope**
- COD, API vận chuyển, mã giảm giá nhập tay.
- Xử lý webhook — Epic PAY (`MH03`); CHK chỉ mở phiên.

Milestone: CycleGo v1.0 · Triage: specified

---

## CHK-1 · Trang xác nhận đơn · #55 · huuhuy

Trang Checkout đọc giỏ, chọn địa chỉ, xem phí giao trước khi xác nhận (`HH07`, FR-4).
Hai task con đều là **FE** (key `WEB-*` theo quy ước 16/12).

**Done when** — kiểm tra thủ công theo `HN02` trên desktop 1366px + mobile 390px;
`npm run build` xanh trong `fe/`.

Priority: P1 · Depends on: #52 *(bỏ #60 — 60 > 55 vi phạm quy tắc đánh số; nhu cầu địa chỉ đã
thể hiện đúng ở mức task: `WEB-1b` #209 ← `WEB-2b` #132 ← `AU-4a` #130, đều hợp lệ)* · Milestone: CycleGo v1.0

### WEB-1a · Trang Checkout + hiển thị giỏ · #120 · huuhuy

**Scope**
- Trang `fe/app/checkout` theo `docs/design-system.md`: đọc giỏ qua API của Epic CART, hiển thị
  ảnh, biến thể (size/màu), số lượng, tạm tính từng dòng; nút xác nhận ở cuối.
- Trạng thái trống: giỏ trống → thông báo + nút quay lại cửa hàng, **không** gọi API tạo đơn.

**Out of scope** — chọn địa chỉ + phí giao (`WEB-1b` #209); API tạo đơn (`CHK-2a` #121).

**Acceptance criteria**
- **AC-1** Giỏ seed (xe size M + mũ) → trang hiển thị đúng 2 dòng, tạm tính khớp API giỏ.
- Đường lỗi:
- **AC-2** Chưa đăng nhập mở `/checkout` → được yêu cầu đăng nhập, không lộ giỏ người khác.
- **AC-3** Giỏ trống → thông báo + nút quay lại; không request nào gửi tới API tạo đơn.

**Done when** — manual theo `HN02`; `npm run build` xanh.

Priority: P1 · Depends on: #116 *(bỏ #132 — 132 > 120 vi phạm quy tắc đánh số; chọn/điền địa chỉ
chuyển hẳn sang `WEB-1b` #209, nơi dep #132 hợp lệ vì 132 < 209)*

⚠ **ĐÃ CHỐT (owner): retire #120**, tạo lại ticket FE này SAU khi ticket API đọc giỏ của Epic
CART tồn tại (số mới > ticket giỏ — hợp lệ). Hệ quả chuỗi: `WEB-1b` #209 (phụ thuộc #120) cũng
retire theo và tạo lại sau ticket WEB-1a mới.

### WEB-1b · Chọn địa chỉ + hiển thị phí giao · #209 · huuhuy

**Scope**
- Form địa chỉ điền sẵn địa chỉ mặc định; chọn địa chỉ khác cập nhật form (dùng API sổ địa chỉ
  `WEB-2b` #132); hiển thị phí giao **trước** nút xác nhận; tổng tạm = tiền hàng + phí giao.

**Out of scope** — CRUD sổ địa chỉ (#132); tính tổng ở server (`CHK-2a` #121).

**Acceptance criteria**
- **AC-1** Địa chỉ mặc định điền sẵn; chọn địa chỉ khác → form cập nhật đúng.
- **AC-2** Phí giao hiển thị trước xác nhận; tổng tạm = tiền hàng + phí giao.

**Done when** — manual 2 breakpoint; `npm run build` xanh. Priority: P1 · Depends on: #132, #120

⚠ **ĐÃ CHỐT (owner): retire cùng `WEB-1a` #120** — tạo lại sau, deps mới: ticket WEB-1a mới +
#132 (đều có số nhỏ hơn ticket mới — hợp lệ).

---

## CHK-2 · Tính tổng tiền và mở thanh toán · #56 · huuhuy

Server tính lại tiền, tạo đơn idempotent, mở phiên Stripe, áp ưu đãi (`HH08`, `HH09`).
Ba task con BE, khép khi pytest phủ idempotent + hoàn tác thiếu hàng + khớp số tiền Stripe.

**Done when** — mọi task con đóng; pytest tích hợp tạo đơn từ giỏ seed xanh; mọi AC có test.

Priority: P1 · Depends on: #54 *(bỏ #64 — số lớn hơn #56, không hợp lệ và không thấy định nghĩa trong `docs/`)* · Milestone: CycleGo v1.0

### CHK-2a · Tạo đơn idempotent từ giỏ · #121 · huuhuy

Caller đầu tiên của `InventoryService` — giữ hàng trong transaction tạo đơn (`HH08`).
File layout đề xuất: `be/app/commerce/order/{schemas.py,repository.py,service.py,router.py}`,
đăng ký router ở `be/app/api/v1/routes.py` (mẫu `product/`).

**Scope gộp thêm (quy tắc đánh số: blocker phải số nhỏ hơn — ticket mới sẽ có số lớn hơn #121
nên không được phép block nó)**
- Schemas lỗi thiếu hàng + exception handler 409: `be/app/commerce/inventory/schemas.py` —
  `StockShortageOut {sku, variant_id, requested, available}` (join `product_variants.sku`) +
  `InsufficientStockOut`; tách từ `INV-1b` (#208) — #208 còn lại chỉ kiểm thử hợp đồng qua
  endpoint này (deps `#118, #121`, hợp lệ).
- Đọc giỏ tối thiểu: `CartRepository.get_active_with_items(user_id)` (repository-level,
  read-only) — API giỏ đầy đủ của Epic CART sẽ có số lớn hơn #121 nên không thể là blocker;
  ticket đó sau này tái dùng repository này.

**Contract endpoint (đề xuất — cần owner chốt tên route)**

- `POST /api/v1/orders` — body `{checkout_key: str, address_id: int}`; cần JWT (user thường).
- **200**: `{order_code, status: "pending_payment", subtotal_minor, discount_minor,
  shipping_fee_minor, total_minor, expires_at}`; gửi lại cùng key + cùng nội dung → **200 cùng
  `order_code`**, không tạo đơn mới, không giữ hàng lần hai.
- **409 xung đột nội dung**: cùng key, `checkout_fingerprint` khác → thông báo rõ, đơn cũ giữ nguyên.
- **409 thiếu hàng**: body `InsufficientStockOut` theo hợp đồng `INV-1b` (#208) — rollback toàn bộ.
- **404/422**: `address_id` không thuộc user; `checkout_key` rỗng/định dạng sai.
- SKU đã ẩn hoặc `variant_id` lạ trong giỏ → dòng bị loại kèm cảnh báo, hoặc 409 (chốt cùng owner —
  đề xuất: loại dòng + trả `removed_items` trong response nếu giỏ còn ≥1 dòng, 400 nếu giỏ rỗng).

**Kế hoạch test — `be/tests/integration_tests/test_checkout_orders.py`**

| Test | Thiết lập | Hành động | Assert |
| --- | --- | --- | --- |
| `test_create_order_happy_path` | Giỏ 2 dòng (SKU còn hàng) | POST hợp lệ | 200; đơn `pending_payment`; `order_items` snapshot đúng SKU/tên/giá; `inventory.reserved` tăng đúng; `expires_at ≈ now+15m` |
| `test_idempotent_same_key_same_content` | Đã tạo đơn | POST lại cùng key, giỏ không đổi | Cùng `order_code`; số đơn không tăng; `reserved` không tăng |
| `test_conflict_same_key_diff_content` | Đã tạo đơn, thêm món vào giỏ | POST cùng key | 409 xung đột; đơn cũ nguyên vẹn; fingerprint mới không ghi vào đơn cũ |
| `test_shortage_rolls_back_everything` | 1 dòng hết hàng (`DEMO-X1-L-RED`) | POST | 409 + `shortages` đúng cấu trúc #208; **0 đơn, 0 order_items, 0 reservation, `reserved` không đổi** |
| `test_price_recomputed_server_side` | SKU giá 4.500.000, FE gửi giá khác | POST | `subtotal` theo giá DB, bỏ qua giá FE |
| `test_requires_auth_and_own_address` | Token user A, `address_id` của B | POST | 403/404; không tạo đơn |

**Out of scope** — mở phiên Stripe (`CHK-2c` #210); ưu đãi (`CHK-2b` #122, chạy sau để tổng
không đổi hai lần); đổi trạng thái đơn (ORD).

**Acceptance criteria** — AC-1…AC-6 ứng 6 test trên (đường lỗi gồm AC-4, AC-5, AC-6).

**Done when** — pytest phủ 6 test; PR `Closes #121`.

Priority: P1 · Depends on: #118 *(đã chuẩn hóa theo quy tắc đánh số; bỏ #135/#152/#160 — xem Cần chốt 2)*

### CHK-2c · Mở phiên Stripe test từ đơn chờ · #210 · huuhuy

Tách từ CHK-2a cũ ngày 16/12 (Stripe chuyển ra ticket riêng). Đơn đã tồn tại `pending_payment`
kèm holds; ticket này mở phiên thanh toán với đúng mã đơn + số tiền đã lưu (`HH08` phần Stripe).

**Scope**
- Thêm `stripe` vào `be/requirements.txt` (pin phiên bản, dùng test keys qua env
  `STRIPE_SECRET_KEY` — chưa có cấu hình, thêm vào `be/app/core/config.py` + `be/.env` mẫu).
- `be/app/commerce/payment/` (model đã có): service tạo Checkout Session từ đơn:
  `amount = orders.total_minor`, `currency = orders.currency`, metadata `order_code`,
  lưu `method="stripe"`, `external_session_id`, `status` theo bộ trạng thái chốt ở `MH01`.
- Endpoint `POST /api/v1/orders/{order_code}/payment-session` (đề xuất): trả URL phiên Stripe.
- Chặn: đơn đã `paid`/không phải `pending_payment` → 409; phiên mở lại khi lần trước chưa
  kết thúc → trả lại phiên cũ (không tạo phiên thứ hai).

**Out of scope** — webhook xác minh (PAY `MH03`/`PAY-3a` #161); thử lại giao dịch lỗi (PAY `MH04`).

**Kế hoạch test — `test_checkout_stripe_session.py`** (Stripe mock / `stripe.test` keys)

| Test | Assert |
| --- | --- |
| `test_session_amount_matches_order` | `amount_minor` phiên == `orders.total_minor`; `external_session_id` lưu; `method="stripe"` |
| `test_block_paid_order` | Đơn đã trả tiền → 409, không tạo phiên |
| `test_reuse_open_session` | Gọi lần hai khi phiên chưa hết → cùng `external_session_id` |

**Done when** — pytest với mock/test keys. **ĐÃ CHỐT (owner): RETIRE ticket này** — scope "tạo
phiên Stripe" chuyển sang `PAY-2a` (#160, phụ thuộc #121 hợp lệ vì 121 < 160).

Priority: P1 · Depends on: #121 · Milestone: CycleGo v1.0

### CHK-2b · Áp dụng ưu đãi vào số tiền phải trả · #122 · huuhuy

Nối API tính giá PROMO vào luồng tạo đơn: giá gốc, tên ưu đãi, mức giảm, phí giao, tổng cuối
(`HH09`). Ba giá trị phải trùng khớp giữa Checkout, `orders` và phiên Stripe.

**Scope**
- Điểm nối giá nằm trong PR này: `be/app/commerce/promotion/pricing.py` (mới) — hàm tính
  `discount_minor` từ bảng `promotions`/`promotion_products`/`vip_tiers` theo quy tắc tối thiểu
  `DH01` (chọn ưu đãi giảm lớn nhất). API tính giá đầy đủ của PROMO sẽ có số lớn hơn #122 và
  phụ thuộc ngược về hàm này — hợp lệ; `DH05` #155 không thể block #122 nên không dùng làm blocker.
- Trong luồng tạo đơn của `CHK-2a`: gọi hàm trên để tính `discount_minor` trước khi insert đơn;
  hiển thị `promotion_name` + số tiền giảm trong response.
- Quan hệ với `CHK-2a`: **nối sau** khi #121 merge để không đổi tổng hai lần; test ưu đãi dùng
  dữ liệu seed promotion (sale/combo/VIP).

**Out of scope** — quy tắc chọn ưu đãi khi nhiều cái hợp lệ (PROMO `DH01`); cấu hình ưu đãi admin.

**Kế hoạch test — `test_checkout_promotions.py`**

| Test | Thiết lập | Assert |
| --- | --- | --- |
| `test_combo_discount_applied` | Giỏ đủ xe + phụ kiện combo | `discount_minor` đúng; `total = subtotal − discount + shipping`; ba giá trị trùng giữa response, `orders`, phiên Stripe |
| `test_vip_discount_applied` | User đạt hạng VIP | Mức giảm VIP đúng theo hạng |
| `test_promotion_expired_mid_checkout` | Ưu đãi hết hạn ngay trước xác nhận | Dùng giá gốc, không 500, ghi lý do trong đơn |

**Done when** — pytest với dữ liệu ưu đãi seed; PR `Closes #122`.
Priority: P1 · Depends on: #121 *(đã chuẩn hóa: bỏ #155/#171/#173 — xem scope gộp và Cần chốt 6)*

---

## Cần owner chốt

> Quy tắc áp dụng: **blocker phải có số nhỏ hơn ticket bị block** — đã rà và chuẩn hóa mọi deps.

1. **Tên route tạo đơn**: đề xuất `POST /api/v1/orders` (body `{checkout_key, address_id}`) —
   hoặc `/api/v1/checkout`; cần JWT user thường.
2. **Đã chuẩn hóa deps #121**: chỉ còn `#118`. Việc thiếu `#208` (hợp đồng 409) và API giỏ được
   giải bằng **gộp scope vào #121** (schemas lỗi + `CartRepository` đọc tối thiểu) vì ticket
   mới (Epic CART) sẽ có số lớn hơn #121, không được phép block nó.
3. **ĐÃ CHỐT — Trùng phạm vi Stripe**: `PAY-2a` (#160) giữ việc tạo phiên (phụ thuộc #121 hợp
   lệ); **retire `CHK-2c` #210**.
4. **Nguồn phí giao**: chưa có cấu hình nào trong `core/config.py` — đề xuất hằng số
   `SHIPPING_FEE_MINOR` (env) dùng chung cho `WEB-1b` + `CHK-2a`; miễn phí trên ngưỡng để sau.
5. **Dòng SKU ẩn/lạ trong giỏ**: loại dòng + cảnh báo hay 409 (đề xuất trong contract CHK-2a).
6. **Đã chuẩn hóa deps #122**: chỉ còn `#121`; `#155`/`#171`/`#173` bỏ — PROMO xây API tính giá
   sau với số mới, phụ thuộc ngược về `pricing.py` của #122 là hợp lệ.
7. **#64, #135, #152**: bỏ khỏi mọi deps — số lớn hơn ticket bị block và không thấy định nghĩa
   trong `docs/`. Nếu thực sự là việc cần, tạo ticket mới (số lớn) thay vì giữ dep này.
8. **ĐÃ CHỐT — Blocker API giỏ của FE Checkout**: retire `#120` + `#209`, tạo lại sau khi ticket
   API đọc giỏ của Epic CART tồn tại. Việc cần làm trước: **spec Epic CART** (đơn vị nghẽn đường).
   Kèm việc dọn tracker: gỡ vòng #120 ← #132 và #132 ← #120 trong `feature-task-specs.md`
   (dòng 328/448) trước khi retire.

## Thứ tự thực hiện

`#116, #132` (API danh mục + sổ địa chỉ) → `#118` (INV-1a) → **`#121` CHK-2a** (gộp schemas 409
+ đọc giỏ tối thiểu) → song song `#208` INV-1b (kiểm thử qua endpoint #121) và `#160` PAY-2a
(tạo phiên Stripe; #210 đã retire) → `#122` CHK-2b (gộp `pricing.py`) → Feature #56 đóng.
FE Checkout: **spec Epic CART** (API đọc giỏ) → tạo lại WEB-1a → tạo lại WEB-1b (deps: WEB-1a
mới + #132) → Feature #55 đóng → Epic #37 đóng.
