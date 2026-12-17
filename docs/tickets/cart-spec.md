# CART · Spec Epic Cart (#39) và ticket con

Nguồn: PRD 2.0 FR-3 (`MC02`, `MC03`, `MC09`, `HN06`, NFR-3), README (quy tắc giỏ),
`docs/tickets/epics-spec.md`, mã `main`, cấu trúc tracker FocusProject (epic #39: feature
`#62`, `#63 WEB-4`, `#64`, `#86 WEB-8`). Cập nhật: đặc tả mức worker-ready theo khuôn mẫu
`inventory-spec.md` / `checkout-spec.md`.

## Trạng thái mã trên `main` (đối chiếu)

| Thành phần | Trạng thái | Dẫn chứng |
| --- | --- | --- |
| Model `carts` (1 giỏ `active`/user) + `cart_items` | Đã có | `be/app/commerce/cart/model.py:8-16` (partial unique index `uq_carts_active_user`), `cart_item/model.py:7-15` |
| Router/service/repository giỏ | **Chưa có** | `be/app/commerce/cart/` chỉ có `model.py`; `api/v2/endpoints` chỉ `auth.py` |
| `GET /api/v1/cart` read-only | Đã hẹn trong `CHK-2a` (#121) | `checkout-spec.md` — `CartRepository.get_active_with_items` + endpoint, làm điểm neo cho FE |
| `InventoryService` (để hiển thị `available_quantity`) | Đã có | `inventory-spec.md` |
| Seed giỏ mẫu | **Chưa có** | `app/seed_shop.py` chưa tạo cart — test tự seed |

## Hợp đồng dùng chung (mọi ticket BE của CART)

### 1. Ngữ nghĩa giỏ

- Mỗi user tối đa **một** giỏ `status="active"` (ràng buộc DB, `cart/model.py:9-15`); API tự tạo
  giỏ khi chưa có, không cần endpoint quản lý giỏ.
- **Cùng SKU → cộng dồn** số lượng vào một dòng; **khác SKU (size/màu khác) → tách dòng** —
  ràng buộc duy nhất `(cart_id, variant_id)` (`cart_item/model.py:10`) đảm bảo ở mức DB.
- `quantity > 0` (`ck_cart_items_quantity`); đặt `quantity=0` là **lỗi 422** — xóa dòng dùng
  `DELETE` (đề xuất, chốt với owner).
- Xóa dòng/cart: `cart_items.cart_id` `ondelete=CASCADE`.

### 2. Tạm tính và tồn

- Tạm tính tính **phía server** từ `product_variants.unit_price_minor` hiện tại; VND, số nguyên
  `*_minor` (NFR-3); FE chỉ hiển thị, không gửi giá.
- Giỏ **không áp ưu đãi** — Epic PROMO/UI (`DH05`, `HN07`); chỉ có `subtotal_minor`.
- Mỗi dòng trả kèm `available_quantity = on_hand − reserved` từ `inventory` (đọc, không đổi).
- **Thêm vào giỏ không giữ hàng** — giữ hàng chỉ xảy ra khi tạo đơn (`CHK-2a` #121). Chính sách
  chặn SKU `available = 0` lúc thêm: **đề xuất 409** theo HN05 ("biến thể hết hàng không thêm
  được vào giỏ"), cho phép `quantity > available` (checkout sẽ chặn lại) — chốt với owner.

### 3. Auth và endpoint (đề xuất — cần owner chốt tên route)

- Mọi endpoint cần JWT (giỏ gắn `user_id`); chưa đăng nhập → 401.
- `GET /api/v1/cart` — đã có trong scope `#121`; CART tái dùng nguyên văn, bổ sung
  `available_quantity` mỗi dòng (trước đó #121 chỉ cần subtotal).
- `POST /api/v1/cart/items` — body `{variant_id, quantity}`; **201** kèm dòng mới/cập nhật +
  `subtotal_minor`; cùng SKU → cộng dồn.
- `PATCH /api/v1/cart/items/{item_id}` — body `{quantity}`; chỉ chủ giỏ sửa được.
- `DELETE /api/v1/cart/items/{item_id}` — 204.
- File layout: `be/app/commerce/cart/{schemas.py,repository.py,service.py,router.py}` (mẫu
  `product/`); đăng ký ở `be/app/api/v1/routes.py`.

### 4. MC09 — giỏ chỉ mất phần đã mua

- Thanh toán **lỗi** → giỏ nguyên vẹn, khách thử lại được (không có code xóa giỏ nào chạy).
- Thanh toán **thành công** → xóa đúng các dòng đã mua; điểm xóa nằm trong luồng chốt của
  CHK/PAY (caller gọi sau `capture` trong cùng giao dịch) — chi tiết endpoint thuộc Epic ORD/CHK;
  task MC09 của CART **kiểm thử hành vi** này, không tự cài xóa.

### 5. Hạ tầng test

Như `inventory-spec.md`/`checkout-spec.md`: `client` fixture + `ENV=test`; thêm fixture
`cart_seed` (user + JWT + Trail X1 2 SKU + mũ theo `inventory_seed`). Lệnh:
`cd be && pytest tests/integration_tests/test_cart_api.py -v`.

---

## Epic CART · Epic: Cart · #39 · minhchien

Giỏ hàng giữ qua nhiều phiên: cộng dồn theo SKU, tách dòng theo biến thể, sống sót qua lần
trả tiền lỗi.

**Scope**
- API thêm/sửa giỏ: cùng SKU cộng số lượng, khác size/màu tách dòng; đổi số lượng hoặc xóa
  cập nhật đúng tạm tính (`MC02`).
- Trang giỏ hàng: ảnh, biến thể, số lượng, tạm tính; giỏ trống có nút quay lại cửa hàng (`MC03`).
- Khi trả tiền lỗi: khách quay lại vẫn thấy giỏ để thử lại; đơn đã trả tiền chỉ xóa đúng các
  món đã mua (`MC09`).

**Out of scope**
- Giỏ khách vãng lai, gộp giỏ khi đăng nhập.
- Hiển thị ưu đãi trong giỏ — Epic PROMO/UI (`DH05`, `HN07`).

Milestone: CycleGo v1.0 · Triage: specified

---

## CART-1 · API giỏ hàng (MC02) · feature `#62` · minhchien

Placeholder trên tracker chưa title — đề xuất đặt: "CART-1 API giỏ hàng — thêm/sửa/xóa và
tạm tính (`MC02`)".

**Scope** — như Epic mục 1. **Out of scope** — giữ hàng (#121); ưu đãi (PROMO); trang giỏ (WEB-4).

**Done when** — task con đóng; pytest phủ merge/tách dòng/tạm tính/đường lỗi.

Priority: — (đã gỡ priority toàn dự án) · Depends on: `#115` (migration+seed), `#125` (bảng
phân quyền), `#121` (tái dùng `CartRepository` + endpoint đọc) · Milestone: CycleGo v1.0

### CART-1a · API thêm/sửa/xóa giỏ · task `#149` · minhchien

Placeholder chưa title — đề xuất: "CART-1a API giỏ hàng (`MC02`)".

**Deliverables**
- `be/app/commerce/cart/`: schemas + repository + service + router theo Hợp đồng mục 3.
- Mở rộng `GET /api/v1/cart` (từ #121) trả thêm `available_quantity` mỗi dòng.
- `be/tests/integration_tests/test_cart_api.py`.

**Kế hoạch test**

| Test | Thiết lập | Hành động | Assert |
| --- | --- | --- | --- |
| `test_add_new_item_creates_row` | Giỏ rỗng | POST `{variant_id: M đen, quantity: 1}` | 201; 1 dòng; subtotal = giá SKU |
| `test_same_sku_merges` | Đã có 1 × M đen | POST thêm 2 × M đen | Vẫn 1 dòng, quantity 3 |
| `test_different_sku_splits` | Đã có M đen | POST mũ | 2 dòng, tách đúng |
| `test_patch_updates_subtotal` | Giỏ 2 dòng | PATCH quantity | 200; subtotal tính lại đúng; dòng người khác → 403 |
| `test_delete_removes_row` | Giỏ 2 dòng | DELETE 1 dòng | 204; còn 1 dòng |
| `test_out_of_stock_rejected` | SKU `DEMO-X1-L-RED` tồn 0 | POST | 409 (theo chính sách chốt); giỏ không đổi |
| `test_requires_auth` | Không token | POST/GET | 401 |

**Out of scope** — giữ hàng, chốt tồn (Epic INV/CHK); xóa giỏ sau mua (MC09 test riêng).

**Acceptance criteria** — AC-1…AC-7 ứng 7 test trên (đường lỗi: AC-6, AC-7 + 403 trong AC-4).

**Done when** — pytest phủ 7 test; PR `Closes #149`. *(ID #149 giữ nguyên — chỉ thay title/body.)*

Priority: — · Depends on: `#115`, `#125`, `#121` · Milestone: CycleGo v1.0

---

## WEB-4 · Trang giỏ hàng (MC03) · feature `#63` · hanhan

Đã có title + task con trên tracker; bổ sung spec chi tiết.

**Scope** — như Epic mục 2. **Out of scope** — nút thêm giỏ (`WEB-8` #86); ưu đãi (HN07).

### WEB-4a · Dựng trang giỏ hàng · task `#150` · hanhan

**Scope**
- Trang `fe/app/cart` theo `design-system.md`: ảnh, biến thể (size/màu), số lượng, tạm tính
  từng dòng từ `GET /api/v1/cart` (#121/#149); nút tăng/giảm số lượng và xóa dòng nối
  `PATCH`/`DELETE`; giỏ trống → thông báo + nút quay lại cửa hàng.

**Out of scope** — nút thêm vào giỏ ở trang chi tiết (`WEB-8a`); chuyển tiếp Checkout (WEB-3a).

**Acceptance criteria**
- **AC-1** Giỏ seed 2 dòng → trang hiển thị đúng, tạm tính khớp API.
- **AC-2** Đổi số lượng → tạm tính cập nhật ngay; xóa dòng → dòng biến mất.
- Đường lỗi:
- **AC-3** Chưa đăng nhập → yêu cầu đăng nhập; giỏ trống → thông báo + nút quay lại, không lỗi 500.

**Done when** — manual 2 breakpoint (1366/390px); `npm run build` xanh. Depends on: `#149`, `#137`.

---

## WEB-8 · Nút thêm vào giỏ (HN06) — **ĐÃ GỘP vào WEB-4** (16/12/2026)

Feature `#86` retire; toàn bộ task gộp vào feature `#63 WEB-4` (xem bảng tách task).

### WEB-8a · Nối nút thêm vào giỏ · task `#141` · hanhan

**Scope**
- Chọn biến thể (size/màu) → nút thêm vào giỏ gọi API; toast/thông báo thành công; badge số
  món trên header cập nhật; biến thể `available = 0` → nút disabled (`HN05`).

**Acceptance criteria**
- **AC-1** Chọn xe size M + một phụ kiện → giỏ đúng 2 dòng và số lượng (`HN06`).
- Đường lỗi:
- **AC-2** Biến thể hết hàng → nút không bấm được; lỗi 409 từ API → thông báo rõ.

⚠ **Vi phạm quy tắc đánh số trên tracker:** `#141` đang bị block bởi `#149` (149 > 141).
Đề xuất xử lý theo quy ước đã dùng: **retire `#141`, tạo lại** sau `#149` (số mới > 149,
deps: `#149` + `#140 WEB-7a` — đều hợp lệ); giữ cạnh blocking cũ `#141 → #143 (WEB-10a)` bằng
cách nối lại từ ticket mới.

---

## MC09 · Giỏ sau khi trả tiền — đã gộp vào feature `#62` CART-1 (16/12/2026)

Feature `#64` retire; `TEST-07` (#223) + `TEST-08` (#224) là subtask của `#62`.

Placeholder chưa title — đề xuất: feature "MC09 Giỏ sau thanh toán", task "MC09a Kiểm thử giỏ
chỉ mất phần đã mua".

**Scope** — kiểm thử hành vi theo Hợp đồng mục 4 (không cài code xóa — thuộc luồng CHK/PAY/ORD):
- `test_cart_survives_failed_payment`: tạo đơn → không trả tiền (hết hạn giữ) → giỏ nguyên vẹn.
- `test_cart_loses_only_purchased_items`: giỏ 3 dòng, mua 2 → sau capture còn đúng 1 dòng.
- `test_cart_untouched_by_other_users`: mua của user A không đổi giỏ user B.

**Lưu ý đánh số:** `#156` đang bị block bởi `#154` (✓ 154 < 156) và `#162` (⚠ 162 > 156).
`#162` là task ở epic khác (parent `#74`) — cần owner chốt: retire `#156` + tạo lại sau `#162`,
hoặc gỡ cạnh nếu `#162` không thực sự là blocker của MC09.

---

## Cần owner chốt

1. **Chính sách tồn lúc thêm giỏ**: 409 khi `available = 0`, cho phép vượt tồn (đề xuất) hay
   chặn cứng `quantity ≤ available`?
2. **`PATCH quantity = 0`**: lỗi 422 (dùng DELETE) hay chấp nhận 0 = xóa?
3. **Retire `#141` (WEB-8a)** + tạo lại sau `#149` — đồng ý? (khắc phục vi phạm 149 > 141)
4. **`#156` (MC09) bị `#162` block ngược quy tắc** — retire + tạo lại, hay gỡ cạnh?
5. **Đặt title 4 placeholder**: `#62`, `#149`, `#64`, `#156` theo đề xuất trong spec này.
6. **`#149` thêm blocked-by `#115`** (migration+seed — hiện chỉ có `#114` ERD) và `#121`
   (tái dùng `CartRepository`).

## Thứ tự thực hiện

`#115` (migration+seed) + `#125` (phân quyền) + `#121` (đọc giỏ) → **`#149` CART-1a** → song
song `#150 WEB-4a` + `#141 mới WEB-8a` → `#156 MC09` (sau `#154`, `#162`) → Feature `#62`, `#63`,
`#64`, `#86` đóng → Epic `#39` đóng. FE phía trước: `#137 WEB-2b` block mọi trang.

---

## Phụ lục — Tách task theo quy ước (16/12/2026)

Quy ước: Task = một chức năng nhỏ của Feature, ~20–30 file, vừa một PR; Feature 2–4 Task.
BE task mang key module, FE task mang key `WEB-*`; tests đi kèm từng task, không có task
"chỉ viết test". Cả 4 feature của Epic CART hiện chỉ có 1 task/feature → tách như sau:

| Key | Ticket | Feature cha | Phạm vi | Blocked by |
| --- | --- | --- | --- | --- |
| `CART-1a` (re-scope, gộp đọc+ghi) | `#149` | CART-1 `#62` | API giỏ đầy đủ: `schemas` + `repository` + `service` + `router` — GET (+`available_quantity`), POST (cộng dồn/tách dòng), PATCH, DELETE + auth + test 4 AC | `#115`, `#121`, `#125` |
| ~~`CART-1b`~~ (gộp vào 1a) | ~~`#219`~~ retire | CART-1 `#62` | — | — |
| `WEB-4a` (gộp) | `#150` | WEB-4 `#63` | Trang giỏ đầy đủ: hiển thị + tăng/giảm số lượng + xóa dòng + trạng thái trống (gộp WEB-4a/4b cũ 16/12) | `#149`, `#137` |
| `WEB-4b` (gộp, tái tạo) | `#221` | WEB-4 `#63` | Nút thêm vào giỏ + badge số món (gộp WEB-8a/8b; feature WEB-8 `#86` retire) | `#149`, `#140` → block `#143` |
| `WEB-8a` (tái tạo) | retire `#141` + tạo mới | WEB-8 `#86` | Nối nút thêm vào giỏ: POST + toast + nút disabled khi `available = 0` | `#149`, `#140` (WEB-7a) |
| `WEB-8b` (mới) | tạo mới | WEB-8 `#86` | Badge số món trên header cập nhật sau thêm/xóa | WEB-8a mới; **blocking `#143` (WEB-10a)** — kế thừa cạnh cũ của #141 |
| `MC09a` (tái tạo) | retire `#156` + tạo mới | MC09 `#64` | Giỏ nguyên vẹn khi thanh toán lỗi: tạo đơn → hết hạn giữ → giỏ nguyên | `#154` (tạo đơn), `#204` (expire) |
| `MC09b` (mới) | tạo mới | MC09 `#64` | Giỏ chỉ mất phần đã mua sau capture: giỏ 3 dòng mua 2 → còn 1; cô lập theo user | `#154`, `#162`, `#161` (capture qua webhook) |

Kiểm tra quy tắc đánh số: mọi blocker của task mới đều có số nhỏ hơn task mới (task mới =
số lớn nhất dự án) ✓. Hai vi phạm hiện có (`#141←#149`, `#156←#162`) được giải trọn gói bằng
retire + tái tạo, không cần gỡ cạnh thủ công.

Đổi title theo tách: `#149` → "CART-1a Đọc giỏ — GET /api/v1/cart và available_quantity";
`#150` giữ title; feature `#62` → "CART-1 API giỏ hàng (`MC02`)", `#64` → "MC09 Giỏ sau khi
trả tiền (`MC09`)".

## Phụ lục 2 — Tăng cường feature BE giỏ (16/12/2026)

Feature `#62` CART-1 trước đó chỉ có CRUD (đọc #149 + ghi #219) — quá mỏng; logic BE thật của
`MC09` ("xóa đúng món đã mua sau capture") chưa ai cài. Tái cấu trúc:

**`#62` → "CART-1 API và nghiệp vụ giỏ (`MC02`, `MC09` BE)" — 3 task:**

| Key | Task | Phạm vi | Blocked by |
| --- | --- | --- | --- |
| `CART-1a` | `#149` (gộp đọc+ghi, `#219` retire) | API giỏ đầy đủ: GET + POST/PATCH/DELETE + auth | `#115`, `#121`, `#125` |
| `CART-1c` (mới) | tạo mới | **Nghiệp vụ giỏ sau thanh toán (`MC09` BE)**: `CartService.clear_purchased(order_id)` — xóa đúng các dòng đã mua trong **cùng transaction với capture**; idempotent (gọi lại không xóa thêm); giỏ của user khác không đụng | `#161` (webhook capture), `#219` |

Feature test `#64` đã **retire** (16/12: bỏ feature "chỉ để test") — `TEST-07` (`#223`) và
`TEST-08` (`#224`) chuyển vào feature `#62` CART-1, test vào implementation thật của `CART-1c`.
Điểm gọi:
`CHK-2a`/PAY webhook gọi `clear_purchased` sau `InventoryService.capture` trong cùng giao dịch.

Kiểm tra quy tắc đánh số: `CART-1c` mới có số lớn nhất, blockers `#161`, `#149` đều nhỏ hơn ✓ (sau khi gộp).
