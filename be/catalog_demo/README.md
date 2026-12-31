# Dữ liệu thử danh mục

Chạy trong `be/` với môi trường Python của dự án. Cần checkout cả `fe/public` để đọc hai ảnh minh họa của bộ sưu tập. Bộ mẫu gồm 20 sản phẩm CSV và 6 bản Pro dùng chung ảnh bìa, 28 SKU, 22 tệp WebP và 1 chương trình giảm giá 10% cho xe đầu tiên. Đơn vị phần trăm trong DB là điểm cơ bản. Size S hết hàng, size L còn 3 khi nạp mới.

## Local

Sau `python -m alembic upgrade head`, chạy `python -m catalog_demo.seed_local` với database local của CycleGo. Ảnh bìa được chép vào `fe/public/local-demo`. Hai ảnh bổ sung lấy từ thư mục ảnh công khai của frontend.

## Database test trên VPS

Chỉ dùng cho môi trường test riêng đã được nhóm xác nhận. Chuẩn bị `be/.env.vps` trên máy, giữ ngoài Git. Mở tunnel SSH PostgreSQL và MinIO theo cấu hình trong `import_catalog.py`. Đặt `CATALOG_PUBLIC_URL` là địa chỉ HTTPS công khai trước tên bucket. Chạy frontend và backend với cùng bộ URL ảnh của môi trường test.

1. Chạy `python -m catalog_demo.import_catalog` để kiểm tra chỉ đọc. Đối chiếu migration, danh sách SKU, ảnh còn thiếu, biến thể và khuyến mãi. Khi xung đột, xử lý dữ liệu và chạy lại kiểm tra.
2. Sau khi xác nhận đúng môi trường, chạy `python -m catalog_demo.import_catalog --apply --test-database TEN_DB_TEST` với tên chính xác của database test. Lưu kết quả liệt kê các sản phẩm và tệp đã tạo. Nếu mất kết nối khi commit, kiểm tra lại trạng thái database trước khi dọn ảnh.
3. Chạy lại chế độ chỉ đọc. Kiểm tra danh sách sản phẩm đã có, không còn size cần thêm và không thiếu ảnh. Thử bộ lọc còn hàng, giá ưu đãi, thư viện ảnh và đổi size trên website demo.

Chạy lại giữ nguyên tồn kho và mô tả đã nhập. Script chỉ điền mô tả còn trống. Nếu trùng SKU, tên sản phẩm, ảnh hoặc khuyến mãi không khớp, cần rà lại trước khi nhập.
