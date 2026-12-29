# DH07 · Ví dụ khuyến mãi và VIP cho Đại Hiếu

Bộ dữ liệu và kịch bản để Đại Hiếu demo khuyến mãi, combo và hạng VIP trong Checkout, nối tiếp [HH11](../hh11/README.md) và [quy tắc giá DH06](../dh06/README.md). Chưa có xác nhận nhận bàn giao của Đại Hiếu, ảnh/video browser mới hoặc giao dịch Stripe thật.

Chỉ thực hiện các bước dưới đây trên database demo riêng. Không chạy trên database đang phục vụ người dùng.

## Dữ liệu seed

| Mục | Giá trị | Nguồn |
| --- | --- | --- |
| Sale 10% Trail X1 | `DEMO-X1-M-BLK`, percent 1000, `min_quantity` 1 | `be/app/seed_shop.py` |
| Combo xe + mũ Trail | `DEMO-X1-M-BLK` + `DEMO-HELMET`, fixed 200.000 | `be/app/seed_shop.py` |
| VIP1 giảm 5% | percent 500, hạng `VIP1`, áp toàn giỏ | `be/app/seed_shop.py` |
| Hạng `VIP1` | tổng đơn `COMPLETED` tối thiểu 10.000.000 | `be/app/seed_shop.py` |
| Hạng `MEMBER` | mặc định, ngưỡng 0 (mọi khách đều đạt) | `be/app/seed_shop.py` |
| Tồn kho | `DEMO-X1-M-BLK` 1, `DEMO-X1-L-RED` 0, `DEMO-HELMET` 8 | `be/app/seed_shop.py` |
| Hiệu lực | 01/01/2026 – 31/12/2027 UTC | `be/app/seed_shop.py` |

Hệ quả khi demo:
- `DEMO-X1-L-RED` hết hàng: không thêm vào giỏ được. Các ví dụ dùng L đỏ chỉ chạy khi đã tăng tồn trên database demo.
- `DEMO-X1-M-BLK` chỉ còn 1 chiếc: mỗi đơn mua xe làm hết tồn. Trước buổi demo cần reset tồn trên database demo.
- Combo không bao giờ thắng sale trong dữ liệu seed, vì sale 450.000 luôn lớn hơn combo 200.000 khi giỏ có xe M đen. Muốn minh họa combo thắng, dùng database demo tách biệt và để sale hết hạn, như HH11.

## Chuẩn bị tài khoản VIP1

1. Tạo tài khoản khách demo bằng luồng đăng ký hiện có. Không commit mật khẩu hay tài khoản cố định.
2. Trên database demo riêng, thêm một đơn `COMPLETED` có `total_minor` ≥ 10.000.000 cho tài khoản đó. Mẫu lấy từ `completed_spend` trong `be/tests/integration_tests/test_checkout_promotions.py`:

```sql
INSERT INTO orders (
  user_id, order_code, checkout_key, checkout_fingerprint, status, currency,
  recipient_name, recipient_phone, shipping_address_text,
  subtotal_minor, discount_minor, shipping_fee_minor, total_minor
) VALUES (
  <user_id>, 'DEMO-DH07-VIP1', 'demo-dh07-vip1', 'demo-dh07-vip1', 'COMPLETED', 'VND',
  'Khach Demo DH07', '0900000000', 'Demo',
  10000000, 0, 0, 10000000
);
```

Thay `<user_id>` bằng ID của tài khoản demo. Nếu bảng có cột bắt buộc khác, chạy lại theo model `be/app/model/order.py`. Đơn này chỉ để tạo lịch sử chi tiêu, không có dòng `order_items`.

3. Kiểm tra hạng: `GET /api/v1/me/vip-tier` với tài khoản đó phải trả `VIP1`. Tài khoản chưa có đơn hoàn tất phải trả `MEMBER`.

## Bảng ví dụ

Giá trước giảm, chưa tính phí giao hàng. Phí giao mặc định theo cấu hình: tiêu chuẩn 60.000, nhanh 120.000 (`SHIPPING_STANDARD_FEE_MINOR`, `SHIPPING_EXPRESS_FEE_MINOR`).

| # | Giỏ hàng | Khách | Ưu đãi hợp lệ (số tiền giảm) | Được chọn | Giảm | Phải trả trước ship |
| --- | --- | --- | --- | --- | --- | --- |
| A | `DEMO-X1-M-BLK` × 1 (4.500.000) | VIP1 | Sale 10% (450.000), VIP 5% (225.000) | Sale 10% | 450.000 | 4.050.000 |
| B | `DEMO-HELMET` × 1 (300.000) | VIP1 | VIP 5% (15.000) | VIP 5% | 15.000 | 285.000 |
| C | `DEMO-X1-M-BLK` + `DEMO-HELMET` (4.800.000) | VIP1 | Sale 10% (450.000), Combo (200.000), VIP 5% (240.000) | Sale 10% | 450.000 | 4.350.000 |
| D | `DEMO-X1-M-BLK` × 1 (4.500.000) | Thường | Sale 10% (450.000) | Sale 10% | 450.000 | 4.050.000 |
| E | `DEMO-HELMET` × 1 (300.000) | Thường | Không có | Giá gốc | 0 | 300.000 |

Dòng C khớp dòng 4 trong `docs/promotion-rules.md` (DH06). Dòng D và E dùng tài khoản không đạt VIP1. Dòng A và C đều cho thấy VIP 5% không thắng sale, và giải thích ở mục lý do không áp dụng.

Lý do hiển thị trên giỏ và Checkout, theo `be/app/services/checkout_pricing.py`:
- `vip_tier_not_reached`: khách chưa đạt hạng.
- `combo_products_missing`: giỏ thiếu sản phẩm của combo.
- `lower_than_selected`: ưu đãi hợp lệ nhưng số tiền giảm nhỏ hơn ưu đãi được chọn.
- `no_eligible_items`: không có sản phẩm đủ điều kiện.

## Kịch bản demo gợi ý

1. Đăng nhập tài khoản thường, thêm mũ Trail: giỏ không có ưu đãi, lý do VIP chưa đạt (dòng E).
2. Đăng nhập tài khoản VIP1, thêm mũ Trail: VIP 5% áp dụng, giảm 15.000 (dòng B).
3. Thêm xe `DEMO-X1-M-BLK`: sale thắng VIP, giỏ có 450.000 và lý do VIP "không áp dụng" (dòng C).
4. Tiến hành Checkout, so sánh số tiền với bảng. Không xác nhận đơn thật nếu chưa có Stripe thật, theo HH11.

## Kiểm tra

- Đối chiếu bảng với `checkout_pricing.py`, `promotion_service.py` và `seed_shop.py`. Số liệu tính tay theo quy tắc chọn ưu đãi lớn nhất, làm tròn xuống bằng `discount_minor`.
- Chưa chạy test trên dữ liệu demo. Test tích hợp `test_checkout_promotions.py` cần `DB_NAME` là database test riêng; PostgreSQL local hiện không chạy ở máy này.
- Chưa kiểm tra giao diện browser cho kịch bản trên.

## Việc còn lại

- Đại Hiếu xác nhận nhận bàn giao và tập demo theo kịch bản.
- Reset tồn `DEMO-X1-M-BLK` và xóa đơn demo `DEMO-DH07-VIP1` trước buổi trình diễn nếu cần chạy lại.
- Không tự ghi trạng thái lên Sheet hay FocusProject.

Quy trình chung: [memory dự án](../../workflow-memory.md).
