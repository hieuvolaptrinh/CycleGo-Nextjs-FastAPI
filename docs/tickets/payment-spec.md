# PAY · Thanh toán Stripe test (#41)

CycleGo mở phiên Checkout từ đơn đã lưu. Webhook đã xác minh mới được chốt thanh toán.
Phạm vi v1 không bao gồm thanh toán thật, COD, VNPay, thanh toán một phần hay xử lý hoàn tiền.

## MH01 · Hợp đồng dữ liệu (#159)

- Nhóm đơn hàng sinh `order_code` duy nhất dạng `CG-ddmmyyyy-XXXXXX`, ví dụ
  `CG-17122026-K7M3QX`. Sáu ký tự cuối thuộc `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`.
  Mọi lần thử dùng lại mã đã lưu.
- Máy chủ tính tổng. Cả `orders.currency` và `payments.currency` có CHECK bằng `VND`.
  Một đơn vị là một đồng. Gửi nguyên số nguyên `orders.total_minor` đến Stripe, không nhân hay chia.
- Mỗi lần mở phiên mới có một dòng `payments`. Các cặp `(method, external_session_id)`
  và `(method, external_transaction_id)` là duy nhất khi có ID.
  Index `uq_payments_successful_order` giới hạn một dòng `status = 'PAID'` trên mỗi `order_id`.

| Cột | Giá trị hợp lệ |
| --- | --- |
| `orders.status` | `PENDING_PAYMENT`, `PAID`, `PROCESSING`, `SHIPPING`, `COMPLETED`, `CANCELLED` |
| `orders.payment_status` | `UNPAID` (mặc định, NOT NULL), `PAID`, `FAILED`, `EXPIRED`, `REFUNDED` |
| `payments.status` | `PENDING`, `PAID`, `FAILED`, `EXPIRED`, `REFUNDED` |

## MH02 · Mở phiên (#160)

`POST /api/v1/payments/stripe/checkout-session` yêu cầu Bearer JWT.
Body chỉ nhận `{"order_code":"CG-17122026-K7M3QX"}`. HTTP 200 trả `session_id` và `url`
trong `data` theo middleware chung.

1. Khóa đơn theo mã và ID người đăng nhập. Thiếu xác thực trả 401. Không tìm thấy
   hoặc sai chủ trả 404. Trường thừa, kể cả giá và tổng tiền, trả 422.
2. Chỉ mở khi `orders.status = 'PENDING_PAYMENT'` và `orders.payment_status != 'PAID'`.
   Đơn không hợp lệ hoặc đã có payment Stripe `PAID` trả 409 `order_not_payable`.
3. Với payment Stripe `PENDING` có ID, gọi `retrieve`. Phiên `open` chưa trả tiền
   phải khớp mã, tổng và tiền tệ mới được trả lại. Lệch dữ liệu trả 409.
   Phiên `complete` chờ webhook trả 409. Phiên `expired` chuyển payment sang `EXPIRED`.
4. Khi cần phiên mới, dùng `mode=payment` với một dòng “Đơn hàng <order_code>”,
   `quantity=1`, `currency=vnd`, `unit_amount=orders.total_minor`.
   Gắn mã vào `client_reference_id`, `metadata.order_code` và
   `payment_intent_data.metadata.order_code`. Khóa idempotency là
   `checkout:<order_code>:<số lần thử>`. Lưu `method=stripe`, `status=PENDING`,
   `external_session_id`, `amount_minor=orders.total_minor`, `currency=VND`.
5. Dùng `STRIPE_SECRET_KEY` chế độ test, `STRIPE_SUCCESS_URL` và `STRIPE_CANCEL_URL`.
   Thiếu cấu hình trả 503. Lỗi giới hạn tiền do Stripe báo trả 422, lỗi dịch vụ trả 502.
   Không tạo phiên thay thế khi chưa đọc được trạng thái phiên cũ.

HH08 gọi `PaymentService.create_checkout_session(user_id, order_code, session=session)`
trong giao dịch của Checkout. Bên gọi chịu trách nhiệm commit hoặc rollback.
Khi gọi riêng qua API, service tự quản lý giao dịch. Rollback DB không hủy phiên đã mở ở Stripe.

Hạn phiên được tính theo giờ DB cộng 31 phút để chừa thời gian gửi yêu cầu so với
[mức tối thiểu 30 phút của Stripe](https://docs.stripe.com/api/checkout/sessions/create).
HH08 cần giữ hàng đến khoảng 5 phút sau hạn phiên, tức khoảng 36 phút từ lúc mở.
TTL mặc định của kho hiện là 15 phút. Cần thống nhất với Hữu Huy trước khi nối checkout.

## MH03 · Webhook (#161)

- `POST /api/v1/payments/stripe/webhook` công khai, xác minh chữ ký bằng
  `STRIPE_WEBHOOK_SECRET`. Chữ ký sai trả 400.
- Trong cùng giao dịch, ghi `payment_events` với khóa duy nhất `(method, external_event_id)`.
  Sự kiện trùng trả 200. Tra payment theo ID phiên hoặc giao dịch, đối chiếu mã đơn,
  tiền tệ và số tiền. Sai lệch hoặc sự kiện đến sau khi chốt chỉ ghi nhận để đối soát
  qua `processing_status`.
- Với `checkout.session.completed` đã thanh toán hoặc `payment_intent.succeeded` hợp lệ,
  capture kho khi đơn còn chờ, xóa các món đã mua, cập nhật payment và hai trạng thái
  của đơn thành `PAID`. Chỉ trừ tồn một lần. Lỗi xử lý rollback và trả 500 để Stripe thử lại.

## MH04–MH05 · Kiểm chứng (#162, #163)

- Mock SDK Stripe trong test. Kiểm tra phiên đúng đơn, chặn sai chủ và đơn đã trả,
  dùng lại phiên mở, thử lại sau `FAILED` hoặc `EXPIRED`, lỗi Stripe và hai yêu cầu đồng thời.
  Dùng PostgreSQL test riêng để kiểm tra CHECK, khóa dòng và rollback.
- Gửi lặp webhook thành công, xác nhận đúng một payment `PAID`, một lần trừ tồn và xóa giỏ.
- Trên bản demo, đối chiếu mã và tổng giữa Checkout, Stripe Dashboard test và lịch sử đơn.
  HI02 đăng ký URL webhook trên deploy. MH06–MH08 gửi email sau khi chốt thành công.

## Tách task theo quy ước (16/12/2026) — gộp còn 2 feature

| Key | Ticket | Feature cha | Phạm vi | Blocked by |
| --- | --- | --- | --- | --- |
| `PAY-1a` | `#159` | PAY-1 `#71` | Chốt dữ liệu + bộ trạng thái: hợp đồng đơn và thanh toán (`MH01`) | `#148` |
| `PAY-1b` | `#160` | PAY-1 `#71` | Tạo phiên Stripe test: endpoint + `stripe` package + config (`MH02`) | `#121`, `#151`, `#159` |
| `PAY-2a` | `#161` | PAY-2 `#72` | Webhook: xác minh + đối chiếu + capture tồn + clear giỏ trong cùng giao dịch (`MH03`) | `#160` *(gỡ `← #191` — deploy wiring thuộc HI02)* |
| `TEST-13` | `#162` | PAY-2 `#72` | Kiểm thử sự kiện lặp + thử lại (`MH04`) — test webhook của chính feature này | `#119`, `#161`, `#159` |
| `TEST-14` | `#163` | PAY-2 `#72` | Đối chiếu Stripe ↔ lịch sử đơn trên deploy (`MH05`, manual) | `#121`, `#161` |

Gộp theo dòng đời: PAY-1 = phía "mở thanh toán" (`MH01`+`MH02`), PAY-2 = "chốt thanh toán"
(`MH03`–`MH05`, webhook kèm test của nó — đúng quy tắc không feature chỉ-test).
Feature `#73`, `#74` retire.
