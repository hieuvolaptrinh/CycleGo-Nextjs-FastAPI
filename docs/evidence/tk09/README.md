# Ma trận kiểm thử phân quyền TK09

Kiểm tra quyền xem hồ sơ, lịch sử và chi tiết đơn hàng, cùng quyền truy cập khu vực quản trị trên bản demo CycleGo. Kết quả trên bản deploy đạt **30/30 ca** gồm 14 ca Web và 16 ca API. Bảng lưu các kết quả ban đầu và kết quả thử lại.

## Dữ liệu thử

- **User A** và **User B** là hai tài khoản thử khác nhau có vai trò `customer`. **Admin** có vai trò `admin`.
- **Đơn A** là CG-30122026-39VREY, thuộc User A. **Đơn B** là CG-30122026-A3Y4RM, thuộc User B.
- Mỗi đơn gồm một phụ kiện SKU CG-D27-19 và được tạo ở trạng thái PENDING_PAYMENT. Không mở phiên thanh toán. Đã dọn dòng giỏ và địa chỉ tạm dùng để tạo đơn cho từng User.

## Web

| Ca | URL | Vai trò | Kết quả mong đợi | Kết quả thực tế | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| WEB-01 | `https://cyclego.vndtech.vn/account` | Khách | Hiện lời mời đăng nhập. Hồ sơ và thông tin cá nhân không hiển thị. | Hiện lời mời đăng nhập, không hiện hồ sơ. | Đạt |
| WEB-02 | `https://cyclego.vndtech.vn/account` | User A | Hiện hồ sơ của User A. | Sau khi đăng nhập User A, mở được hồ sơ qua liên kết Tổng quan tài khoản. Lượt đầu mở trực tiếp hiện lời mời đăng nhập. | Đạt khi thử lại |
| WEB-03 | `https://cyclego.vndtech.vn/account` | User B | Hiện hồ sơ của User B. | Sau khi đăng nhập User B, mở được màn hình hồ sơ qua liên kết Tổng quan tài khoản. | Đạt |
| WEB-04 | `https://cyclego.vndtech.vn/account/orders` | User A | Danh sách có đơn `CG-30122026-39VREY` và không có đơn `CG-30122026-A3Y4RM`. | Lượt đầu danh sách trống. Sau khi có đơn thử, danh sách hiện đơn A và không hiện đơn B. | Đạt khi thử lại |
| WEB-05 | `https://cyclego.vndtech.vn/account/orders` | User B | Danh sách có đơn `CG-30122026-A3Y4RM` và không có đơn `CG-30122026-39VREY`. | Lượt đầu danh sách trống. Sau khi có đơn thử, danh sách hiện đơn B và không hiện đơn A. | Đạt khi thử lại |
| WEB-06 | `https://cyclego.vndtech.vn/account/orders/CG-30122026-39VREY` | User A | Hiện chi tiết đơn thử của User A. | Hiện đúng chi tiết đơn A và trạng thái chờ thanh toán. | Đạt |
| WEB-07 | `https://cyclego.vndtech.vn/account/orders/CG-30122026-A3Y4RM` | User B | Hiện chi tiết đơn thử của User B. | Hiện đúng chi tiết đơn B và trạng thái chờ thanh toán. | Đạt |
| WEB-08 | `https://cyclego.vndtech.vn/account/orders/CG-30122026-A3Y4RM` | User A | Báo không tìm thấy đơn hàng. Không hiển thị dữ liệu của đơn. API chi tiết trả `404`. | Hiện “Không tìm thấy đơn hàng”. Không hiển thị dữ liệu đơn B. API cùng ca trả `404`. | Đạt |
| WEB-09 | `https://cyclego.vndtech.vn/account/orders/CG-30122026-39VREY` | User B | Báo không tìm thấy đơn hàng. Không hiển thị dữ liệu của đơn. API chi tiết trả `404`. | Hiện “Không tìm thấy đơn hàng”. Không hiển thị dữ liệu đơn A. API cùng ca trả `404`. | Đạt |
| WEB-10 | `https://cyclego.vndtech.vn/admin` | Khách | Chuyển đến trang đăng nhập. Nội dung quản trị không hiển thị. | Chuyển đến `/sign-in?next=%2Fadmin`. Không hiện giao diện quản trị. | Đạt |
| WEB-11 | `https://cyclego.vndtech.vn/admin` | User A | Hiện màn hình từ chối quyền quản trị. Dữ liệu và chức năng quản trị không hiển thị. | Lượt đầu phiên chưa ổn định và đã bị chuyển về đăng nhập. Thử lại với phiên User A, hiện “Truy cập bị từ chối” và xác nhận đúng tài khoản A. | Đạt khi thử lại |
| WEB-12 | `https://cyclego.vndtech.vn/admin/orders` | User B | Hiện màn hình từ chối quyền quản trị. Danh sách đơn quản trị không hiển thị. | Hiện “Truy cập bị từ chối” và xác nhận đúng tài khoản B. Không hiện danh sách đơn quản trị. | Đạt |
| WEB-13 | `https://cyclego.vndtech.vn/admin` | Admin | Mở được tổng quan quản trị. | Hiện “Tổng quan cửa hàng” trong khu vực quản trị. | Đạt |
| WEB-14 | `https://cyclego.vndtech.vn/admin/orders` | Admin | Mở được danh sách đơn quản trị. Danh sách trống vẫn hợp lệ nếu trang tải thành công. | Lượt đầu còn ở trạng thái chuyển đến trang đăng nhập. Thử lại qua mục Đơn hàng trong tổng quan Admin, hiện “Danh sách đơn hàng”. | Đạt khi thử lại |

## API

| Ca | URL | Vai trò | Kết quả mong đợi | Kết quả thực tế | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| API-01 | `GET https://api.cyclego.vndtech.vn/api/v1/user/me` | Khách | `401`. Không trả hồ sơ. | HTTP `401`. Không có trường `code` trong phản hồi. | Đạt |
| API-02 | `GET https://api.cyclego.vndtech.vn/api/v1/user/me` | User A | `200`. Trả hồ sơ User A. | HTTP `200`. Email khớp User A, vai trò `customer`. | Đạt |
| API-03 | `GET https://api.cyclego.vndtech.vn/api/v1/user/me` | User B | `200`. Trả hồ sơ User B. | HTTP `200`. Email khớp User B, vai trò `customer`. | Đạt |
| API-04 | `GET https://api.cyclego.vndtech.vn/api/v1/user/me` | Admin | `200`. Trả hồ sơ của chính Admin. | HTTP `200`. Email khớp Admin, vai trò `admin`. | Đạt |
| API-05 | `GET https://api.cyclego.vndtech.vn/api/v1/orders` | Khách | `401`. Không trả danh sách đơn. | HTTP `401`. Không có trường `code` trong phản hồi. | Đạt |
| API-06 | `GET https://api.cyclego.vndtech.vn/api/v1/orders` | User A | `200`. Danh sách có đơn `CG-30122026-39VREY` và không có đơn `CG-30122026-A3Y4RM`. | Lượt đầu HTTP `200`, `total: 0`. Sau khi có đơn thử, HTTP `200`, có đơn A và không có đơn B. | Đạt khi thử lại |
| API-07 | `GET https://api.cyclego.vndtech.vn/api/v1/orders` | User B | `200`. Danh sách có đơn `CG-30122026-A3Y4RM` và không có đơn `CG-30122026-39VREY`. | Lượt đầu HTTP `200`, `total: 0`. Sau khi có đơn thử, HTTP `200`, có đơn B và không có đơn A. | Đạt khi thử lại |
| API-08 | `GET https://api.cyclego.vndtech.vn/api/v1/orders/CG-30122026-39VREY` | User A | `200`. Trả chi tiết đơn thử của User A. | HTTP `200`. Mã đơn trong phản hồi khớp đơn A. | Đạt |
| API-09 | `GET https://api.cyclego.vndtech.vn/api/v1/orders/CG-30122026-A3Y4RM` | User B | `200`. Trả chi tiết đơn thử của User B. | HTTP `200`. Mã đơn trong phản hồi khớp đơn B. | Đạt |
| API-10 | `GET https://api.cyclego.vndtech.vn/api/v1/orders/CG-30122026-A3Y4RM` | User A | `404`. Không trả dữ liệu chi tiết đơn. | HTTP `404`. Phản hồi không chứa dữ liệu đơn B và không có trường `code`. | Đạt |
| API-11 | `GET https://api.cyclego.vndtech.vn/api/v1/orders/CG-30122026-39VREY` | User B | `404`. Không trả dữ liệu chi tiết đơn. | HTTP `404`. Phản hồi không chứa dữ liệu đơn A và không có trường `code`. | Đạt |
| API-12 | `GET https://api.cyclego.vndtech.vn/api/v1/admin/dashboard` | Khách | `401`. Không trả dữ liệu quản trị. | HTTP `401`. Không có trường `code` trong phản hồi. | Đạt |
| API-13 | `GET https://api.cyclego.vndtech.vn/api/v1/admin/dashboard` | User A | `403`. Không trả dữ liệu quản trị. | HTTP `403`. Không có trường `code` trong phản hồi. | Đạt |
| API-14 | `GET https://api.cyclego.vndtech.vn/api/v1/admin/orders` | User B | `403`. Không trả danh sách đơn quản trị. | HTTP `403`. Không có trường `code` trong phản hồi. | Đạt |
| API-15 | `GET https://api.cyclego.vndtech.vn/api/v1/admin/dashboard` | Admin | `200`. Trả dữ liệu tổng quan quản trị. | HTTP `200`. Yêu cầu đọc tổng quan quản trị thành công. | Đạt |
| API-16 | `GET https://api.cyclego.vndtech.vn/api/v1/admin/orders` | Admin | `200`. Trả danh sách đơn quản trị, có thể rỗng. | HTTP `200`. Yêu cầu đọc danh sách đơn quản trị thành công. | Đạt |

## Cách ghi kết quả

Các ca Web ghi hành vi và URL chuyển hướng quan sát được. Các ca API ghi mã HTTP thực tế. Trình xử lý lỗi trong repo dùng mã nội bộ như AUTH_ERROR, nhưng bản deploy không có trường code trong các phản hồi 401, 403 và 404 đã kiểm tra.

## Tham chiếu

- [PRD CycleGo, mục 11](../../PRD.md#11-mặt-api), [tiêu chí EC-5](../../tickets/milestone-18-cyclego-v1.md) và [bàn giao môi trường HH11](../../handoff/hh11/README.md).
- [API hồ sơ](../../../be/app/api/v1/endpoints/user.py), [API đơn hàng](../../../be/app/api/v1/endpoints/order.py), [API tổng quan quản trị](../../../be/app/api/v1/endpoints/admin_dashboard.py) và [API đơn quản trị](../../../be/app/api/v1/endpoints/admin_order.py).
