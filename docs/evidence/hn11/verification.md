# Kết quả HN11 • 25/12/2026

**Chưa nghiệm thu được luồng từ chatbot đến giỏ.** HI11 của Võ Nguyễn Đại Hiếu đang ở trạng thái Chưa làm, cột P trống. HI06 đã đánh dấu hoàn tất. Chưa có kịch bản HI11 để đối chiếu SKU chính thức.

## Kiểm tra trực tiếp API nhóm

Tại `https://api.cyclego.vndtech.vn/api/v1`, hai truy vấn GET `/products?product_type=bicycle&page_size=3` và `/products?product_type=accessory&page_size=3` đều trả HTTP 200 với `total=0`. GET `/rag/documents` trả danh sách rỗng. Cả hai câu hỏi trong [kịch bản](scenario.md) gửi trực tiếp qua POST `/rag/chat` đều nhận HTTP 200, `sources=[]` và câu trả lời “Chưa có tài liệu. Hãy nạp dữ liệu trước.” Không thay đổi danh mục hoặc chỉ mục nhóm.

## Thử riêng trên máy

Bản production `212c3d7`, Edge 1366 × 900, API local tại `http://127.0.0.1:8890/api/v1`. Dùng hai tài khoản thử độc lập. Khi chưa có tài liệu, trang /RAG khóa nút Gửi. Các URL sản phẩm được mở thủ công. Ảnh Trail X1 là hình minh họa trail.webp của dự án. Mũ và X2 chưa có ảnh sản phẩm.

| Ca | Kết luận | Quan sát |
|---|---|---|
| TC01 · Tư vấn | Bị chặn | API nhóm chưa có nguồn để đề xuất sản phẩm. |
| TC02 · Mở link bot | Bị chặn | Không có link trả về. [Trang RAG](../../../fe/app/RAG/page.tsx) hiển thị câu trả lời dạng văn bản. Cần thử lại khi có nguồn. |
| TC03 · Biến thể | Đạt local | Link trực tiếp mở đúng DEMO-X1-M-BLK, đen M, 4.500.000 ₫. |
| TC04 · Tồn kho | Đạt local | API báo còn 1 xe M, trang chi tiết báo còn hàng. |
| TC05 · Phụ kiện | Một phần | Mũ Trail còn 8, thuộc combo mẫu với X1. Chưa xác nhận qua bot. |
| TC06 · Thêm giỏ | Một phần | [HN-QA-04](../hn06/README.md) vẫn tái hiện trên trang chi tiết động. Thiếu nút thêm giỏ cho xe và mũ. POST qua API thành công, giỏ trên web giữ đủ hai món sau tải lại. |
| TC07 · Hết hàng | Đạt local | Đỏ L còn 0, API từ chối thêm. Web đề xuất đen M, khác cỡ khách hỏi. |
| TC08 · Dự phòng | Một phần | Mở trực tiếp X2 đen L còn 2 và thêm bằng API vào giỏ riêng. Chưa có đề xuất từ bot. |

## Tái hiện kiểm tra giỏ

Đăng nhập tài khoản thử có giỏ trống. Gửi POST `/cart/items` với `quantity=1` và lần lượt `variant_id` 2, 1, 3 trên bộ seed này. Kết quả lần lượt là 409 (hết hàng), 201, 201. GET `/cart` trả 200 với hai SKU X1 M và mũ, mỗi món một đơn vị. Tải lại /cart vẫn thấy tổng 4.800.000 ₫. Với tài khoản thứ hai, POST biến thể 4 trả 201, GET và giao diện giỏ hiển thị một X2 L giá 4.800.000 ₫.

Trước khi bàn giao chính thức, chạy lại TC01, TC02, TC05, TC06 và TC08 trên bản HI11 có dữ liệu và nút thêm giỏ. Giữ nguyên cỡ khi chọn mẫu thay thế.
