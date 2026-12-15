# CycleGo — PRD tổng quan

| Mục | Giá trị |
| --- | --- |
| Sản phẩm | CycleGo — cửa hàng xe đạp và phụ kiện (web bán hàng) |
| Phiên bản tài liệu | 1.0 |
| Trạng thái | Draft để nhóm review |
| Cập nhật | 2026-01-15 |
| Phạm vi | Bản phát hành v1.0 (khách mua hàng online) |
| Tài liệu liên quan | [`README.md`](../README.md), [`erd.mmd`](erd.mmd), [`coding-standards.md`](coding-standards.md), [`design-system.md`](design-system.md), [`key-rotation.md`](key-rotation.md), [`restore.md`](restore.md), [`specs/`](specs/README.md) |
| Nguồn sự thật kỹ thuật | Code trên nhánh `main`, commit `2af503f` |

Tài liệu này mô tả **cái gì** và **vì sao**; đặc tả thi công từng hạng mục nằm trong
`docs/specs/CG-01…CG-07`. Khi PRD và code khác nhau, code đang chạy là chuẩn, PRD phải sửa theo.

### Bộ tài liệu dự án

| Tài liệu | Nội dung | Đối tượng đọc |
| --- | --- | --- |
| `README.md` | Hướng dẫn dựng môi trường, seed, API danh mục, cấu trúc package | Mọi người |
| `docs/PRD.md` | Tài liệu này — mục tiêu, phạm vi, yêu cầu, định nghĩa hoàn thành v1.0 | Cả nhóm |
| `docs/coding-standards.md` | Chuẩn git, Python/FastAPI, Next.js, kiểm thử, checklist review | Lập trình viên |
| `docs/design-system.md` | Token màu/chữ/khoảng cách, đặc tả component, khả năng tiếp cận | Frontend, thiết kế |
| `docs/specs/` | Đặc tả thi công CG-01…CG-07 kèm tiêu chí nghiệm thu | Người nhận việc |
| `docs/key-rotation.md` | Quy trình xoay `SECRET_KEY`, mật khẩu DB, MinIO, Stripe | Người vận hành |
| `docs/restore.md` | Sao lưu và phục hồi PostgreSQL/MinIO/cấu hình | Người vận hành |
| `docs/erd.mmd` | Nguồn Mermaid của ERD | Ai sửa schema |

---

## 1. Tóm tắt sản phẩm

CycleGo là website bán lẻ xe đạp và phụ kiện: khách xem danh mục, chọn SKU theo size/màu, thêm vào
giỏ, đặt hàng kèm địa chỉ nhận, thanh toán quốc tế qua Stripe và theo dõi đơn. Cửa hàng có ưu đãi
theo sản phẩm (sale), theo combo và theo hạng thành viên VIP.

Hệ thống gồm ba phần đã được dựng khung:

- **Frontend** Next.js App Router (`fe/`) — hiện chỉ có trang mặc định của create-next-app.
- **Backend** FastAPI (`be/`) — có sẵn API danh mục/sản phẩm, mô hình tồn kho có giữ hàng theo giao
  dịch, và 20 bảng nghiệp vụ đã migrated.
- **PostgreSQL 16** (kèm Adminer để thao tác dữ liệu, MinIO cho lưu ảnh).

Phần còn thiếu để bán được hàng là: giỏ hàng, sổ địa chỉ, tạo đơn, thanh toán Stripe, ưu đãi/VIP và
toàn bộ giao diện mua hàng — đã được chia thành bảy spec thi công.

## 2. Vấn đề và cơ hội

| Vấn đề hiện tại | Hệ quả |
| --- | --- |
| Cửa hàng chưa có luồng mua hoàn chỉnh (không giỏ hàng, không tạo đơn, không thanh toán) | Không thể bán hàng, không có doanh thu |
| Tồn kho là bài toán tranh chấp: SKU cuối cùng có thể bị bán hai lần nếu kiểm tra ở tầng ứng dụng | Bán quá tồn, phải hủy đơn, mất uy tín |
| Giá, tên, size, màu của sản phẩm thay đổi theo thời gian | Đơn cũ phải giữ nguyên nội dung tại thời điểm mua để đối soát |
| Webhook thanh toán được gửi lặp và có thể đến đồng thời | Chốt đơn/trừ tồn hai lần nếu không idempotent |
| Dữ liệu tiền tệ dùng số thực sẽ sai số | Sai lệch kế toán, Stripe từ chối số tiền |

Cơ hội: một luồng mua tối giản nhưng **đúng về tồn kho và tiền** — đây là điểm khác biệt so với
việc dựng một shop demo chỉ hiển thị sản phẩm.

## 3. Mục tiêu và không mục tiêu

### Mục tiêu v1.0

1. Khách ẩn danh xem được danh mục, lọc/tìm sản phẩm, xem chi tiết mẫu xe và chọn SKU.
2. Khách đã đăng nhập giữ được giỏ hàng qua nhiều phiên.
3. Khách đặt được đơn với địa chỉ đã lưu; đơn giữ tồn trong thời hạn cam kết và tự nhả khi hết hạn.
4. Thanh toán Stripe test hoạt động end-to-end, webhook chốt tồn và đổi trạng thái đơn **đúng một lần**.
5. Giá trị đơn hàng phản ánh ưu đãi đang hiệu lực (sale/combo/VIP) và lưu lại vết giảm giá.
6. Khách xem lại được lịch sử đơn và trạng thái thanh toán.

### Không mục tiêu v1.0

- Quản trị viên (CRUD sản phẩm, tồn, đơn) trên giao diện web — dùng Adminer/SQL trong v1.
- Đăng nhập Google/Facebook dù schema đã có `auth_provider`.
- COD/chuyển khoản, hoàn tiền, đổi trả, hóa đơn điện tử, email giao dịch.
- Đa kho, đa tiền tệ, đa ngôn ngữ, đa chi nhánh.
- Ứng dụng di động, PWA, offline.
- Gợi ý sản phẩm, đánh giá, wishlist, chat, tìm kiếm bằng hình ảnh.

## 4. Người dùng và tình huống sử dụng

| Persona | Nhu cầu chính | Tình huống đại diện |
| --- | --- | --- |
| Khách mua xe (Minh, 28) | So sánh mẫu xe theo giá, cỡ bánh, số tốc độ; chọn đúng size khung | Lọc xe địa hình dưới 5 triệu, mở Trail X1, chọn size M, thêm vào giỏ |
| Khách mua phụ kiện (Lan, 34) | Mua nhanh món rẻ, không muốn nhập lại địa chỉ | Mua mũ bảo hiểm, dùng địa chỉ mặc định, thanh toán trong 3 bước |
| Khách quay lại / VIP (Huy, 41) | Thấy giá ưu đãi theo hạng của mình, mua lại SKU quen | Đăng nhập, thấy giá VIP, đặt đơn thứ ba trong tháng |
| Chủ shop | Biết chính xác đơn nào đã trả tiền, tồn nào đã trừ, đơn nào cần đối soát | Xem bảng `orders`/`payments` sau một ngày bán |

## 5. Phạm vi bản phát hành

| Nhóm chức năng | Trong v1 | Ngoài v1 |
| --- | --- | --- |
| Danh mục, thương hiệu | ✔ | CRUD qua UI |
| Sản phẩm, biến thể, thông số xe, ảnh | ✔ (đọc) | Upload ảnh, biến thể nhiều cỡ bánh |
| Tìm kiếm/lọc/sắp xếp | ✔ (tên, danh mục, loại, khoảng giá, còn hàng) | Sắp xếp tùy chọn, tìm theo mã SKU |
| Tài khoản | ✔ đăng ký/đăng nhập email + mật khẩu, hồ sơ | Social login, OTP, 2FA |
| Sổ địa chỉ | ✔ | Danh bạ theo tỉnh/thành, API vận chuyển |
| Giỏ hàng | ✔ (một giỏ hoạt động/người dùng) | Giỏ khách vãng lai, gộp giỏ khi đăng nhập |
| Đặt hàng | ✔ | Đặt hộ, đơn định kỳ, ghi chú nội bộ |
| Tồn kho | ✔ giữ hàng 15 phút, chốt, nhả, hết hạn | Đa kho, chuyển kho, kiểm kê |
| Thanh toán | ✔ Stripe test (`method = stripe`) | COD, VNPay, hoàn tiền, thanh toán một phần |
| Ưu đãi | ✔ sale/combo/VIP tự động | Mã giảm giá, freeship, tích điểm |
| Đơn hàng | ✔ xem danh sách/chi tiết, hủy khi chờ thanh toán | Xuất kho, vận đơn, đổi trả |
| Thông báo | — | Email/SMS/push |

## 6. Kiến trúc và công nghệ

```
Trình duyệt ──► Next.js 16.5.1 (fe/, App Router, React 19.3.1, Tailwind 4.3.3)
                        │  /api/v1/*  (same-origin ở production qua nginx)
                        ▼
                 nginx (nginx/nginx.conf) ──► FastAPI 0.141.1 (be/app, /api/v1)
                        │                          │
                        │                          ├─► PostgreSQL 16 (SQLModel 0.0.39 + Alembic 1.19.1)
                        │                          └─► MinIO (ảnh) / Stripe (thanh toán)
                        └──► frontend upstream
```

| Lớp | Lựa chọn | Ghi chú |
| --- | --- | --- |
| Frontend | Next.js 16.5.1 App Router; `fe/AGENTS.md` yêu cầu đọc `node_modules/next/dist/docs/` trước khi code | `cacheComponents`, `partialPrefetching` đang bật trong `fe/next.config.ts` |
| Backend | FastAPI, dependency-injector, loguru, pytest | Router đăng ký ở `be/app/api/v1/routes.py`, factory ở `be/app/core/container.py` |
| Dữ liệu | PostgreSQL 16, SQLModel + Alembic, một package cho mỗi model | Migration hiện tại: `f4a2c6e81b30_cyclego_shop_schema.py` |
| Định dạng phản hồi | `ResponseFormatMiddleware` bọc `{success, message, data, errors}` | Xem `be/app/core/middleware.py` |
| Xác thực | JWT Bearer (`JWTBearer`, `get_current_user`) | Hạn token 180 ngày theo `ACCESS_TOKEN_EXPIRE_MINUTES` |
| Thanh toán | Stripe Checkout Session + webhook có xác minh chữ ký | Chưa cài `stripe` trong `be/requirements.txt` (CG-04) |
| Hạ tầng dev | `be/database/docker-compose.yml`: postgres + adminer (cổng 9118) + MinIO | `docker-compose.yml` ở gốc là cấu hình cũ, xem mục 12 |

## 7. Mô hình dữ liệu (20 bảng)

19 bảng nghiệp vụ nằm trong `be/app/commerce/<package>/model.py`, bảng `users` ở
`be/app/model/user.py`. ERD đầy đủ: [`docs/erd.mmd`](erd.mmd).

| Nhóm | Bảng | Quy tắc đáng nhớ |
| --- | --- | --- |
| Tài khoản | `users`, `user_addresses` | `local` cần email + `password_hash`, social cần `provider_subject`; email chuẩn hóa duy nhất trong nhóm `local`; tối đa một địa chỉ mặc định/người dùng |
| Danh mục | `categories`, `brands` | Slug duy nhất; không xóa danh mục còn sản phẩm |
| Sản phẩm | `products`, `product_variants`, `product_images`, `bicycle_specs` | SKU duy nhất; mỗi sản phẩm một SKU cho mỗi cặp size/màu chuẩn hóa; `bicycle_specs.product_id` là PK+FK và chỉ trỏ sản phẩm `bicycle` |
| Giỏ | `carts`, `cart_items` | Một giỏ `active`/người dùng; duy nhất `(cart_id, variant_id)`; `quantity > 0` |
| Đơn | `orders`, `order_items`, `order_discounts` | `order_code` duy nhất; duy nhất `(user_id, checkout_key)`; dòng đơn giữ ảnh chụp SKU/tên/size/màu/giá |
| Kho | `inventory`, `inventory_reservations` | `0 ≤ reserved ≤ on_hand`; duy nhất `(order_id, variant_id)`; còn bán = `on_hand − reserved` |
| Thanh toán | `payments`, `payment_events` | Duy nhất `(method, external_session_id)`, `(method, external_transaction_id)`, `(method, external_event_id)`; tối đa một payment `succeeded`/đơn |
| Ưu đãi | `promotions`, `promotion_products`, `vip_tiers` | `vip` buộc có `vip_tier_id`; `percent` 1–10000 điểm cơ bản; `ends_at > starts_at` |

## 8. Yêu cầu chức năng

Trạng thái: **Đã có** = đang chạy trên `main`; **Spec** = đã có đặc tả, chưa code.

### FR-1 Tài khoản và phiên đăng nhập — Đã có

- FR-1.1 Đăng ký bằng email + mật khẩu, mật khẩu lưu dạng băm (`bcrypt`).
- FR-1.2 Đăng nhập trả JWT; mọi API cần danh tính dùng `Authorization: Bearer`.
- FR-1.3 Xem/sửa hồ sơ cá nhân (`GET/PATCH /api/v1/auth/me`).
- *Giới hạn đã biết:* `POST /api/v1/auth/sign-up` là multipart (`SignUp.as_form`) kèm `logo_file`
  — di sản của dự án trước, cần thống nhất lại hợp đồng ở giao diện (CG-07).

### FR-2 Danh mục và sản phẩm — Đã có

- FR-2.1 `GET /api/v1/categories` trả danh mục cho bộ lọc.
- FR-2.2 `GET /api/v1/products` phân trang (`page`, `page_size` mặc định 12, tối đa 100), lọc
  `q`, `category`, `product_type`, `min_price`, `max_price`, `in_stock`; thẻ sản phẩm trả khoảng
  giá của **các SKU khớp bộ lọc**, `in_stock`, `matching_in_stock`, `matched_variant_id`.
- FR-2.3 `GET /api/v1/products/{slug}` trả mẫu, hãng, thông số xe, ảnh chung, danh sách SKU và
  `selected_variant_id`; `available_quantity = on_hand − reserved`; SKU hết hàng vẫn hiển thị với số lượng 0.
- FR-2.4 SKU của mẫu khác hoặc đã ẩn trả `404`.

### FR-3 Giỏ hàng — Spec CG-01

- FR-3.1 Xem giỏ, thêm SKU, đổi số lượng, xóa dòng, xóa giỏ.
- FR-3.2 Cùng SKU cộng dồn vào một dòng; số lượng 1–99.
- FR-3.3 Giá và tồn đọc trực tiếp từ sản phẩm/tồn kho, không lưu trên giỏ.

### FR-4 Sổ địa chỉ — Spec CG-02

- FR-4.1 CRUD địa chỉ nhận hàng; địa chỉ đầu tiên tự thành mặc định.
- FR-4.2 Chỉ một địa chỉ mặc định/người dùng; đổi mặc định trong một giao dịch.
- FR-4.3 Không truy cập được địa chỉ của người khác (`404`, không lộ sự tồn tại).

### FR-5 Đặt hàng — Spec CG-03

- FR-5.1 Tạo đơn `pending_payment` từ giỏ: giá đọc lại phía server, địa chỉ chụp lại vào đơn.
- FR-5.2 Idempotency: cùng `checkout_key` + cùng nội dung trả lại đơn cũ; cùng khóa khác nội dung
  bị từ chối `409 checkout_key_reused`.
- FR-5.3 Giữ tồn cho cả đơn trong cùng giao dịch; thiếu hàng thì hoàn tác toàn bộ và trả danh sách
  SKU thiếu; hai khách tranh SKU cuối chỉ một người thành công.
- FR-5.4 Giữ hàng 15 phút; hủy đơn hoặc hết hạn thì nhả tồn.
- FR-5.5 Xem danh sách đơn (mới nhất trước) và chi tiết đơn của chính mình.

### FR-6 Thanh toán — Spec CG-04

- FR-6.1 Tạo phiên Stripe Checkout cho đơn, lưu `payments` với `method = stripe`, `status = pending`.
- FR-6.2 Webhook xác minh chữ ký, ghi `payment_events` idempotent theo `(method, external_event_id)`.
- FR-6.3 Thanh toán hợp lệ: chốt tồn (`capture`) và đổi trạng thái đơn trong một giao dịch.
- FR-6.4 Sự kiện đến sau khi hết hạn giữ hàng: ghi nhận `needs_review`, không tự đổi trạng thái đơn.
- FR-6.5 Sai số tiền/tiền tệ so với đơn: `needs_review`.

### FR-7 Ưu đãi và hạng VIP — Spec CG-05

- FR-7.1 Áp ưu đãi `sale` theo sản phẩm + số lượng tối thiểu, `combo` theo nhóm sản phẩm, `vip` theo hạng.
- FR-7.2 Percent lưu bằng điểm cơ bản (500 = 5%); không vượt quá tiền hàng; làm tròn xuống.
- FR-7.3 Mặc định chỉ áp **một** ưu đãi có mức giảm cao nhất (đề xuất `DH01`), cấu hình ở một hàm duy nhất.
- FR-7.4 Lưu vết từng ưu đãi đã áp vào `order_discounts` (tên/loại/số tiền tại thời điểm mua).
- FR-7.5 Hạng VIP suy ra từ tổng chi tiêu các đơn đã hoàn tất, không lưu cứng trên người dùng.

### FR-8 Giao diện mua hàng — Spec CG-06, CG-07

- FR-8.1 Trang chủ danh mục, danh sách sản phẩm có bộ lọc trên URL, trang chi tiết chọn biến thể.
- FR-8.2 Trang giỏ hàng, đăng nhập/đăng xuất, trang Checkout chọn địa chỉ và đặt hàng.
- FR-8.3 Chuyển sang Stripe, trang kết quả poll trạng thái đơn, trang đơn của tôi.
- FR-8.4 Hiển thị tiền theo `Intl.NumberFormat("vi-VN")` từ đơn vị nhỏ nhất.

## 9. Yêu cầu phi chức năng

| Mã | Yêu cầu | Cách đo |
| --- | --- | --- |
| NFR-1 | Toàn vẹn tồn kho: không bao giờ bán quá `on_hand` | Kiểm thử hai request đồng thời cho SKU cuối; `inventory.reserved` = số đã giữ |
| NFR-2 | Idempotency thanh toán | Gửi lặp cùng `external_event_id` → một `payment_events`, một lần chốt tồn |
| NFR-3 | Đơn vị tiền | Mọi trường `*_minor` là số nguyên; không dùng float/số thực trong code |
| NFR-4 | Hiệu năng | Trang danh sách và chi tiết phản hồi < 500 ms ở dữ liệu seed trên máy dev |
| NFR-5 | Bảo mật | JWT bắt buộc cho giỏ/địa chỉ/đơn/thanh toán; webhook xác minh chữ ký; không log token hay dữ liệu thẻ |
| NFR-6 | Khả năng quan sát | Log có `order_code`, `external_event_id`, `processing_status`; lỗi nghiệp vụ trả mã lỗi ổn định |
| NFR-7 | Kiểm thử | `pytest` cho backend; `tsc --noEmit`, `lint`, `build` cho frontend |
| NFR-8 | Khả dụng | Mobile-first 390 px, bàn phím dùng được cho mọi thao tác mua |
| NFR-9 | Múi giờ và thời gian | Mọi mốc thời gian lưu `timezone=True`; so sánh bằng giờ database |

## 10. Quy tắc nghiệp vụ cốt lõi

1. **Còn bán** = `inventory.on_hand − inventory.reserved`. Không có dòng tồn nghĩa là 0.
2. **Đơn vị tiền**: số nguyên theo đơn vị nhỏ nhất, tiền tệ `VND` cho dữ liệu demo; tổng tiền =
   tiền hàng − giảm giá + phí giao (ràng buộc `ck_orders_totals`).
3. **Giữ hàng**: chỉ `InventoryService` được đổi tồn; reserve/capture/release chạy trong giao dịch
   của bên gọi; luôn khóa SKU theo thứ tự ID.
4. **Chụp nội dung đơn**: đổi giá/tên/địa chỉ về sau không làm thay đổi đơn đã tạo.
5. **Hủy đơn**: chỉ từ `pending_payment`; nhả tồn; đơn đã trả tiền cần quy trình đối soát riêng.
6. **Sản phẩm đã bán** không xóa cứng, chỉ ẩn bán (`is_active = false`).
7. **Hết hạn giữ hàng** là tác vụ nền: `python -m app.commerce.inventory.expire --limit 100`.
8. **Khóa nhận diện yêu cầu lặp**: `checkout_key` do client sinh cho mỗi lần thử giỏ hàng;
   `checkout_fingerprint` phân biệt "gửi lại" với "dùng lại khóa cho nội dung khác".

## 11. Mặt API

| Nhóm | Endpoint | Trạng thái |
| --- | --- | --- |
| Danh mục | `GET /api/v1/categories` | Đã có |
| Sản phẩm | `GET /api/v1/products`, `GET /api/v1/products/{slug}` | Đã có |
| Tài khoản | `POST /api/v1/auth/sign-in`, `POST /api/v1/auth/sign-up`, `GET/PATCH /api/v1/auth/me`, `GET /api/v1/user/me` | Đã có (di sản, cần rà lại hợp đồng) |
| Giỏ hàng | `GET/POST/PATCH/DELETE /api/v1/cart*` | CG-01 |
| Địa chỉ | `GET/POST/PATCH/DELETE /api/v1/me/addresses` | CG-02 |
| Checkout | `POST /api/v1/checkout` | CG-03 |
| Đơn hàng | `GET /api/v1/orders`, `GET /api/v1/orders/{code}`, `POST /api/v1/orders/{code}/cancel` | CG-03 |
| Thanh toán | `POST /api/v1/orders/{code}/payments`, `POST /api/v1/payments/stripe/webhook` | CG-04 |
| Ưu đãi | `GET /api/v1/promotions`, `GET /api/v1/me/vip-tier`, `POST/PATCH /api/v1/admin/promotions` | CG-05 |

Mọi phản hồi thành công bọc trong `data`; lỗi trả `{success: false, message, errors}` với mã HTTP
`401` (thiếu/sai JWT), `403` (sai vai trò), `404`, `409` (xung đột nghiệp vụ), `422` (dữ liệu vào).

## 12. Nợ kỹ thuật và rủi ro đã biết

| # | Vấn đề | Ảnh hưởng | Hướng xử lý |
| --- | --- | --- | --- |
| 1 | `docker-compose.yml` ở gốc là cấu hình SmartPos: build context `./BE`, `./FE`, tên `smartpos-*`, biến `NEXT_PUBLIC_API_URL` trỏ `smartpos.vndtech.vn` | `docker compose up` ở gốc không build được repo này (Linux phân biệt hoa/thường) | Viết lại compose theo `be/`, `fe/`, hoặc bỏ hẳn và chỉ dùng compose database |
| 2 | `.github/workflows/main.yml` tên "SmartPOS CI/CD", deploy `/root/SmartPos-CSDLPQH`, chỉ chạy nhánh `production` | Không có CI nào kiểm tra repo này; có thể deploy nhầm | Thay bằng workflow chạy `pytest` + `next build` cho `main` |
| 3 | Module di sản: `invoice`, `invoice_service`, `auth_service`, `post`, `tag`, `orc_service`, `image_processor_service`, `gemini_service`, `app/api/v2` | Tăng bề mặt bảo trì, gây nhầm lẫn khi đọc code | Quyết định giữ (nếu cần OCR) hoặc tách/xóa ở một ticket riêng |
| 4 | `PROJECT_NAME = "AI Invoice API"`, Adminer mặc định DB `ai-invoice` | Sai nhận diện thương hiệu, dễ trỏ nhầm database | Đổi tên cấu hình khi chốt môi trường |
| 5 | `BACKEND_CORS_ORIGINS = ["*"]` với `allow_credentials=True` | Cấu hình CORS không hợp lệ với thông tin xác thực | Khai báo origin cụ thể theo môi trường |
| 6 | Hạn JWT 180 ngày, không có refresh/revoke | Rủi ro khi lộ token | Chốt lại thời hạn và cơ chế đăng xuất |
| 7 | Trạng thái đơn/thanh toán/giữ hàng là text tự do (không CHECK/enum) | Gõ sai trạng thái vẫn ghi được | Giữ bộ từ vựng trong một module hằng số, thêm CHECK khi chốt `MC01` |
| 8 | Chưa có admin UI | Mọi thao tác dữ liệu phải qua Adminer/SQL | Chấp nhận trong v1, ghi vào backlog v1.1 |
| 9 | Stripe chưa có trong dependencies và config | CG-04 phải thêm cấu hình và khóa test | Theo spec CG-04 |

## 13. Kế hoạch phát hành

| Mốc | Nội dung | Trạng thái |
| --- | --- | --- |
| HH01 | ERD và thiết kế schema | Xong |
| HH02 | Migration, seed, PostgreSQL + Adminer | Xong |
| — | API danh mục, sản phẩm, tồn kho có giữ hàng | Xong |
| CG-01, CG-02 | Giỏ hàng, sổ địa chỉ | Đã có spec |
| CG-03 | Checkout tạo đơn + giữ tồn | Đã có spec |
| CG-04 | Stripe + webhook | Đã có spec |
| CG-05 | Ưu đãi và VIP | Đã có spec |
| CG-06 | Storefront danh mục + giỏ | Đã có spec |
| CG-07 | Storefront đăng nhập + Checkout + Stripe | Đã có spec |
| v1.0 | Định nghĩa hoàn thành ở mục 14 | Chưa |

Thứ tự thi công đề xuất: CG-02 → CG-01 → CG-03 → (CG-04 ‖ CG-05 ‖ CG-06) → CG-07.
Chi tiết và tiêu chí nghiệm thu: [`docs/specs/README.md`](specs/README.md).

## 14. Định nghĩa hoàn thành v1.0

Một khách mới có thể, trên môi trường compose với Stripe test mode:

1. Mở trang chủ, lọc và mở trang chi tiết Trail X1, thấy đúng giá hai SKU M/L và tình trạng tồn.
2. Đăng ký, thêm SKU M vào giỏ, thấy giỏ giữ nguyên sau khi tải lại trang.
3. Thêm địa chỉ, đặt đơn, được chuyển sang Stripe và trả tiền bằng thẻ test.
4. Quay lại website thấy đơn ở trạng thái đã thanh toán; `inventory` của SKU M về `on_hand 0 / reserved 0`.
5. Nhấn đặt hàng hai lần liên tiếp không sinh đơn thứ hai; thanh toán lại không trừ tồn lần hai.
6. Bỏ dở một đơn khác: sau 15 phút, lệnh `python -m app.commerce.inventory.expire --limit 100`
   nhả tồn và SKU lại bán được.
7. Đơn có ưu đãi hiển thị đúng `discount_minor` và có dòng `order_discounts` tương ứng.

Kèm điều kiện kỹ thuật: `pytest` xanh, `npm run build` và `npx tsc --noEmit` xanh, không có lỗi
OpenAPI, và không có secret nào trong mã nguồn.

## 15. Quyết định cần chốt

| Chủ trì | Nội dung | Chặn |
| --- | --- | --- |
| Tuấn Khanh `TK01`, `TK06` | Trường hồ sơ, quy tắc tách tài khoản theo phương thức đăng nhập, cấu trúc địa chỉ Checkout | CG-02 |
| Minh Chiến `MC01`, `MC04`, `MC05` | Bộ trạng thái đơn, cấu trúc `checkout_key`, thời hạn giữ hàng | CG-03 |
| Minh Hoàng `MH01`–`MH03` | Tiền tệ Stripe test, cách đối chiếu phiên/sự kiện, xử lý thanh toán đến sau hạn giữ | CG-04 |
| Mạnh Huy `DH01`, `DH03`, `DH05` | Phạm vi sale, điều kiện combo, ngưỡng VIP, quy tắc chọn ưu đãi | CG-05 |

Giá trị mặc định đang dùng khi chưa chốt: trạng thái `pending_payment`/`paid`/`cancelled`, giữ hàng
15 phút, tiền tệ `VND`, chọn ưu đãi có mức giảm cao nhất.

## 16. Thuật ngữ

| Thuật ngữ | Nghĩa trong dự án |
| --- | --- |
| SKU / biến thể | `product_variants` — một đơn vị bán được, xác định bởi size/màu và có giá riêng |
| Mẫu xe | `products` loại `bicycle` kèm `bicycle_specs` dùng chung cho các SKU |
| `*_minor` | Số tiền nguyên theo đơn vị nhỏ nhất của tiền tệ (VND: đồng) |
| Điểm cơ bản (basis point) | Đơn vị phần trăm: 500 = 5% |
| Giữ hàng (hold/reservation) | Bản ghi `inventory_reservations` giữ số lượng cho một đơn trong thời hạn |
| Chốt tồn (capture) | Trừ cả `on_hand` và `reserved` sau khi thanh toán được xác minh |
| Nhả tồn (release/expire) | Giảm `reserved` khi hủy đơn hoặc hết hạn giữ |
| `checkout_key` | Khóa do client sinh để một lần đặt hàng chỉ tạo một đơn |
| `needs_review` | Trạng thái xử lý sự kiện thanh toán cần người đối soát |
| Spec | Tài liệu thi công một phiên trong `docs/specs/` |
