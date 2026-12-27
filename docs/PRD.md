# CycleGo — PRD tổng quan

| Mục | Giá trị |
| --- | --- |
| Sản phẩm | CycleGo — cửa hàng xe đạp và phụ kiện (web bán hàng + trang quản trị + chatbot tư vấn) |
| Loại | Đồ án môn Phân tích và thiết kế hệ thống, nhóm 8 thành viên |
| Phiên bản tài liệu | 2.0 |
| Trạng thái | Draft để nhóm review |
| Cập nhật | 15/12/2026 |
| Nguồn tiến độ | Google Sheet kế hoạch 90 việc / 8 tab thành viên (cập nhật 15/12/2026) |
| Nguồn hành vi hệ thống | Code nhánh `main`, commit `2af503f` |
| Bản thiết kế | Figma: https://www.figma.com/design/Ciq91eTuCyaTRGcrWZGBGS/CycleGo |
| Tài liệu liên quan | [`README.md`](../README.md), [`erd.mmd`](erd.mmd), [`coding-standards.md`](coding-standards.md), [`design-system.md`](design-system.md), [`key-rotation.md`](key-rotation.md), [`restore.md`](restore.md) |

Tài liệu này mô tả **cái gì**, **vì sao** và **ai làm**. Ba nguồn sự thật được phân vai rõ:

- **Tiến độ và phân công** → Google Sheet. Không chép trạng thái công việc vào tài liệu này.
- **Hành vi hệ thống** → code trên `main`. Khi PRD khác code, code đang chạy là chuẩn.
- **Thiết kế giao diện** → Figma. Khi docs khác Figma, chốt lại với người phụ trách thiết kế.

### Bộ tài liệu dự án

| Tài liệu | Nội dung | Đối tượng đọc |
| --- | --- | --- |
| `README.md` | Dựng môi trường, seed, API danh mục, cấu trúc package | Mọi người |
| `docs/PRD.md` | Tài liệu này — mục tiêu, phạm vi, phân công, yêu cầu, lịch, hoàn thành | Cả nhóm, giảng viên |
| `docs/coding-standards.md` | Chuẩn git, Python/FastAPI, Next.js, OAuth, email, admin, RAG, kiểm thử | Lập trình viên |
| `docs/design-system.md` | Token màu/chữ/khoảng cách, đặc tả component, trạng thái nút mua, quy tắc giá | Frontend, thiết kế |
| `docs/key-rotation.md` | Xoay `SECRET_KEY`, mật khẩu DB, MinIO, Stripe, OAuth, Mailtrap | Người vận hành, Đại Hiếu |
| `docs/restore.md` | Sao lưu và phục hồi PostgreSQL, MinIO, chỉ mục RAG, cấu hình | Người vận hành, Đại Hiếu |
| `docs/erd.mmd` | Nguồn Mermaid của ERD | Ai sửa schema |

---

## 1. Tóm tắt sản phẩm

CycleGo là website bán lẻ xe đạp và phụ kiện cho khách Việt Nam, kèm ba phần mở rộng để đủ một đồ án
phân tích thiết kế:

1. **Cửa hàng (khách):** xem danh mục, lọc theo loại và giá, chọn xe theo size/màu, thêm giỏ, chọn
   địa chỉ, đặt hàng, thanh toán Stripe test, xem lịch sử đơn, và **chatbot tư vấn** gợi ý xe/phụ
   kiện kèm đường dẫn sản phẩm.
2. **Quản trị (admin):** quản lý danh mục, sản phẩm, biến thể và tồn kho, đơn hàng, khách và hạng
   VIP; cấu hình ưu đãi sale/combo.
3. **Vận hành:** email xác nhận đơn qua Mailtrap, một URL demo công khai, gói mã nguồn + báo cáo
   phân tích thiết kế, buổi thuyết trình cuối kỳ.

Công nghệ: Next.js 16.5.1 (App Router) + FastAPI 0.141.1 + PostgreSQL 16, MinIO cho ảnh, Stripe test
cho thanh toán, Gemini cho tầng truy xuất tài liệu của chatbot.

## 2. Vấn đề và cơ hội

| Vấn đề | Hệ quả |
| --- | --- |
| Cửa hàng chưa có luồng mua hoàn chỉnh (chưa có giỏ, đơn, thanh toán) | Không bán được, không có dữ liệu để chứng minh đồ án |
| Tồn kho có thể bị bán quá nếu kiểm tra ở tầng ứng dụng | Hai khách cùng mua món cuối đều thành công → hủy đơn, sai cam kết |
| Giá, tên, size, màu sản phẩm thay đổi theo thời gian | Đơn cũ không đối soát được nếu không chụp dữ liệu lúc mua |
| Webhook thanh toán được gửi lặp và có thể đến đồng thời | Trừ tồn hai lần, hai thư xác nhận, sai lệch kế toán |
| Sale, combo, VIP cùng hợp lệ | Không có quy tắc chọn thì tổng tiền không giải thích được cho khách |
| Khách không biết chọn size xe nào | Cần tư vấn; chatbot phải trả lời **có căn cứ từ dữ liệu danh mục** |
| Demo phải chạy trên URL công khai trước hội đồng | Lỗi cấu hình môi trường = mất điểm dù code đúng |

Cơ hội: một hệ thống nhỏ nhưng **đúng về tồn kho, tiền, trạng thái đơn** và **giải thích được từng
con số**, kèm giao diện thống nhất và bằng chứng kiểm thử — đúng chuẩn một đồ án phân tích thiết kế.

## 3. Mục tiêu và không mục tiêu

### Mục tiêu v1.0 (hạn 11/01/2027)

1. Khách ẩn danh xem được danh mục, lọc/tìm, xem chi tiết và chọn biến thể đúng giá/đúng tồn.
2. Khách đăng nhập được bằng email/mật khẩu, Google và Facebook; phân quyền `customer`/`admin` chạy
   đúng ở cả API lẫn giao diện.
3. Giỏ hàng giữ qua nhiều phiên; cùng SKU cộng dồn, khác size/màu tách dòng.
4. Đặt hàng idempotent: một yêu cầu → một mã đơn; giữ tồn có thời hạn, thiếu hàng thì hoàn tác.
5. Thanh toán Stripe test chốt đơn đúng **một lần**; sự kiện lặp không trừ tồn lần hai.
6. Tổng tiền giải thích được: giá gốc, giảm giá (sale/combo/VIP), phí giao, tổng cuối.
7. Admin quản lý được danh mục, sản phẩm, biến thể/tồn, đơn và ưu đãi; chuyển trạng thái đơn theo
   vòng đời đã chốt.
8. Một thư xác nhận đơn được gửi qua Mailtrap sau khi thanh toán thành công; gửi lỗi không làm hỏng
   trạng thái đơn.
9. Chatbot trả lời câu hỏi chọn size, ngân sách, phụ kiện **dựa trên dữ liệu thật**, kèm link sản
   phẩm; thiếu dữ liệu thì hỏi thêm hoặc nói rõ.
10. Toàn bộ chạy được trên URL demo công khai; một thành viên khác đọc README là dựng lại được.

### Không mục tiêu

- COD/chuyển khoản, hoàn tiền, đổi trả, hóa đơn điện tử, vận đơn.
- Đa kho, đa chi nhánh, đa tiền tệ, đa ngôn ngữ (chỉ tiếng Việt, VND).
- Ứng dụng di động, PWA, offline, thông báo push.
- Đánh giá sản phẩm, wishlist, mã giảm giá nhập tay, gợi ý cá nhân hóa ngoài chatbot.
- Thanh toán thật (chỉ Stripe test), email thật (chỉ Mailtrap).
- Sửa các module di sản của dự án trước (`invoice`, `post`, `tag`, OCR) ngoài phạm vi cần thiết.

## 4. Người dùng và nhóm thực hiện

### 4.1 Persona

| Persona | Nhu cầu chính | Tình huống đại diện |
| --- | --- | --- |
| Khách mua xe (Minh, 28) | So sánh mẫu xe theo giá, cỡ bánh, số tốc độ; chọn đúng size khung | Lọc xe địa hình dưới 5 triệu, mở Trail X1, chọn size M, thêm giỏ |
| Khách mua phụ kiện (Lan, 34) | Mua nhanh món rẻ, không nhập lại địa chỉ | Mua mũ, dùng địa chỉ mặc định, thanh toán 3 bước |
| Khách VIP (Huy, 41) | Thấy giá theo hạng, mua lại SKU quen | Đăng nhập, thấy ưu đãi VIP, đặt đơn thứ ba trong tháng |
| Khách chưa rành size (Nga, 24) | Được tư vấn trước khi mua | Hỏi chatbot “cao 1m65 đi size nào”, nhận gợi ý + link sản phẩm |
| Chủ shop / admin | Biết đơn nào đã trả tiền, tồn nào đã trừ, cấu hình sale/combo | Duyệt đơn, ẩn sản phẩm đã ngừng bán, tạo đợt sale |
| Giảng viên / hội đồng | Thấy hệ thống chạy thật và tài liệu mạch lạc | Chấm demo trên URL công khai và báo cáo PTTK |

### 4.2 Phân công nhóm (theo tab Tổng quan của Sheet)

| Thành viên | MSSV | Module phụ trách | Mã việc | Số việc |
| --- | --- | --- | --- | --- |
| Hồ Hữu Huy | 23115053122219 | Database, API sản phẩm, kho, Checkout | `HH01`–`HH11` | 11 |
| Trần Đặng Tuấn Khanh | 23115053122223 | Đăng nhập, phân quyền, tài khoản (kể cả Google/Facebook) | `TK01`–`TK11` | 11 |
| Cao Thị Hân | 23115053122215 | Thiết kế UI, cửa hàng, kiểm thử giao diện | `HN01`–`HN12` | 12 |
| Trần Minh Chiến | 23115053122206 | Giỏ hàng, vòng đời đơn, API đơn cho admin | `MC01`–`MC11` | 11 |
| Võ Minh Hoàng | 23115053122218 | Stripe, webhook, email Mailtrap | `MH01`–`MH10` | 10 |
| Trần Đình Mạnh Huy | 23115053122222 | Khuyến mãi, combo, hạng VIP | `DH01`–`DH07` | 7 |
| Nguyễn Thị Vy Hậu | 23115053122311 | Admin, kiểm thử, báo cáo PTTK, nộp bài | `VH01`–`VH14` | 14 |
| Võ Nguyễn Đại Hiếu | 23115053122217 | Deploy, chatbot RAG, thuyết trình chính | `HI01`–`HI14` | 14 |

Tổng: **90 việc**. Mỗi người có một tab riêng với cột `Mã`, `Việc cần làm`, `Kết quả cần đạt`,
`Trạng thái`, `Hạn chót`, `Ưu tiên`, `Bắt đầu`, `Cần trước`, `Ghi chú / Link`.

### 4.3 Cách phối hợp

- **Một bảng tiến độ duy nhất** là Google Sheet. Trạng thái hợp lệ: `Chưa làm`, `Đang làm`,
  `Chờ duyệt`, `Bị chặn`, `Hoàn tất`. Chỉ chuyển `Hoàn tất` sau khi kiểm tra đầu ra.
- Bàn giao = dán link minh chứng vào cột J và chuyển `Chờ duyệt`; người nhận kiểm tra rồi đóng.
- Mọi việc `Bị chặn` phải ghi lý do + người cần hỗ trợ vào cột J.
- Thiết kế chốt ở Figma; frontend không tự đặt màu/cỡ chữ mới ngoài `design-system.md`.
- Mỗi người có một việc "Hỗ trợ demo" (`*11`): chuẩn bị dữ liệu để Đại Hiếu chạy kịch bản thuyết
  trình từ chatbot → sản phẩm → giỏ → Checkout → Stripe.

## 5. Phạm vi

| Nhóm chức năng | Trong v1 | Mã việc | Ngoài v1 |
| --- | --- | --- | --- |
| Danh mục, thương hiệu | ✔ đọc cho khách, CRUD cho admin | `HH03`, `VH02` | Ảnh thương hiệu tự tải lên |
| Sản phẩm, biến thể, thông số xe, ảnh | ✔ đọc + CRUD admin | `HH03`, `HH04`, `VH03` | Nhiều cỡ bánh trong một mẫu |
| Tìm kiếm/lọc/phân trang | ✔ tên, loại, khoảng giá | `HH03`, `HN04` | Sắp xếp tùy chọn, tìm theo SKU |
| Tài khoản | ✔ email/mật khẩu, Google, Facebook, hồ sơ | `TK01`–`TK07` | OTP, 2FA, xác thực email |
| Phân quyền | ✔ `customer` / `admin` ở API + UI | `TK03`, `TK09`, `VH01` | Vai trò nhân viên/kế toán |
| Sổ địa chỉ | ✔ CRUD + mặc định | `TK06`, `TK08`, `HH07` | Địa chỉ theo tỉnh/thành, API vận chuyển |
| Giỏ hàng | ✔ một giỏ hoạt động/người dùng | `MC02`, `MC03`, `MC09` | Giỏ khách vãng lai, gộp giỏ khi đăng nhập |
| Đặt hàng | ✔ idempotent, giữ tồn, phí giao | `MC04`, `MC05`, `HH07`, `HH08` | Đặt hộ, đơn định kỳ |
| Tồn kho | ✔ giữ 35 phút, chốt, nhả, hết hạn | `HH05`, `HH06`, `VH04` | Đa kho, kiểm kê, chuyển kho |
| Thanh toán | ✔ Stripe test | `MH01`–`MH05` | COD, VNPay, hoàn tiền, trả một phần |
| Email | ✔ xác nhận đơn qua Mailtrap | `MH06`–`MH08` | Thư marketing, thư nhắc giỏ bỏ quên |
| Ưu đãi | ✔ sale, combo, VIP tự động | `DH01`–`DH05`, `VH10` | Mã giảm giá, freeship, tích điểm |
| Đơn hàng | ✔ lịch sử/chi tiết, chuyển trạng thái admin | `MC06`, `MC08`, `VH05` | Vận đơn, đổi trả |
| Quản trị | ✔ sản phẩm, kho, đơn, khách, ưu đãi | `VH01`–`VH05` | Phân tích doanh thu, phân quyền chi tiết |
| Chatbot tư vấn | ✔ RAG trên dữ liệu danh mục | `HI04`–`HI07` | Hội thoại nhiều lượt có bộ nhớ dài, giọng nói |
| Triển khai | ✔ URL demo, README dựng lại được | `HI01`–`HI03`, `HI08`, `HI09` | CI/CD nhiều môi trường, giám sát |
| Báo cáo & thuyết trình | ✔ báo cáo PTTK, gói nộp, demo | `VH06`, `VH12`–`VH14`, `HI11`–`HI14` | Bài báo khoa học |

## 6. Kiến trúc và công nghệ

```
Trình duyệt ──► Next.js 16.5.1 (fe/, App Router, React 19.3.1, Tailwind 4.3.3)
   │                    │ /api/v1/*  (same-origin ở production qua nginx)
   │                    ▼
   │             nginx (nginx/nginx.conf) ──► FastAPI 0.141.1 (be/app, /api/v1)
   │                    │                        │
   │                    └──► frontend upstream   ├─► PostgreSQL 16 (SQLModel + Alembic)
   │                                             ├─► MinIO (ảnh)
   │                                             ├─► Stripe test (Checkout + webhook)
   │                                             ├─► Mailtrap (SMTP thử)
   │                                             ├─► Gemini (RAG: truy xuất tài liệu danh mục)
   │                                             └─► Google / Facebook OAuth
```

| Lớp | Lựa chọn | Ghi chú |
| --- | --- | --- |
| Frontend | Next.js 16.5.1 App Router, Tailwind 4.3.3 | `fe/AGENTS.md` yêu cầu đọc `fe/node_modules/next/dist/docs/` trước khi code; `cacheComponents` và `partialPrefetching` đang bật |
| Backend | FastAPI + dependency-injector + loguru + pytest | Router đăng ký ở `be/app/api/v1/routes.py`, factory ở `be/app/core/container.py` |
| Dữ liệu | PostgreSQL 16, mỗi model một package, Alembic | Chuỗi migration: `87b9dc189af6` → `73933256bf0f` → `f4a2c6e81b30_cyclego_shop_schema.py` |
| Phản hồi | `ResponseFormatMiddleware` bọc `{success, message, data, errors}` | `be/app/core/middleware.py` |
| Xác thực | JWT Bearer HS256, `get_current_user`; OAuth2 cho Google/Facebook | Hạn token 180 ngày theo `ACCESS_TOKEN_EXPIRE_MINUTES` |
| Thanh toán | Stripe Checkout Session + webhook xác minh chữ ký | Cần thêm `stripe` vào `be/requirements.txt` |
| Email | Mailtrap SMTP sandbox | Chỉ dùng để chứng minh luồng, không gửi thật |
| Chatbot | Gemini + chỉ mục tài liệu (`be/app/rag/`) | Đã có trên nhánh `feat/CycleGo_01_Implement_Chatbot_Rag`, chưa merge `main` |
| Hạ tầng dev | `be/database/docker-compose.yml`: postgres + adminer (9118) + MinIO | `docker-compose.yml` ở gốc là cấu hình cũ, xem mục 12 |

## 7. Mô hình dữ liệu

**20 bảng của shop:** 19 bảng nghiệp vụ đăng ký qua `be/app/model/shop.py` và bảng `users` ở
`be/app/model/user.py`. ERD đầy đủ: [`erd.mmd`](erd.mmd).

| Nhóm | Bảng | Quy tắc đáng nhớ |
| --- | --- | --- |
| Tài khoản | `users`, `user_addresses` | `local` cần email + `password_hash`; Google/Facebook cần `provider_subject`, cấm mật khẩu; email chuẩn hóa duy nhất trong nhóm `local`; `(auth_provider, provider_subject)` duy nhất; tối đa một địa chỉ mặc định/người dùng |
| Danh mục | `categories`, `brands` | Slug duy nhất; xóa danh mục còn sản phẩm phải bị chặn kèm lý do |
| Sản phẩm | `products`, `product_variants`, `product_images`, `bicycle_specs` | SKU duy nhất; duy nhất `(product, size, color)` đã chuẩn hóa; `bicycle_specs` chỉ trỏ sản phẩm `bicycle` |
| Giỏ | `carts`, `cart_items` | Một giỏ `active`/người dùng; duy nhất `(cart_id, variant_id)`; `quantity > 0` |
| Đơn | `orders`, `order_items`, `order_discounts` | `order_code` duy nhất; duy nhất `(user_id, checkout_key)`; dòng đơn chụp SKU/tên/size/màu/giá |
| Kho | `inventory`, `inventory_reservations` | `0 ≤ reserved ≤ on_hand`; duy nhất `(order_id, variant_id)`; còn bán = `on_hand − reserved` |
| Thanh toán | `payments`, `payment_events` | Duy nhất `(method, external_session_id)`, `(method, external_transaction_id)`, `(method, external_event_id)`; tối đa một payment `succeeded`/đơn |
| Ưu đãi | `promotions`, `promotion_products`, `vip_tiers` | `vip` buộc có `vip_tier_id`; `percent` 1–10000 điểm cơ bản; `ends_at > starts_at` |

**Bảng bổ sung trên nhánh RAG (chưa merge):** `rag_documents` cùng migration
`bef417db3210_rag_documents.py`, phục vụ `HI04`–`HI06`. Khi merge phải nêu rõ thứ tự chạy migration.

## 8. Yêu cầu chức năng

Cột **Code** = trạng thái theo mã nguồn `main` (`Đã có` / `Chưa có`). Cột **Sheet** = trạng thái
trong Google Sheet ngày 15/12/2026. Chênh lệch giữa hai cột là việc cần đồng bộ, xem mục 12.

### FR-1 Tài khoản và phiên đăng nhập · `TK01`–`TK03`, `TK06`, `TK07`

| Mã | Yêu cầu | Code | Sheet |
| --- | --- | --- | --- |
| TK01 | Có dữ liệu mẫu `customer` và `admin`; danh sách API công khai / cần đăng nhập / chỉ admin | Đã có một phần (bảng `users`, cột `role`) | Chờ duyệt |
| TK02 | Đăng ký email mới thành công; từ chối email trùng; sai mật khẩu báo lỗi | Đã có (legacy, `sign-up` multipart) | Chưa làm |
| TK03 | Đăng xuất kết thúc phiên; khách chưa đăng nhập bị yêu cầu đăng nhập; user thường bị chặn ở API admin | Chưa có (`get_current_super_user` đang luôn lỗi) | Chưa làm |
| TK04 | Đăng nhập Google trên bản deploy: callback về đúng trang, tạo phiên hợp lệ, giữ hồ sơ khi đăng nhập lại | Chưa có | Hoàn tất (theo sheet) |
| TK05 | Đăng nhập Facebook: tài khoản thử vào được; hủy cấp quyền quay về trang đăng nhập và thử lại được | Chưa có | Chưa làm |
| TK06 | API hồ sơ và địa chỉ: Checkout đọc được tên, điện thoại, địa chỉ của người đang đăng nhập; user khác bị từ chối | Chưa có (chỉ có `/auth/me`, `/user/me`) | Chưa làm |
| TK07 | Trang hồ sơ cá nhân: sửa tên, số điện thoại, tải lại vẫn đúng | Chưa có | Chưa làm |

### FR-2 Danh mục và sản phẩm (khách) · `HH03`, `HH04`, `HN04`, `HN05`

| Mã | Yêu cầu | Code | Sheet |
| --- | --- | --- | --- |
| HH03 | `GET /api/v1/products` phân trang, lọc theo loại và khoảng giá; từ khóa lạ trả danh sách rỗng | Đã có | Hoàn tất |
| HH04 | Chi tiết theo biến thể: đổi size/màu trả đúng SKU, ảnh, đơn giá, số lượng còn bán | Đã có | Hoàn tất |
| HN04 | Bàn giao mẫu bộ lọc, phân trang và trạng thái rỗng cho HH03. Kiểm thử tìm tên, loại, giá, đổi trang, quay lại và xóa lọc trên mobile/desktop. | [Ảnh đối chiếu và biên bản kiểm lại](evidence/hn01-hn04/README.md#hn04) | Theo Sheet |
| HN05 | Trang chi tiết: ảnh, giá, size, màu; đổi biến thể cập nhật giá và tồn; biến thể hết hàng không thêm được vào giỏ | Chưa có | Chưa làm |

### FR-3 Giỏ hàng · `MC02`, `MC03`, `MC09`, `HN06`

| Mã | Yêu cầu | Code | Sheet |
| --- | --- | --- | --- |
| MC02 | API thêm/sửa giỏ: cùng SKU cộng dồn, khác size thành hai dòng; đổi/xóa cập nhật tạm tính | Chưa có (chỉ có model) | Chưa làm |
| MC03 | Trang giỏ: ảnh, biến thể, số lượng, tạm tính; giỏ trống có nút quay lại cửa hàng | Chưa có | Chưa làm |
| HN06 | Nút thêm vào giỏ nối API: chọn một xe size M + một phụ kiện → giỏ có đúng hai dòng | Chưa có | Chưa làm |
| MC09 | Thanh toán lỗi: khách quay lại vẫn thấy giỏ để thử lại; đơn đã trả tiền chỉ xóa đúng các món đã mua | Chưa có | Chưa làm |

### FR-4 Đặt hàng và Checkout · `MC04`, `MC05`, `HH07`, `HH08`

| Mã | Yêu cầu | Code | Sheet |
| --- | --- | --- | --- |
| MC01 | Vòng đời đơn đã chốt: đặt hàng, thanh toán, giao hàng, hủy — dùng chung một bộ mã trạng thái | Tài liệu cần bổ sung vào `docs/` (sheet ghi Hoàn tất) | Hoàn tất |
| MC04 | Lưu đơn và chi tiết tại lúc mua: địa chỉ, giá, mức giảm, phí giao; đổi giá sau đó không ảnh hưởng đơn cũ | Chưa có (model đã đủ trường) | Chưa làm |
| MC05 | API tạo đơn: yêu cầu hợp lệ trả một mã đơn chờ thanh toán; gửi lại cùng yêu cầu giữ nguyên mã đơn | Chưa có | Chưa làm |
| HH07 | Trang xác nhận đơn: đọc đúng món trong giỏ, nhập/chọn địa chỉ, hiển thị **phí giao trước khi xác nhận** | Chưa có | Chưa làm |
| HH08 | Máy chủ kiểm tra lại tồn và giá, khách xác nhận một lần, nhận một mã đơn và mở đúng phiên Stripe test | Chưa có | Chưa làm |

### FR-5 Tồn kho · `HH05`, `HH06`

| Mã | Yêu cầu | Code | Sheet |
| --- | --- | --- | --- |
| HH05 | Hai khách cùng mua món cuối chỉ một người giữ được; giỏ vượt tồn nhận lý do rõ ràng | **Đã có** `InventoryService.reserve` (khóa SKU theo thứ tự, trả `InsufficientStock` kèm `variant_id/requested/available`) — chưa nối vào API | Chưa làm |
| HH06 | Thanh toán thành công trừ đúng một lần; hủy hoặc hết hạn giữ thì trả lại số lượng | **Đã có** `capture`/`release`/`expire_next` + CLI `python -m app.expire_inventory --limit 100` | Chưa làm |

### FR-6 Thanh toán Stripe · `MH01`–`MH05`

| Mã | Yêu cầu | Code | Sheet |
| --- | --- | --- | --- |
| MH01 | Chốt dữ liệu thanh toán: mã đơn, tiền tệ, số tiền do máy chủ tính, bộ trạng thái | Chưa có tài liệu chốt | Chờ duyệt |
| MH02 | Tạo phiên Stripe test từ đơn chờ thanh toán với đúng mã đơn và số tiền đã lưu; đơn đã trả tiền bị chặn | Chưa có | Chưa làm |
| MH03 | Webhook đã xác minh đối chiếu đúng mã đơn và số tiền trước khi cập nhật trạng thái | Chưa có | Chưa làm |
| MH04 | Giao dịch lỗi cho phép thử lại; gửi lặp sự kiện thành công không tạo thêm thanh toán và không trừ tồn lần hai | Chưa có | Chưa làm |
| MH05 | Chạy thử từ Checkout trên bản deploy; đối chiếu mã đơn và tổng tiền trên Stripe với lịch sử đơn | Chưa có | Chưa làm |

### FR-7 Ưu đãi và hạng VIP · `DH01`–`DH05`

| Mã | Yêu cầu | Code | Sheet |
| --- | --- | --- | --- |
| DH01 | Bảng ví dụ khi sale, combo, VIP cùng hợp lệ; đề xuất chọn **một** ưu đãi giảm nhiều nhất | Chưa có | Chưa làm |
| DH02 | Giảm giá theo đợt: cấu hình sản phẩm, mức giảm, thời gian hiệu lực; đơn ngoài đợt dùng giá gốc | Chưa có | Chưa làm |
| DH03 | Combo xe + mũ: đủ cả hai thì giảm, bỏ mũ mất ưu đãi; API trả lý do và số tiền giảm | Chưa có | Chưa làm |
| DH04 | Hạng VIP theo tổng chi tiêu; **chỉ đơn đã hoàn tất** được cộng vào tổng | Chưa có | Chưa làm |
| DH05 | API trả kết quả tính giá cho Checkout: tên ưu đãi + mức giảm, so sánh sale/combo/VIP theo quy tắc đã chốt | Chưa có | Chưa làm |

### FR-8 Đơn hàng (khách + admin) · `MC06`, `MC08`

| Mã | Yêu cầu | Code | Sheet |
| --- | --- | --- | --- |
| MC06 | Khách chỉ xem đơn của mình: mã, các món, tổng tiền, trạng thái thanh toán | Chưa có | Chưa làm |
| MC08 | API admin chuyển đơn đã trả tiền → xử lý → đang giao → hoàn tất; bước chuyển sai bị từ chối | Chưa có | Chưa làm |

### FR-9 Quản trị · `VH01`–`VH05`, `VH10`, `DH02`

| Mã | Yêu cầu | Code | Sheet |
| --- | --- | --- | --- |
| VH01 | Trang quản trị + phân quyền: admin thấy menu sản phẩm, kho, đơn, ưu đãi; tài khoản thường bị chặn ở UI và API | Chưa có | Chưa làm |
| VH02 | Quản lý danh mục: thêm/xem/sửa/xóa danh mục trống; danh mục còn sản phẩm hiển thị lý do khi xóa | Chưa có | Chưa làm |
| VH03 | CRUD xe và phụ kiện; sản phẩm đã có trong đơn được **ẩn bán** nhưng vẫn tra được trên đơn cũ | Chưa có | Chưa làm |
| VH04 | Quản lý biến thể và tồn: thêm size/màu, sửa tồn theo SKU, chặn số âm; cửa hàng phản ánh ngay | Chưa có | Chưa làm |
| VH05 | Quản lý đơn và tra khách: tìm đơn, cập nhật trạng thái giao, tra hạng VIP | Chưa có | Chưa làm |
| VH10 | Nối giao diện ưu đãi và chạy thử: cấu hình sale/combo, đối chiếu giá VIP, sale hết hạn, thư xác nhận | Chưa có | Chưa làm |

### FR-10 Email xác nhận · `MH06`–`MH08`

| Mã | Yêu cầu | Code | Sheet |
| --- | --- | --- | --- |
| MH06 | Mẫu thư xác nhận: người nhận, mã đơn, danh sách món, phí giao, mức giảm, số tiền đã thanh toán | Chưa có | Chưa làm |
| MH07 | Mailtrap nhận **đúng một** thư cho đơn thành công; đơn thất bại không phát sinh thư | Chưa có | Chưa làm |
| MH08 | Gửi thư lỗi: đơn vẫn `đã thanh toán`, gửi lại được thư đúng mã đơn | Chưa có | Chưa làm |

### FR-11 Chatbot tư vấn (RAG) · `HI04`–`HI07`

| Mã | Yêu cầu | Code | Sheet |
| --- | --- | --- | --- |
| HI04 | Tập dữ liệu tư vấn: xe, giá, size, phụ kiện tương thích, FAQ; mỗi mục có nguồn đối chiếu | Có một phần trên nhánh RAG | Chưa làm |
| HI05 | Lập chỉ mục và truy xuất: câu hỏi về size, ngân sách, phụ kiện trả đúng tài liệu liên quan | Có trên nhánh `feat/CycleGo_01_Implement_Chatbot_Rag` (`be/app/rag/`, bảng `rag_documents`) | Chưa làm |
| HI06 | API tư vấn + giao diện chat: gợi ý kèm đường dẫn sản phẩm; thiếu dữ liệu thì hỏi thêm hoặc nói rõ | Trang `fe/app/RAG/` có trên nhánh RAG | Chưa làm |
| HI07 | Bộ câu hỏi demo: chọn size, xe dưới 8 triệu, phụ kiện, trường hợp thiếu dữ liệu — lưu câu trả lời và so với nguồn | Chưa có | Chưa làm |

### FR-12 Triển khai, tài liệu và demo · `HI01`–`HI03`, `HI08`, `HI09`, `VH01`–`VH14`

| Mã | Yêu cầu | Code | Sheet |
| --- | --- | --- | --- |
| HI01 | Môi trường dùng chung: Next.js gọi được FastAPI, FastAPI nối PostgreSQL, nhóm biết khai báo biến môi trường | Đã có (compose dev + `be/.env`) | Hoàn tất |
| HI02 | URL frontend + API hoạt động, chạy được migration và seed; gửi URL callback cho Khanh và Hoàng | Chưa có | Chưa làm |
| HI03 | Kiểm tra tích hợp trên URL thật: đăng nhập trả đúng giao diện, Stripe gọi được webhook, đặt được đơn thử | Chưa có | Chưa làm |
| HI08 | README đủ để thành viên khác dựng lại app, nạp lại dữ liệu thử, mở link demo; có file mẫu cấu hình | Đã có một phần (`README.md`, `be/.env.example`) | Chưa làm |
| HI09 | Gói mã nguồn nộp bài: có mã phiên bản, hướng dẫn, migration, seed; chạy thử từ thư mục mới | Chưa có | Chưa làm |

## 9. Yêu cầu phi chức năng

| Mã | Yêu cầu | Cách đo | Phụ trách |
| --- | --- | --- | --- |
| NFR-1 | Không bán quá `on_hand` | Hai request đồng thời cho SKU cuối → một thành công; `inventory.reserved` = số đã giữ | Hữu Huy `HH05` |
| NFR-2 | Idempotency thanh toán và email | Gửi lặp `external_event_id` → một `payment_events`, một lần chốt tồn, một thư | Hoàng `MH04`, `MH07` |
| NFR-3 | Đơn vị tiền | Mọi `*_minor` là số nguyên; không float; phần trăm theo điểm cơ bản | Hữu Huy, Mạnh Huy |
| NFR-4 | Hiệu năng | Danh sách/chi tiết < 500 ms trên dữ liệu seed ở máy dev | Hữu Huy `HH03` |
| NFR-5 | Bảo mật | JWT cho giỏ/địa chỉ/đơn/thanh toán; admin phải kiểm tra vai trò ở API; webhook xác minh chữ ký; không log token/mật khẩu | Khanh `TK03`, Hoàng `MH03` |
| NFR-6 | Quan sát | Log có `order_code`, `external_event_id`, `processing_status`; mã lỗi nghiệp vụ ổn định | Hoàng, Hữu Huy |
| NFR-7 | Kiểm thử | `pytest` cho backend; `tsc --noEmit`, `lint`, `build` cho frontend; bộ ca kiểm thử chung cho QA | Vy Hậu `VH07`, Hân `HN12` |
| NFR-8 | Khả dụng | Chiều rộng 390 px và 1366 px: đọc được giá, đổi size, thêm giỏ, thấy nút đặt hàng | Hân `HN08` |
| NFR-9 | Thời gian | Cột `timezone=True`, so sánh bằng giờ database | Hữu Huy |
| NFR-10 | Dựng lại được | Từ README, máy mới chạy được app + seed + mở link demo | Đại Hiếu `HI08` |

## 10. Quy tắc nghiệp vụ cốt lõi

1. **Còn bán** = `inventory.on_hand − inventory.reserved`; không có dòng tồn nghĩa là 0.
2. **Giữ hàng** 35 phút khi tạo đơn. Khi mở thành công phiên Stripe đầu tiên, nếu cần, gia hạn một lần đến lúc phiên hết hạn cộng 4 phút. Bấm lại không gia hạn. Quá hạn thì nhả, SKU bán lại được (`HH05`, `HH06`).
3. **Chỉ `InventoryService` đổi tồn**; reserve/capture/release chạy trong giao dịch của bên gọi.
4. **Đơn chụp dữ liệu tại lúc mua**: đổi giá/tên/địa chỉ sau đó không làm đổi đơn cũ (`MC04`).
5. **Một yêu cầu một mã đơn** (`MC05`): gửi lại cùng `checkout_key` + cùng nội dung trả lại đơn cũ;
   cùng khóa khác nội dung bị từ chối.
6. **Thanh toán thành công trừ tồn đúng một lần**; sự kiện lặp không trừ thêm (`MH04`).
7. **Giỏ chỉ mất phần đã mua**: thanh toán lỗi, khách quay lại vẫn thấy giỏ để thử lại (`MC09`).
8. **Vòng đời đơn** (`MC01`, `MC08`): chỉ chuyển bước hợp lệ, bước sai bị từ chối; thứ tự
   `chờ thanh toán → đã trả tiền → đang xử lý → đang giao → hoàn tất`, và `hủy` từ trạng thái chưa giao.
9. **Sản phẩm đã bán không xóa cứng**, chỉ ẩn bán và vẫn tra được trên đơn cũ (`VH03`).
10. **Danh mục còn sản phẩm thì không xóa**, phải hiện lý do (`VH02`).
11. **Ưu đãi**: sale theo đợt (ngoài đợt dùng giá gốc), combo cần đủ bộ (bỏ món mất ưu đãi), VIP theo
    hạng; khi nhiều ưu đãi cùng hợp lệ, mặc định chọn **một** ưu đãi giảm nhiều nhất (`DH01`–`DH03`).
12. **Hạng VIP** tính từ tổng chi tiêu của **đơn đã hoàn tất**, không lưu cứng trên người dùng (`DH04`).
13. **Email**: chỉ gửi một thư cho mỗi đơn thành công; lỗi gửi không đổi trạng thái đơn (`MH07`, `MH08`).
14. **Chatbot**: chỉ trả lời dựa trên tài liệu đã lập chỉ mục; thiếu dữ liệu phải hỏi thêm hoặc nói rõ,
    không bịa giá hay size (`HI05`, `HI06`).

## 11. Mặt API

| Nhóm | Endpoint | Trạng thái | Mã việc |
| --- | --- | --- | --- |
| Công khai | `GET /api/v1/categories` | Đã có | `HH03` |
| Công khai | `GET /api/v1/products`, `GET /api/v1/products/{slug}` | Đã có | `HH03`, `HH04` |
| Auth | `POST /api/v1/auth/sign-up`, `POST /api/v1/auth/sign-in`, `GET/PATCH /api/v1/auth/me` | Đã có (di sản, cần rà hợp đồng) | `TK02` |
| Auth | `GET /api/v1/auth/google/*`, `GET /api/v1/auth/facebook/*` (callback) | Cần thêm | `TK04`, `TK05` |
| Hồ sơ | `GET /api/v1/user/me`, `PATCH /api/v1/user/{id}` | Đã có (thiếu kiểm tra quyền) | `TK06`, `TK07` |
| Địa chỉ | `GET/POST/PATCH/DELETE /api/v1/me/addresses` | Cần thêm | `TK06`, `TK08` |
| Giỏ | `GET/POST/PATCH/DELETE /api/v1/cart*` | Cần thêm | `MC02` |
| Checkout | `POST /api/v1/checkout` | Cần thêm | `HH08`, `MC05` |
| Đơn | `GET /api/v1/orders`, `GET /api/v1/orders/{code}` | Cần thêm | `MC06` |
| Đơn (admin) | `PATCH /api/v1/admin/orders/{code}/status` | Cần thêm | `MC08` |
| Thanh toán | `POST /api/v1/orders/{code}/payments` | Cần thêm | `MH02` |
| Webhook | `POST /api/v1/payments/stripe/webhook` | Cần thêm | `MH03` |
| Ưu đãi | `GET /api/v1/promotions`, `GET /api/v1/me/vip-tier` | Cần thêm | `DH02`, `DH04`, `DH05` |
| Ưu đãi (admin) | `POST/PATCH /api/v1/admin/promotions` | Cần thêm | `DH02`, `VH10` |
| Admin | CRUD `categories`, `products`, `variants`, `inventory` | Cần thêm | `VH02`–`VH04` |
| Chatbot | `POST /api/v1/rag/ask` (+ nạp tài liệu) | Có trên nhánh RAG | `HI05`, `HI06` |

Quy ước phản hồi: thành công bọc trong `data`; lỗi trả `{success: false, message, errors}` với
`401` (thiếu/sai JWT), `403` (không phải admin), `404` (không có hoặc của người khác), `409` (xung
đột nghiệp vụ), `422` (dữ liệu vào), `502` (dịch vụ ngoài).

## 12. Nợ kỹ thuật và điểm cần đồng bộ

### 12.1 Code và Sheet lệch nhau

| Điểm | Sheet | Code `main` | Việc cần làm |
| --- | --- | --- | --- |
| `HH05`/`HH06` tồn kho | Chưa làm | `InventoryService` đã có reserve/capture/release/expire + CLI | Cập nhật sheet hoặc tách phần còn thiếu (nối API) thành việc mới |
| `TK04` Google login | Hoàn tất | Chưa có endpoint OAuth nào | Kiểm tra lại bằng chứng ở cột J; nếu đúng là chưa có thì mở lại việc |
| `TK01` vai trò | Chờ duyệt | `get_current_super_user` luôn ném lỗi; chưa có bảng API công khai/admin | Chốt tài liệu endpoint (đã có link "Tài liệu endpoint" ở cột J) |
| `MC01` vòng đời đơn | Hoàn tất | Chưa có tài liệu trạng thái trong `docs/` | Đưa bảng trạng thái vào `docs/` để cả nhóm dùng chung mã |

### 12.2 Nợ hạ tầng và mã nguồn

| # | Vấn đề | Ảnh hưởng | Hướng xử lý |
| --- | --- | --- | --- |
| 1 | `docker-compose.yml` gốc là cấu hình SmartPos (`./BE`, `./FE`, `smartpos-*`) | `docker compose up` ở gốc không build được trên Linux | Viết lại theo `be/`, `fe/` hoặc bỏ, chỉ dùng compose database |
| 2 | `.github/workflows/main.yml` tên SmartPOS, deploy `/root/SmartPos-CSDLPQH`, chỉ chạy `production` | Không có CI kiểm tra repo này | Thay bằng workflow `pytest` + `next build` |
| 3 | Module di sản: `invoice`, `post`, `tag`, `orc_service`, `image_processor_service`, `app/api/v2` | Rối khi đọc code, dễ sửa nhầm | Giữ tạm; chỉ xóa khi rảnh và có người review |
| 4 | `PROJECT_NAME = "AI Invoice API"`, Adminer mặc định DB `ai-invoice` | Sai nhận diện, dễ trỏ nhầm DB | Đổi khi chốt môi trường demo |
| 5 | `BACKEND_CORS_ORIGINS = ["*"]` + `allow_credentials=True` | Cấu hình CORS không hợp lệ | Khai báo origin cụ thể cho bản deploy |
| 6 | JWT sống 180 ngày, không refresh/revoke | Token lộ là rủi ro dài hạn | Chốt lại thời hạn trước demo |
| 7 | Trạng thái đơn/thanh toán/giữ hàng là text tự do | Gõ sai vẫn ghi được | Gom hằng số vào một module; thêm CHECK khi chốt `MC01` |
| 8 | Nhánh RAG chưa merge, kéo theo model di sản và ảnh đã xử lý | Merge sẽ xung đột, rác repo | Merge có chọn lọc: chỉ `be/app/rag/`, migration, router, test, `fe/app/RAG/` |
| 9 | `sign-up` là multipart kèm `logo_file` (di sản) | Form đăng ký JSON sẽ hỏng | Chốt hợp đồng JSON cho `TK02`, giữ multipart nếu thật sự cần tệp |

## 13. Lịch triển khai và phụ thuộc

Mốc theo Sheet: bắt đầu 14/12/2026, chốt gói nộp 01/01/2027, tổng duyệt 09–10/01/2027, **thuyết
trình 11/01/2027**. Các việc "Hỗ trợ demo" (`*11`) mở từ 04/01/2027.

| Giai đoạn | Thời gian | Việc chính |
| --- | --- | --- |
| Nền tảng | 14–16/12 | `HH01` ERD ✔, `HH02` migration + seed ✔, `HH03` API danh mục ✔, `HI01` môi trường ✔, `TK01` vai trò (chờ duyệt), `MC01` vòng đời đơn ✔, `HN01` theme/chữ (đang làm), `DH01` quy tắc ưu đãi |
| API lõi + thiết kế | 17–20/12 | `HH04` chi tiết biến thể ✔, `MC02` API giỏ, `TK02` đăng ký/đăng nhập, `HI02` bản deploy đầu, `HN02`–`HN03` màn hình + trang chủ, `MH01` chốt dữ liệu thanh toán |
| Luồng mua chạy được | 21–24/12 | `HH05` giữ hàng, `MC03`–`MC05` giỏ + lưu đơn + API tạo đơn, `HH07` trang xác nhận, `MH02`–`MH03` phiên Stripe + webhook, `TK03`–`TK06` phân quyền + hồ sơ, `DH02` sale theo đợt, `VH01`–`VH03` khung admin, `HN04`–`HN06` danh mục/chi tiết/giỏ |
| Đóng vòng thanh toán | 25–29/12 | `HH06` chốt/nhả tồn, `HH08` mở Stripe từ Checkout, `HH09` áp ưu đãi vào tổng tiền, `MC07` nối thanh toán–đơn–kho, `MC08` API đơn admin, `MH04`–`MH08` lỗi/lặp + email, `DH03`–`DH05` combo/VIP/API giá, `VH04`–`VH05`, `VH07`–`VH11` kiểm thử, `HN07`–`HN12`, `HI03` tích hợp URL thật |
| Báo cáo và gói nộp | 30/12–01/01 | `VH06`, `VH12` ghép tài liệu 8 người, `VH13` chốt báo cáo PTTK, `VH14` nộp bài, `HI08`–`HI09` README + đóng gói mã nguồn |
| Demo và thuyết trình | 02–11/01/2027 | `HI10`–`HI14`, các việc hỗ trợ demo `HH11`, `TK11`, `HN11`, `MC11`, `MH10`, `DH07` |

**Đường găng (không được trễ):**
`HH04` → `HH05` → `HH07` → `HH08` → `MH03` → `MC07` → `VH08` → `VH14`, song song với
`HN02` → `HN05` → `HN06` và `MC04` → `MC05`.

Quy tắc điều phối khi trễ: việc trên đường găng được ưu tiên người và thời gian; việc không nằm trên
đường găng có thể lùi, nhưng không được lùi qua mốc 29/12 vì `VH12` cần tài liệu của cả 8 người.

## 14. Định nghĩa hoàn thành

### 14.1 Hoàn thành sản phẩm (demo 11/01/2027)

Một người chưa từng dùng, trên URL demo công khai, làm được:

1. Mở trang chủ, lọc xe, mở Trail X1, đổi size M/L và thấy đúng giá cùng tình trạng tồn; SKU hết
   hàng không thêm được vào giỏ.
2. Hỏi chatbot "xe dưới 8 triệu" → nhận gợi ý có link sản phẩm mở đúng trang chi tiết.
3. Đăng ký bằng email, hoặc đăng nhập Google/Facebook, thêm một xe và một mũ vào giỏ.
4. Vào Checkout, thấy phí giao và tổng tiền có giải thích giảm giá, đặt hàng, thanh toán thẻ test.
5. Quay lại thấy đơn `đã thanh toán`, nhận đúng **một** thư xác nhận trong Mailtrap, và tồn kho giảm
   đúng số lượng.
6. Bấm đặt hàng hai lần không sinh đơn thứ hai; thanh toán lại không trừ tồn lần hai.
7. Bỏ dở một đơn: sau hạn giữ hàng của đơn, `python -m app.expire_inventory --limit 100` nhả tồn.
8. Admin đăng nhập, thấy đơn trong danh sách, chuyển sang đang giao rồi hoàn tất; thao tác sai bị chặn.
9. Admin tạo được một đợt sale và một combo, cửa hàng phản ánh đúng giá mới.

### 14.2 Hoàn thành kỹ thuật

- `pytest` xanh; `npx tsc --noEmit`, `npm run lint`, `npm run build` xanh.
- Không có bí mật trong mã nguồn; `be/.env.example` đủ tên biến.
- Migration chạy được trên database trống (`alembic upgrade head`) và seed chạy lại không nhân đôi.
- README đủ để người khác dựng lại và mở link demo.

### 14.3 Hoàn thành đồ án

- Báo cáo PTTK (`VH13`) có mục lục, đánh số hình, đối chiếu với bản deploy, mở được bản PDF.
- Gói nộp (`VH14`): mã nguồn + README + dữ liệu demo + báo cáo; lưu xác nhận nộp.
- Buổi thuyết trình (`HI14`): dẫn demo bằng một mã đơn thật, mỗi thành viên trả lời được phần mình.

## 15. Quyết định cần chốt

| Chủ trì | Nội dung cần chốt | Trạng thái sheet | Chặn việc |
| --- | --- | --- | --- |
| Trần Minh Chiến `MC01` | Bảng chuyển trạng thái đặt hàng/thanh toán/giao/hủy, mã trạng thái dùng chung | Hoàn tất | `MC04`, `MC05`, `MC08`, `MH01`, `DH01` |
| Trần Đặng Tuấn Khanh `TK01` | Dữ liệu mẫu User/Admin, danh sách API công khai / cần đăng nhập / chỉ admin | Chờ duyệt | `TK02`, `TK03`, `VH01`, `MC02` |
| Võ Minh Hoàng `MH01` | Mã đơn, tiền tệ, số tiền do máy chủ tính, bộ trạng thái thanh toán | Chờ duyệt | `MH02`, `HH08` |
| Trần Đình Mạnh Huy `DH01` | Quy tắc khi sale/combo/VIP cùng hợp lệ (đề xuất: một ưu đãi giảm nhiều nhất) | Chưa làm | `DH02`–`DH05`, `HH09`, `HN07` |
| Cao Thị Hân `HN01` | Bảng màu, cỡ chữ, trạng thái nút mua, quy tắc hiển thị giá gốc/giá giảm | Đang làm | `HN02`–`HN09`, `MC03`, `VH01` |

Giá trị mặc định đang dùng khi chưa chốt: giữ hàng 35 phút, tiền tệ `VND`, chọn ưu đãi giảm nhiều
nhất, trạng thái đơn `chờ thanh toán → đã trả tiền → đang xử lý → đang giao → hoàn tất` (+ `hủy`).

## 16. Thuật ngữ

| Thuật ngữ | Nghĩa trong dự án |
| --- | --- |
| SKU / biến thể | `product_variants` — đơn vị bán được, xác định bởi size/màu, có giá riêng |
| Mẫu xe | `products` loại `bicycle` kèm `bicycle_specs` dùng chung cho các SKU |
| `*_minor` | Số tiền nguyên theo đơn vị nhỏ nhất của tiền tệ (VND: đồng) |
| Điểm cơ bản | Đơn vị phần trăm: 500 = 5% |
| Giữ hàng (hold) | Bản ghi `inventory_reservations` giữ số lượng cho một đơn trong thời hạn |
| Chốt tồn (capture) | Trừ cả `on_hand` và `reserved` sau khi thanh toán được xác minh |
| Nhả tồn (release/expire) | Giảm `reserved` khi hủy đơn hoặc hết hạn giữ |
| `checkout_key` | Khóa do client sinh để một lần đặt hàng chỉ tạo một đơn |
| `needs_review` | Trạng thái xử lý sự kiện thanh toán cần người đối soát |
| Combo | Ưu đãi khi giỏ có đủ bộ sản phẩm theo `promotion_products` |
| Hạng VIP | `vip_tiers`, suy ra từ tổng chi tiêu các đơn đã hoàn tất |
| RAG | Truy xuất tài liệu rồi mới trả lời; chatbot chỉ dựa trên tài liệu đã lập chỉ mục |
| Mailtrap | Hộp thư thử cho email giao dịch, dùng thay SMTP thật |
| Bàn giao | Dán link minh chứng vào cột J và chuyển trạng thái `Chờ duyệt` |
| Đường găng | Chuỗi việc quyết định hạn cuối; trễ một việc là trễ cả mốc |
| Mã việc | `HH`/`TK`/`HN`/`MC`/`MH`/`DH`/`VH`/`HI` + số, dùng chung giữa Sheet, PR và tài liệu |
