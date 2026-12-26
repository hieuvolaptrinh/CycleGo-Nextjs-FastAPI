# HN10 · Bộ ảnh giao diện CycleGo

Cao Thị Hân • 25/12/2026 • Phần giao diện cửa hàng cho báo cáo của Nguyễn Thị Vy Hậu

## Nguồn và cách chụp

- Bản production từ `main` tại `212c3d7`. Microsoft Edge 159, hệ số điểm ảnh 1. Desktop 1366 × 900 và mobile giả lập cảm ứng 390 × 844.
- API nhóm `https://api.cyclego.vndtech.vn/api/v1/products?page_size=3` trả về danh sách rỗng (`total=0`). Sáu ảnh dùng FastAPI local cổng 8890, PostgreSQL riêng và dữ liệu từ `be/app/seed_shop.py`. Ảnh minh họa `fe/public/images/cyclego/trail.webp` được gắn vào sản phẩm trong cơ sở dữ liệu tạm. Các URL bên dưới chỉ hoạt động khi chạy môi trường tương ứng.
- Từ trang chủ, cuộn đến **Xe đạp nổi bật**, chọn **Xem tất cả xe** rồi chọn **Trail X1**. Trên mobile, cuộn xuống dưới bộ lọc để thấy thẻ xe. Mỗi ảnh ghi lại phần trang đang hiển thị.
- Trên cả hai kích thước, thẻ xe ở trang chủ và danh mục cùng trỏ đến `variant_id=1`. Trang chi tiết hiển thị màu đen, cỡ M, mã `DEMO-X1-M-BLK`, giá 4.500.000 ₫ và trạng thái còn hàng. Cả sáu màn hình đều không tràn ngang.

## Bàn giao

[Thư mục Drive](https://drive.google.com/drive/folders/1J9vOhWXT-K8lcp9iVOkFG0mq-FI0W3ew) · [Bảng chú thích PDF](https://drive.google.com/file/d/1fegoG0gpmyv5JpGVDrmBALBXyv8WHnuc/view?usp=drivesdk) · [Desktop](https://drive.google.com/drive/folders/1nph0OMmYNIzN_vNysdnBHu7nG4ASduQ4) · [Mobile](https://drive.google.com/drive/folders/1-sz9i-74dbykEEDxX6rJV38EvpNvPqWI)

- [x] Đối chiếu tên, kích thước ảnh gốc và dung lượng sáu tệp PNG trên Drive.
- [x] Kiểm tra PDF một trang với sáu liên kết ảnh.
- [x] Xác nhận quyền **Người xem** cho bất kỳ ai có đường liên kết tới thư mục HN10.

## Chú thích dùng trong báo cáo

### 01 · Trang chủ

URL `http://127.0.0.1:3333/`

- [HN10-01-trang-chu-1366x900.png](https://drive.google.com/file/d/1Ppm3-KWJQSyof-v9KbGT5Pbsd3k3Dbp_/view?usp=drivesdk) — Trang chủ đặt Trail X1 trong mục Xe đạp nổi bật. Liên kết “Xem tất cả xe” mở danh mục xe đạp.
- [HN10-01-trang-chu-390x844.png](https://drive.google.com/file/d/1lZOAslfGegS0Kv6WnZE5XjWnYoJuI7TS/view?usp=drivesdk) — Trên điện thoại, thẻ Trail X1 chiếm một cột dưới mục Xe đạp nổi bật. Người xem có thể mở toàn bộ danh mục ngay cạnh tiêu đề.

### 02 · Danh mục xe đạp

URL `http://127.0.0.1:3333/products?type=bike`

- [HN10-02-danh-muc-1366x900.png](https://drive.google.com/file/d/1boTmd_1L0weGMekzfn_cDNyZCPAdii3j/view?usp=drivesdk) — Danh mục hiển thị bộ lọc bên trái và thẻ Trail X1 bên phải với giá từ 4.500.000 ₫.
- [HN10-02-danh-muc-390x844.png](https://drive.google.com/file/d/1RvQdA8mEbHRIcfxbbWuHrE9jeZ9UMfzN/view?usp=drivesdk) — Danh mục trên điện thoại xếp kết quả bên dưới bộ lọc. Thẻ Trail X1 hiển thị ảnh, giá khởi điểm và tình trạng còn hàng.

### 03 · Chi tiết sản phẩm

URL `http://127.0.0.1:3333/products/demo-trail-x1?variant_id=1`

- [HN10-03-chi-tiet-1366x900.png](https://drive.google.com/file/d/1ShCmSPOlLcRdELEUeLZGucwZakIIKpi2/view?usp=drivesdk) — Trang chi tiết xác nhận Trail X1 màu đen, cỡ M còn hàng với giá 4.500.000 ₫.
- [HN10-03-chi-tiet-390x844.png](https://drive.google.com/file/d/1kCFXMOCYU87ARDQQfhPIiX5QLxQPMOfF/view?usp=drivesdk) — Trang chi tiết trên điện thoại xếp ảnh xe, giá, màu, cỡ khung và mã DEMO-X1-M-BLK theo chiều dọc.
