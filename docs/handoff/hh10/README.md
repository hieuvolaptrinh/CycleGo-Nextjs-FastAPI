# HH10 · ERD và luồng Checkout cho Vy Hậu

Bộ tài liệu chuẩn bị bàn giao từ code trên `main` sau PR #59. Chưa có xác nhận đã nhận của Vy Hậu. Spec cũ trong `docs/tickets/checkout-spec.md` là tài liệu thiết kế lịch sử; các đường dẫn dưới đây mô tả implementation hiện tại.

## File dùng trong báo cáo

| Nội dung | Nguồn sửa được | Bản xuất |
| --- | --- | --- |
| ERD phần Checkout, inventory, payment | [checkout-erd.mmd](checkout-erd.mmd) | [SVG](checkout-erd.svg) |
| Tuần tự từ giỏ đến tạo đơn, Stripe và đường lỗi | [checkout-sequence.mmd](checkout-sequence.mmd) | [SVG](checkout-sequence.svg) |
| Ví dụ đối chiếu số tiền | Mục ví dụ trong tài liệu này | Markdown có thể đưa vào báo cáo |

Kịch bản trình diễn, địa chỉ mẫu, bảng tổng tiền và test tái lập: [bộ HH11 cho Đại Hiếu](../hh11/README.md).

ERD này là phần trích phục vụ Checkout, không thay cho [ERD toàn dự án](../../erd.mmd). `orders` lưu snapshot địa chỉ bằng text, không có FK đến `user_addresses`; thay địa chỉ trong sổ không sửa đơn cũ. Một đơn có nhiều lần thử thanh toán; chỉ được có một payment thành công. Các bảng snapshot giữ tên/giá lúc mua.

## Hợp đồng và nghiệp vụ thực tế

Tất cả API dưới đây có prefix `/api/v1`. API khách hàng cần đăng nhập, chỉ thao tác dữ liệu của chính mình; webhook dùng chữ ký Stripe.

| API | Trách nhiệm |
| --- | --- |
| `POST /orders/shipping-quote` | Báo riêng phí giao: `standard` 60.000₫; `express` 120.000₫ cho mọi địa chỉ hợp lệ. Giá trị mặc định có thể đổi bằng cấu hình triển khai. |
| `POST /orders/quote` | Tính lại giỏ, giá, ưu đãi và phí giao; trả `data` gồm `items`, `discounts`, `quote_fingerprint` trong response HTTP. Chưa tạo đơn/giữ hàng. |
| `POST /orders` | Body gồm `checkout_key`, `address_id`, `delivery_method`, ba trường `expected_*` từ quote. Trả đơn trong `data`, gồm `order_code`, snapshot, tổng tiền và `expires_at`. |
| `GET /orders/{order_code}` | Đọc đơn trong `data`, gồm `payment_status`, `reservation_status`, `payment_needs_review`. |
| `POST /orders/{order_code}/cancel` | Hủy đơn chưa trả tiền và giải phóng reserved; gọi lại không trừ tồn lần nữa. |
| `POST /payments/stripe/checkout-session` | Body `{"order_code":"<ma-thuc-te>"}`. Server kiểm tra hold còn hạn và lấy tổng tiền từ đơn, trả `data.session_id`, `data.url`. |
| `POST /payments/stripe/webhook` | Xác thực signed raw body, event id, số tiền và tiền tệ; cập nhật thanh toán và tồn kho cùng giao dịch. |

`POST /orders` khóa dữ liệu và tạo đơn, dòng hàng, snapshot ưu đãi, lượt giữ trong một transaction. `available = on_hand - reserved`. Thiếu hàng trả 409 với `message=insufficient_stock`, `errors` chứa `variant_id`, `requested`, `available`; rollback mọi thay đổi. Quote thay đổi trả `checkout_quote_changed` hoặc `shipping_quote_changed` và phải xác nhận lại.

Cùng `checkout_key` và cùng nội dung trả lại cùng đơn khi còn hợp lệ, không giữ thêm. Key trùng nhưng nội dung khác trả `checkout_key_reused`. Đơn cũ hết hạn/đóng có thể trả 409 kèm `errors` chứa `order_code`, `message=existing_order` để FE khôi phục, không âm thầm tạo đơn khác.

Đơn bắt đầu `PENDING_PAYMENT` / `UNPAID`. Giữ hàng 35 phút, có thể gia hạn một lần khi mở phiên Stripe đầu tiên; worker `python -m app.expire_inventory --limit 100` chạy mỗi 30 giây trong Compose để release đơn hết hạn. API từ chối mở session ngay khi deadline hết, kể cả worker chưa chạy. Trả về từ Stripe chỉ kích hoạt đọc trạng thái backend. Không xem URL success là bằng chứng thanh toán.

Webhook thành công hợp lệ capture tồn, chuyển `PAID` và xóa giỏ đúng một lần. Event lặp không trừ tồn lần nữa. Tiền đến sau khi hold đóng cần `payment_needs_review`; không capture hay xóa giỏ. Lỗi Stripe cho phép thử lại cùng đơn nếu còn hạn; bấm hủy trên trang Stripe chỉ quay lại, không tự hủy đơn.

## Ví dụ đối chiếu số tiền

Một `DEMO-X1-M-BLK` giá 4.500.000₫ và một `DEMO-HELMET` giá 300.000₫ → subtotal 4.800.000₫. Với seed mặc định còn hiệu lực, sale xe giảm 450.000₫, combo giảm 200.000₫; hệ thống chọn sale lớn hơn, không cộng dồn. Giao thường: `4.800.000 - 450.000 + 60.000 = 4.410.000₫`. Giao nhanh: 4.470.000₫. Nguồn: `be/app/seed_shop.py`; giá và ưu đãi thực tế phải được kiểm tra lại trước demo vì seed không ghi đè dữ liệu cũ. Xem bộ HH11 cho ca combo và ưu đãi hết hạn.

## Nguồn đối chiếu

- Schema: `be/app/model/{order,order_item,order_discount,inventory,inventory_reservation,payment}.py` và `be/app/schema/order_schema.py`.
- Transaction / pricing: `be/app/services/{order_service,inventory_service,checkout_pricing,payment_service}.py`.
- Router: `be/app/api/v1/endpoints/{order,payment}.py`.
- Quy tắc ưu đãi: [promotion-rules.md](../../promotion-rules.md).
- Test: `be/tests/integration_tests/test_checkout_{order_api,shipping,promotions,confirmation}.py`, `test_order_stock_lifecycle.py`, `test_payment_webhook.py`.

Xuất lại SVG từ gốc repo với Mermaid CLI: `mmdc -i docs/handoff/hh10/checkout-erd.mmd -o docs/handoff/hh10/checkout-erd.svg -b white`, tương tự cho sequence. Dùng Mermaid CLI 11.12.0 cho bộ xuất này.

## Kiểm tra khi chuẩn bị bàn giao

Hai nguồn Mermaid đã được parse và xuất SVG thành công bằng Mermaid CLI 11.12.0. Bộ regression liên quan Checkout, inventory, payment, order read và seed: **100 passed** trên PostgreSQL 16 dùng một lần, database `cyclego_handoff_test`. Không chạy lên database triển khai. Chưa chạy lại browser E2E hoặc giao dịch Stripe thật trong phase tài liệu này.
