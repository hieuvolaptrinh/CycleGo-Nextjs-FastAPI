# Đối chiếu VH07 với HN04–HN12

Cao Thị Hân · 29/12/2026 · [Bộ VH07 của Vy Hậu](https://docs.google.com/spreadsheets/d/1xYQj7VS2k5TtmTeM97Gc4qEW08PWSfjx/edit) · [Phân công HN12](https://docs.google.com/spreadsheets/d/1oWJbf8u5xGzHfyrTXOfbTPt03X9njaRQ/edit?gid=1700282819#gid=1700282819&range=A16:P16)

Bảng này chỉ ra nơi đối chiếu 45 ca khách hàng và 30 ca admin. Một ảnh giao diện hoặc một bước trùng với VH07 chưa đủ để đánh dấu cả ca đạt. Các số trong cột KH có tiền tố TC-KH-, cột AD có tiền tố TC-AD-.

| Hồ sơ | KH | AD liên quan | Phần đã có và giới hạn |
|---|---|---|---|
| [HN04](../hn01-hn04/README.md) | 11–13, 16, 38 | — | Điều hướng từ trang chủ, lọc, đổi trang, Back, lưới và slug sai. Chưa chứng minh đủ mọi tham số sai hoặc sản phẩm ẩn. |
| [HN05](../hn05/README.md) | 14–15 | 13, 16–19 | Đổi M đen/L đỏ, giá, ảnh và nút mua. Dùng ảnh mẫu riêng, chưa xác nhận tải nhiều ảnh từ quản trị. |
| [HN06](../hn06/README.md) | 18–22 | 19 | Thêm nhanh, thêm mũ, tải lại, tăng quá tồn. Tách bấm lặp khi đang tải khỏi hai lần thêm có chủ ý. |
| [HN07](../hn07/README.md) | 17, 33–34 | 24, 29 | Giá sale, hết hạn và combo. VH07 đã có BUG-01 và BUG-02 ứng với HN-QA-06 và HN-QA-07. Giữ lịch sử, chưa đóng hai lỗi này. |
| [HN08](../hn08/README.md) | 23–24, 38 | — | Kích thước nút, đổi phí, sửa giỏ ở hai chiều rộng. |
| [HN09](../hn09/README.md) | 13, 15–16, 38 | — | Tìm rỗng, SKU hết hàng, lỗi 503 và Thử lại. Phân biệt lỗi tải với trang 404. |
| [HN10](../hn10/README.md) | 11, 14, 38 | — | Ảnh tham khảo bố cục, không xác nhận hành vi hay tồn kho. |
| [HN11](../hn11/README.md) | 18, 37 | 30 | Giỏ khách dẫn tới đăng nhập. API nhóm chưa có tài liệu RAG ở lần kiểm tra HN11. Thẻ mô phỏng chưa chứng minh bot trả đúng ba truy vấn VH07. |
| [HN12](README.md) | 14–15, 18–32, 35–36, 38–39, 41–42 | 20–23, 26 | Trọng tâm là mua, kiểm tra giữ hàng, chi tiết và hủy đơn. Ca API dùng chung hai màn hình. Thanh toán, mail và hành vi admin cần bằng chứng riêng. |

## Ranh giới bàn giao

- KH01–10, 40, 43–45 thuộc xác thực, hồ sơ, sổ địa chỉ và phân quyền. Dùng tài khoản đã xác minh hoặc địa chỉ mẫu chỉ là bước chuẩn bị.
- AD01–12, 14–15, 25, 27–28 nằm ngoài luồng mua của Hân. Các mã AD trong bảng chỉ là phụ thuộc hoặc nơi cần đối chiếu. Chưa nghiệm thu thay nhóm quản trị.
- Khi kiểm tra lại, ghi kết quả theo từng môi trường, giữ phiếu cũ và liên kết bằng mã lỗi. Không nhập kết quả chạy cục bộ vào bộ dùng chung nếu chưa có phân công.
