# PAY · Spec Epic Payment (#41) và ticket con

Nguồn: PRD 2.0 FR-6 (`MH01`–`MH05`, NFR-2), README (ràng buộc `payments`/`payment_events`,
điểm chuyển trạng thái 2–4), `epics-spec.md`, mã `main`, tracker (Epic `#41`: feature
`#71`–`#74`, task `#159`–`#163`). Đặc tả mức worker-ready theo khuôn mẫu các epic trước.

## Trạng thái mã trên `main` (đối chiếu)

| Thành phần | Trạng thái | Dẫn chứng |
| --- | --- | --- |
| Model `payments` + ràng buộc | Đã có | `be/app/commerce/payment/model.py`: duy nhất `(method, external_session_id)`, `(method, external_transaction_id)`, `amount ≥ 0`, **partial unique: tối đa 1 `succeeded`/đơn** (`uq_payments_successful_order`) |
| Model `payment_events` + ràng buộc | Đã có | `payment_event/model.py`: FK ghép `(payment_id, method)`, duy nhất `(method, external_event_id)` |
| Package `stripe` | **Chưa có** | `be/requirements.txt` không có — thêm trong `PAY-2a` |
| Cấu hình Stripe (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) | **Chưa có** | `core/config.py` — thêm trong `PAY-2a` |
| Service/router thanh toán | **Chưa có** | `be/app/commerce/payment/` chỉ có `model.py` |
| Nghiệp vụ capture tồn + clear giỏ (điểm gọi webhook) | Đã có sẵn | `InventoryService.capture` (#119 TEST-02), `CartService.clear_purchased` (`#227` CART-1c) |

## Hợp đồng dùng chung

### 1. Dữ liệu thanh toán (`MH01`) — feature `#71`, task `#159` → `PAY-1a`

- Mỗi lần thử thanh toán = **một dòng `payments`**: `order_id`, `method` (bắt buộc; `stripe`
  cho thanh toán online), `external_session_id`/`external_transaction_id` (duy nhất **theo từng
  `method`** khi có giá trị), `amount_minor`, `currency` — số tiền **do máy chủ tính** từ
  `orders.total_minor` + `orders.currency`, không nhận từ FE.
- **Bộ trạng thái đề xuất** (khớp partial unique `status = 'succeeded'`):
  `pending` (đã mở phiên) → `processing` → `succeeded` | `failed` | `canceled`. Đơn chỉ chốt
  khi payment `succeeded`; `failed`/`canceled` cho phép mở lần thanh toán mới.
- `payment_events`: mỗi sự kiện Stripe một dòng — `method`, `external_event_id` (duy nhất →
  **idempotency**), `event_type`, `payload`; sự kiện đến sau khi đơn đã chốt → vẫn ghi event,
  đánh dấu `needs_review = true` để đối soát, **không** đổi trạng thái gì.
- Task `PAY-1a` sản xuất: tài liệu chốt (bảng trạng thái + ánh xạ sự kiện Stripe) +
  `be/app/commerce/payment/status.py` (hằng số, bảng chuyển hợp lệ) — cùng phong cách
  `order/status.py` của `ORD-1a` (#148). Blocked bởi `#148` (MC01) — đã có trên tracker ✓.

### 2. Tạo phiên Stripe (`MH02`) — feature `#72`, task `#160` → `PAY-2a`

- `POST /api/v1/orders/{order_code}/payment-session` (JWT chủ đơn) — kế thừa contract của
  `CHK-2c` (#210, đã retire; scope chuyển sang đây theo quyết định 16/12).
- Điều kiện: đơn `pending_payment`; đơn đã `paid`/khác → **409**; phiên đang mở (chưa terminal)
  → **trả lại phiên cũ** (không tạo lần hai).
- Tạo Stripe Checkout Session: `amount = orders.total_minor`, `currency = orders.currency`,
  `metadata.order_code`; lưu `method="stripe"`, `external_session_id`, `status="pending"`.
- Thêm `stripe` vào `be/requirements.txt` (pin phiên bản) + cấu hình
  `STRIPE_SECRET_KEY`/`STRIPE_WEBHOOK_SECRET` vào `core/config.py` + `be/.env` mẫu.
- Thử lại sau lỗi (`MH04` phần 1): lần thanh toán trước phải `failed`/`canceled` rồi mới mở
  phiên mới — cùng đơn, cùng `order_code`.

### 3. Webhook (`MH03`) — feature `#73`, task `#161` → `PAY-3a`

- `POST /api/v1/payments/stripe/webhook` — **công khai, không JWT**, xác minh chữ ký
  (`STRIPE_WEBHOOK_SECRET`); chữ ký sai → 400, không xử lý.
- Luồng xử lý (một giao dịch DB):
  1. Ghi `payment_events` theo `external_event_id` — trùng → **bỏ qua ngay** (200), không xử
     lý lại (idempotency, NFR-2).
  2. Đối chiếu: tìm payment theo `external_session_id`/`external_transaction_id` → so
     `order_code` (metadata), `amount_minor`, `currency` — lệch → ghi event `needs_review`,
     trả 200 (không 500), không đổi trạng thái.
  3. `checkout.session.completed`/`payment_intent.succeeded` → payment `succeeded` → gọi
     **`InventoryService.capture`** → **`CartService.clear_purchased`** trong **cùng giao dịch**
     (chuỗi `#227`); capture trả `False` (lặp) → không trừ gì thêm.
  4. Sự kiện thành công đến sau khi đơn đã chốt → chỉ ghi `needs_review` (bước 2 đã phủ).
- Trả 200 nhanh cho mọi sự kiện đã ghi; lỗi xử lý → 500 để Stripe retry (event chưa ghi thành
  công thì lần sau xử lý lại — vẫn idempotent).

### 4. Sự kiện lặp và thử lại (`MH04`) — feature `#74`, task `#162` → `TEST-13`

Kiểm thử hành vi của `PAY-3a`/`PAY-2a`: gửi lặp sự kiện thành công → một payment `succeeded`/
đơn, tồn trừ đúng một lần, giỏ xóa đúng một lần; giao dịch lỗi → mở phiên mới được.

### 5. Đối chiếu trên deploy (`MH05`) — task `#163` → `TEST-14`

Manual/e2e trên URL demo: đi từ Checkout → trả tiền Stripe test → đối chiếu `order_code` +
tổng tiền giữa Stripe Dashboard và lịch sử đơn. Đăng ký URL webhook trên deploy thuộc
**DEPLOY (`HI02`, `#191`)** — không phải scope PAY-3a.

### 6. Hạ tầng test

`client` fixture + `payment_seed` (đơn `pending_payment` + phiên giả); Stripe mock qua
`stripe.test` keys hoặc stub SDK. Lệnh: `cd be && pytest tests/integration_tests/test_payment_*.py -v`.

---

## Epic PAY · Epic: Payment · #41 · minhhoang

Thanh toán Stripe test chốt đơn đúng một lần, chịu được sự kiện gửi lặp và đến đồng thời.

**Scope**
- Chốt dữ liệu thanh toán với ORD/CHK: mã đơn, tiền tệ (VND), số tiền do máy chủ tính, bộ
  trạng thái (`MH01`).
- Tạo phiên Stripe test từ đơn chờ: đúng mã đơn + số tiền đã lưu; đơn đã trả tiền bị chặn;
  cần thêm `stripe` vào `be/requirements.txt` (`MH02`).
- Webhook xác minh chữ ký, đối chiếu đúng mã đơn + số tiền trước khi cập nhật trạng thái
  thanh toán (`MH03`).
- Giao dịch lỗi cho phép thử lại; sự kiện lặp theo `(method, external_event_id)` không tạo
  thêm lần thanh toán hay trừ tồn; tối đa một payment `succeeded`/đơn; sự kiện đến sau khi
  chốt → ghi nhận đối soát (`MH04`).
- Chạy thử từ Checkout trên bản deploy: đối chiếu mã đơn + tổng tiền giữa Stripe và lịch sử
  đơn (`MH05`).

**Out of scope**
- Thanh toán thật, COD, VNPay, hoàn tiền, trả một phần.
- Đăng ký URL webhook trên deploy — DEPLOY (`HI02`).

Milestone: CycleGo v1.0 · Triage: specified

---

## Tách task theo quy ước (16/12/2026) — gộp còn 2 feature

| Key | Ticket | Feature cha | Phạm vi | Blocked by |
| --- | --- | --- | --- | --- |
| `PAY-1a` | `#159` | PAY-1 `#71` | Chốt dữ liệu + bộ trạng thái: docs + `payment/status.py` (`MH01`) | `#148` |
| `PAY-1b` | `#160` | PAY-1 `#71` | Tạo phiên Stripe test: endpoint + `stripe` package + config (`MH02`) | `#121`, `#151`, `#159` |
| `PAY-2a` | `#161` | PAY-2 `#72` | Webhook: xác minh + đối chiếu + capture tồn + clear giỏ trong cùng giao dịch (`MH03`) | `#160` *(gỡ `← #191` — deploy wiring thuộc HI02)* |
| `TEST-13` | `#162` | PAY-2 `#72` | Kiểm thử sự kiện lặp + thử lại (`MH04`) — test webhook của chính feature này | `#119`, `#161`, `#159` |
| `TEST-14` | `#163` | PAY-2 `#72` | Đối chiếu Stripe ↔ lịch sử đơn trên deploy (`MH05`, manual) | `#121`, `#161` |

Gộp theo dòng đời: PAY-1 = phía "mở thanh toán" (`MH01`+`MH02`), PAY-2 = "chốt thanh toán"
(`MH03`–`MH05`, webhook kèm test của nó — đúng quy tắc không feature chỉ-test).
Feature `#73`, `#74` retire.

## Kế hoạch test cho task BE

**PAY-2a — `test_payment_session.py`**

| Test | Assert |
| --- | --- |
| `test_session_from_pending_order` | 200; `amount == orders.total_minor`; `external_session_id` lưu; `status="pending"` |
| `test_reuse_open_session` | Gọi lại khi phiên chưa terminal → cùng `external_session_id` |
| `test_block_paid_order` | Đơn đã `paid` → 409, không tạo phiên |
| `test_retry_after_failure` | Phiên cũ `canceled` → mở phiên mới cùng đơn thành công |

**PAY-3a — `test_payment_webhook.py`**

| Test | Assert |
| --- | --- |
| `test_signature_verified` | Chữ ký sai → 400, không ghi event |
| `test_event_idempotent` | Cùng `external_event_id` gửi 2 lần → 1 dòng event, capture đúng 1 lần |
| `test_success_captures_stock_and_cart` | Sự kiện thành công → `on_hand`/`reserved` giảm đúng, giỏ xóa đúng món đã mua, **cùng giao dịch** |
| `test_amount_mismatch_flagged` | Số tiền lệch → event ghi `needs_review`, trạng thái không đổi |
| `test_late_event_reconciled_only` | Sự kiện sau khi đơn chốt → chỉ ghi `needs_review`, không đổi gì |

**TEST-13 (MH04) — test vào implementation của PAY-2a/3a: lặp sự kiện ×N → 1 capture;
`failed` → retry mở phiên mới được.**

## Cần owner chốt

1. **Gỡ `#161 ← #191`** (191 > 161 vi phạm): webhook xác minh/test được local bằng Stripe CLI;
   đăng ký URL trên deploy thuộc `HI02` — đồng ý?
2. **Bộ trạng thái payment** (`pending/processing/succeeded/failed/canceled`) — duyệt tên.
3. **Giữ cạnh `#160 ← #151`?** TEST-03 block PAY-2a là cạnh lạ (impl không nên block bởi test);
   đề xuất gỡ, giữ `#160 ← #121, #159`.
4. **Đường endpoint**: `POST /api/v1/orders/{order_code}/payment-session` + webhook
   `/api/v1/payments/stripe/webhook` — duyệt tên.

## Thứ tự thực hiện

`#148` (MC01) → `#159` PAY-1a → `#160` PAY-2a (cần `#121` CHK-2a) → `#161` PAY-3a →
song song `#162` TEST-13 và `#163` TEST-14 → Feature `#71`–`#74` đóng → Epic `#41` đóng.
Epic MAIL (`MH06`–`MH08`) phụ thuộc webhook thành công — vào việc ngay sau `#161`.
