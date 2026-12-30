# HN12 · Kiểm thử bổ sung theo VH07

Cao Thị Hân · 28–29/12/2026 · [Đối chiếu HN04–HN12](vh07-mapping.md) · [Phiếu lỗi 13 cột](Phieu_Loi_BugLog.csv) · [Drive](https://drive.google.com/drive/folders/1yl-E-kL4r6FZQQgkyG3OqFlOg9UzqOza)

**Luồng chọn xe → giỏ → đặt đơn chờ thanh toán → hủy đã đạt trên hai màn hình.** Chưa xác nhận giao dịch và thư thật. Giữ [hồ sơ ngày 26/12](README.md) để so sánh. Không đặt đơn trên API nhóm.

| Edge 159.0.4402.78 | Video | Ảnh | Đơn thử đã hủy |
|---|---|---|---|
| Cảm ứng giả lập 390 × 844 | [70 giây](https://drive.google.com/file/d/1eaxgtMfSJTTgXFq8FcdK3ay23Zn8Xy_S/view?usp=drivesdk) | [28 PNG](https://drive.google.com/file/d/1LmV9CRldbt7-n1xIHXOxEwZkli0_krx0/view?usp=drivesdk) | CG-29122026-XDBC65 |
| Desktop 1366 × 900 | [80 giây](https://drive.google.com/file/d/1Km9IpHnqgvIhIvRHKxgiQhPoAPo5G2SB/view?usp=drivesdk) | [28 PNG](https://drive.google.com/file/d/1MmSJqPgGpb0UyhJ0h5jHOSKMLz4nWu7Z/view?usp=drivesdk) | CG-29122026-GDNVXK |

Mỗi video ghép bốn lượt riêng theo thứ tự mua hàng, thiếu địa chỉ, chỉnh giỏ và khôi phục danh mục. Dùng tài khoản, số điện thoại, địa chỉ và ảnh biến thể mẫu. Các đơn ở trạng thái chờ được hủy trước khi kết thúc, kể cả đơn chuẩn bị khi bộ chạy còn đợi đường dẫn cũ.

Bản main `edeebea`, Next.js production http://127.0.0.1:3374, FastAPI http://127.0.0.1:8896, PostgreSQL 16 riêng, migration đến b521ca7ce110 và seed_shop. Khi thử lỗi mạng, cổng 8896 trả 503 cho danh mục rồi chuyển tiếp tới FastAPI 8895. Lượt dựng tạm thiếu CSS và phiên sai origin đã loại khỏi kết quả. Chạy lại từ thư mục fe gốc với AUTH_APP_ORIGIN khớp địa chỉ FE.

## Ca giao diện ngày 29/12

Mã trong bảng là TC-KH. Hai cột ghi kết quả của các bước mô tả, không thay thế những điều kiện VH07 còn thiếu ở dưới.

| Ca | Bước và kết quả | 390 | 1366 | Tên ảnh trước hậu tố chiều rộng |
|---|---|---|---|---|
| 14–15 | M đen 4.500.000 ₫ còn 1, L đỏ 4.600.000 ₫ hết hàng và khóa mua. Đổi nhanh về M khớp SKU, giá và ảnh mẫu. Chưa thử toàn bộ gallery khi mạng chậm. | Đạt | Đạt | HN05-M, L, rapid |
| 19–20 | Bấm nhanh ba lần khi chờ chỉ tạo một yêu cầu. Thêm mũ hai lượt riêng và một xe thành hai dòng, tổng 5.100.000 ₫. Giảm rồi tăng mũ, xóa xe, tải lại còn hai mũ 600.000 ₫. Hai SKU thuộc hai sản phẩm, chưa thử hai size còn hàng cùng mẫu. | Đạt | Đạt | HN06-rapid, HN12-drawer, merged, delete |
| 22 | Tải lại và xóa cookie rồi đăng nhập lại cùng khách qua API phiên, giữ đủ SKU và số lượng. Chưa kiểm tra nút Đăng xuất. | Đạt | Đạt | HN06-reload, HN12-session |
| 21 | Tăng xe lên 2 khi còn 1. Xác nhận trả 409, giảm về 1 và tiếp tục. VH07 chưa bắt buộc chặn sớm tại giỏ. | Đạt | Đạt | HN06-over, block |
| 23–24 | Giỏ rỗng có lối về sản phẩm. Thiếu địa chỉ khóa xác nhận. Với địa chỉ hợp lệ, 4.800.000 − 450.000 + 60.000 = 4.410.000 ₫. Giao nhanh thành 4.470.000 ₫, quay lại giao thường, đơn lưu đúng 4.410.000 ₫. | Đạt | Đạt | HN12-empty, address, disabled, express, HN08-standard |
| 25–26 | Bấm xác nhận hai lần liên tiếp chỉ gửi một POST. Gửi lại cùng dữ liệu trả 200 và cùng mã đơn. Tồn khả dụng 1 → 0. Tải lại /account/orders/{code} còn chờ thanh toán. | Đạt | Đạt | HN12-pending |
| 35, 39 | Xem chi tiết, xác nhận hủy. Hủy lần hai trả 200, tồn vẫn 1. Hai dòng giỏ còn nguyên sau lần hủy đầu. Chưa kiểm tra hóa đơn đã trả tiền. | Đạt | Đạt | HN12-confirm, cancelled |
| 38 | Back về bộ lọc phụ kiện, Forward về mũ. Lỗi 503 danh mục xe → Thử lại → 200, giữ type=bike. Không ghi nhận tràn ngang tại các điểm chụp. | Đạt | Đạt | HN12-back, forward, HN09-error-list, list-back |

## Kiểm tra phía máy chủ

[Trích kết quả kiểm thử](https://drive.google.com/file/d/1187CIonOWUkHKJLdRh2HtQfOxxjaPF9T/view?usp=drivesdk) · [Phiếu lỗi trên Drive](https://drive.google.com/file/d/1J4GabNVE2HfdCtQ1zvDpTVPj9piOec4w/view?usp=drivesdk). Các kiểm tra này dùng chung cho hai giao diện, không nhân đôi số lượt.

- **28/12** · Trên cơ sở dữ liệu vh07_test tách biệt, chạy pytest với các tệp test có tên chứa payment, order, checkout, cart, stock, promotion hoặc shipping. 177/187 đạt. Cả 10 ca lỗi thuộc test_promotion_sale.py.
- **29/12** · Chạy riêng bộ sale gốc vẫn lỗi 10/14. Hàm _auth tạo token nhưng thiếu phiên mà get_current_user tra cứu. Bản đối chứng tạm dùng _register từ test_admin_order, đăng nhập đúng vai trò, giữ các kiểm tra gốc, đạt 14/14. Đây là HN12-VH07-01, chưa sửa trong mã nguồn. Không cộng kết quả đối chứng vào tổng 187.
- **21, 25** · Hai ca bổ sung riêng đều đạt. Với tồn 2, PATCH số lượng 0 và −1 trả 422, đặt 3 trả 409, không có đơn hoặc bản ghi giữ hàng, reserved = 0. Mua 1 khi tồn 2 tạo PENDING_PAYMENT, reserved = 1, hạn ban đầu cách lúc tạo 2.100,03 giây.
- **26–28** · Đổi nội dung trên cùng khóa bị từ chối. Hai khách tranh món cuối chỉ một người mua được. Ép hết hạn và chạy tác vụ hai lần lần lượt xử lý 1 và 0 đơn, tồn khả dụng khôi phục. Có kiểm tra chặn mở lại phiên đã hết hạn, chưa mua lại trực tiếp sau hết hạn trên UI.
- **31, 39** · Webhook thử lặp trả 200, ghi nhận một lần, thiếu hoặc sai chữ ký trả 400. Hủy đơn người khác trả 404, đơn đã trả tiền trả 409. Xem test_payment_webhook và test_order_stock_lifecycle.
- **35–36** · Có kiểm tra phân quyền chi tiết và dữ liệu lưu tại thời điểm mua. Chưa xác nhận toàn bộ thay đổi sản phẩm và địa chỉ trên giao diện sau khi đặt.

## Còn thiếu để kết luận toàn bộ VH07

KH18 mới có bằng chứng chuyển khách tới đăng nhập từ HN11. KH29–30, 32, 41–42 mới có kiểm thử cục bộ từng phần với dịch vụ thay thế. Cần môi trường Stripe test, webhook và Mailtrap để kiểm tra từ chối rồi trả lại, khớp tiền giữa Stripe và admin, gửi lại thư, hạn phiên và giữ món thêm sau khi đặt. KH33–34 theo dõi tiếp trong HN07. Không đổi trạng thái bộ ca chung của Vy Hậu.
