# ORD · Spec phần Order — Epic: Cart & Order (#39)

Sau khi gộp Epic Order (#40, đã retire) vào Cart (#39), phần Order gồm 6 feature placeholder
rất nhỏ (`#65`–`#70`) — spec này tái cấu trúc thành **4 feature**, mỗi feature 1–3 task theo
quy ước 16/12 (Task = 1 PR ~20–30 file; Feature 2–4 Task). Nguồn: PRD FR-4 (`MC01`, `MC04`,
`MC06`, `MC07`, `MC08`), README, epics-spec, mã `main`, tracker.

## Trạng thái mã trên `main` (đối chiếu)

| Thành phần | Trạng thái | Dẫn chứng |
| --- | --- | --- |
| Model `orders` + `order_items` đầy đủ ràng buộc | Đã có | `be/app/commerce/order/model.py:9-46` (`uq_orders_checkout_key`, `ck_orders_totals`) |
| Tạo đơn + snapshot lúc mua | Đã hẹn trong `CHK-2a` (#121) | `checkout-spec.md` — **MC05 thuộc #121**, không nhân bản |
| Router/service/repository đơn | **Chưa có** | `be/app/commerce/order/` chỉ có `model.py` |
| Bộ mã trạng thái đơn | Chưa có code; PRD đã chốt vòng đời (`MC01` sheet: Hoàn tất) | `PRD.md` MC01 |
| API đọc đơn (khách) / admin đổi trạng thái | **Chưa có** | grep `orders` trong `be/app/api` → 0 |

## Hợp đồng dùng chung

### 1. Vòng đời và mã trạng thái (`MC01`)

- Bộ mã: `pending_payment → paid → processing → shipping → completed`,外加 `canceled`.
- Chỉ chuyển trạng thái theo bảng hợp lệ; bước sai bị từ chối **409** (không 500).
- Chuyển `paid → processing` chỉ khi tồn đã capture (nối `INV-2a` #119 qua caller).

### 2. Snapshot lúc mua (`MC04`)

- `order_items` chụp `sku_at_purchase`, `product_name_at_purchase`, `size/color_at_purchase`,
  `unit_price_minor`, `quantity` tại thời điểm tạo đơn; `orders` chụp địa chỉ text + các khoản
  tiền — **đổi giá/địa chỉ sau đó không đổi đơn cũ** (ràng buộc DB `ck_orders_totals` phải thỏa
  mọi thời điểm).
- `order_code` duy nhất, sinh phía server; `checkout_fingerprint` do server tính.

### 3. Đọc và quản trị đơn

- `GET /api/v1/orders` (danh sách của chính mình, phân trang) + `GET /api/v1/orders/{order_code}`
  (chi tiết) — **chỉ chủ đơn**, user khác → 404 (không lộ tồn tại).
- `PATCH /api/v1/admin/orders/{order_code}/status` — chỉ admin; body `{status}`; chuyển sai
  bảng → 409; ghi log trạng thái.
- File layout: `be/app/commerce/order/{schemas.py,repository.py,service.py,router.py}` (mẫu
  `product/`); admin endpoint có thể đặt `be/app/api/v1/endpoints/` nếu cần middleware riêng.

### 4. Hạ tầng test

`client` fixture + `order_seed` (user A/B + đơn ở các trạng thái); lệnh
`cd be && pytest tests/integration_tests/test_order_*.py -v`.

---

## Tái cấu trúc feature (6 nhỏ → 4)

| Feature | Title mới | Tasks | Ghi chú |
| --- | --- | --- | --- |
| `#65` | **ORD-1 Vòng đời đơn (`MC01`)** | `#148` → "ORD-1a Chốt bảng vòng đời và mã trạng thái đơn" — artifact docs + hằng số trạng thái dùng chung trong `be/app/commerce/order/status.py` | Giữ nguyên mọi cạnh blocking hiện có (`#151`, `#155`, `#159`, `#169`, `#182`) |
| `#66` | **ORD-2 Lưu, đọc và quản trị đơn (`MC04`, `MC06` BE, `MC08`)** | `#151` → "ORD-2a Kiểm thử lưu đơn và snapshot lúc mua (`MC04`)"; **mới ORD-2b** "API đọc lịch sử + chi tiết đơn, chỉ chủ đơn (`MC06` BE)"; **mới ORD-2c** "API admin chuyển trạng thái đơn (`MC08`)" | Gộp `#155` (MC08) từ `#70` sang đây — `#70` retire |
| `#68` | **WEB-11 Lịch sử và chi tiết đơn (`MC06` FE)** (giữ) | `#153` (giữ) + **mới WEB-11b** "Trang chi tiết đơn — món, tổng, trạng thái thanh toán" | WEB-11b blocked by `#153` |
| `#69` | **ORD-3 Nối thanh toán–đơn–kho (`MC07`)** | `#154` → "ORD-3a Đối chiếu đơn–kho khi thanh toán được xác minh (service-level)" — **gỡ cạnh ← `#161`** (161 > 154 vi phạm); phần chạy trên deploy chuyển QA (`VH08` đã có) | Giữ `← #119, #121` |

**Retire (vào trash):** `#152` (MC05 = `#121`, không nhân bản), feature `#67` (trống sau khi
#152 retire), feature `#70` (gộp vào `#66`).

## Kế hoạch test cho task BE mới

**ORD-2b (MC06 BE) — `test_order_read.py`**

| Test | Assert |
| --- | --- |
| `test_list_own_orders_paginated` | 200; chỉ đơn của mình; `page/page_size/total` |
| `test_detail_returns_items_snapshot` | 200; `order_items` đúng snapshot; tổng khớp |
| `test_other_users_order_hidden` | Đơn user B qua token A → **404** (không 403 — không lộ tồn tại) |
| `test_requires_auth` | 401 |

**ORD-2c (MC08) — `test_order_admin_status.py`**

| Test | Assert |
| --- | --- |
| `test_admin_transitions_valid` | `paid → processing → shipping → completed` lần lượt 200 |
| `test_invalid_transition_rejected` | `pending_payment → shipping` → **409**, không ghi |
| `test_non_admin_rejected` | User thường → 403 |
| `test_transition_logged` | Mỗi lần đổi ghi một bản ghi trạng thái (truy lại được) |

**ORD-2a (MC04) — `test_order_snapshot.py`**

| Test | Assert |
| --- | --- |
| `test_snapshot_captured_at_purchase` | Sau tạo đơn: `order_items` chụp đúng SKU/tên/giá; đổi giá SKU → đơn cũ giữ nguyên |
| `test_address_snapshot_immutable` | Đổi sổ địa chỉ → `shipping_address_text` đơn không đổi |
| `test_totals_constraint_holds` | Mọi đơn thỏa `ck_orders_totals` (subtotal − discount + shipping = total) |

## Thứ tự thực hiện (phần Order)

`#115` → `#148` (MC01) → `#121` (CHK-2a, MC05) → `#151` (MC04 test) → song song
ORD-2b + ORD-2c (blocked `#151`, `#125`) → `#153` + WEB-11b (FE, blocked ORD-2b) →
`#154` (MC07, blocked `#119`, `#121`) → Feature `#65`–`#69` đóng → Epic `#39` đóng.
Phần chạy thật trên deploy: QA `VH08`.

## Phụ lục — Gộp ORD-1 + ORD-2 thành một feature (16/12/2026)

Feature `#66` (ORD-2) retire; toàn bộ task về feature `#65`:

| Key mới | Task | Phạm vi | Blocked by |
| --- | --- | --- | --- |
| `ORD-1a` | `#148` | Chốt bảng vòng đời và mã trạng thái đơn (`MC01`) | (giữ nguyên) |
| `TEST-03` | `#151` | Kiểm thử lưu đơn và snapshot lúc mua (`MC04`) | `#115`, `#148`, `#121` |
| `ORD-1b` | `#225` | API đọc lịch sử + chi tiết đơn, chỉ chủ đơn (`MC06` BE) | `#151`, `#125` → block `#153` |
| `ORD-1c` | `#155` | API admin chuyển trạng thái đơn (`MC08`) | `#148`, `#151`, `#125` |

Feature: `#65` "ORD-1 Đơn hàng — vòng đời, lưu, đọc, quản trị (`MC01`, `MC04`, `MC06` BE, `MC08`)"
— 4 task, đúng trần quy ước. Epic `#39` còn **5 feature**: `#62`, `#63`, `#65`, `#68`, `#69`.

## Phụ lục 2 — Giải tán feature ORD-3 (16/12/2026)

`TEST-04` (`#154`, đối chiếu đơn–kho khi thanh toán được xác minh) chuyển vào feature `#65`
ORD-1 — nơi sở hữu vòng đời và tồn kho của đơn; feature `#69` (ORD-3) retire. Phần chạy trên
deploy của `MC07` vẫn thuộc QA (`VH08`). Epic `#39` còn **4 feature**: `#62`, `#63`, `#65`, `#68`.
`#154` giữ nguyên blockers `#119`, `#121` và các cạnh blocking `#183`, `#223`, `#224`.
