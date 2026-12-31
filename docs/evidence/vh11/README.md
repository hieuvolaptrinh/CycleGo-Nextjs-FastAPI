# VH11 · Kiểm thử lại lỗi đã sửa và danh sách rủi ro buổi demo

- **Người thực hiện:** Nguyễn Thị Vy Hậu (`VH11`)
- **Ngày cập nhật:** 31/12/2026
- **Bản build kiểm tra:**
  - `main`: `c64caf6` (đã merge PR `#115` `fix/CycleGo_Admin_Product_Editor`)
  - Nhánh PR ưu đãi: `fix/CycleGo_Admin_Promotions` (`9b43498`, chờ merge & deploy)
  - Môi trường deploy: `https://cyclego.vndtech.vn` · `https://api.cyclego.vndtech.vn`
- **Tệp phiếu lỗi chuẩn hóa:** [Phieu_Loi_VH08_VH11.csv](Phieu_Loi_VH08_VH11.csv)

---

## 1. Kết quả kiểm thử tự động nền (Regression Baseline)

| Bộ kiểm thử | Bản build | Kết quả | Ghi chú |
| --- | --- | --- | --- |
| Frontend Unit Tests (`npm run test:unit`) | `9b43498` | **147/147 passed** | Bao gồm `admin-product-editor.test.mjs`, `admin-promotion.test.mjs`, `variant-options.test.mjs` |
| Frontend TypeScript + ESLint + `next build` | `9b43498` | **Đạt (0 lỗi)** | Build production 35/35 route thành công |
| Backend Integration Tests (`pytest` trên PostgreSQL `cyclego_test`) | `c64caf6` | **118/118 passed** | Gồm `test_payment_webhook.py`, `test_payment_checkout.py`, `test_order_stock_lifecycle.py`, `test_oauth_router.py`, `test_checkout_promotions.py`, `test_promotion_sale.py`, `test_promotion_combo_admin.py`, `test_vip_tier.py`, `test_admin_product.py`, `test_admin_order.py`, `test_admin_inventory.py` |

---

## 2. Bảng chạy lại các lỗi đã sửa & lỗi mới phát hiện

| Mã lỗi | Phân hệ | Bản build sửa | Người xử lý | Trạng thái | Kết quả chạy lại ca gốc & ca liên quan (31/12/2026) | Ảnh hưởng demo? |
| --- | --- | --- | --- | --- | --- | --- |
| `HN12-VH07-01` | Backend Sale Tests | `c2c0e1d` (`main`) | Trần Đình Mạnh Huy | **Đã đóng (Đạt)** | Chạy lại `test_promotion_sale.py` trên `c64caf6`: pass toàn bộ (118/118 suite). | Không |
| `HN-QA-06` | Admin Promotions (`fixed` combo 500) | `4e14d97` (`main`) | Trần Đình Mạnh Huy | **Đã đóng (Đạt)** | `/admin/promotions` tải cùng lúc 3 sale, 2 combo (`fixed`), 1 VIP trên API nhóm `200 OK`. | Không |
| `HN-QA-07` | Storefront giá sale trên thẻ & chi tiết | `592c73d` (`main`) | Cao Thị Hân / Mạnh Huy | **Đạt trên deploy** *(lưu ý cache 60s)* | `/products?type=bike` hiển thị `-10%` (`12.591.000 ₫`) cho `Đỉnh Mây 29` và `-5%` (`7.115.500 ₫`) cho `Nimora Bến Bạc`. Lưu ý `catalog-data.ts` còn `revalidate: 60` khi vừa đổi trạng thái sale. | Thấp (đợi ≤ 60s khi đổi sale) |
| `HN-QA-08`, `HN-QA-10` | Vùng bấm nút mua / sửa giỏ ≥ 44px | `d7a3f17` (`main`) | Cao Thị Hân | **Đã đóng (Đạt)** | Đã xác nhận đạt trên cả 390px và 1366px ở lượt retest trước. | Không |
| `VH-PROD-01` | Admin Product Editor (bulk filter rỗng, mất ảnh SKU khi xóa ảnh màu, nhầm 409, upload MinIO, thêm 1 SKU trùng, màu hex trên ListingCard) | `c64caf6` (PR `#115`) | Nguyễn Thị Vy Hậu | **Đã sửa & Đạt** | Đã test end-to-end MinIO thật (`api.cyclego.vndtech.vn`): upload WebP 4/4 ảnh HTTP 200, xóa ảnh màu `Đỏ` giữ nguyên ảnh riêng `Đỏ / M`, đổi hex `#0F766E` lưu/nạp lại đúng, đã xóa sạch SP test `#22`. | Cần deploy `main` mới nhất |
| `VH-PROMO-01` | Admin Promotions (combo giới hạn SKU thiếu SP thành phần, SKU mồ côi, badge Hạng VIP, preview chọn khách/SP) | `9b43498` (`fix/CycleGo_Admin_Promotions`) | Nguyễn Thị Vy Hậu | **Đã sửa trên PR (Đạt local + API thật)** | Đã test chặn combo thiếu SKU phụ kiện, badge Hạng VIP nhảy `0→1→2`, 4/4 kịch bản Mô phỏng ưu đãi đạt. | Cần merge & deploy PR |
| `HN-QA-05` | Giỏ hàng `/cart` cho tăng vượt tồn | — | Trần Minh Chiến | **Còn mở (Mức nhẹ)** | Trên deploy: giỏ cho tăng `11/10` (`HTTP 200`), nhưng Checkout chặn đúng `HTTP 409` kèm nút `"Giảm còn 10"`, không trừ tồn. | Thấp (Checkout đã chặn an toàn) |
| `VH09-BUG-01` | Đăng nhập Facebook OAuth | — | Nhóm Auth (`TK`) / DevOps | **Còn mở** | Meta App `1918564969136687` báo *"Ứng dụng không hoạt động"*. | **CAO** (nếu demo bấm Facebook) |
| `VH10-BUG-01` | Chatbot không phản ánh giá Sale | — | Nhóm AI/RAG (`HI`) | **Còn mở** | Hỏi `Xe địa hình Velnori Đỉnh Mây 29` có khuyến mãi không → Chatbot chỉ trả giá gốc `13,990,000 đồng` / `13.990.000 ₫`, bỏ qua sale 10% (`12.591.000 ₫`). | **TRUNG BÌNH – CAO** |
| `VH09-BUG-02` | Xung đột `POST /api/session/refresh -> 409` | — | Nhóm Auth / Frontend | **Còn mở** | Chuyển trang `/account/orders` sau khi sửa giỏ phát sinh `HTTP 409`, báo *"Không thể tải tài khoản. Vui lòng thử lại."* và mất trạng thái đăng nhập trên UI. | **TRUNG BÌNH** |
| `VH11-DEMO-01` | Dữ liệu rác `test01` hiển thị trên cửa hàng | — | Quản trị viên / Nhóm | **Còn mở** | Sản phẩm `test01` (`Aeruvo · 10.000 ₫`, không ảnh) đang đứng vị trí #1 ở `/products?type=bike` trên bản deploy. | **TRUNG BÌNH** (mất thẩm mỹ demo) |

### Minh chứng chạy lại & hiện trạng bản deploy
![Sản phẩm test01 không ảnh ở đầu danh sách xe đạp trên deploy](deploy-catalog-bikes-sale-and-test01.png)
![Minh chứng mở lại form sản phẩm sau upload MinIO thật](admin-product-editor-minio-reopen.png)
![Danh sách sản phẩm admin sau khi dọn sản phẩm test](admin-products-cleaned.png)

---

## 3. Danh sách rủi ro buổi demo & phương án xử lý trước giờ G

| Mức độ | Rủi ro demo | Ảnh hưởng | Người xử lý | Phương án khắc phục / phòng tránh trước demo |
| --- | --- | --- | --- | --- |
| **Cao** | `VH09-BUG-01`: Facebook Login báo *"Ứng dụng không hoạt động"* | Bấm nút Facebook trước hội đồng sẽ lỗi ngay | Nhóm Auth (`TK`) / Chủ App Meta | Bật Live Mode (hoặc thêm tài khoản demo vào Tester) trên Meta for Developers; trong kịch bản demo chính dùng **Google OAuth** hoặc Email/Mật khẩu. |
| **Trung bình – Cao** | `VH10-BUG-01`: Chatbot chỉ báo giá gốc, chưa báo giá Sale | Khi demo hỏi chatbot về xe đang giảm giá sẽ lệch `1.399.000 ₫` so với trang chi tiết & giỏ | Nhóm AI/RAG (`HI`) | Bổ sung gọi `sale_quote` khi dựng thẻ/câu trả lời RAG, hoặc khi demo hỏi chatbot về mẫu xe không sale trước khi sang trang `/promotions`. |
| **Trung bình** | `VH09-BUG-02`: `POST /api/session/refresh` trả `409` khi refresh đồng thời | Có thể bị văng đăng nhập giữa lúc chuyển tab trong buổi demo | Nhóm Auth / Frontend | Rà soát cơ chế khóa đơn (single-flight) khi refresh token; khi demo chỉ mở 1 tab cho mỗi vai trò (hoặc dùng 2 cửa sổ trình duyệt tách biệt cho Khách và Admin). |
| **Trung bình** | `VH11-DEMO-01`: Sản phẩm `test01` (`10.000 ₫`, trống ảnh) nằm ngay đầu `/products?type=bike` | Làm xấu màn hình danh mục xe đạp ngay khi mở | Vy Hậu / Admin | Xóa hoặc chuyển `test01` sang `Tạm ẩn` trong `/admin/products` trước giờ demo. |
| **Thấp** | Bản deploy chưa kéo PR `#115` (Product Editor) và `fix/CycleGo_Admin_Promotions` | Các bản vá mới (combo SKU validation, đổi màu hex trên thẻ, đồng bộ Hạng VIP) chỉ có ở code mới | DevOps / Đại Hiếu | Merge `fix/CycleGo_Admin_Promotions` vào `main` và rebuild/deploy frontend trước buổi demo. |
| **Thấp** | Đơn chờ thanh toán `CG-31122026-QCLW6H` giữ 1 tồn `CG-D27-01` (tự nhả sau 35 phút) và thẻ danh mục cache `revalidate: 60` | Tồn/giá vừa đổi trong Admin có thể trễ tối đa 60 giây trên `/products` | Toàn nhóm | Chờ đơn `QCLW6H` tự hết hạn giữ hàng (hoặc hủy) và tránh bật/tắt sale sát giờ mở trang danh mục. |
