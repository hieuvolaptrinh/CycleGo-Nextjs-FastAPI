# CycleGo · Thanh toán và thư xác nhận

## MH09 · Sơ đồ cho báo cáo của Vy Hậu

```mermaid
sequenceDiagram
    actor Buyer as Khách hàng
    participant UI as CycleGo
    participant API as FastAPI
    participant DB as PostgreSQL
    participant Stripe
    participant Mail as Mailtrap
    Buyer->>UI: Xác nhận đơn có ưu đãi
    UI->>API: Tạo đơn và giữ hàng
    API->>DB: Lưu giá, giảm giá, phí giao và tổng
    UI->>API: Mở Checkout bằng mã đơn
    API->>Stripe: Mã đơn, số tiền VND, khóa chống lặp
    Stripe-->>UI: URL Checkout
    Buyer->>Stripe: Thanh toán trong Sandbox
    Stripe->>API: Webhook có chữ ký
    alt Thẻ bị từ chối hoặc phiên hết hạn
        API->>DB: Ghi nhận lần thử, không chốt kho hoặc gửi thư
        UI->>API: Thử lại cùng mã đơn nếu đủ điều kiện
    else Sự kiện hợp lệ và thanh toán đúng tiền lần đầu
        API->>DB: Chốt kho, dọn giỏ, PAID và một yêu cầu gửi thư
        DB-->>API: Commit
        API-->>Stripe: HTTP 200
        API->>Mail: Gửi thư theo dữ liệu lúc mua
        Mail-->>API: Kết quả SMTP
        API->>DB: SENT hoặc FAILED, giữ nguyên PAID
    else Sự kiện trùng
        API-->>Stripe: HTTP 200, không chốt kho hay gửi thêm
    end
    UI->>API: Đọc trạng thái đơn và email
    opt Thư lỗi và chủ đơn yêu cầu gửi lại
        UI->>API: POST resend-email
        API->>DB: Khóa yêu cầu, chuyển FAILED sang PENDING
        API-->>UI: 202
        API->>Mail: Gửi lại sau commit
    end
```

## MH05 và MH10 · Kịch bản chạy với Đại Hiếu

1. Xác minh bản deploy gồm BS-06, MH04, MH06–MH08, migration email và cấu hình Sandbox. Kiểm tra bốn sự kiện trong [README backend](../../../be/README.md).
2. Tạo đơn có ưu đãi, ghi mã đơn và so tổng tiền với Stripe. Thử từ chối thẻ, quay lại rồi trả thành công trên cùng đơn. Đừng dùng thẻ thật.
3. Tải lại trang kết quả và tìm đơn trong lịch sử. Vy Hậu tìm cùng mã trong Admin. Kiểm tra số lượng đã mua chỉ bị trừ một lần.
4. Đối chiếu chữ ký được chấp nhận, sự kiện đã xử lý và đơn PAID. Phát lại cùng sự kiện Sandbox, kiểm tra một giao dịch thành công và một thư. HTTP 200 riêng lẻ chưa chứng minh đơn đã trả.
5. Tìm mã đơn trong tiêu đề thư Mailtrap. So sánh người nhận, từng dòng hàng, giảm giá, phí giao và tổng. Khi thư chậm, kiểm tra trạng thái, không thanh toán lại.
6. Trên môi trường thử riêng, giả lập SMTP lỗi. Đơn vẫn PAID. Khôi phục SMTP, bấm gửi lại một lần, chờ SENT và xác nhận chỉ một thư.

## Hồ sơ cần bổ sung khi nghiệm thu

| Nguồn | Minh chứng cùng mã đơn | Trạng thái |
|---|---|---|
| Checkout và lịch sử trên host | Tổng tiền, mã đơn và trạng thái | Chờ chạy trên host |
| Stripe Sandbox | Giao dịch và webhook phát lại | Chờ đối chiếu Dashboard |
| Mailtrap | Thư thực nhận trên desktop và mobile | Chờ cấu hình SMTP |
| Admin | Đơn và biến động tồn kho | Chờ đối chiếu với Vy Hậu |

Che token, URL phiên, email, điện thoại và dữ liệu riêng. Ảnh mô phỏng local chỉ dùng dự phòng và cần ghi rõ nguồn. Chưa bàn giao hoặc cập nhật bảng phân công.
