# DH06 · Bàn giao quy tắc tính giá cho Vy Hậu

Bản bàn giao quy tắc tính ưu đãi cho báo cáo PTTK, phần Checkout và Khuyến mãi. Nguồn chuẩn là [docs/promotion-rules.md](../../promotion-rules.md); tài liệu này chỉ tóm tắt và đối chiếu với code. Chưa có xác nhận nhận bàn giao của Vy Hậu.

## Quy tắc chốt

- Đơn vị: VND, không có phần thập phân. `fixed` là số đồng giảm trực tiếp; `percent` là basis points (`1000` = 10%, `500` = 5%, 1 bp = 0,01%).
- Chỉ chọn **một** ưu đãi giảm nhiều nhất, không cộng dồn sale, combo và VIP.
- Ưu đãi hợp lệ khi: đang bật, trong `[starts_at, ends_at]`, sản phẩm trong giỏ đủ `min_quantity` (combo cần đủ mọi sản phẩm), và với VIP thì khách đạt hạng. Hạng `VIP1` cần tổng đơn `COMPLETED` tối thiểu 10.000.000 đồng.
- Sale và combo tính trên tổng giá của các sản phẩm được cấu hình; VIP không gắn sản phẩm thì tính trên toàn giỏ.
- Hòa số tiền giảm: ưu đãi có `id` nhỏ hơn thắng.
- Không có ưu đãi hợp lệ thì dùng giá gốc.

## Đối chiếu với code

| Nội dung | Vị trí |
| --- | --- |
| Chọn ưu đãi, lý do không áp dụng | `be/app/services/checkout_pricing.py` (`price_checkout`) |
| Tính giảm theo basis points, làm tròn xuống | `be/app/services/promotion_service.py` (`discount_minor`) |
| Tổng chi tiêu hoàn tất và hạng đủ điều kiện | `be/app/repository/promotion_repository.py` (`completed_spend`, `eligible_vip_tiers`) |
| Dữ liệu mẫu | `be/app/seed_shop.py` (`seed_promotions`, `seed_catalog`) |
| Test tích hợp | `be/tests/integration_tests/test_checkout_promotions.py` |

Lưu ý: `docs/promotion-rules.md` có dòng "Logic chọn ưu đãi khi chạy thuộc PROMO-5a". Logic này đã có trên nhánh hiện tại trong `checkout_pricing.py`, nên dòng đó đã cũ.

## Bảng ví dụ (giá gốc, chưa tính phí giao hàng)

Giá gốc theo seed: `DEMO-X1-M-BLK` 4.500.000; `DEMO-X1-L-RED` 4.600.000; `DEMO-HELMET` 300.000.

| # | Giỏ hàng | Khách | Ưu đãi hợp lệ (số tiền giảm) | Ưu đãi được chọn | Giảm | Phải trả |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `DEMO-X1-M-BLK` × 1 (4.500.000) | Thường | Sale 10% (450.000) | Sale 10% | 450.000 | 4.050.000 |
| 2 | `DEMO-X1-M-BLK` + `DEMO-HELMET` (4.800.000) | Thường | Sale 10% (450.000), Combo (200.000) | Sale 10% | 450.000 | 4.350.000 |
| 3 | `DEMO-X1-L-RED` × 1 (4.600.000) | VIP1 | VIP 5% (230.000) | VIP 5% | 230.000 | 4.370.000 |
| 4 | `DEMO-X1-M-BLK` + `DEMO-HELMET` (4.800.000) | VIP1 | Sale 10% (450.000), Combo (200.000), VIP 5% (240.000) | Sale 10% | 450.000 | 4.350.000 |
| 5 | `DEMO-HELMET` × 1 (300.000) | Thường | Không có | Giá gốc | 0 | 300.000 |

Các dòng đã được tính lại tay từ logic trong `checkout_pricing.py` và seed. Chưa chạy test tích hợp (xem phần Kiểm tra).

## Kiểm tra

- Đã đọc và đối chiếu: `checkout_pricing.py`, `promotion_service.py`, `promotion_repository.py`, `seed_shop.py`.
- Chưa chạy: `test_checkout_promotions.py` bị skip nếu thiếu `DB_NAME` là database test riêng (`tests/conftest.py`). PostgreSQL local hiện không chạy ở máy này.
- Lệnh để chạy khi có database test: đặt `DB_NAME` có chữ `test` (ví dụ `cyclego_test`), rồi chạy `pytest tests/integration_tests/test_checkout_promotions.py` trong `be/`. Không chạy trên database đang phục vụ người dùng.

## Việc còn lại

- Vy Hậu xác nhận nhận bàn giao và đưa bảng ví dụ vào báo cáo.
- Chạy test tích hợp trên database test để xác nhận bảng ví dụ.
- Không tự ghi trạng thái lên Sheet hay FocusProject.

Quy trình chung: [memory dự án](../../workflow-memory.md).
