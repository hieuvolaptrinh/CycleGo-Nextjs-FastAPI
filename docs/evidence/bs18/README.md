# BS-18 | Vietnamese Localization for Support and Storefront Pages

[Minh chứng trên Google Drive](https://drive.google.com/drive/folders/1ig2dlkdA0SzgWU6jw0HTwSL9P-6_5n9Q) · [Trước khi sửa](https://drive.google.com/drive/folders/19YqL2ziAfBI_qLkGSz-YfqCjeKQsKmSo) · [Sau khi sửa](https://drive.google.com/drive/folders/1VlzHj1cdfDnDuU9hdetW-jPYqjqSYLsR) · [Lỗi và tải chậm](https://drive.google.com/drive/folders/1hwnAguAukvo8EsOnzL0rerlm6nEEXIgC) · [Video](https://drive.google.com/drive/folders/1J6nJbNxmGJBcHr1-boEkqMESTzGQY0Cp)

So sánh bản gốc `aa9f5c9` với giao diện sau `5e48f0f`. Ghép các ảnh Before và After theo chiều rộng và tên màn hình (support, guest, empty, checkout).

## Kết quả trên Edge

| Thao tác và kết quả quan sát | Cảm ứng 390 × 844 | Desktop 1366 × 900 |
| --- | --- | --- |
| Từ trang chủ mở Hỗ trợ, chọn 3 chủ đề, mở đủ 6 câu hỏi | Đạt | Đạt |
| Bấm liên kết giỏ hàng và lịch sử đơn hàng trong câu trả lời, kiểm tra đường dẫn | Đạt | Đạt |
| Mở trang xác nhận đơn khi chưa đăng nhập, sau đó đăng nhập với giỏ trống | Đạt | Đạt |
| Từ trang chủ mở giỏ có Trail X1 cỡ M và Mũ Trail, tiếp tục xác nhận đơn, kiểm tra địa chỉ mặc định “Nhà riêng” | Đạt | Đạt |
| Chọn giao nhanh, giả lập lỗi 503 khi tính tiền, bấm “Tính lại tổng tiền” và thấy tổng tiền trở lại | Đạt | Đạt |
| Chọn lại giao thường, giữ phản hồi để thấy “Đang tính tổng tiền…”, sau đó nhận lại 4.410.000 ₫ | Đạt | Đạt |
| Chiều rộng tài liệu không vượt khung nhìn tại các trạng thái đã chụp | Đạt | Đạt |

## Điều kiện kiểm tra

- Playwright mô phỏng hai khung nhìn trên Edge. API nhóm trả về danh sách sản phẩm rỗng lúc kiểm tra. Dùng FastAPI và PostgreSQL riêng trên máy, tạo tài khoản thử và chuẩn bị giỏ qua API. Không gửi đơn hoặc thanh toán thật.
- Tiền hàng 4.800.000 ₫, giảm 450.000 ₫, giao thường 60.000 ₫. “Sale 10% Trail X1” là tên ưu đãi trong dữ liệu mẫu. Giữ nguyên tên sản phẩm, mã hàng, thương hiệu và dữ liệu do người dùng nhập.
- Rà thêm nhãn điều hướng, danh mục, chi tiết sản phẩm, tài khoản, địa chỉ và trạng thái thanh toán trong mã nguồn. Bảng trên ghi riêng các luồng đã chạy. Không sửa nghiệp vụ ưu đãi, quản trị hay Stripe.
- Trong thư mục `fe`, chạy `npm run build`, `npm run test:unit` (59/59 đạt) và ESLint trên các tệp mã nguồn đã sửa (đạt).
