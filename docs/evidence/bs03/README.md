# BS-03 · Từ trang chủ đến đúng dòng xe

Cao Thị Hân · 26/12/2026 · Bản production từ `fb213d5` · Edge 159.0.4402.78

[Thư mục Drive](https://drive.google.com/drive/folders/1mG0EtgXNjf8LYHI6ryb45igH6vwbH0ka) · [Video desktop](https://drive.google.com/file/d/1dd_dKKkPUhHU3yJ-wmvWbDqYJzrZkDW-/view?usp=drivesdk) · [Video mobile](https://drive.google.com/file/d/1BILnVE-oTXxYtcZQPhMx-wGX5nUyO6mF/view?usp=drivesdk)

## Kết quả

Đạt 6/6 lượt bấm trên FastAPI local với PostgreSQL riêng. Trên API nhóm `https://api.cyclego.vndtech.vn/api/v1`, GET /categories trả [] và GET /products?product_type=bicycle&page_size=3 trả total=0. Đã kiểm tra trạng thái trống trên cả hai kích thước qua trung gian chỉ đọc. Cần thử lại với danh mục nhóm khi có dữ liệu.

| Kiểm tra | Desktop 1366 × 900 | Mobile giả lập 390 × 844 |
|---|---|---|
| Ba ô từ trang chủ, không có Mũ bảo hiểm | [1366 px](https://drive.google.com/file/d/1S33xr11rc9YqeTfKdU0CISbJEDqSl8S1/view?usp=drivesdk) | [390 px](https://drive.google.com/file/d/18OBqzKXAJsXP2pgyJ_Su_lq6YkLfzswp/view?usp=drivesdk) |
| Xe gravel → Gravel G1 | [1366 px](https://drive.google.com/file/d/1tvpk5D3WIy1b8pBmgjFi5uQM_omKWBeU/view?usp=drivesdk) | [390 px](https://drive.google.com/file/d/1S0UFKoH2QpIiBuuFrY_3mvfEWUqbBrI_/view?usp=drivesdk) |
| Xe đường trường → Road R1 | [1366 px](https://drive.google.com/file/d/17inD8Cv060cygB0eWs56cahF7U2E2Yvc/view?usp=drivesdk) | [390 px](https://drive.google.com/file/d/1JtnIrkfhWXBgC2c2PVRvkonJlbMabOqJ/view?usp=drivesdk) |
| Xe địa hình → Trail X1 | [1366 px](https://drive.google.com/file/d/1CG1sr7Wqdu1WVu3LzuMhv9rRKFX161Io/view?usp=drivesdk) | [390 px](https://drive.google.com/file/d/1QmNJUFi_qjhgV9for3FACnAOylA38ynm/view?usp=drivesdk) |
| Gravel trang 2 sau khi tải lại | [1366 px](https://drive.google.com/file/d/1Qf6Q4qZgn0traMVwD6ZnFSTCUGdGbgBy/view?usp=drivesdk) | [390 px](https://drive.google.com/file/d/1DUc8pdkytWP64NH29ydBjPF4Yb5o6Hnb/view?usp=drivesdk) |
| API nhóm trả danh sách rỗng | [1366 px](https://drive.google.com/file/d/1b5-3eLqSlodEUTSWayju3RlRABBpe1GI/view?usp=drivesdk) | [390 px](https://drive.google.com/file/d/1VHHhEq7vXN7xlnbgKne0m90nw6UqfSos/view?usp=drivesdk) |
| API ngắt kết nối, trước khi tách hai liên kết | [1366 px](https://drive.google.com/file/d/1YSDoUYvZec27RPMtgck7_VQR1Q_lCuIR/view?usp=drivesdk) | [390 px](https://drive.google.com/file/d/1BYMNHB34zN0GVRRwmRhUh277cnEmvHPW/view?usp=drivesdk) |
| API ngắt kết nối, sau khi tách hai liên kết | [1366 px](https://drive.google.com/file/d/1wMWFTga4F_JLrS8bqcrZRxjECw3tB1SC/view?usp=drivesdk) | [390 px](https://drive.google.com/file/d/1BfSm72h6zGcWKXF5zdS12-TJSJbiOkFl/view?usp=drivesdk) |

## Cách kiểm tra lại

1. Chuẩn bị các dòng xe theo bảng bên trên, lần lượt dùng slug `gravel-adventure`, `road-race`, `demo-mtb`. Thêm danh mục mũ để kiểm tra loại phụ kiện. Tên và slug là dữ liệu thử, không gán vào URL cố định trong FE.
2. Từ trang chủ chọn lần lượt từng ô. Kiểm tra `/products?type=bike&category={slug}`, tiêu đề và thẻ sản phẩm. Mỗi lần chỉ thấy một xe đúng danh mục. Liên kết giới thiệu gravel dùng cùng URL với ô gravel.
3. Tăng lên 13 xe gravel. Qua trang 2, tải lại và tìm Gravel G1. Slug được giữ, tìm kiếm quay về trang 1. Đổi loại sang phụ kiện và bỏ từ khóa thì slug xe được xóa, thấy Mũ Trail.
4. Ngắt FastAPI. Trang chủ báo chưa tải được danh mục, có đường dẫn xem tất cả xe, không tạo slug giả. Bản `972be46` tách hai liên kết dự phòng ở phần sản phẩm nổi bật, vùng bấm cao ít nhất 44 px. Các ảnh và video luồng có sản phẩm được ghi trước thay đổi riêng cho trạng thái lỗi này.

## Phạm vi tích hợp

BS-02 còn ghi Chưa làm. Đã bổ sung đường truyền category từ URL sang API và giữ khi lọc, đổi trang. Ô chọn danh mục và bộ lọc còn hàng thuộc BS-02. Khi ghép hai phần cần thay trường ẩn bằng ô chọn, tránh gửi hai giá trị category.

GET /categories cung cấp id, tên và slug, không có loại sản phẩm. Trang chủ nhận diện ba dòng theo tên hoặc slug trong [home-categories.ts](../../../fe/lib/home-categories.ts). Danh mục chưa nhận diện được sẽ không có ô riêng. Khi nhóm dùng tên khác cần bổ sung tên tương ứng.

Build production, ESLint trên các tệp đã sửa và 56 kiểm thử đơn vị đều đạt. Đã đối chiếu 16 ảnh PNG và 2 video WebM trên Drive với tệp gốc.
