# HN09 · Thông báo và trạng thái trống · Cao Thị Hân

Ngày 24/12/2026 · Nền main cc5ecd0 chứa PR #46. Đã kiểm tra [14 kịch bản](test-cases.md) trên Edge, mobile mô phỏng cảm ứng 390 × 844 và desktop 1366 × 900. Cả hai kích thước đều khôi phục được dữ liệu sau lỗi và sau khi xoá bộ lọc.

## Minh chứng

[Thư mục HN09 trên Google Drive](https://drive.google.com/drive/folders/1XZKS3u1oDcU1eelc5EQkW6TCAO6fGTba) gồm [10 ảnh trước sửa](https://drive.google.com/drive/folders/1dn9FHWdHa82Sq96r8K2aXLQDI-xnmpBr), [36 ảnh sau sửa và khôi phục](https://drive.google.com/drive/folders/1qDWJk9SLwPALiIG7nMEOYZZSy80eisdg) cùng [video mobile](https://drive.google.com/file/d/1-BEhUD4lylZCybEuonLBY84GMHTD6tde/view?usp=drivesdk) và [video desktop](https://drive.google.com/file/d/15cGpgqCxxeIoOu2NxWUZ9j6lcywHDwyQ/view?usp=drivesdk). Tệp được đặt tên theo thiết bị và số bước trong bảng. Người xem cần quyền truy cập Drive.

| Ca | Quan sát ở cả hai kích thước | Ảnh sau sửa |
|---|---|---|
| 01–02 | Trì hoãn 3 giây. Hiện thông báo đang tải cùng khung chờ, sau đó hiển thị danh mục hoặc chi tiết | 01–02 |
| 12 | Trail X1 L đỏ hết hàng, chọn xem phiên bản còn hàng mở đúng M đen | 03–04 |
| 04 | Chi tiết lỗi 500. Thử lại giữ variant_id=2 và trả về DEMO-X1-L-RED | 05–06 |
| 10 | Danh mục trống không gợi ý xoá lọc. Thử lại khi có dữ liệu trả về 14 sản phẩm | 07–08 |
| 03, 14 | Danh mục lỗi 500. Thử lại giữ type=bike và page=2 | 09–10 |
| 05–06 | Ngắt kết nối tới API. Kết nối lại và bấm Thử lại khôi phục danh sách | 11–12 |
| 07, 09 | Tìm HN09-no-match không có kết quả. Xóa bộ lọc bỏ query và trả lại 14 sản phẩm | 13–14 |
| 08 | Giá tối đa 1 đồng không có kết quả. Xoá lọc khôi phục danh sách và bỏ giá | 15 |
| 11 | Giá âm qua URL bị từ chối, có hướng dẫn xoá lọc. Xoá lọc thành công | 16 |
| 13 | Slug không tồn tại hiển thị màn 404 tiếng Việt. Về danh mục hoạt động | 17–18 |

## Phạm vi

- GET https://api.cyclego.vndtech.vn/api/v1/products?page_size=1 trả HTTP 200, total 0. Không thay đổi dữ liệu nhóm.
- Ảnh và video dùng Next.js bản build local với FastAPI và PostgreSQL riêng. Dữ liệu gồm seed_shop và 12 xe bổ sung cho trang 2. Máy chủ trung gian ở cổng 8900 trì hoãn phản hồi, trả 500, đóng kết nối hoặc trả trang trống. Khi khôi phục, yêu cầu được chuyển tiếp đến FastAPI. Thử ngắt đường truyền tới API, không tắt mạng toàn thiết bị.
- HN-QA-12 đã bổ sung thông báo tải cho danh mục và chi tiết. HN-QA-13 đã phân biệt chưa có dữ liệu với tìm không khớp. HN-QA-14 đã thêm thao tác thử lại ở chi tiết. HN-QA-15 đã thêm hướng xử lý hết hàng. Đây là mã theo dõi trong báo cáo.
- Liên kết tới SKU còn hàng không thay thế bộ chọn size và nút mua của HH04. Các lỗi HN-QA-03 và HN-QA-04 vẫn cần được kiểm tra riêng.

## Kiểm tra hồi quy

[check_recovery.py](check_recovery.py) chạy độc lập với dữ liệu mô phỏng cố định để kiểm tra tải lại danh mục, giữ SKU sau lỗi 500, trường hợp tất cả SKU hết hàng và xoá tìm kiếm. Script cần Python có Playwright, Edge và FE đã cài phụ thuộc. Để trống cổng 3338 và 8900.

Từ thư mục gốc, chạy trong một phiên PowerShell riêng.

```powershell
Set-Location fe
$env:NEXT_PUBLIC_API_URL = 'http://127.0.0.1:8900'
npm.cmd run build
Set-Location ..
python docs/evidence/hn09/check_recovery.py
```

Sau khi kiểm tra, build lại FE trong phiên dùng cấu hình nhóm. Không cần thay đổi .env.local.
