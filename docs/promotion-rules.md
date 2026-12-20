# Quy tắc tính ưu đãi (PROMO-1a)

Tài liệu này chốt cách chọn ưu đãi khi sale, combo và VIP cùng hợp lệ. Số tiền dùng đồng VND, không có phần thập phân.

## Đơn vị

- `discount_type = fixed`: `discount_value` là số đồng giảm trực tiếp (ví dụ `200000` = giảm 200.000 đồng).
- `discount_type = percent`: `discount_value` là basis points, 1 bp = 0,01%. `1000` = 10%, `500` = 5%. Khoảng hợp lệ 1–10000.

## Quy tắc chọn ưu đãi

1. Lấy mọi ưu đãi đang hợp lệ: `is_active = true`, thời điểm hiện tại nằm trong `[starts_at, ends_at]`, sản phẩm trong giỏ đủ `min_quantity` (combo cần đủ mọi sản phẩm được cấu hình), và với VIP thì khách đạt hạng `vip_tier_id`.
2. Tính số tiền giảm của từng ưu đãi trên tổng giá gốc của phần giỏ mà ưu đãi áp dụng.
3. Chọn **một** ưu đãi có số tiền giảm lớn nhất.
4. Nếu hai ưu đãi giảm bằng nhau, chọn ưu đãi có `id` nhỏ hơn (tạo trước thắng).
5. Không có ưu đãi hợp lệ thì dùng giá gốc.

## Ưu đãi mẫu (seed)

| Ưu đãi | Kind | Cấu hình | Sản phẩm |
|---|---|---|---|
| `Sale 10% Trail X1` | sale | percent 1000 | `DEMO-X1-M-BLK` (`min_quantity` 1) |
| `Combo xe + mũ Trail` | combo | fixed 200000 | `DEMO-X1-M-BLK`, `DEMO-HELMET` (mỗi món `min_quantity` 1) |
| `VIP1 giảm 5%` | vip | percent 500, hạng `VIP1` | Không gắn sản phẩm: áp cho toàn giỏ |

Hạng `VIP1`: tổng chi tiêu hoàn tất tối thiểu 10.000.000 đồng.

Hiệu lực mẫu: `starts_at = 2026-01-01 00:00:00 UTC`, `ends_at = 2027-12-31 23:59:59 UTC`, `is_active = true`.

Giá gốc: `DEMO-X1-M-BLK` 4.500.000; `DEMO-X1-L-RED` 4.600.000; `DEMO-HELMET` 300.000.

## Bảng ví dụ

Các dòng dưới đây là fixture kiểm thử. Logic chọn ưu đãi khi chạy thuộc PROMO-5a.

| # | Giỏ hàng | Khách | Ưu đãi hợp lệ (số tiền giảm) | Ưu đãi được chọn | Giảm | Phải trả |
|---|---|---|---|---|---|---|
| 1 | `DEMO-X1-M-BLK` × 1 (4.500.000) | Thường | Sale 10% (450.000) | Sale 10% | 450.000 | 4.050.000 |
| 2 | `DEMO-X1-M-BLK` + `DEMO-HELMET` (4.800.000) | Thường | Sale 10% (450.000), Combo (200.000) | Sale 10% | 450.000 | 4.350.000 |
| 3 | `DEMO-X1-L-RED` × 1 (4.600.000) | VIP1 | VIP 5% (230.000) | VIP 5% | 230.000 | 4.370.000 |
| 4 | `DEMO-X1-M-BLK` + `DEMO-HELMET` (4.800.000) | VIP1 | Sale 10% (450.000), Combo (200.000), VIP 5% (240.000) | Sale 10% | 450.000 | 4.350.000 |
| 5 | `DEMO-HELMET` × 1 (300.000) | Thường | Không có | Giá gốc | 0 | 300.000 |

Ghi chú:
- Dòng 2 và 4 cho thấy combo không thắng sale dù đủ điều kiện, vì sale 450.000 lớn hơn combo 200.000.
- Dòng 4: VIP 5% trên 4.800.000 là 240.000, vẫn nhỏ hơn sale 450.000.
- Dòng 5: combo thiếu `DEMO-X1-M-BLK` nên không hợp lệ, không áp dụng.
- Quy tắc hòa (mục 4) không có cặp hòa nào trong dữ liệu mẫu; kiểm tra ở PROMO-5a.
