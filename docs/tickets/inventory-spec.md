# INV · Spec Epic Inventory (#36) và ticket con

Nguồn: PRD 2.0 FR-5 (`HH05`, `HH06`, NFR-1), README, Sheet, mã `main` (commit `92c4403` + `771dc3e`).
Cập nhật: đợt 2 — tách hợp đồng service dùng chung, đặc tả BE ticket mức worker-ready (không phải đoán).

## Trạng thái mã trên `main` (đối chiếu)

| Thành phần | Trạng thái | Dẫn chứng |
| --- | --- | --- |
| `InventoryService.reserve/capture/release/expire_next` | Đã có | `be/app/commerce/inventory/service.py:41/89/100/110` |
| `InsufficientStock(shortages)` + `StockShortage(variant_id, requested, available)` | Đã có | `service.py:19-29` |
| Ràng buộc DB `0 ≤ reserved ≤ on_hand`, duy nhất `(order_id, variant_id)`, `quantity > 0` | Đã có | `inventory/model.py:8`, `inventory_reservation/model.py:12-13` |
| CLI expire `--limit 100`, mỗi giao dịch một đơn | Đã có | `expire.py:14-27` |
| Caller API (Checkout giữ, PAY/ORD chốt–nhả) | **Chưa có** | 0 kết quả `InventoryService` trong `be/app/api`, `be/app/services` |
| Test inventory | **Chưa có** | `be/tests` không có file test inventory |

Hệ quả: các BE ticket dưới đây = **test xác minh + hoàn thiện hợp đồng lỗi/khử nhầm lẫn**,
không viết lại service. Gọi service thuộc caller: `CHK-2a` (#121), PAY/ORD.

## Hợp đồng `InventoryService` (dùng chung cho mọi ticket INV)

Module `be/app/commerce/inventory/` — quy ước module commerce: `model.py`, `repository.py`,
`schemas.py` (như `product/`). Service **sync**, chạy trong transaction của bên gọi: bên gọi mở
`session.begin()`, service chỉ khóa + ghi, bên gọi commit/rollback.

| Phương thức | Chữ ký | Điều kiện đầu | Tác dụng khi thành công | Lỗi |
| --- | --- | --- | --- | --- |
| `reserve` | `(order_id: int, *, expires_at: datetime) -> datetime` | Đơn tồn tại, `status == "pending_payment"`, có ≥1 dòng hàng; `expires_at` timezone-aware, > DB time | Cộng `reserved` từng SKU theo tổng `order_items`, tạo reservation `status="held"`; trả `expires_at` | `ValueError` (datetime naive); `ReservationConflict` (đơn lạ/sai trạng thái/không dòng hàng/đã có lượt khác hoặc đã đóng/hạn đã qua); `InsufficientStock` (thiếu hàng) |
| `capture` | `(order_id: int) -> bool` | Đơn `pending_payment`, mọi hold `held`, không hold quá hạn | Trừ cả `on_hand` lẫn `reserved` theo số lượng; hold → `captured`; trả `True` | `ReservationConflict`; trả `False` nếu mọi hold đã `captured` (idempotent) |
| `release` | `(order_id: int) -> bool` | Mọi hold `held` | Giảm `reserved` về trước giữ, `on_hand` giữ nguyên; hold → `released`; trả `True` | `ReservationConflict`; trả `False` nếu mọi hold đã `released`/`expired` |
| `expire_next` | `() -> int \| None` | — | Nhả **một** đơn có hold `held` quá hạn → `expired`; trả `order_id` hoặc `None` | Không raise cho trường hợp bình thường; skip_locked nên chạy song song được |

Bất biến cần giữ trong mọi test:

1. Chỉ `InventoryService` đổi `inventory`; còn bán = `on_hand − reserved`; không có dòng tồn = 0.
2. Khóa SKU theo thứ tự `variant_id` tăng dần (`repository.py:45` `lock_stock`); lượt giữ đầu được
   tuần tự hóa nhờ khóa hàng `orders` (`repository.py:17`) → không deadlock giữa 2 luồng giữ.
3. Thời gian lấy từ DB `clock_timestamp()` (`repository.py`), không phải clock app → test không
   mock `datetime.now`, chỉ đặt `expires_at` lệch so với DB time.
4. Không bao giờ ghi reservation một phần: thiếu 1 dòng → toàn bộ transaction caller rollback.
5. Trạng thái hold: `held` → `captured | released | expired` (một chiều, không quay lại `held`).

## Hạ tầng test (đọc trước khi viết test)

- `be/tests/conftest.py`: ép `ENV=test` (thoát nếu không phải), `reset_db()` drop+create toàn bộ
  bảng khi `"test" in configs.DATABASE_URI`; fixture `client` (TestClient), `container`.
- **conftest chỉ seed `users` + `posts` di sản** — test INV phải tự viết fixture seed commerce
  (brand → product → variant → inventory → order + order_items), đặt ở
  `be/tests/integration_tests/conftest.py` để INV-1a/1b/2a/2b dùng chung.
- Race test: pytest chạy sync — dùng 2 `threading.Thread`, mỗi luồng `Session(create_engine(...))`
  riêng + `session.begin()`; Postgres row-lock đảm bảo đúng một luồng thắng.
- Lệnh: `cd be && pytest tests/integration_tests/test_inventory_reserve.py -v`;
  kiểm trước khi push: `pytest --cov=app --cov-report=term-missing`.

---

## Epic INV · Epic: Inventory · #36 · huuhuy

Tồn kho là nguồn sự thật cho việc bán: giữ hàng khi đặt, chốt khi thanh toán, nhả khi hủy hoặc
hết hạn. Khách thấy số còn bán đúng (`on_hand − reserved`), shop không bán quá tồn.

**Scope**
- Giữ hàng theo SKU: hai khách cùng mua món cuối chỉ một lượt giữ thành công; giỏ vượt tồn nhận
  lý do rõ ràng (danh sách SKU, số lượng yêu cầu, còn bán) (`HH05`).
- Ràng buộc: `0 ≤ reserved ≤ on_hand`; duy nhất `(order_id, variant_id)`; giữ đủ cả đơn trong
  **cùng transaction** với bên gọi, khóa SKU theo thứ tự ID; gọi lại khi lượt giữ còn hạn trả
  hạn giữ ban đầu (`HH05`).
- Chốt tồn sau khi thanh toán được xác minh: trừ cả `on_hand` lẫn `reserved`, cùng giao dịch với
  việc đổi trạng thái đơn; thanh toán đến sau khi giải phóng → ghi nhận đối soát (`HH06`).
- Nhả tồn: hủy đơn hoặc hết hạn giữ sau **15 phút** giảm `reserved`; CLI
  `python -m app.commerce.inventory.expire --limit 100`, mỗi giao dịch một đơn (`HH06`).

**Out of scope**
- Đa kho, kiểm kê, chuyển kho; sửa tồn trên admin — Epic ADMIN (`VH04`).
- Tự động hóa lịch chạy expire — DEPLOY (`HI02`/`HI08`).

Milestone: CycleGo v1.0 · Triage: specified

---

## INV-1 · Giữ hàng theo SKU · #53 · huuhuy

Feature cha cho lượt giữ hàng (`HH05`, FR-5, NFR-1). Service đã có; feature khép khi cả hai
task con đóng và bộ test race chạy ổn định.

**Scope** — như Epic mục 1, phần giữ hàng. **Out of scope** — chốt/nhả (`INV-2` #54); endpoint
gọi giữ (`CHK-2a` #121); đa kho.

**Done when** — mọi task con đóng; `pytest tests/integration_tests/test_inventory_*.py` xanh
chạy lại 3 lần liên tiếp không flaky.

Priority: P1 · Depends on: #52 · Milestone: CycleGo v1.0

### INV-1a · Test và xác minh giữ hàng theo SKU · #118 · huuhuy

`reserve` đã có (`service.py:41`). Ticket này **chỉ viết test + sửa lệch nếu phát hiện**,
không đổi thiết kế.

**Deliverables**
- `be/tests/integration_tests/conftest.py`: fixture `inventory_seed` — hãng + sản phẩm + 2 SKU
  (`DEMO-X1-M-BLK` tồn 1, `DEMO-X1-L-RED` tồn 0) + đơn `pending_payment` với `order_items`.
- `be/tests/integration_tests/test_inventory_reserve.py` — mỗi AC một test, tên test nêu rõ AC.

**Kế hoạch test (mapping AC → caso)**

| Test | Thiết lập | Hành động | Assert |
| --- | --- | --- | --- |
| `test_race_two_threads_one_wins` | SKU còn 1 | 2 thread, mỗi thread `session.begin()` + `reserve(order, expires_at=+15m)` + commit | Đúng 1 thread thành công; 1 thread `InsufficientStock`; `inventory.reserved == 1`; `inventory_reservations` đúng 1 dòng |
| `test_shortage_all_or_nothing` | Đơn giữ 5, SKU còn 3 | `reserve` | `InsufficientStock` với `shortages == [StockShortage(variant_id, 5, 3)]`; 0 dòng reservation; `reserved == 3` (không đổi) |
| `test_reserve_idempotent_same_quantities` | Giữ thành công lần 1, hạn T | Gọi lại cùng đơn, cùng số dòng/số lượng, hạn T' ≥ T | Trả đúng `T` (min `expires_at` của hold hiện có), vẫn 1 bộ hold |
| `test_reserve_conflict_different_or_closed` | Hold đã `captured` (hoặc gọi lại với số lượng khác) | `reserve` | `ReservationConflict`, không ghi mới |
| `test_reserve_rejects_bad_input` | Đơn không tồn tại / `status != pending_payment` / không có `order_items` / `expires_at` naive | `reserve` | `ReservationConflict` ×3, `ValueError` cho naive; DB không đổi |

**Out of scope** — schema lỗi HTTP (`INV-1b` #208); chốt/nhả (#119, #204).

**Acceptance criteria**
- **AC-1** Test race trên chạy xanh 3 lần liên tiếp (`for i in 1 2 3; do pytest ...; done`).
- **AC-2** Test shortage khớp cấu trúc `StockShortage` đúng 3 trường, không reservation một phần.
- **AC-3** Test idempotent trả hạn giữ ban đầu, không nhân đôi hold.
- Đường lỗi:
- **AC-4** Bốn trường hợp input xấu đều từ chối đúng loại exception, không ghi gì.

**Risks** — race test flaky nếu thread không commit trước khi assert: đồng bộ bằng `thread.join()`
và đọc lại bằng session mới. Nếu phát hiện service lệch hợp đồng ở trên → sửa trong PR này và
nêu rõ trong body PR (max ~20–30 file).

**Done when** — PR liệt kê 5 test + lệnh chạy; `Closes #118`.

Priority: P1 · Depends on: #117 · Milestone: CycleGo v1.0

### INV-1b · Hợp đồng lỗi thiếu hàng và retry giữ · #208 · huuhuy

`StockShortage` (`service.py:19`) hiện chỉ mang `variant_id` — Sheet `HH05` yêu cầu khách nhận
lý do rõ ràng theo **SKU**. Theo quy tắc đánh số ticket, `#208` **không được phép block `#121`**,
nên việc định nghĩa schemas + handler 409 đã **chuyển vào scope `CHK-2a` (#121)**; INV-1b còn lại
là ticket **kiểm thử và chốt hợp đồng lỗi qua endpoint thật**.

**Scope**
- Kiểm thử qua endpoint của #121: 409 + body `{"detail": {"shortages": [{"sku", "variant_id",
  "requested", "available"}]}}`, `sku` join từ `product_variants`.
- Đảm bảo transaction caller rollback khi thiếu hàng (bất biến 4) — test xuyên suốt.
- Chốt hành vi retry giữ sau khi lỗi (AC-3).

**Out of scope** — tự đăng ký endpoint giữ hàng; tự restock.

**Acceptance criteria**
- **AC-1** Lỗi thiếu hàng qua API của #121 trả **409** với `shortages[0]` đủ 4 trường; `sku` khớp
  seed (`DEMO-X1-M-BLK`).
- **AC-2** Giỏ 2 dòng, 1 dòng thiếu → `shortages` chỉ nêu SKU thiếu, `reserved` hai SKU không đổi.
- Đường lỗi:
- **AC-3** Sau khi admin nạp thêm tồn, gọi giữ lại cùng đơn thành công — retry không kẹt bởi
  trạng thái lỗi trước (service không lưu dấu vết lỗi).

**Done when** — pytest phủ 3 AC qua endpoint thật của #121; PR có `Closes #208`.

Priority: P1 · Depends on: #118, #121 · Milestone: CycleGo v1.0

---

## INV-2 · Chốt và nhả tồn kho · #54 · huuhuy

`capture`/`release`/`expire_next` + CLI đã có (`service.py:89/100/110`, `expire.py:14`).
Feature khép khi test chốt/nhả/hết hạn xanh và hết mọi lệch hợp đồng.

**Scope** — như Epic mục 3–4. **Out of scope** — đối soát thanh toán trễ (PAY `MH04`);
đổi trạng thái đơn (`ORD-2`/`ORD-5` #66/#68); thư hủy (MAIL); lịch chạy expire (DEPLOY).

**Done when** — mọi task con đóng; `pytest tests/integration_tests/test_inventory_*.py` xanh;
CLI chạy được thật trên DB seed: `python -m app.commerce.inventory.expire --limit 100`.

Priority: P1 · Depends on: #53 · Milestone: CycleGo v1.0

### INV-2a · Test chốt tồn khi thanh toán được xác minh · #119 · huuhuy

`capture` đã có (`service.py:89`). Ticket = test + rà biên hết hạn. **Chỉnh so với spec cũ:**
service chỉ raise `ReservationConflict("Stock reservation has expired; payment needs review")`
(`service.py:140-142`) — việc **ghi `needs_review` để đối soát thuộc caller PAY (`MH04`)**.

**Deliverables**
- `be/tests/integration_tests/test_inventory_capture.py` + dùng chung fixture `inventory_seed`.

**Kế hoạch test**

| Test | Thiết lập | Hành động | Assert |
| --- | --- | --- | --- |
| `test_capture_deducts_once` | Đơn giữ SKU còn 1, hold `held` | `capture` trong `session.begin()` + commit | `on_hand == 0`, `reserved == 0`, hold `captured`, trả `True` |
| `test_capture_idempotent` | Đơn đã capture | `capture` lần hai | Trả `False`; `on_hand` vẫn 0, không âm, không hold mới |
| `test_capture_rejects_expired_hold` | Hold `expires_at` < DB time | `capture` | `ReservationConflict` nêu "needs review"; `on_hand`/`reserved` không đổi |
| `test_capture_requires_pending_payment` | Đơn `status != pending_payment` | `capture` | `ReservationConflict`, không trừ |

**Out of scope** — nhả/expire (`INV-2b` #204); ghi `needs_review` + đổi trạng thái đơn (PAY/ORD).

**Acceptance criteria**
- **AC-1** Capture SKU còn 1 → `on_hand` 0, `reserved` 0; lần hai → `False`, không đổi.
- Đường lỗi:
- **AC-2** Capture hold quá hạn → `ReservationConflict`; tồn không âm, không đổi.

**Done when** — pytest phủ AC; PR `Closes #119`.

Priority: P1 · Depends on: #118 · Milestone: CycleGo v1.0

### INV-2b · Test nhả tồn khi hủy và expire giữ hết hạn · #204 · huuhuy

`release` + CLI đã có (`service.py:100/110`, `expire.py:14`). Ticket = test release/expire/chạy lại.

**Deliverables**
- `be/tests/integration_tests/test_inventory_release_expire.py`.
- `be/tests/integration_tests/test_inventory_expire_cli.py` — gọi `main()` với
  `monkeypatch.setattr(sys, "argv", [...])` (CLI đọc `configs.DATABASE_URI`, ENV=test đã ép ở conftest).

**Kế hoạch test**

| Test | Thiết lập | Hành động | Assert |
| --- | --- | --- | --- |
| `test_release_restores_reserved` | Đơn giữ 2 SKU | `release` | `reserved` hai SKU về trước giữ; `on_hand` không đổi; hold `released`; trả `True`; SKU bán lại được (`available` tăng) |
| `test_release_after_cancel` | Đơn bị hủy vẫn còn hold | `release` | `reserved` giảm, `on_hand` không đổi (release không yêu cầu `pending_payment` — khác `capture`) |
| `test_release_idempotent` | Hold đã `released` | `release` | Trả `False`, không đổi |
| `test_expire_cli_releases_due_orders` | 2 đơn quá hạn + 1 đơn còn hạn | `main()` với `--limit 100` | In `Released expired stock for 2 order(s).`; 2 hold `expired`, 1 hold còn `held` |
| `test_expire_cli_rerun_no_side_effect` | Sau test trên (hoặc hold đã `captured`) | `main()` lần hai | In `... for 0 order(s).`; DB không đổi (`expire_next` bỏ hold không `held`, `service.py:112-118`) |

**Out of scope** — đổi trạng thái đơn (ORD); lịch chạy expire (DEPLOY `HI02`/`HI08`).

**Acceptance criteria**
- **AC-1** Release đơn giữ 2 SKU → `reserved` về trước giữ, `on_hand` không đổi, SKU bán lại được.
- **AC-2** Hủy đơn còn giữ → `reserved` giảm, `on_hand` không đổi.
- **AC-3** Hold quá 15 phút → CLI nhả đúng lượt đó, in đúng dòng tổng kết.
- Đường lỗi:
- **AC-4** Chạy CLI lần hai → in 0 đơn, DB không đổi — không tác dụng phụ khi chạy lại.

**Done when** — pytest phủ release + expire + chạy lại; PR `Closes #204`.

Priority: P1 · Depends on: #118 · Milestone: CycleGo v1.0

---

## Cần owner chốt

> Quy tắc áp dụng: **blocker phải có số nhỏ hơn ticket bị block** — đã rà và chuẩn hóa mọi deps.

1. **Đã xử lý (#208)**: schemas + handler 409 chuyển vào scope `CHK-2a` (#121); INV-1b còn lại
   kiểm thử hợp đồng qua endpoint (deps `#118, #121` — hợp lệ vì #121 < #208).
2. **Đã xử lý (#119)**: bỏ `#151` khỏi deps — capture không cần ticket thanh toán; caller PAY
   tự xác minh trước khi gọi (`MH04`).
3. **15 phút**: `expires_at` do caller truyền (`CHK-2a`) — chốt nơi cấu hình (hằng số hay env).
4. **Đặt tên test**: đề xuất `test_inventory_{reserve,capture,release_expire,expire_cli}.py`
   trong `be/tests/integration_tests/` — đồng thuận trước khi 4 ticket chạy song song.

## Thứ tự thực hiện

`#117 (PROD-2b)` → `#118 (INV-1a)` → song song `#119 (INV-2a)` và `#204 (INV-2b)` → Feature #53,
#54 đóng; `#208 (INV-1b)` chạy sau `#121 (CHK-2a)` vì cần endpoint thật (#121 < #208 — hợp lệ).
