# CycleGo · Kiểm thử hồi quy của Cao Thị Hân

Ngày 31/12/2026 · [Bản main đã kiểm thử](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/commit/559f4859e5f786193ad3843451ef84b2989684fe) · [Thư mục minh chứng](https://drive.google.com/drive/folders/16cz61Z6WSOF3_U4h2azo4yb_cyIf6mm-)

## Kết quả cần ưu tiên

1. Giá trên chatbot lệch giá sale (VH10-BUG-01). Kiểm tra giá tại chi tiết và Checkout khi demo. Dùng mã SKU nếu bot không trả thẻ khi hỏi theo tên (FR-02).
2. Bộ lọc và sắp xếp trên API nhóm khác bản local (FR-01). Kiểm tra bản triển khai trước khi demo.
3. Giỏ lưu số lượng vượt tồn (HN-QA-05), máy chủ chặn khi đặt. Thẻ danh mục cập nhật chậm sau sale (HN-QA-07).
4. Xác nhận lại lưới sau #113 (HN-QA-02) và vùng chọn màu, size 36 px (HN-QA-08).

FR-01 và FR-02 là ký hiệu trong báo cáo này. Chưa tạo ticket mới.

## Phạm vi

Đã chạy 13 phần có thể kiểm tra trên ứng dụng. HN01 và HN02 là thiết kế và prototype, chưa nghiệm thu lại trên Figma. Edge giả lập hai khung nhìn với thao tác chạm ở 390×844 và chuột ở 1366×900. Đây là kiểm thử trên trình duyệt máy tính.

- Frontend đạt 147/147 kiểm thử đơn vị. Build production sinh 35/35 trang.
- Backend đạt 169/169 ca đã chọn với 124 cảnh báo trong 414,46 giây, trên cơ sở dữ liệu kiểm thử riêng. Các ca tự động không bao phủ hết sai lệch giao diện và môi trường nhóm.
- Next.js 3376, FastAPI 8894 và PostgreSQL local. Thử đơn và ưu đãi với bộ dữ liệu Trail trước khi nạp thêm danh mục demo. Các thử nghiệm lỗi tải chỉ áp dụng trên local.
- Trên web nhóm chỉ thử chatbot và giỏ, đối chiếu giá và đọc API danh mục. Giữ nguyên dòng giỏ ban đầu. Không đặt đơn thật.

## Báo cáo theo task

- [HN03 · Trang chủ và liên kết đến phiên bản](hn03.md)
- [HN04 · Bộ lọc, phân trang và lưới](hn04.md)
- [HN05 · Màu, size và thư viện ảnh](hn05.md)
- [HN06 · Giỏ hàng và vượt tồn](hn06.md)
- [HN07 · Sale, combo và giá sau khi hết hạn](hn07.md)
- [HN08 · Vùng chạm trong luồng mua](hn08.md)
- [HN09 · Phản hồi khi tải chậm, lỗi và hết hàng](hn09.md)
- [HN10 · Bộ ảnh giao diện cửa hàng](hn10.md)
- [HN11 · Chatbot, SKU và giỏ trên web nhóm](hn11.md)
- [HN12 · Đặt hàng và hoàn tồn](hn12.md)
- [BS-03 · Ba dòng xe trên trang chủ](bs-03.md)
- [BS-18 · Tiếng Việt ở Hỗ trợ và thanh toán](bs-18.md)
- [BS-25 · Tìm kiếm và xử lý lỗi](bs-25.md)

Các báo cáo có liên kết trực tiếp đến từng gói ZIP. Gói HN10 lặp lại sáu ảnh trong Catalog để tiện bàn giao.
