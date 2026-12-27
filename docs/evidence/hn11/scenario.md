# HN11 · Kịch bản chọn xe cho Đại Hiếu

**Bản tập dượt local** • 25/12/2026 • Cao Thị Hân • FE `212c3d7`

## A. Mua xe và mũ

> Mình muốn mua xe địa hình size M dưới 5 triệu và mũ bảo hiểm phù hợp. Cho mình SKU, giá, tồn kho và link từng sản phẩm.

1. Hỏi tại [RAG](http://127.0.0.1:3333/RAG). Đối chiếu nguồn, mở đường dẫn trả về và kiểm tra mã biến thể.
2. [Trail X1 đen M](http://127.0.0.1:3333/products/demo-trail-x1?variant_id=1) · `DEMO-X1-M-BLK` · 4.500.000 ₫. Chọn 1 xe.
3. [Mũ Trail](http://127.0.0.1:3333/products/demo-trail-helmet?variant_id=3) · `DEMO-HELMET` · 300.000 ₫. Chọn 1 mũ. Dữ liệu mẫu ghép hai món trong combo xe và mũ. Đây là đề xuất để kiểm tra, cần đối chiếu với gợi ý thật của bot.
4. Mở [giỏ hàng](http://127.0.0.1:3333/cart), tải lại và xác nhận hai dòng, mỗi dòng 1 món. Tổng giá gốc 4.800.000 ₫, chưa trừ ưu đãi.

## B. Đổi mẫu khi hết cỡ L

> Trail X1 đỏ size L còn hàng không? Nếu hết, gợi ý mẫu xe địa hình khác cùng size L dưới 5 triệu, kèm SKU và link.

- [Trail X1 đỏ L](http://127.0.0.1:3333/products/demo-trail-x1?variant_id=2) · `DEMO-X1-L-RED`. Kiểm tra cảnh báo hết hàng, không đổi cỡ L thành M.
- [Trail X2 đen L](http://127.0.0.1:3333/products/hn11-trail-x2?variant_id=4) · `HN11-X2-L-BLK` · 4.800.000 ₫. Mẫu giả lập riêng cho ca dự phòng, chưa có trong danh mục nhóm.

## Trước buổi demo

Các đường dẫn trên chỉ dùng với FE local cổng 3333 và FastAPI cổng 8890. Trên PostgreSQL tạm tên `hn11` đã chạy migration và `python -m app.seed_shop`, chạy [local-demo.sql](local-demo.sql) một lần. Đối chiếu lại ID theo SKU nếu cơ sở dữ liệu khác bản thử.

Khi HI11 chốt, thay các URL local bằng link thật do bot trả về. Kiểm tra lại tồn kho, quyền đăng nhập và mẫu dự phòng trên cùng môi trường. Nếu bot chưa có nguồn, mở trực tiếp trang xe để minh họa và nói rõ bước nào được thực hiện thủ công.
