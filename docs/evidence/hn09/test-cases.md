# HN09 · Kịch bản kiểm tra trạng thái giao diện

Chạy từng ca ở 390 × 844 có cảm ứng và 1366 × 900. Dùng cửa hàng Next.js với FastAPI local, seed_shop và 12 xe bổ sung để có trang 2. Đặt máy chủ trung gian trước FastAPI để kiểm soát phản hồi phía máy chủ. Tắt giả lập lỗi trước khi bấm thử lại.

| Ca | Thao tác | Kỳ vọng |
|---|---|---|
| 01 | Trì hoãn danh mục 3 giây | Thông báo tải rồi có 14 sản phẩm |
| 02 | Trì hoãn Trail X1 3 giây | Thông báo tải rồi thấy SKU |
| 03 | Danh mục lỗi 500 | Có Thử lại, không báo rỗng |
| 04 | Chi tiết lỗi 500 | Thử lại về cùng phiên bản |
| 05 | Ngắt kết nối API | Có thông báo lỗi thay vì trang trắng |
| 06 | Nối lại, bấm Thử lại | Hiện kết quả |
| 07 | Tìm HN09-no-match | Có thông báo không khớp |
| 08 | Giới hạn giá tối đa 1 đồng | Cho phép xoá lọc |
| 09 | Xoá bộ lọc ở kết quả rỗng | Bỏ query và hiện lại sản phẩm |
| 10 | API trả 200, không có sản phẩm, không lọc | Báo chưa có sản phẩm và cho tải lại |
| 11 | API trả 422 do giá âm | Báo bộ lọc chưa hợp lệ và cho xoá |
| 12 | Mở Trail X1 L đỏ hết hàng | Cho xem bản còn hàng, xác nhận đúng SKU M đen |
| 13 | Mở slug không tồn tại | Thông báo 404 và đường về danh mục |
| 14 | Lỗi trên trang 2 lọc xe đạp | Thử lại giữ loại xe và trang 2 |
