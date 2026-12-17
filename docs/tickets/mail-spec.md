# MAIL · Spec Epic Email (#42) và ticket con

Nguồn: PRD 2.0 FR-10 (`MH06`–`MH08`, mục 45/79/91), README (Mailtrap SMTP sandbox,
sơ đồ luồng), `epics-spec.md`, tracker (Epic `#42`: feature `#75`, `#76`; task `#164`–`#166`).
Đặc tả theo khuôn mẫu các epic đã làm; chủ trì: Minh Hoàng (cùng PAY).

## Trạng thái mã trên `main` (đối chiếu)

| Thành phần | Trạng thái | Dẫn chứng |
| --- | --- | --- |
| Module gửi email | **Chưa có** | `be/app` không có mail service; chỉ match legacy (email user) |
| Cấu hình Mailtrap SMTP | **Chưa có** | `core/config.py` không có `MAIL_*` |
| Điểm gọi sau thanh toán thành công | Đã có sẵn | webhook `PAY-2a` (#161): sau `capture` + `clear_purchased` trong cùng luồng |
| Dữ liệu cho thư | Đã có | `orders` + `order_items` snapshot + `payments.amount_minor` |

## Hợp đồng

### 1. Mẫu thư (`MH06`) — task `#164` → `MAIL-1a`

- Thư xác nhận đơn gồm: người nhận (`recipient_name`), mã đơn (`order_code`), danh sách món
  (snapshot từ `order_items`: tên, size/màu, số lượng, đơn giá), phí giao, mức giảm, **số tiền
  đã thanh toán** (`payments.amount_minor` của payment `succeeded`).
- Đơn vị tiền hiển thị VND từ `*_minor`; nội dung sinh từ template (Jinja2 hoặc f-string
  module `be/app/commerce/email/template.py`) — không nhúng HTML tay trong service.
- Cấu hình: `MAILTRAP_HOST/PORT/USER/PASS/SENDER` vào `core/config.py` + `be/.env` mẫu
  (SMTP sandbox, không gửi thật — README mục 179).

### 2. Gửi sau thanh toán (`MH07`) — task `#165` → `MAIL-1b`

- Trigger: ngay sau khi webhook `PAY-2a` (#161) xử lý thành công — sau `capture` +
  `clear_purchased`, **ngoài** giao dịch chốt tồn (gửi thư lỗi không được rollback tiền/tồn).
- **Đúng một thư/đơn**: chỉ payment `succeeded` duy nhất/đơn (partial index) → gửi đúng một
  lần tại điểm chuyển `succeeded`; hàm idempotent, gọi lại không gửi thêm.
- Đơn thất bại/hủy → **không** phát sinh thư xác nhận.
- Đánh dấu đã gửi: đề xuất thêm cột `orders.confirmation_email_sent_at` (nullable timestamptz)
  qua một migration nhỏ trong PR này — *cần owner duyệt* (phương án thay thế: bảng riêng).

### 3. Lỗi gửi và gửi lại (`MH08`) — task `#166` → `TEST-15`

- Gửi lỗi (mô phỏng SMTP down) → đơn **vẫn `paid`**, không rollback, không lỗi 500 cho webhook;
  log lỗi rõ.
- Gửi lại được: hàm `resend(order_code)` (admin/worker gọi) gửi lại **đúng mã đơn đó**, đánh
  dấu lại `confirmation_email_sent_at`.
- Task này là **test hành vi** vào implementation của `MAIL-1a/1b` → key `TEST-15`.

### 4. Hạ tầng test

`client` fixture + `payment_seed`; SMTP mock (ghi file/hộp thư giả thay vì Mailtrap thật);
Mailtrap thật chỉ chạy manual trên deploy. Lệnh:
`cd be && pytest tests/integration_tests/test_email_confirmation.py -v`.

---

## Epic MAIL · Epic: Email · #42 · minhhoang

Một thư xác nhận đơn qua Mailtrap sau mỗi lần thanh toán thành công.

**Scope**
- Thiết kế mẫu thư: người nhận, mã đơn, danh sách món, phí giao, mức giảm, số tiền đã thanh
  toán (`MH06`).
- Gửi sau thanh toán: Mailtrap nhận đúng một thư cho đơn thành công; đơn thất bại không phát
  sinh thư xác nhận (`MH07`).
- Khi gửi thư lỗi: mô phỏng lỗi → đơn vẫn ở trạng thái đã thanh toán, gửi lại được đúng mã
  đơn (`MH08`).

**Out of scope**
- Thư marketing, thư nhắc giỏ bỏ quên, SMTP thật.

Milestone: CycleGo v1.0 · Triage: specified

---

## Tách task theo quy ước (16/12/2026) — 1 feature, 3 task

| Key | Ticket | Phạm vi | Blocked by |
| --- | --- | --- | --- |
| `MAIL-1a` | `#164` | Mẫu thư + config Mailtrap + migration cột `confirmation_email_sent_at` (`MH06`) | `#151` (đơn + snapshot tồn tại) |
| `MAIL-1b` | `#165` | Service gửi sau webhook thành công, idempotent đúng một thư/đơn (`MH07`) | `#161`, `#162`, `#164` *(thêm `← #161`)* |
| `TEST-15` | `#166` | Test: đúng một thư, đơn lỗi không có thư, gửi lỗi không hỏng đơn, `resend` đúng mã đơn (`MH07`, `MH08`) | `#165` |

Gộp feature `#76` vào `#75` (giữ số nhỏ): feature `#75` → "MAIL-1 Email xác nhận đơn
(`MH06`–`MH08`)", 3 task. `#166` đổi key `TEST-15` theo quy ước test.

## Kế hoạch test — `test_email_confirmation.py`

| Test | Thiết lập | Assert |
| --- | --- | --- |
| `test_one_email_per_successful_order` | Webhook thành công (kèm gửi lặp event) | SMTP mock nhận **đúng 1** thư; nội dung đủ: mã đơn, món, phí giao, giảm, số tiền |
| `test_no_email_for_failed_order` | Đơn `failed`/hủy | 0 thư |
| `test_send_failure_does_not_break_order` | Mock SMTP raise | Đơn vẫn `paid`, tồn đã trừ, webhook trả 200; log lỗi |
| `test_resend_same_order` | Sau lỗi gửi | `resend(order_code)` gửi 1 thư đúng mã đơn; cột `sent_at` cập nhật |
| `test_email_idempotent_on_replay` | Gọi luồng gửi lại lần 2 (event replay) | Vẫn 1 thư (không nhân đôi) |
