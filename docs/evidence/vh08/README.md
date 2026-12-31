# VH08 · Kiểm thử luồng mua hàng đầu tiên trên bản deploy

- **Người thực hiện:** Nguyễn Thị Vy Hậu (`VH08`)
- **Ngày kiểm thử:** 31/12/2026
- **Môi trường:** Bản deploy `https://cyclego.vndtech.vn` · API `https://api.cyclego.vndtech.vn`
- **Bản build đối chiếu:** `main` (`c64caf6`)
- **Tài khoản khách hàng thử:** `Ly Nguyen` (`lyn0101200@gmail.com`, đăng nhập qua Google OAuth, vai trò `customer`, hạng ban đầu `Chưa đạt hạng`)

---

## 1. Tóm tắt kết quả

**Đạt luồng mua hàng đầu cuối trên bản deploy (chọn xe → thêm giỏ → Checkout → Stripe test thành công → nhận email xác nhận → tra cứu mã đơn & hóa đơn → trừ tồn đúng 1 lần).**

- **Đơn thanh toán thành công (Stripe test):** `CG-31122026-VA2PY7` — `13.141.000 ₫`, trạng thái **`Đã thanh toán`**, **`Đã gửi email xác nhận`**, xem được trang hóa đơn `/account/orders/CG-31122026-VA2PY7/invoice`.
- **Đơn chờ thanh toán (đối chứng giữ tồn):** `CG-31122026-QCLW6H` — `12.651.000 ₫`, trạng thái **`Chờ thanh toán`**, đếm ngược giữ hàng 35 phút.
- **Lưu ý đối chiếu Admin UI:** Do phiên trình duyệt deploy đang dùng tài khoản `customer` rồi gặp `409` khi refresh token cuối phiên (`VH09-BUG-02`), việc chụp lại đơn `CG-31122026-VA2PY7` trực tiếp trong giao diện `/admin/orders` trên deploy cần 1 lượt đăng nhập Admin bổ sung; API quản trị đơn hàng đã xác minh đạt `100%` qua bộ test tích hợp backend `test_admin_order.py`.

---

## 2. Dữ liệu thử & mã đơn xuyên suốt

| Mã đơn | Trạng thái đơn | Trạng thái thanh toán | Sản phẩm / SKU | Tạm tính | Ưu đãi áp dụng | Phí giao hàng | Tổng thanh toán |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| `CG-31122026-VA2PY7` | **Đã thanh toán** | Thanh toán qua Stripe · Thành công · Đã gửi email xác nhận | `1 × CG-D27-01` (Xe địa hình Velnori Đỉnh Mây 29) + `1 × CG-D27-20` (Velnori Khóa chữ U Guard) | 14.480.000 ₫ | Sale Cuối Năm Xe Đỉnh Mây 10% (`−1.399.000 ₫`) | 60.000 ₫ (Giao thường) | **13.141.000 ₫** |
| `CG-31122026-QCLW6H` | **Chờ thanh toán** | Đang chờ xác nhận (giữ hàng đến 16:41:54 31/12/2026) | `1 × CG-D27-01` (Xe địa hình Velnori Đỉnh Mây 29) | 13.990.000 ₫ | Sale Cuối Năm Xe Đỉnh Mây 10% (`−1.399.000 ₫`) | 60.000 ₫ (Giao thường) | **12.651.000 ₫** |

---

## 3. Kết quả kiểm tra từng bước

| Bước | Thao tác thực hiện | Kết quả mong đợi | Kết quả thực tế trên `cyclego.vndtech.vn` | Trạng thái |
| --- | --- | --- | --- | --- |
| 01 | Đăng nhập khách hàng (`lyn0101200@gmail.com`) | Vào được trang chủ & hồ sơ `/account` | Hồ sơ tải thành công (`Họ và tên: Ly Nguyen`, `VIP: Chưa đạt hạng`) | **Đạt** |
| 02 | Chọn xe `Xe địa hình Velnori Đỉnh Mây 29` (`CG-D27-01`) từ `/promotions` | Hiển thị đúng giá gốc `13.990.000 ₫`, giá sale `12.591.000 ₫`, tồn khả dụng `12` | Hiển thị đầy đủ giá gốc, giá sale, nhãn `Sale Cuối Năm Xe Đỉnh Mây 10%`, `Còn 12 sản phẩm` | **Đạt** |
| 03 | Bấm `Thêm vào giỏ` và mở `/cart` | Hiện đúng 1 SKU `CG-D27-01`, áp sale `−1.399.000 ₫`, tổng tạm tính `12.591.000 ₫` | Khớp 100% số tiền và tên chương trình khuyến mãi | **Đạt** |
| 04 | Mở `/checkout`, chọn địa chỉ nhận hàng (`Ly Nguyen · 0344657865 · Hải châu, Đà Nẵng`) và `Giao thường (60.000 ₫)` | Công thức `total = subtotal − discount + shipping` khớp tuyệt đối | `13.990.000 − 1.399.000 + 60.000 = 12.651.000 ₫` (đơn `QCLW6H`); `14.480.000 − 1.399.000 + 60.000 = 13.141.000 ₫` (đơn `VA2PY7`) | **Đạt** |
| 05 | Xác nhận đơn & thanh toán thẻ test Stripe (`4242 4242 4242 4242`) | Chuyển cổng Stripe Checkout, thanh toán thành công, cập nhật trạng thái đơn và gửi email | Đơn `CG-31122026-VA2PY7` chuyển sang **`Đã thanh toán`**, hiển thị `Thanh toán thành công.` và `Đã gửi email xác nhận`; xác nhận thực tế đã nhận email thanh toán thành công | **Đạt** |
| 06 | Tra cứu mã đơn ở `/account/orders`, `/account/orders/CG-31122026-VA2PY7` và `/invoice` | Tra được mã đơn, khớp dòng sản phẩm, mức giảm, phí ship, tổng tiền và hóa đơn | Toàn bộ thông tin đơn và trang hóa đơn (`Xem hóa đơn` / `In hóa đơn`) khớp tuyệt đối `13.141.000 ₫` | **Đạt** |
| 07 | Kiểm tra tồn kho `CG-D27-01` sau khi phát sinh 1 đơn chờ thanh toán + 1 đơn đã thanh toán | Tồn khả dụng giảm đúng `2` đơn vị (`12 → 10`), không trừ đúp | Trang chi tiết `CG-D27-01` hiển thị `Còn 10 sản phẩm` (`12 − 1 [QCLW6H] − 1 [VA2PY7] = 10`) | **Đạt** |
| 08 | Đối chiếu đơn trên trang quản trị `/admin/orders` | Admin tra cứu được mã đơn `CG-31122026-VA2PY7`, khớp trạng thái và số tiền | Chưa chụp ảnh trực tiếp giao diện `/admin/orders` trên deploy sau phiên customer (API backend xác minh qua `test_admin_order.py`: pass) | **Cần bổ sung ảnh Admin** |

---

## 4. Phiếu lỗi liên quan ghi nhận trong luồng mua

Chi tiết tổng hợp và người phụ trách xem tại [Phiếu lỗi VH08–VH11](../vh11/Phieu_Loi_VH08_VH11.csv):
- `VH09-BUG-02` (Trung bình · Auth/FE): `POST /api/session/refresh` trả `HTTP 409` sau một số thao tác chuyển trang khiến trang tài khoản báo `"Không thể tải tài khoản. Vui lòng thử lại."`.
- `VH11-DEMO-01` (Trung bình · Admin/Data): Sản phẩm thử `test01` (`10.000 ₫`, không ảnh) đang hiển thị ở vị trí đầu tiên trên `/products?type=bike` của bản deploy.
