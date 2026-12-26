# BS-25 | Storefront Search, Error Handling and Demo Cleanup

[Minh chứng BS-25](https://drive.google.com/drive/folders/1o3jWqiZ4Vl9v_bnDHehIg4vmz4gENIux) · [Trước khi sửa](https://drive.google.com/drive/folders/14hUfeq-JjRdUkIQCV3R6UAWLNpESFAj5) · [Sau khi sửa](https://drive.google.com/drive/folders/1AZSpPM6asNhDZ2TZlcEEJD9sTqDB5COJ) · [Tìm kiếm](https://drive.google.com/drive/folders/118uJX5ixAMrWYSCpxG-a5Tp02L2nwxBj) · [Tải và khôi phục](https://drive.google.com/drive/folders/1QQjbqQYiE8xmUX1dsIYDaUGXaCzNcdZ9) · [Video](https://drive.google.com/drive/folders/1m7pwlCQU0RoCLYJkYr6ojMMLX81LtWsU)

Đối chiếu bản gốc `e2e0311` và bản BS-25 `1c174c1`. Ảnh có hậu tố 390 hoặc 1366 tương ứng với chiều rộng màn hình. Hai video ghi từ trang chủ tới bước kiểm tra đường dẫn demo đã gỡ.

## Điều kiện thử

- Edge chạy bản production, mô phỏng cảm ứng 390 × 844 và desktop 1366 × 900. Kiểm tra chiều rộng tài liệu không vượt khung nhìn tại mỗi lần chụp.
- API nhóm trả về 0 sản phẩm khi kiểm tra. Dùng FastAPI và PostgreSQL riêng trên máy, chạy dữ liệu mẫu rồi bổ sung 12 mũ thể thao để có 14 sản phẩm. Các thẻ thiếu ảnh hiển thị biểu tượng xe mặc định.
- Mô phỏng phản hồi chậm 4 giây, HTTP 503 và dữ liệu sai cấu trúc qua máy chủ trung gian cục bộ. Kiểm tra thêm khi tắt hẳn máy chủ trung gian. Không thay đổi dịch vụ hoặc dữ liệu nhóm.

## Kết quả trên cả hai kích thước

| Ca thử | Thao tác và kết quả | Ảnh |
| --- | --- | --- |
| T01, T04 | Nhập “ Mũ ” và nhấn Enter. Danh mục nhận “Mũ”, trả 13 sản phẩm. | Search-accent |
| T02 | Tìm “Xe & Mũ + #25”. URL giữ nguyên nội dung từ khóa sau khi giải mã. Hiện thông báo không tìm thấy. | Search-empty |
| T03 | Chỉ nhập khoảng trắng. Mở lại danh mục đủ 14 sản phẩm. | Search-all |
| T05 | Sang trang 2, bấm kính lúp tìm “Mũ Trail”. URL bỏ tham số trang, còn 1 sản phẩm. | Search-page2, Search-reset |
| T06 | Lọc Phụ kiện sau khi tìm. Giữ từ khóa “Mũ Trail” và kết quả tương ứng. | Search-filter |
| T07 | Đổi từ khóa khi mạng chậm. Sau bản sửa `3cec7ef`, danh mục hiện “Đang tải sản phẩm…” rồi trả 2 kết quả cho “Trail”. | Loading |
| T08, T09 | Khi API trả 503, bấm Thử lại sau khi khôi phục và thấy 1 kết quả cho “Trail X1”. Khi ngắt hẳn kết nối, nút Thử lại giữ từ khóa “Trail”. | API-error, API-retry, Offline |
| T10 | Trả về danh sách sai cấu trúc để kích hoạt trang lỗi. Sau khi khôi phục, bấm Thử lại và thấy 12 kết quả cho “Mũ thể thao”. | Page-error, Page-retry |
| T11, T12 | `/ui-kit` đổi từ HTTP 200 sang 404, chân trang không còn liên kết quản trị. `/admin` vẫn trả HTTP 200. | Before/After-ui-kit, Before/After-footer |
| T13 | Ô tìm kiếm và thanh điều hướng không tràn ngang ở hai chiều rộng đã thử. | Before/After-header |

Trong thư mục `fe`, build thành công, ESLint đạt trên các tệp đã sửa và `npm run test:unit` đạt 71/71. Bốn bài kiểm thử mới nằm trong `lib/catalog-search.test.mjs`.
