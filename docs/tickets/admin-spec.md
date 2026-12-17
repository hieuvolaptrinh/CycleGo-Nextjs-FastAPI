# ADMIN-spec — Epic Admin (#45 · CNF-28) · rà soát + spec + break task

> Nguồn sự thật: FocusProject project 3. Mã việc Epic: `VH01 VH02 VH03 VH04 VH05 VH10`.
> Chủ trì: vyhau (toàn bộ Epic này). Nội dung gốc tra từ backup Agent Drive
> `archive/epic-spec-full-before-templates.json` (key `M-12`), `docs/PRD.md` §8 FR-9, §10
> (quy tắc 9–10), `docs/design-system.md` §7, `docs/coding-standards.md` §3.9.
> URL gốc: `https://focusproject.manhhuy.io.vn/tasks/3/28` → **CNF-28 · Epic: Admin · #45**
> (task id 28 không tồn tại; 28 là số trong identifier `CNF-28`).
>
> **Đã sync 2 lượt (16/12+):** lượt 1 điền body Epic + 5 feature + 6 task, tạo 3 task;
> lượt 2 tách chi tiết theo quy ước **task FE mang mã `WEB-<n><chữ>`** (WEB-17a…21b) — 10 task mới,
> 4 task đổi title/body, retire #185. Xem mục 6.

## 1. Hiện trạng (sau lượt 2)

| Feature | Task BE (ADMIN) | Task FE (WEB) |
| --- | --- | --- |
| WEB-12 #90 Khung quản trị và phân quyền (VH01) | — | #176 WEB-12a Khung + guard + helper |
| ADMIN-2 #91 Quản lý danh mục (VH02) | #177 ADMIN-2a API CRUD danh mục | #238 WEB-17a Màn hình danh mục |
| ADMIN-3 #92 Quản lý sản phẩm (VH03) | #178 ADMIN-3a API CRUD sản phẩm | #239 WEB-18a Bảng + ẩn bán · #241 WEB-18b Form tạo/sửa |
| ADMIN-4 #93 Quản lý biến thể và tồn (VH04) | #179 ADMIN-4a API biến thể + tồn | #240 WEB-19a Bảng SKU + sửa tồn · #242 WEB-19b Form biến thể |
| ADMIN-5 #94 Quản lý đơn và tra khách (VH05) | #180 ADMIN-5a API tìm đơn + chi tiết admin | #243 WEB-20a Danh sách đơn · #244 WEB-20b Chi tiết + chuyển trạng thái · #245 WEB-20c Tra khách + VIP |
| ADMIN-6 #95 Cấu hình ưu đãi (VH10) | — (API ưu đãi admin thuộc PROMO #77) | #246 WEB-21a Sale theo đợt · #247 WEB-21b Combo · #248 ADMIN-6b Chạy thử cuối epic |

#185 (ADMIN-6a) đã **retire** (done + `duplicates` → #248), title giờ là "ADMIN-6a (RETIRED — thay
bằng #246 #247 #248)" và body chỉ còn giải thích retire + phần việc đi đâu — không còn scope cũ
gây trùng với WEB-21a/b. Lý do retire: task thay thế cần dep #216 WEB-13a > 185 → vi phạm quy tắc
đánh số (tiền lệ: #133 → TEST-17 #233).

## 2. Rà phụ thuộc — quy tắc đánh số

Quy tắc: ticket số lớn không block ticket số nhỏ; quan hệ blocked chỉ giữa Task↔Task.

| Task | Blocked by | Kết luận |
| --- | --- | --- |
| #176 WEB-12a | #125 #127 #137 | ✅ |
| #177 ADMIN-2a | #125 | ✅ |
| #178 ADMIN-3a | #177 | ✅ |
| #179 ADMIN-4a | #178 | ✅ |
| #180 ADMIN-5a | #155 #225 #176 (đã bỏ #172 — BE search không cần VIP) | ✅ |
| #238 WEB-17a | #176 #177 | ✅ |
| #239 WEB-18a | #178 #176 | ✅ |
| #241 WEB-18b | #178 #176 | ✅ |
| #240 WEB-19a | #179 #176 | ✅ |
| #242 WEB-19b | #179 #176 | ✅ |
| #243 WEB-20a | #180 #176 | ✅ |
| #244 WEB-20b | #180 #176 | ✅ |
| #245 WEB-20c | #176 #172 | ✅ |
| #246 WEB-21a | #170 #178 #176 (bỏ #173 — API tạo sale là PROMO-2a, không phải DH05) | ✅ |
| #247 WEB-21b | #171 #178 #176 | ✅ |
| #248 ADMIN-6b | #246 #247 #173 #172 #165 #216 #176 | ✅ |

TEST-17 #233 (TK09) dep #180 — vẫn hợp lệ. Mã VH07/VH09 thuộc Epic QA #48, không tạo test task
riêng trong epic này. Lưu ý chưa xử lý: các quan hệ blocked cũ trên #185 đã retire (#122/#196/#165)
— giữ nguyên trên ticket đã retire, không ảnh hưởng ticket sống.

## 3. Kiểm chứng code (đã đọc)

- `be/app/api/`: chỉ có `v1/endpoints` (auth, user + di sản `invoice`, `post`, `tag`, `item`) và
  `v2/endpoints/auth.py` — **chưa có endpoint nào dưới `/api/v1/admin/`**.
- `be/app/core/dependencies.py:51`: `get_current_super_user` luôn ném lỗi — không dùng làm cổng
  admin (§3.9); `user.role` có check constraint `customer|admin` (`model/user.py:17,35`).
- `be/app/commerce/`: module `category`, `brand`, `product`, `product_variant`, `product_image`,
  `bicycle_specs`, `inventory`, `order`, `promotion`… đã có model/repository/schema — CRUD admin
  làm trên nền này.
- `fe/`: boilerplate Next.js — chưa có khu `/admin`, chưa nối token design-system.

## 4. Spec task (tóm tắt — nội dung đầy đủ đã nằm trong body từng ticket)

- **WEB-12a #176 (VH01)**: layout `/admin` (sidebar 5 mục, header admin + đăng xuất), guard
  `role == "admin"`, helper client `/api/v1/admin/*` (JWT + 401/403). AC: admin thấy khung;
  customer bị chặn; phiên hết hạn → về đăng nhập.
- **ADMIN-2a #177 (VH02 BE)**: `POST/PATCH/DELETE/GET /api/v1/admin/categories`; xóa danh mục còn
  sản phẩm → `409` kèm lý do; helper log admin dùng chung đặt ở đây.
- **WEB-17a #238 (VH02 FE)**: bảng danh mục (tên, số sản phẩm), tạo/sửa/xóa; nút xóa vô hiệu + lý do
  tại chỗ cho danh mục còn sản phẩm.
- **ADMIN-3a #178 (VH03 BE)**: CRUD `/api/v1/admin/products` kèm `bicycle_specs` + ảnh URL; xóa
  mềm (`is_active = false`) khi đã có trong đơn; log.
- **WEB-18a #239 (VH03 FE)**: bảng sản phẩm (tìm kiếm, phân trang, `tabular-nums`), ẩn bán/xóa qua
  hộp xác nhận `danger`.
- **WEB-18b #241 (VH03 FE)**: form tạo/sửa xe (thông số, ảnh, danh mục, thương hiệu) + phụ kiện.
- **ADMIN-4a #179 (VH04 BE)**: `POST/PATCH /api/v1/admin/products/{id}/variants`;
  `PATCH /api/v1/admin/inventory/{sku}` chặn số âm → `422`, không đụng `reserved`.
- **WEB-19a #240 (VH04 FE)**: bảng SKU (size, màu, giá, `on_hand`, còn bán) + sửa tồn chặn âm client.
- **WEB-19b #242 (VH04 FE)**: form thêm/sửa biến thể (size, màu, giá, tồn khởi tạo).
- **ADMIN-5a #180 (VH05 BE)**: `GET /api/v1/admin/orders?q=&status=&page=` (mã đơn, email/tên
  khách) + đọc chi tiết đơn của bất kỳ khách (chỉ admin, nối ORD-1b #225).
- **WEB-20a #243 (VH05 FE)**: trang danh sách đơn — bảng, badge trạng thái (design-system 2.3),
  tìm + lọc + phân trang.
- **WEB-20b #244 (VH05 FE)**: chi tiết đơn + chuyển trạng thái giao — chỉ chọn bước kế tiếp hợp lệ
  (`MC01`), gọi PATCH #155, hộp xác nhận khi hủy.
- **WEB-20c #245 (VH05 FE)**: trang khách — tìm email/tên, tổng chi tiêu + hạng VIP từ DH04 (#172).
- **WEB-21a #246 (VH10 FE)**: tab sale theo đợt — bảng đợt (trạng thái Sắp tới/Đang chạy/Hết hạn)
  từ `GET /api/v1/admin/promotions` (#170, gồm cả hết hạn); form tạo/sửa (`discount_value` 1–10000 %,
  `starts_at`/`ends_at`, multi-select sản phẩm từ #178); xóa qua `DELETE` #170 + hộp xác nhận; preview
  tính client, đối chiếu DH05 (#173).
- **WEB-21b #247 (VH10 FE)**: tab combo — combo = 1 xe + 1..n phụ kiện kèm (`promotion_products`);
  bảng + form + xóa qua API #171; preview; hiển thị gợi ý trên cửa hàng là việc `WEB-9b` #228 (không
  phải task này).
- **ADMIN-6b #248 (VH10)** — title "Chạy thử 6 kịch bản ưu đãi trên demo và ghi kết quả VH10":
  nhiệm vụ ghi rõ đầu body (kiểm thủ công cuối epic, không viết code, FAIL → BUG). Chạy thử theo **6 kịch bản cố định** (sale đang chạy / sale hết
  hạn / combo / VIP + quy tắc chọn 1 ưu đãi / thư MH06 / chatbot HI07), mỗi mục ghi mong đợi/thực
  tế/PASS-FAIL vào Sheet + ticket; FAIL mở BUG.
- **Bổ sung scope #170 (PROMO-1b)**: thêm `GET /api/v1/admin/promotions` (tất cả đợt, gồm hết hạn) +
  `DELETE /api/v1/admin/promotions/{id}` (409 nếu đã có đơn); **#171 (PROMO-1c)**: đọc list kind=combo
  + DELETE — phục vụ WEB-21a/b, đúng chỗ sở hữu API admin promotions theo `promotion-spec.md`.

## 5. Thứ tự thực hiện

`#125`/`#127` + `#137` → **#176 WEB-12a** → **#177** → **#178** → #239/#241 → **#179** → #240/#242 →
song song: **#180** → #243/#244 (+ #245 khi #172 xong) và **#246/#247** (khi #173 xong) → **#248**
cuối cùng (cần #165 MH07, #216 WEB-13a).

## 6. Nhật ký sync

- **Lượt 1**: body Epic #45 + assignee; title/body 5 feature #91–#95; body + dep + assignee cho
  #176–#180, #185; tạo ADMIN-2b #238, ADMIN-3b #239, ADMIN-4b #240.
- **Lượt 6 (title rõ nhiệm vụ)**: #185 retitle "ADMIN-6a (RETIRED — thay bằng #246 #247 #248)"
  + body chỉ còn giải thích retire; #248 retitle "Chạy thử 6 kịch bản ưu đãi trên demo và ghi kết quả
  VH10" + mục "Nhiệm vụ" đầu body.
- **Lượt 5 (làm rõ ADMIN-6)**: viết lại body #246/#247/#248 với contract cụ thể + 6 kịch bản chạy
  thử; mở rộng #170 (GET admin list + DELETE) và #171 (list kind=combo + DELETE); sửa #185 (done=True
  — state đã bị lật thành False, ghi chú retire đổi WEB-25/26 → WEB-21a/b).
- **Lượt 4 (sửa dep ADMIN-6)**: #246 đổi dep #173→#170 (PROMO-2a — API admin promotions);
  #247 đổi dep #173→#171 (PROMO-1c — API cấu hình combo); #248 thêm dep #173 (DH05) và sửa footer
  (trước đó ghi nhầm #238 #239).
- **Lượt 3 (đánh số theo chữ)**: retitle #239→WEB-18a/#241→WEB-18b,
  #240→WEB-19a/#242→WEB-19b, #243→WEB-20a/#244→WEB-20b/#245→WEB-20c, #246→WEB-21a/#247→WEB-21b;
  cập nhật tham chiếu trong body 5 feature.
- **Lượt 2 (quy ước FE = WEB-xx)**: đổi title #238→WEB-17a, #239→WEB-18a, #240→WEB-19a (key cũ
  `ADMIN-2b/3b/4b` giữ trong body); re-scope #180 thành BE thuần (bỏ dep #172, thêm #225); tạo
  WEB-18b #241, WEB-19b #242, WEB-20a #243, WEB-20b #244, WEB-20c #245, WEB-21a #246,
  WEB-21b #247, ADMIN-6b #248; retire #185 (done + duplicates → #248); cập nhật body 5 feature.
