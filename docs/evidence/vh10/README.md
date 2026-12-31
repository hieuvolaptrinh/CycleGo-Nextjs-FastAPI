# VH10 · Nghiệm thu ưu đãi xuyên suốt luồng mua

- **Người thực hiện:** Nguyễn Thị Vy Hậu (`VH10`)
- **Ngày kiểm thử:** 31/12/2026
- **Môi trường:**
  - Quản trị ưu đãi: Frontend nhánh `fix/CycleGo_Admin_Promotions` (`9b43498`) kết nối trực tiếp API nhóm `https://api.cyclego.vndtech.vn`
  - Luồng mua khách hàng: Bản deploy `https://cyclego.vndtech.vn`
- **SKU theo dõi xuyên suốt:** `CG-D27-01` — **Xe địa hình Velnori Đỉnh Mây 29** (`Xanh ngọc lục bảo · Size M`, giá niêm yết `13.990.000 ₫`, đợt sale `Sale Cuối Năm Xe Đỉnh Mây 10%` giảm `1.399.000 ₫` → **`12.591.000 ₫`**)

---

## 1. Kiểm tra đường dẫn Admin tới form DH02, DH03, VIP & Hạng VIP

- Trước khi tạo dữ liệu mẫu, API nhóm `GET https://api.cyclego.vndtech.vn/api/v1/promotions` trả về `[]` (0 chương trình, 0 hạng VIP) — xem ảnh trước khi tạo dữ liệu:
  ![Trang quản trị ưu đãi trước khi tạo dữ liệu](admin-promotions-before-seed.png)
- Đã kiểm tra đầy đủ đường dẫn `/admin/promotions` tới 5 tab:
  1. **Sale theo đợt (`DH02`)** — hỗ trợ chọn sản phẩm & giới hạn theo SKU cụ thể (`variant_ids`).
  2. **Combo ưu đãi (`DH03`)** — chọn 1 xe chính + ≥ 1 phụ kiện, mức giảm cố định (VND), đã bổ sung chặn lưu combo nếu giới hạn SKU mà thiếu SKU của sản phẩm thành phần (`73a313a`).
  3. **Ưu đãi VIP (`DH04`)** — gắn với hạng VIP, giảm `%` hoặc cố định, áp toàn cửa hàng hoặc theo sản phẩm/SKU.
  4. **Hạng VIP** — CRUD mã hạng & ngưỡng chi tiêu hoàn tất; đã đồng bộ cập nhật ngay badge số lượng hạng (`9b43498`).
  5. **Mô phỏng ưu đãi (`POST /api/v1/admin/promotions/preview`)** — gọi trực tiếp engine định giá checkout của backend.

### Dữ liệu ưu đãi thật đã tạo trên `https://api.cyclego.vndtech.vn`

| Loại | ID / Mã | Tên chương trình | Cấu hình | Trạng thái |
| --- | --- | --- | --- | --- |
| Hạng VIP | `VIP1` | Hạng VIP1 | Tổng chi tiêu hoàn tất ≥ `5.000.000 ₫` (khách `#6 Minh Hoàng Võ` có `7.550.000 ₫` tự động đạt `VIP1`) | Hoạt động |
| Hạng VIP | `VIP2` | Hạng VIP2 | Tổng chi tiêu hoàn tất ≥ `15.000.000 ₫` | Hoạt động |
| Sale (`DH02`) | `#1` | `Sale Cuối Năm Xe Đỉnh Mây 10%` | Giảm `10%` · SKU `CG-D27-01` · `30/12/2026 → 31/03/2027` | **Đang chạy** |
| Sale (`DH02`) | `#2` | `Sale Khai Xuân Nimora 5%` | Giảm `5%` · `Xe đạp thành phố Nimora Bến Bạc` · `30/12/2026 → 31/03/2027` | **Đang chạy** |
| Sale (`DH02`) | `#3` | `Flash Sale Giáng Sinh 15%` | Giảm `15%` · `Xe địa hình Velnori Đỉnh Mây 29` · `20/12/2026 → 26/12/2026` | **Hết hạn** |
| Combo (`DH03`) | `#4` | `Combo Nimora Bến Bạc + Mũ Airflow` | Giảm cố định `500.000 ₫` · `Nimora Bến Bạc` + `Aeruvo Mũ bảo hiểm Airflow` | **Đang chạy** |
| Combo (`DH03`) | `#5` | `Combo Đỉnh Mây 29 + Khóa Guard` | Giảm cố định `300.000 ₫` · `Velnori Đỉnh Mây 29` + `Velnori Khóa chữ U Guard` | **Đang chạy** |
| Ưu đãi VIP | `#6` | `Ưu đãi thành viên VIP1 giảm 5%` | Giảm `5%` toàn cửa hàng cho hạng `VIP1` · `30/12/2026 → 31/03/2027` | **Đang chạy** |

---

## 2. Kết quả đối chiếu 4 kịch bản quy tắc chọn ưu đãi (`Mô phỏng ưu đãi`)

| Kịch bản | Khách hàng | Giỏ mô phỏng | Tạm tính | Ưu đãi thắng (không cộng dồn) | Giảm giá | Thanh toán dự kiến | Lý do các ưu đãi khác bị loại | Kết quả |
| --- | --- | --- | ---: | --- | ---: | ---: | --- | --- |
| 1. Sale thắng Combo & VIP | `#6 Minh Hoàng Võ` (`VIP1`) | `CG-D27-01` (1) + `CG-D27-20` (1) | 14.480.000 ₫ | `#1 Sale Cuối Năm Xe Đỉnh Mây 10%` | −1.399.000 ₫ | 13.081.000 ₫ | Combo `#5` (`300k`) & VIP1 `#6` (`724k`): *"Mức giảm thấp hơn ưu đãi tốt nhất được chọn"*; Sale `#3` hết hạn không tham gia | **Đạt** |
| 2. Combo thắng Sale & VIP | `#6 Minh Hoàng Võ` (`VIP1`) | `CG-D27-10` (1) + `CG-D27-17` (1) | 8.380.000 ₫ | `#4 Combo Nimora Bến Bạc + Mũ Airflow` | −500.000 ₫ | 7.880.000 ₫ | Sale `#2` (`374,5k`) & VIP1 `#6` (`419k`): *"Mức giảm thấp hơn ưu đãi tốt nhất được chọn"* | **Đạt** |
| 3. VIP1 thắng (đủ ngưỡng) | `#6 Minh Hoàng Võ` (`VIP1`) | `CG-D27-17` (1) + `CG-D27-20` (1) | 1.380.000 ₫ | `#6 Ưu đãi thành viên VIP1 giảm 5%` | −69.000 ₫ | 1.311.000 ₫ | Sale & Combo: không có SKU phù hợp / chưa đủ bộ combo | **Đạt** |
| 4. VIP1 từ chối (chưa đủ hạng) | `#16 Dai Hieu Vo` (`0 ₫`) | `CG-D27-17` (1) + `CG-D27-20` (1) | 1.380.000 ₫ | *(Không có)* | 0 ₫ | 1.380.000 ₫ | VIP1 `#6`: *"Khách chưa đạt hạng VIP yêu cầu"* | **Đạt** |

---

## 3. Bảng chênh lệch theo 1 SKU (`CG-D27-01`) xuyên suốt luồng mua

| Điểm chạm | Kỳ vọng cho `CG-D27-01` (Sale 10%) | Quan sát thực tế trên `cyclego.vndtech.vn` | Chênh lệch | Trạng thái | Mã lỗi |
| --- | --- | --- | --- | --- | --- |
| **Chatbot** (`POST /api/v1/rag/chat`) | Báo giá sau giảm `12.591.000 ₫` hoặc nêu rõ đang có `Sale Cuối Năm Xe Đỉnh Mây 10%` | Trả lời: *"Xe địa hình Velnori Đỉnh Mây 29 (CG-D27-01): 13,990,000 đồng, còn 12."* Thẻ gợi ý chỉ hiện `13.990.000 ₫`, **không đề cập khuyến mãi 10%**. | **+1.399.000 ₫** (thiếu thông tin sale) | **LỖI** | `VH10-BUG-01` |
| **Trang `/promotions`** | Hiện 2 sale đang chạy (`#1`, `#2`), ẩn sale hết hạn (`#3`); `CG-D27-01` hiện `12.591.000 ₫` / `13.990.000 ₫` | Khớp 100% (xem ảnh dưới); `Flash Sale Giáng Sinh 15%` đã ẩn. | `0 ₫` | **Đạt** | — |
| **Danh mục `/products?type=bike`** | Hiện badge `-10%`, giá sale `12.591.000 ₫`, giá gốc gạch ngang `13.990.000 ₫` | Khớp 100% trên cả `Đỉnh Mây 29` (`-10%`) và `Nimora Bến Bạc` (`-5%`). | `0 ₫` | **Đạt** | — |
| **Trang chi tiết `/products/velnori-dinh-may-29?variant_id=1`** | Giá sale `12.591.000 ₫`, giá gốc `13.990.000 ₫`, badge `Sale Cuối Năm Xe Đỉnh Mây 10%` | Khớp 100%. | `0 ₫` | **Đạt** | — |
| **Giỏ hàng (`/cart`)** | Tạm tính `13.990.000 ₫`, giảm `−1.399.000 ₫` (`Sale Cuối Năm Xe Đỉnh Mây 10%`), tổng `12.591.000 ₫` | Khớp 100%. | `0 ₫` | **Đạt** | — |
| **Checkout (`/checkout`)** | `13.990.000 − 1.399.000 + 60.000 = 12.651.000 ₫` (hoặc `+490.000` Khóa Guard = `13.141.000 ₫`, Sale 10% thắng Combo 300k) | Khớp 100% trên cả đơn `QCLW6H` (`12.651.000 ₫`) và `VA2PY7` (`13.141.000 ₫`). | `0 ₫` | **Đạt** | — |
| **Đơn hàng & Email xác nhận (`CG-31122026-VA2PY7`)** | Lưu giảm `−1.399.000 ₫` trong đơn + hóa đơn `/invoice` + gửi email xác nhận thanh toán | Đơn và hóa đơn hiển thị đúng `−1.399.000 ₫`, tổng `13.141.000 ₫`; người kiểm thử xác nhận đã nhận email thanh toán thành công. | `0 ₫` | **Đạt** | — |

### Minh chứng trang `/promotions` hiển thị đúng 2 đợt Sale đang chạy & ẩn đợt hết hạn
![Trang khuyến mãi hiển thị đúng 2 đợt sale đang chạy](storefront-promotions-active.png)

---

## 4. Kết quả thử lại cho các lỗi đã sửa trong phạm vi VH10
- Các lỗi admin promotions vừa sửa trong PR nhánh `fix/CycleGo_Admin_Promotions` (`73a313a`, `2d0cc07`, `9b43498` — chặn combo thiếu SKU thành phần, dọn SKU mồ côi, đồng bộ badge Hạng VIP, giữ khách đang chọn ở Mô phỏng ưu đãi) đã **thử lại đạt 100%** trên frontend local kết nối API thật + `147/147` unit test frontend pass.
- Lỗi `VH10-BUG-01` (Chatbot chỉ trả giá gốc `13.990.000 ₫` chưa tính sale `12.591.000 ₫`) hiện **còn mở**, cần nhóm AI/RAG bổ sung trường giá sau sale khi trả lời hoặc gắn nhãn giá tham khảo gốc.
