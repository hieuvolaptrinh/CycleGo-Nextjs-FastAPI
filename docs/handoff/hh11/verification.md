# HH11 · Bằng chứng tự động và phạm vi còn lại

Nguồn thực thi: [`test_checkout_demo_handoff.py`](../../../be/tests/integration_tests/test_checkout_demo_handoff.py). Test dùng `seed_catalog` / `seed_promotions` thật và đi qua API auth, cart, quote, create, payment-session, webhook và read-order. PostgreSQL 16 / pgvector dùng một lần, database `cyclego_handoff_test`; không thao tác database triển khai.

| Ca | Kết quả mong đợi được assert |
| --- | --- |
| Sale mặc định, thường/nhanh (2 ca) | 4.410.000 / 4.470.000; quote = order = detail = payment DB = Stripe payload |
| Sale hết hạn, combo còn hạn, thường/nhanh (2 ca) | 4.660.000 / 4.720.000; chỉ snapshot combo |
| Tất cả hết hạn, thường/nhanh (2 ca) | 4.860.000 / 4.920.000; không snapshot discount |
| Sale hết hạn sau quote | 409 quote changed; chưa ghi đơn/giữ tồn; xác nhận quote mới 4.660.000 thành công |
| Đổi địa chỉ, cùng phí | Tổng vẫn 4.410.000; fingerprint đổi; quote cũ bị từ chối |
| Xe hết hàng sau quote | 409 insufficient stock; không tạo đơn hoặc giữ riêng mũ |
| Webhook thanh toán gửi hai lần | PAID/captured, xe còn 0, mũ còn 7, reserved về 0, giỏ rỗng; không trừ tồn lần hai |

Các ca tổng tiền cũng assert retry tạo đơn trả đúng đơn cũ, chỉ có hai hold, mỗi hold số lượng 1; URL success/cancel mang đúng mã đơn. Stripe SDK tạo session được mock; webhook dùng payload ký HMAC thật tại chỗ, không nhận từ hệ thống Stripe.

Kết quả lần chạy bộ mới: **10 passed**. Lần regression kết hợp trước merge: **110 passed** trong 38,25 giây, gồm bộ mới và các test Checkout, inventory, lifecycle, payment-session, webhook, order-read và seed liên quan. Các cảnh báo từ dependency hiện có không làm test thất bại.

Chưa xác minh trong phase này: UI browser end-to-end, giao dịch trên Stripe test thực tế, cấu hình webhook/deployment của nhóm và xác nhận nhận bàn giao của Đại Hiếu. Không cập nhật trạng thái trên Sheet hoặc FocusProject từ các kết quả local này.
