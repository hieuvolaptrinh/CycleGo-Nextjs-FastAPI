# VH09 · Kiểm thử phân quyền và tình huống lỗi

- **Người thực hiện:** Nguyễn Thị Vy Hậu (`VH09`)
- **Ngày kiểm thử:** 31/12/2026
- **Môi trường:**
  - Web & API deploy: `https://cyclego.vndtech.vn` · `https://api.cyclego.vndtech.vn`
  - Kiểm thử tích hợp webhook lặp & vòng đời tồn kho: PostgreSQL 16 (`cyclego_test`), `pytest 9.2.0` (`118/118 passed`)

---

## 1. Bảng kết quả tổng hợp 6 nhóm tình huống bắt buộc (+1 lỗi phát sinh)

| Mã ca | Tình huống kiểm thử | Trạng thái trước | Thao tác thực hiện | Trạng thái sau / Kết quả thực tế | Đánh giá | Mã lỗi |
| --- | --- | --- | --- | --- | --- | --- |
| `VH09-01` | Đăng nhập **Google OAuth** | Chưa đăng nhập tại `/sign-in` | Bấm nút `Google`, hoàn tất chọn tài khoản Google trên deploy | Chuyển về `https://cyclego.vndtech.vn/`, tải đúng hồ sơ `Ly Nguyen` (`lyn0101200@gmail.com`) ở `/account` | **Đạt** | — |
| `VH09-02` | Đăng nhập **Facebook OAuth** | Chưa đăng nhập tại `/sign-in` | Bấm nút `Facebook`, nhập tài khoản Facebook | Chuyển tới `facebook.com/v27.0/dialog/oauth?client_id=1918564969136687...` và bị chặn bởi màn hình **"Ứng dụng không hoạt động"** (App Meta chưa bật Live / chưa cấp quyền Tester) | **LỖI** | `VH09-BUG-01` |
| `VH09-03` | Tài khoản **user (`customer`) vào Admin** | Đang đăng nhập `lyn0101200@gmail.com` (`customer`) | Truy cập trực tiếp `/admin` và `/admin/orders` trên deploy | Cả 2 URL đều hiển thị **"Truy cập bị từ chối"** (`Tài khoản lyn0101200@gmail.com không có quyền truy cập trang quản trị`), không lộ dữ liệu quản trị | **Đạt** | — |
| `VH09-04` | **Hết hàng / vượt tồn kho** | `CG-D27-01` còn `10` sản phẩm; giỏ trống | Thêm `1` vào giỏ → bấm `+` tăng lên `11` (> `10`) ở `/cart` → sang `/checkout` bấm `Xác nhận và giữ hàng` | `/cart` vẫn cho tăng lên `11` (`HTTP 200`, không cảnh báo ở giỏ — trùng `HN-QA-05`). Tại `/checkout`, `POST /api/v1/orders` trả **`HTTP 409`**, hiện cảnh báo *"Một số sản phẩm không còn đủ hàng"* + *"Bạn chọn 11, hiện còn 10 sản phẩm có thể mua"* + nút *"Giảm còn 10"*. Không tạo đơn, tồn giữ nguyên `10`. | **Đạt ở Checkout** *(Lưu ý ở Giỏ)* | `HN-QA-05` |
| `VH09-05` | **Trả tiền lỗi / thẻ bị từ chối** | Đơn `CG-31122026-QCLW6H` ở `Chờ thanh toán`, giữ `1` tồn (`CG-D27-01` còn `11` trước đơn `VA2PY7`) | Mở Stripe Checkout, thử thẻ từ chối `4000 0000 0000 0002` + kiểm thử tích hợp `test_decline_retry_success_and_late_failure` | Stripe từ chối thanh toán tại cổng, không chuyển đơn sang `PAID`, không trừ tồn lần hai; đơn `CG-31122026-QCLW6H` vẫn ở `Chờ thanh toán` và cho phép thử lại thẻ hợp lệ | **Đạt** | — |
| `VH09-06` | **Webhook lặp & không trừ tồn 2 lần** | Tồn ban đầu `CG-D27-01 = 12`; local DB test `cyclego_test` | Đối chiếu tồn trên deploy sau 1 đơn `PENDING_PAYMENT` (`QCLW6H`) + 1 đơn `PAID` (`VA2PY7`); chạy `test_payment_webhook.py` (`17/17`) và `test_order_stock_lifecycle.py` | Trên deploy: tồn giảm đúng `12 → 10` (`-1` giữ hàng, `-1` đã thanh toán), không trừ đúp. Trên `pytest`: `test_concurrent_deliveries`, `test_paid_before_session_closed_late_webhook_captures_once`, `test_delayed_and_duplicate_webhook_syncs_history_detail_and_stock`, `test_only_owner_can_retry_and_only_one_request_claims_email` đều **PASSED**. | **Đạt** | — |
| `VH09-07` *(Phát sinh)* | **Làm mới phiên đăng nhập (`/api/session/refresh`)** | Đang đăng nhập tài khoản Google sau khi xóa giỏ và chuyển về `/account/orders` | Điều hướng sang `/account/orders` | `POST https://cyclego.vndtech.vn/api/session/refresh` trả **`HTTP 409`**, giao diện báo `"Không thể tải tài khoản. Vui lòng thử lại."` và header chuyển về nút `Đăng nhập` | **LỖI** | `VH09-BUG-02` |

---

## 2. Minh chứng đính kèm

### Lỗi `VH09-BUG-01` — Facebook OAuth báo "Ứng dụng không hoạt động"
![Facebook OAuth lỗi ứng dụng không hoạt động](facebook-oauth-app-inactive.png)

### Kết quả kiểm thử tự động webhook lặp, thanh toán lỗi & tồn kho (PostgreSQL `cyclego_test`)
Chạy ngày 31/12/2026 trên nhánh `fix/CycleGo_Admin_Promotions` (backend không thay đổi so với `main c64caf6`):
- `tests/integration_tests/test_payment_webhook.py`: **17/17 passed** (gồm `test_concurrent_deliveries`, `test_decline_retry_success_and_late_failure`, `test_cancel_competes_with_successful_payment`)
- `tests/integration_tests/test_payment_checkout.py`: **10/10 passed**
- `tests/integration_tests/test_order_stock_lifecycle.py`: **passed** (gồm `test_delayed_and_duplicate_webhook_syncs_history_detail_and_stock`, `test_cancel_releases_once_and_preserves_cart`)
- `tests/integration_tests/test_oauth_router.py`: **passed**
- Tổng cộng cả 11 tệp tích hợp liên quan: **118/118 passed** (0 failed).
