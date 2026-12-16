# CycleGo — Chuẩn viết mã

| Mục | Giá trị |
| --- | --- |
| Áp dụng cho | `be/` (FastAPI), `fe/` (Next.js), `docs/`, hạ tầng |
| Trạng thái | Bắt buộc cho mọi PR vào `main` |
| Cập nhật | 15/12/2026 |
| Liên quan | [`PRD.md`](PRD.md), [`design-system.md`](design-system.md), [`key-rotation.md`](key-rotation.md) |
| Mã việc | `HH` Hữu Huy · `TK` Tuấn Khanh · `HN` Cao Hân · `MC` Minh Chiến · `MH` Minh Hoàng · `DH` Mạnh Huy · `VH` Vy Hậu · `HI` Đại Hiếu |

Tài liệu này là mức tối thiểu, không phải gợi ý. Khi chuẩn này xung đột với code đang chạy, sửa
một trong hai trong cùng PR — đừng để lệch âm thầm.

---

## 1. Nguyên tắc chung

1. **Đọc trước khi viết.** Đọc package gần nhất cùng loại trong repo (ví dụ muốn thêm router thì đọc
   `be/app/api/v1/endpoints/product.py`) rồi mới viết code mới.
2. **Một thay đổi một mục đích.** Không trộn refactor định dạng với thay đổi hành vi trong một PR.
3. **Không bịa hợp đồng API.** Mọi endpoint, trường dữ liệu, mã lỗi phải đối chiếu với code hoặc
   `/api/openapi.json` trước khi dùng.
4. **Không commit bí mật.** `.env` đã bị ignore (`.env`, `.env.*`, ngoại lệ `!.env.example`).
5. **Không commit code chết.** Không để `print`, mã debug, import thừa, file nháp.
6. **Giữ tương thích ngược** cho API đã phát hành; thay đổi phá vỡ phải có mục "Merge Danger" trong PR.

## 2. Git, nhánh và commit

### 2.1 Đặt tên nhánh

`<loại>/CycleGo_<số>_<Mô_tả_ngắn>` — số là thứ tự việc, mô tả dùng gạch dưới.

| Ví dụ đã dùng trong repo | Ghi chú |
| --- | --- |
| `feat/CycleGo_01_Implement_Chatbot_Rag` | tính năng |
| `docs/CycleGo_02_Spec_Tasks` | tài liệu/spec |

Các loại hợp lệ: `feat`, `fix`, `docs`, `refactor`, `chore`, `test`, `perf`. Không đẩy trực tiếp lên
`main`; mở PR, CI và review phải xanh trước khi merge.

### 2.2 Commit — Conventional Commits

`<loại>(<phạm vi>): <mô tả ở thể mệnh lệnh, tiếng Anh, không viết hoa đầu câu>`

Phạm vi lấy theo miền nghiệp vụ: `catalog`, `cart`, `checkout`, `order`, `inventory`, `payment`,
`email`, `promotions`, `auth`, `admin`, `rag`, `db`, `docs`, `tooling`, `ci`, `fe`.

Gắn mã việc của Sheet vào thân commit hoặc tiêu đề PR để truy vết, ví dụ
`feat(cart): add quantity upsert (MC02)`. Mã việc: `HH` Hữu Huy, `TK` Tuấn Khanh, `HN` Cao Hân,
`MC` Minh Chiến, `MH` Minh Hoàng, `DH` Mạnh Huy, `VH` Vy Hậu, `HI` Đại Hiếu.

Ví dụ đúng (lấy từ lịch sử thật của repo):

```
feat(inventory): add transactional stock reservations
refactor(commerce): split shop models into dedicated packages
docs(commerce): describe all 19 shop model packages
chore(db): add local Adminer for CycleGo
feat(catalog): add product search, filters, and pagination
docs(specs): add task specs for cart, checkout, payment, promotions and storefront
```

Quy tắc:

- Tiêu đề ≤ 72 ký tự, không kết thúc bằng dấu chấm.
- Một commit một ý nghĩa; commit migration riêng với commit code dùng migration đó.
- Thân commit (nếu cần) trả lời **vì sao**, không kể lại **cái gì** (diff đã kể).
- Không `--amend` commit đã push; không force-push lên nhánh có người khác làm.

### 2.3 Nội dung PR

Bắt buộc có:

- **Summary** — 1–3 câu nêu thay đổi và lý do.
- **Cross-layer Assumptions** — giả định về schema/API/hợp đồng mà PR đang dựa vào.
- **Merge Danger** — thay đổi phá vỡ, migration cần chạy trước/sau, biến môi trường mới.
- **Bằng chứng** — kết quả `pytest`, `npm run build`, ảnh chụp giao diện nếu là UI.

## 3. Backend (Python / FastAPI)

### 3.1 Tổ chức thư mục

- Model của shop nằm trong `be/app/model/<domain>.py` và đăng ký qua `be/app/model/shop.py`.
- Repository và service của shop đặt lần lượt trong `be/app/repository/<domain>_repository.py` và
  `be/app/services/<domain>_service.py`.
- Router catalog nằm trong `be/app/api/v1/endpoints/<domain>.py` và schema nằm trong
  `be/app/schema/<domain>_schema.py`.
- Đăng ký router mới trong `router_list` của `be/app/api/v1/routes.py`. Nếu router dùng
  `Provide[...]`, thêm module vào `Container.wiring_config.modules` trong `be/app/core/container.py`.
- Code di sản (`app/api/v2`, `invoice`, `post`, `tag`, `services/gemini_service.py`…) không mở rộng
  thêm; nếu phải sửa, ghi rõ lý do trong PR.

### 3.2 Ranh giới tầng

| Tầng | Được làm | Không được làm |
| --- | --- | --- |
| `router.py` | khai báo route, validate tham số, gọi service/repository, trả schema | viết SQL, tự tính nghiệp vụ |
| `repository.py` | truy vấn, khóa dòng (`with_for_update`), ánh xạ ORM → schema | commit, gọi HTTP, biết về `Request` |
| `service.py` | nghiệp vụ, giao dịch, gọi repository khác | `session.commit()` khi là service con của giao dịch khác |
| `model.py` | cột, ràng buộc | logic nghiệp vụ |

Quy tắc giao dịch: **ai tạo `Session` thì người đó commit**. `InventoryService`
(`be/app/services/inventory_service.py`) cố ý không commit — Checkout gọi nó trong giao dịch của
mình. Không thêm `commit()` vào service dùng chung.

### 3.3 Đặt tên

| Đối tượng | Quy ước | Ví dụ |
| --- | --- | --- |
| Module/package | `snake_case`, số ít | `product_variant`, `inventory_reservation` |
| Class | `PascalCase` | `ProductVariant`, `CheckoutService` |
| Hàm/biến | `snake_case` | `list_products`, `hold_expires_at` |
| Schema vào | hậu tố `Create`/`Update`/`Filters` | `CartItemCreate`, `CatalogFilters` |
| Schema ra | hậu tố `Response`/`Detail`/`Page` | `ProductDetail`, `ProductPage` |
| Hằng nghiệp vụ | `UPPER_SNAKE_CASE` trong một module hằng | `PENDING_PAYMENT`, `HOLD_TTL_MINUTES` |
| Bảng/cột DB | `snake_case`, số nhiều cho bảng | `orders`, `unit_price_minor` |

### 3.4 Tiền, thời gian, ID

- Tiền: **luôn** số nguyên theo đơn vị nhỏ nhất, hậu tố `_minor`; tiền tệ lưu ISO 4217 (`VND`).
  Không dùng `float`. Phần trăm lưu bằng điểm cơ bản (500 = 5%).
- Thời gian: cột `DateTime(timezone=True)`; so sánh bằng giờ database
  (`InventoryRepository.database_time()`), không `datetime.now()`.
- ID: số nguyên (`ShopRecord.id`); khóa ngoại có index; khóa nghiệp vụ (`order_code`, `sku`, slug)
  duy nhất ở mức DB, không kiểm tra bằng `SELECT` rồi `INSERT`.

### 3.5 Hợp đồng phản hồi và lỗi

- Không tự bọc `{"success": ..., "data": ...}` — `ResponseFormatMiddleware` đã làm. Handler trả
  Pydantic model, list hoặc `None` (204).
- Lỗi qua `HTTPException` hoặc exception đã đăng ký trong `be/app/core/exceptions_handler.py`.

| Mã | Dùng khi |
| --- | --- |
| `400` | chữ ký webhook sai, yêu cầu không đọc được |
| `401` | thiếu/sai JWT |
| `403` | sai vai trò (`role != "admin"`) |
| `404` | không tồn tại **hoặc** thuộc người khác (không lộ sự tồn tại) |
| `409` | xung đột nghiệp vụ: thiếu tồn, khóa đặt hàng bị dùng lại, đơn không ở trạng thái cho phép |
| `422` | dữ liệu vào không hợp lệ |
| `502` | dịch vụ ngoài (Stripe) không phản hồi |

Mã lỗi nghiệp vụ dùng chuỗi ổn định trong `errors`/`message`: `insufficient_stock`,
`checkout_key_reused`, `order_not_payable`, `variant_unavailable`, `empty_cart`.

### 3.6 Kiểu và chất lượng mã

- Dùng cú pháp kiểu hiện đại (`int | None`, `list[str]`), không `Optional`/`List` trừ khi cần.
- Hàm public có chú thích kiểu đầy đủ tham số và giá trị trả về; hàm nội bộ ngắn thì không bắt buộc.
- Không trả ORM object ra router; ánh xạ sang schema.
- Truy vấn danh sách phải có phân trang (`page` từ 1, `page_size` mặc định 12, tối đa 100).
- Log bằng `loguru`, kèm định danh nghiệp vụ (`order_code`, `external_event_id`). Không log mật
  khẩu, JWT, số thẻ, toàn bộ URL phiên Stripe.

### 3.7 OAuth (Google, Facebook) · `TK04`, `TK05`

- Luồng: `GET /api/v1/auth/{provider}/authorize` (trả URL) → provider redirect về
  `GET /api/v1/auth/{provider}/callback` → backend đổi `code` lấy hồ sơ → tìm/tạo `users` theo
  `(auth_provider, provider_subject)` → phát JWT như đăng nhập thường.
- Ràng buộc DB đã có: `ck_users_auth_credentials` buộc `provider_subject` khác rỗng và
  `password_hash IS NULL` cho tài khoản social; `uq_users_provider_subject` chống trùng.
- Tra cứu **luôn** bằng `(auth_provider, provider_subject)`, không bằng email — cùng email có thể là
  ba tài khoản khác nhau (README "Ví dụ tài khoản").
- `state` phải ngẫu nhiên và được kiểm tra khi callback; từ chối `state` lạ.
- Hủy cấp quyền (người dùng bấm Cancel) phải quay về trang đăng nhập kèm thông báo thử lại được.
- Không log `code`, `access_token` của provider, không lưu token provider nếu không dùng.

### 3.8 Email giao dịch (Mailtrap) · `MH06`–`MH08`

- Cấu hình qua biến môi trường (`MAIL_*`/`SMTP_*`), không hardcode; sandbox Mailtrap chỉ để chứng minh.
- Gửi mail **sau** khi giao dịch chốt đơn đã commit, không nằm trong giao dịch thanh toán.
- Mỗi đơn thành công đúng **một** thư: khóa theo `order_code`, chống gửi lặp giống chống trùng
  `payment_events`.
- Lỗi gửi không được đổi trạng thái đơn và không làm webhook trả lỗi (Stripe sẽ gửi lại vô ích);
  ghi log + cho phép gửi lại theo `order_code`.
- Không đưa số thẻ, token hay toàn bộ địa chỉ vào tiêu đề/log; nội dung thư lấy từ ảnh chụp đơn.

### 3.9 API quản trị · `VH01`–`VH05`, `MC08`

- Mọi route admin: prefix `/api/v1/admin/...`, phụ thuộc `get_current_user` **và** kiểm tra
  `user.role == "admin"`, sai vai trò trả `403` (không trả `404`).
- `get_current_super_user` hiện luôn ném lỗi — không dùng nó làm cổng admin cho tới khi `TK01` chốt.
- Chuyển trạng thái đơn đi qua một hàm duy nhất kiểm tra vòng đời (`MC01`/`MC08`); không `UPDATE` trực
  tiếp từ router. Bước sai trả `409` kèm trạng thái hiện tại.
- Xóa mềm mặc định: sản phẩm/ biến thể đã có trong đơn chỉ đặt `is_active = false`.
- Ghi log admin: ai (`user_id`), làm gì, trên bản ghi nào.

### 3.10 Chatbot RAG · `HI04`–`HI07`

- RAG dùng module riêng `be/app/rag/` gồm `model`, `repository`, `schemas`, `service` và `router`.
  Nhánh tham chiếu: `feat/CycleGo_01_Implement_Chatbot_Rag` (chưa merge).
- Câu trả lời chỉ dựa trên tài liệu đã lập chỉ mục; mỗi gợi ý sản phẩm phải kèm `slug`/`variant_id`
  lấy từ DB, không sinh giá hay size.
- Thiếu dữ liệu: trả lời "chưa có thông tin" hoặc hỏi thêm; không suy đoán.
- Không gửi dữ liệu cá nhân (email, số điện thoại, địa chỉ) vào prompt; không log toàn bộ prompt chứa
  dữ liệu người dùng.
- Nạp tài liệu phải idempotent: chạy lại cùng bộ tài liệu không tạo bản ghi trùng.
- Có test cho: truy xuất đúng tài liệu, trường hợp thiếu dữ liệu, và câu hỏi ngoài phạm vi.

### 3.11 Alembic

- Mọi thay đổi schema đi kèm một revision mới trong `be/migrations/versions/`; không sửa revision đã
  merge.
- Revision mới đặt `down_revision` nối tiếp head hiện tại (`f4a2c6e81b30` trở đi).
- Migration phải chạy được trên database đã có dữ liệu; backfill dữ liệu lớn tách khỏi bước tạo cột.
- Thử cả hai chiều: `alembic upgrade head` rồi (nếu có) `alembic downgrade -1` trên database seed.

### 3.12 Kiểm thử backend

- Vị trí: `be/tests/integration_tests/` (có DB) và `be/tests/unit_tests/` (không DB); tên `test_*.py`.
- Mỗi hành vi nghiệp vụ có ít nhất một test khẳng định **trạng thái DB**, không chỉ mã HTTP.
- Test đồng thời (tranh SKU cuối, webhook gửi lặp) là bắt buộc cho luồng tồn kho/thanh toán.
- Không gọi dịch vụ ngoài thật (Stripe, Gemini) trong test — dùng cổng giả (fake gateway).
- Lệnh chạy: `cd be && python -m pytest tests -q`.

## 4. Frontend (Next.js)

### 4.1 Phiên bản và tài liệu

- Next **16.5.1**, React **19.3.1**, Tailwind **4.3.3** — khác đáng kể so với kiến thức cũ.
  `fe/AGENTS.md` yêu cầu đọc `fe/node_modules/next/dist/docs/` trước khi viết route, cookie,
  Route Handler hay `params`.
- `fe/next.config.ts` bật `cacheComponents` và `partialPrefetching`: mọi fetch dữ liệu phải nêu rõ
  chế độ cache (`no-store`, `revalidate`) ở chỗ gọi.
- Dùng helper kiểu của phiên bản này (`LayoutProps<"/">`, `PageProps<...>`) như `fe/app/layout.tsx`.

### 4.2 Cấu trúc

```
fe/
├── app/            # route theo App Router
│   ├── (shop)/     # cửa hàng: trang chủ, danh mục, chi tiết, giỏ, checkout, đơn
│   ├── (admin)/    # quản trị: sản phẩm, biến thể/tồn, đơn, ưu đãi, khách
│   ├── RAG/        # trang thử chatbot (từ nhánh RAG)
│   └── api/        # Route Handler (phiên đăng nhập, proxy Bearer)
├── components/     # component dùng lại
├── lib/            # api.ts, format.ts, session.ts, types.ts
└── public/
```

- Server Component là mặc định; `"use client"` chỉ khi cần state/effect/sự kiện.
- Gọi API chỉ qua `fe/lib/api.ts` — một chỗ unwrap `data` của envelope, một chỗ xử lý lỗi.
- Định dạng tiền chỉ qua `fe/lib/format.ts` (`Intl.NumberFormat("vi-VN")` từ `*_minor`).
- Không gọi `fetch(process.env.NEXT_PUBLIC_API_URL!)` rải rác trong component.

### 4.3 TypeScript và giao diện

- `strict` bật; không `any` (dùng `unknown` + thu hẹp kiểu). Không `@ts-ignore` không kèm lý do.
- Kiểu dữ liệu API đặt trong `fe/lib/types.ts`, phản chiếu schema Pydantic.
- Chỉ dùng Tailwind + token trong [`design-system.md`](design-system.md); không CSS inline, không
  mã màu rời rạc trong JSX. Bản thiết kế chuẩn:
  https://www.figma.com/design/Ciq91eTuCyaTRGcrWZGBGS/CycleGo — lệch Figma phải hỏi `HN01`/`HN02`.
- Kiểm thử giao diện bắt buộc ở hai chiều rộng **390 px** và **1366 px** (`HN08`).
- Bắt buộc: `label` cho input, `focus-visible` cho phần tử tương tác, vùng chạm ≥ 44 px, ảnh có `alt`.
- Trạng thái bắt buộc cho mọi màn hình có dữ liệu: đang tải, rỗng, lỗi, thành công.

## 5. Kiểm tra trước khi push

| Lệnh | Kỳ vọng |
| --- | --- |
| `cd be && python -m pytest tests -q` | tất cả xanh (gồm `tests/integration_tests/test_rag.py` nếu có) |
| `cd be && python -m alembic upgrade head` | không có revision treo |
| `cd fe && npx tsc --noEmit` | không lỗi |
| `cd fe && npm run lint` | không lỗi |
| `cd fe && npm run build` | build thành công |
| `git status --short` | không có file rác, không có `.env` |

Chỉ chạy test liên quan trong lúc phát triển; chạy đủ bộ một lần trước khi push.

## 6. Checklist review

- [ ] Tên nhánh và commit đúng quy ước; PR có Summary/Assumptions/Merge Danger.
- [ ] Không có bí mật, log nhạy cảm, mã debug.
- [ ] Router mới đã đăng ký ở `routes.py` và `container.py`.
- [ ] Tiền là `*_minor`, thời gian có múi giờ, không `float`.
- [ ] Truy vấn ghi/đọc tranh chấp có khóa dòng hoặc ràng buộc DB tương ứng.
- [ ] Có test khẳng định trạng thái DB cho hành vi mới.
- [ ] Có migration nếu đổi schema, kèm mô tả chạy trước/sau.
- [ ] UI: đủ 4 trạng thái, responsive 390 px, không cuộn ngang, dùng token.
- [ ] Route admin có kiểm tra `role == "admin"` và trả `403`.
- [ ] OAuth tra cứu theo `(auth_provider, provider_subject)`, kiểm tra `state`.
- [ ] Gửi email nằm ngoài giao dịch thanh toán, chống gửi lặp theo `order_code`.
- [ ] Chatbot không sinh giá/size ngoài dữ liệu; có nhánh "thiếu dữ liệu".
- [ ] Tài liệu trong `docs/` được cập nhật nếu hành vi/hợp đồng thay đổi.
- [ ] Tiến độ **không** ghi vào docs — chỉ cập nhật Google Sheet.
