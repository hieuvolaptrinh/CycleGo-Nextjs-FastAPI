# BS-07 · Thanh toán Stripe từ chi tiết đơn hàng

Kiểm tra ngày 28/12/2026 trên bản build local bằng Edge và Playwright. API đơn hàng, Stripe và email dùng dữ liệu mô phỏng. Các ảnh dưới đây minh họa giao diện, chưa xác nhận giao dịch trên Stripe Sandbox.

| Tình huống | Kết quả kiểm tra | Ảnh |
| --- | --- | --- |
| Xác nhận giỏ hàng | Mở chi tiết đơn. Nút Thanh toán gửi `POST /payments/stripe/checkout-session` với `order_code`. Bấm đúp chỉ mở một phiên. | [Điện thoại](order-390.png) · [Máy tính](order-1366.png) |
| Rời Stripe | Nút Back và đường dẫn hủy cho phép tiếp tục với mã đơn cũ khi còn hạn giữ hàng. | [Quay lại](cancel-390.png) |
| Thanh toán lỗi | Hiển thị lỗi theo trạng thái đơn. Từ chi tiết đơn có thể thử lại khi còn đủ thời gian. | [Thất bại](failed-1366.png) |
| Webhook đến chậm | Lịch sử đơn hiển thị chờ, đọc lại chi tiết đơn và cho kiểm tra thủ công. | [Chờ xác nhận](waiting-390.png) |
| Thanh toán thành công | Sau khi API trả về PAID, trang cập nhật kết quả. Tải lại vẫn đúng và đơn đã trả không có nút thanh toán. | [Thành công](paid-1366.png) |

## Chạy lại

Trong `fe/`, chạy `npm run build`, sau đó `npm start`. Ở terminal khác trong cùng thư mục, chạy `node scripts/verify-mh-payment.mjs`. Cách đặt `MH_PLAYWRIGHT_MODULE`, `MH_FRONTEND_URL` và `MH_OUTPUT` nằm trong [hướng dẫn frontend](../../../fe/README.md).

## Nghiệm thu trên bản triển khai

Đặt hai URL trả về theo [cấu hình backend](../../../be/.env.example) với tên miền của bản triển khai. Tạo phiên mới để kiểm tra cấu hình. Dùng thẻ thử bị từ chối, quay lại, thử lại với thẻ thử thành công rồi tải lại lịch sử. Đối chiếu mã đơn, số tiền và trạng thái với Stripe Sandbox và webhook. Che dữ liệu riêng trước khi đính kèm minh chứng.
