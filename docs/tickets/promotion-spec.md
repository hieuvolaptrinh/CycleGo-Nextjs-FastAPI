# Promotion-spec — Epic Promotion (#43) · rà soát + spec + break task

> Nguồn sự thật: ticket trên FocusProject (project 3). File này là nháp spec trước khi sync,
> soạn theo `docs/ticket-templates/` và quy ước trong `docs/focusproject-tickets.md` (bản 16/12/2026).
> Mã việc: `DH01`–`DH05` + `HN07`. Chủ trì: manhhuy (BE) + hanhan (FE WEB-9).

## 1. Hiện trạng đã kiểm tra trên FocusProject (ngày đọc)

| Ticket | Hiện trạng |
| --- | --- |
| #43 `Epic: Promotion` | tiêu đề đúng, **body rỗng**, không assignee, priority 0 |
| #77–#81 (PROMO-1…PROMO-5, FEATURE) | **title bị xoá thành `-`**, body chỉ còn dòng `Milestone: CycleGo v1.0` |
| #88 `WEB-9 Giá ưu đãi và combo` | còn tiêu đề + ghi chú key cũ `UI-6`; chưa có spec đầy đủ, **thiếu mục "UI mẫu"** |
| #142 `WEB-9a Hiển thị giá sale và gợi ý combo` | tiêu đề đúng, **body rỗng** |
| #169–#173 (PROMO-1a…PROMO-5a, TASK) | **title bị xoá thành `-`**, body chỉ còn dòng Milestone |

Spec cũ đầy đủ (trước khi bị xoá) có trong Agent Drive backup
`archive/focusproject-tickets-full-backup-2026-12-15.json` (id 43, 77–81, 88, 142, 169–173) — dùng
làm nền, đã chỉnh lại theo quy ước mới (task = ~20–30 file/PR, dep chỉ giữa Task với Task và chỉ
trỏ về số nhỏ hơn).

## 2. Rà soát phụ thuộc — vi phạm quy tắc đánh số

Quy tắc AGENTS.md: **ticket số lớn không được block ticket số nhỏ.** Các cạnh hiện có/sắp có:

| Cạnh | Trạng thái | Kết luận |
| --- | --- | --- |
| #169 → #148 (ORD-1a, MC01) | 148 < 169 | hợp lệ |
| #170 → #169 + ~~VH03~~ | VH03 **chưa có ticket** (sẽ có số lớn hơn 170) | **bỏ dep VH03** — admin API ưu đãi chỉ cần bảng `products`/`product_variants` đã có trong migration, không cần CRUD sản phẩm của ADMIN |
| #171 → #169, #149 (CART-1a) | đều nhỏ hơn | hợp lệ |
| #172 → #148, #155 (ORD-1c), #169 | đều nhỏ hơn | hợp lệ |
| #173 → #170, #171, #172 | đều nhỏ hơn | hợp lệ |
| **#122 (CHK-2b) → #171, #173** | 171, 173 > 122 | **VI PHẠM** — đã ghi trong body #122 hiện tại |
| **#142 (WEB-9a) → #170, #171** | 170, 171 > 142 | **VI PHẠM** — spec cũ bị xoá nhưng quan hệdep dự kiến như vậy |

Đề xuất khắc phục (theo quy tắc "retire ticket cũ để ticket số lớn đúng vai trò block"):

- **Retire #142** → tạo task FE mới **WEB-9b** (số lớn, deps #170 #171 #137 #140 — tất cả nhỏ hơn).
- **Retire #122** → tạo task mới dưới Feature CHK-2 #56 (số lớn hơn 173), deps #121 #171 #173.
  Giữ ranh giới module: PROMO trả kết quả tính giá, CHK áp vào tổng tiền đơn.

> Lưu ý: MCP FocusProject **không có tool đọc quan hệ (blocked by)** hiện có — khi sync sẽ tạo lại
> edge theo spec dưới; edge cũ có thể còn treo, cần soát trên UI sau sync.

## 3. Kiểm chứng code (đã đọc, ngày 16/12/2026)

- Migration `be/migrations/versions/f4a2c6e81b30_cyclego_shop_schema.py`:
  - `promotions` (:167–188): `kind IN ('sale','combo','vip')`, `discount_type='percent'` kèm
    `discount_value BETWEEN 1 AND 10000`, `ends_at > starts_at`, `(kind='vip') = (vip_tier_id IS NOT NULL)`.
  - `promotion_products` (:328, FK → `promotions.id` ON DELETE CASCADE).
  - `vip_tiers` (:77–81): `min_completed_spend_minor >= 0`.
  - `order_discount` (:251, FK → `promotions.id`) — bảng ghi nhận mức giảm trên đơn để đối soát.
- Models có sẵn: `be/app/commerce/promotion/model.py`, `promotion_product/`, `vip_tier/`, `order_discount/`.
- **Chưa có** endpoint/service promotion: `be/app/api/v1/endpoints/` chỉ còn auth/invoice/item/post/tag/user;
  `seed_shop.py` chưa seed ưu đãi nào.
- Dữ liệu mẫu demo (seed hiện có): `DEMO-X1-M-BLK` 4.500.000 (còn 1), `DEMO-X1-L-RED` 4.600.000 (hết),
  `DEMO-HELMET` 300.000 (còn 8) — `be/app/seed_shop.py:88–90`.
- Hợp đồng lỗi chung (PRD §11): `{success:false, message, errors}`; `401/403/404/409/422/502`.
- Endpoint kế hoạch (PRD §11): `GET /api/v1/promotions`, `GET /api/v1/me/vip-tier`,
  `POST/PATCH /api/v1/admin/promotions`.

## 4. Body Epic #43 (sync bằng format=markdown)

```markdown
Ưu đãi giải thích được: sale theo đợt, combo xe + phụ kiện, hạng VIP theo lịch sử mua — trả về **một** kết quả tính giá duy nhất mà Checkout dùng để hiển thị và trừ tiền.

**Scope**
- Chốt quy tắc khi sale/combo/VIP cùng hợp lệ — mặc định: chọn ưu đãi có số tiền giảm lớn nhất (`DH01`).
- Sale theo đợt: API nhận sản phẩm, mức giảm, thời gian hiệu lực; đơn ngoài đợt dùng giá gốc (`DH02`).
- Combo: thêm đủ xe + phụ kiện mới được giảm; bỏ món thì mất ưu đãi; API trả lý do + số tiền giảm (`DH03`).
- VIP: tổng chi tiêu chỉ cộng từ đơn đã hoàn tất; API trả tổng chi tiêu + hạng khách hàng (`DH04`).
- API tính giá cho Checkout: so sánh sale/combo/VIP theo quy tắc đã chốt; giỏ thử trả đúng tên ưu đãi + mức giảm (`DH05`).

**Out of scope**
- Mã giảm giá nhập tay, freeship, tích điểm.
- Phân tích doanh thu — Epic ADMIN #45.
- Cấu hình ưu đãi trên giao diện quản trị (UI) — Epic ADMIN #45 (`VH10` #185); API admin thuộc Epic này.
- Hiển thị ưu đãi lên cửa hàng — Feature WEB-9 #88 trong Epic này (FE).

Mã việc Sheet: `DH01 DH02 DH03 DH04 DH05` + `HN07` (WEB-9).
Milestone: CycleGo v1.0 · Triage: specified
```

## 5. Body Feature (6 ticket: #77–#81, #88)

### #77 — `PROMO-1 Quy tắc tính ưu đãi` (DH01)

```markdown
Feature thuộc module **Promotion** (PRD §8 FR-7): chốt quy tắc chọn ưu đãi khi sale, combo và VIP cùng hợp lệ.

**Scope**
- Bảng ví dụ khi sale, combo, VIP cùng hợp lệ; quy tắc mặc định chọn **một** ưu đãi giảm nhiều nhất (`DH01`).

**Out of scope**
- Chi tiết triển khai — thuộc Task con.
- Hành vi thuộc Feature khác trong Epic (xem sibling); việc ngoài v1.0 — PRD §3.

**Acceptance criteria** (khi mọi Task con đã merge)
- **AC-1** Bảng ví dụ trong `docs/` phản ánh đúng hành vi thật của API tính giá trên bản demo.
- **AC-2** Đường lỗi: dữ liệu sai bị từ chối kèm thông điệp rõ; không ghi rác vào DB.

**Done when**
- Mọi Task con đã đóng; một người không phải tác giả làm lại được luồng trên URL demo.

Task (quy ước task nhỏ 16/12/2026): `PROMO-1a` #169 (chốt quy tắc + bảng ví dụ + seed ưu đãi mẫu).
Mã việc Sheet: `DH01` · Milestone: CycleGo v1.0 · Triage: specified
```

### #78 — `PROMO-2 Giảm giá theo đợt` (DH02)

```markdown
Feature thuộc module **Promotion** (PRD §8 FR-7): giảm giá theo đợt có thời gian hiệu lực.

**Scope**
- API admin nhận sản phẩm, mức giảm, thời gian hiệu lực; API công khai đọc đợt đang hiệu lực (`DH02`).
- Đơn ngoài đợt dùng giá gốc.

**Out of scope**
- Chi tiết triển khai — thuộc Task con.
- Giao diện quản trị — Epic ADMIN #45 (`VH10`).
- Mã giảm giá nhập tay, freeship.

**Acceptance criteria** (khi mọi Task con đã merge)
- **AC-1** Trong hiệu lực: cửa hàng trả giá sale; ngoài hiệu lực: giá gốc, không lỗi.
- **AC-2** Đường lỗi: dữ liệu sai/thiếu quyền bị từ chối rõ ràng; không ghi rác vào DB.

**Done when**
- Mọi Task con đã đóng; kiểm tra thủ công trên URL demo được.

Task: `PROMO-2a` #170 (API cấu hình + đọc đợt sale).
Mã việc Sheet: `DH02` · Milestone: CycleGo v1.0 · Triage: specified
```

### #79 — `PROMO-3 Combo xe kèm phụ kiện` (DH03)

```markdown
Feature thuộc module **Promotion** (PRD §8 FR-7): combo theo bộ sản phẩm cấu hình được.

**Scope**
- Thêm đủ xe + phụ kiện (mũ) vào giỏ thì được giảm; bỏ món thì mất ưu đãi (`DH03`).
- API trả lý do và số tiền giảm.

**Out of scope**
- Chi tiết triển khai — thuộc Task con.
- Combo tính vào tổng tiền đơn — Feature CHK-2 #56.

**Acceptance criteria** (khi mọi Task con đã merge)
- **AC-1** Giỏ đủ bộ → giảm đúng cấu hình; thiếu/bỏ món → không giảm, không lỗi.
- **AC-2** Đường lỗi: cấu hình sai bị từ chối rõ ràng; không ghi rác vào DB.

**Done when**
- Mọi Task con đã đóng; kiểm tra thủ công trên URL demo được.

Task: `PROMO-3a` #171 (cấu hình combo + kiểm tra điều kiện trên giỏ).
Mã việc Sheet: `DH03` · Milestone: CycleGo v1.0 · Triage: specified
```

### #80 — `PROMO-4 Hạng VIP theo lịch sử mua` (DH04)

```markdown
Feature thuộc module **Promotion** (PRD §8 FR-7): hạng VIP suy ra từ lịch sử đơn đã hoàn tất.

**Scope**
- API trả tổng chi tiêu và hạng khách hàng (`DH04`); **chỉ đơn đã hoàn tất** được cộng vào tổng.

**Out of scope**
- Chi tiết triển khai — thuộc Task con.
- Lưu cứng hạng trên user — không làm (PRD §15 quy tắc 12).

**Acceptance criteria** (khi mọi Task con đã merge)
- **AC-1** Đơn hoàn tất mới cộng tổng; hạng đổi đúng theo ngưỡng `vip_tiers`.
- **AC-2** Đường lỗi: không đọc được hạng của người khác; không ghi rác vào DB.

**Done when**
- Mọi Task con đã đóng; kiểm tra thủ công trên URL demo được.

Task: `PROMO-4a` #172 (tính hạng theo lịch sử mua).
Mã việc Sheet: `DH04` · Milestone: CycleGo v1.0 · Triage: specified
```

### #81 — `PROMO-5 Trả kết quả tính giá cho Checkout` (DH05)

```markdown
Feature thuộc module **Promotion** (PRD §8 FR-7): một kết quả tính giá duy nhất cho Checkout.

**Scope**
- API so sánh sale/combo/VIP theo quy tắc đã chốt; trả tên ưu đãi + mức giảm (`DH05`).
- Ghi nhận mức giảm trên đơn (`order_discount`) để đối soát.

**Out of scope**
- Chi tiết triển khai — thuộc Task con.
- Áp số tiền vào đơn/mở Stripe — Feature CHK-2 #56 (task thay thế CHK-2b, xem mục 6).

**Acceptance criteria** (khi mọi Task con đã merge)
- **AC-1** Nhiều ưu đãi cùng hợp lệ → chọn đúng một ưu đãi giảm nhiều nhất, tên + số tiền đúng bảng ví dụ `DH01`.
- **AC-2** Đường lỗi: ưu đãi hết hạn giữa chừng → dùng giá gốc, không lỗi 500.

**Done when**
- Mọi Task con đã đóng; kiểm tra thủ công trên URL demo được.

Task: `PROMO-5a` #173 (API tính giá cho Checkout).
Mã việc Sheet: `DH05` · Milestone: CycleGo v1.0 · Triage: specified
```

### #88 — `WEB-9 Giá ưu đãi và combo` (HN07, FE)

```markdown
Feature FE thuộc module **Promotion** (PRD §8 FR-7). Key cũ: `UI-6` — đánh số lại thành `WEB-9` theo quy ước FE toàn dự án (owner 16/12/2026).

**Scope**
- Giá gốc, giá sale và điều kiện mua kèm khớp với cấu hình đang áp dụng của admin (`HN07`).

**Out of scope**
- Chi tiết triển khai — thuộc Task con.
- Áp ưu đãi vào tổng tiền khi đặt hàng — Feature CHK-2 #56.
- Đổi giá/tồn khi đổi biến thể — Feature WEB-7 #85 (`WEB-7b` #212).

**Acceptance criteria** (khi mọi Task con đã merge)
- **AC-1** Giá hiển thị khớp 100% với cấu hình ưu đãi đang hiệu lực (đối chiếu API `GET /api/v1/promotions`).
- **AC-2** Đường lỗi: API ưu đãi lỗi/hết hạn → hiện giá gốc, không vỡ layout.

**Done when**
- Mọi Task con đã đóng; kiểm tra thủ công trên URL demo được.

Task: `WEB-9a` #142 (đã retire 16/12+ do vi phạm quy tắc đánh số — thay bằng `WEB-9b`, xem promotion-spec.md).
Mã việc Sheet: `HN07` · Milestone: CycleGo v1.0 · Triage: specified
```

## 6. Body Task (5 task giữ: #169–#173 + 1 task mới WEB-9b)

### #169 — `PROMO-1a Chốt quy tắc tính ưu đãi` (DH01) · S · manhhuy · P1

```markdown
Việc **Chốt quy tắc tính ưu đãi** thuộc Feature PROMO-1 (#77), module Promotion. Làm sau khi vòng đời đơn được chốt (#148) để định nghĩa "đơn đã hoàn tất" dùng chung.

**Scope**
- Tài liệu `docs/promotion-rules.md`: bảng ví dụ khi sale/combo/VIP cùng hợp lệ; quy tắc mặc định chọn **một** ưu đãi giảm nhiều nhất (`DH01`).
- Seed 3 ưu đãi mẫu idempotent vào `be/app/seed_shop.py` (1 sale, 1 combo, 1 VIP) để các task sau kiểm thử — cùng pattern dữ liệu `DEMO-*` hiện có.

**Out of scope**
- Logic so sánh/chọn ưu đãi khi chạy — `PROMO-5a` (#173).
- Đổi schema — migration đã có `promotions`/`vip_tiers`; cần đổi thì mở ticket module Database.

**Acceptance criteria**
- **AC-1** `docs/promotion-rules.md` có bảng ví dụ ≥ 3 tình huống (sale đơn thuần, combo, VIP, và trường hợp cả ba cùng hợp lệ) kèm số tiền giảm mong đợi.
- **AC-2** Bảng ví dụ được tham chiếu làm fixture test trong `PROMO-5a` — tên ưu đãi + số tiền khớp từng dòng.
- Đường lỗi:
- **AC-3** Seed chạy lại nhiều lần không nhân bản dữ liệu (idempotent).

**Done when**
- `pytest` fixture theo bảng ví dụ; PR liệt kê tên test.

Mã việc Sheet: `DH01` · Depends on: #148 (ORD-1a) · Milestone: CycleGo v1.0 · Triage: specified
```

### #170 — `PROMO-2a Xử lý giảm giá theo đợt` (DH02) · M · manhhuy · P1

```markdown
Việc **Xử lý giảm giá theo đợt** thuộc Feature PROMO-2 (#78), module Promotion. Làm sau khi quy tắc được chốt (#169).

**Scope**
- `be/app/commerce/promotion/`: `schemas.py` + `repository.py` + `service.py` + `router.py` (mẫu `product/`).
- `POST /api/v1/admin/promotions`, `PATCH /api/v1/admin/promotions/{id}`: kind=sale, gắn `promotion_products`, `discount_value` 1–10000, `starts_at`/`ends_at` (ràng buộc đã có trong migration).
- `GET /api/v1/promotions` (công khai): chỉ đợt đang hiệu lực (`now` trong `[starts_at, ends_at]`), kèm giá sau giảm theo sản phẩm.
- Hàm hiệu lực dùng chung — đơn ngoài đợt dùng giá gốc; ưu đãi hết hạn tự loại khỏi kết quả tính giá.

**Out of scope**
- Combo (`PROMO-3a` #171) và VIP (`PROMO-4a` #172) — chỉ khung kind chung.
- Giao diện quản trị — Epic ADMIN #45 (`VH10` #185).

**Acceptance criteria**
- **AC-1** Admin tạo đợt sale hợp lệ → `GET /api/v1/promotions` trả đợt đó kèm giá sau giảm; hết hiệu lực → không còn trong kết quả, sản phẩm về giá gốc.
- **AC-2** Đơn tạo ngoài đợt dùng giá gốc (kiểm qua service tính giá).
- Đường lỗi:
- **AC-3** `discount_value` ngoài 1–10000 hoặc `ends_at <= starts_at` → `422` kèm `errors`; không ghi bản ghi.
- **AC-4** User thường gọi admin API → `403`; chưa đăng nhập → `401`.
- **AC-5** Không log token/mật khẩu, không trả trường nội bộ.

**Done when**
- `pytest` cho mọi AC; PR có `Closes #170`.

Mã việc Sheet: `DH02` · Depends on: #169 (PROMO-1a) · Milestone: CycleGo v1.0 · Triage: specified
```

### #171 — `PROMO-3a Cấu hình xe mua kèm phụ kiện` (DH03) · M · manhhuy · P1

```markdown
Việc **Cấu hình xe mua kèm phụ kiện** thuộc Feature PROMO-3 (#79), module Promotion. Làm sau khi quy tắc được chốt (#169) và API giỏ có thật (#149).

**Scope**
- Cấu hình combo qua `promotion_products` (đủ bộ: 1 xe + phụ kiện kèm theo) qua admin API cùng khung của #170.
- Kiểm tra điều kiện combo trên giỏ — đọc `CartRepository` của #149; bỏ món → mất ưu đãi.
- API trả lý do (thiếu món nào) và số tiền giảm.

**Out of scope**
- Áp số tiền vào tổng đơn — CHK-2 (task thay thế CHK-2b, mục 7).
- Đổi schema — bảng `promotion_products` đã có trong migration.

**Acceptance criteria**
- **AC-1** Giỏ có đủ xe (`DEMO-X1-M-BLK`) + mũ (`DEMO-HELMET`) → combo hợp lệ, số tiền giảm đúng cấu hình.
- **AC-2** Bỏ mũ khỏi giỏ → mất ưu đãi, không lỗi; API trả lý do rõ.
- Đường lỗi:
- **AC-3** Combo cấu hình trùng sản phẩm/kind sai → `422`; không ghi rác.
- **AC-4** Đọc giỏ người khác → `403`/`404`; không lộ dữ liệu.
- **AC-5** Không log token/mật khẩu, không trả trường nội bộ.

**Done when**
- `pytest` cho mọi AC; PR có `Closes #171`.

Mã việc Sheet: `DH03` · Depends on: #169 (PROMO-1a), #149 (CART-1a) · Milestone: CycleGo v1.0 · Triage: specified
```

### #172 — `PROMO-4a Tính hạng theo lịch sử mua` (DH04) · S · manhhuy · P2

```markdown
Việc **Tính hạng theo lịch sử mua** thuộc Feature PROMO-4 (#80), module Promotion. Làm sau khi vòng đời đơn (#148) và API admin chuyển trạng thái (#155) có thật — cần trạng thái "hoàn tất".

**Scope**
- `GET /api/v1/me/vip-tier`: tổng chi tiêu = SUM các orders của user ở trạng thái **hoàn tất**; so ngưỡng `vip_tiers.min_completed_spend_minor`.
- Không lưu cứng hạng trên user — tính lúc đọc (PRD §15 quy tắc 12).

**Out of scope**
- Áp giảm giá VIP vào giỏ/đơn — `PROMO-5a` (#173).
- Tích điểm, lịch sử hạng.

**Acceptance criteria**
- **AC-1** User có đơn hoàn đạt ngưỡng → hạng đúng; đơn `pending_payment`/`hủy` không cộng vào tổng.
- **AC-2** Chưa có đơn → trả hạng mặc định + tổng 0, không lỗi.
- Đường lỗi:
- **AC-3** Đọc vip-tier của user khác → `403`/`404`; không lộ dữ liệu.
- **AC-4** Không log token/mật khẩu, không trả trường nội bộ.

**Done when**
- `pytest` cho mọi AC; PR có `Closes #172`.

Mã việc Sheet: `DH04` · Depends on: #148 (ORD-1a), #155 (ORD-1c), #169 (PROMO-1a) · Milestone: CycleGo v1.0 · Triage: specified
```

### #173 — `PROMO-5a Trả kết quả tính giá cho Checkout` (DH05) · M · manhhuy · P1

```markdown
Việc **Trả kết quả tính giá cho Checkout** thuộc Feature PROMO-5 (#81), module Promotion. Làm sau khi sale (#170), combo (#171), VIP (#172) đều có thật.

**Scope**
- Service tính giá duy nhất: gom các ưu đãi đang hợp lệ (sale/combo/VIP), so theo quy tắc #169 — chọn **một** ưu đãi giảm nhiều nhất.
- Endpoint preview trên giỏ (mở rộng `GET /api/v1/cart` của #149 hoặc `POST /api/v1/cart/quote`): trả giá gốc, tên ưu đãi, lý do, số tiền giảm, tổng tạm tính.
- Ghi nhận mức giảm vào `order_discount` khi tạo đơn (điểm nối cho CHK) — đối soát sau này.

**Out of scope**
- Áp số tiền vào đơn + mở Stripe — CHK-2 (task thay thế CHK-2b, mục 7).
- Giao diện hiển thị — WEB-9b.

**Acceptance criteria**
- **AC-1** Cả sale + combo + VIP cùng hợp lệ → trả đúng **một** ưu đãi giảm nhiều nhất; tên + số tiền khớp bảng ví dụ #169.
- **AC-2** Giỏ thử (`DEMO-X1-M-BLK` + `DEMO-HELMET`) trả đúng tên ưu đãi và mức giảm mong đợi.
- Đường lỗi:
- **AC-3** Ưu đãi hết hạn ngay trước khi tính → dùng giá gốc, không lỗi 500, ghi lý do.
- **AC-4** Giỏ người khác / không có quyền → `403`/`404`; không lộ dữ liệu.
- **AC-5** Không log token/mật khẩu, không trả trường nội bộ.

**Done when**
- `pytest` cho mọi AC (fixture = bảng ví dụ #169); PR có `Closes #173`.

Mã việc Sheet: `DH05` · Depends on: #170, #171, #172 · Milestone: CycleGo v1.0 · Triage: specified
```

### `WEB-9b Hiển thị giá ưu đãi và gợi ý combo` — **#228** (HN07) · M · hanhan · P1

Đã tạo 16/12+ để thay #142 (retire). Key `WEB-9b` vì `WEB-9a` đã dùng cho #142 (không tái sử dụng số trong cùng module).

```markdown
Việc **Hiển thị giá ưu đãi và gợi ý combo** thuộc Feature WEB-9 (#88), module Promotion (FE). Làm sau khi API ưu đãi (#170, #171) có thật để hiển thị dữ liệu thật.

**Scope**
- Giá gốc + giá sale trên danh sách (#139) và chi tiết sản phẩm (#140), dùng token/thành phần chung của `WEB-4b` (#137) theo `docs/design-system.md`.
- Điều kiện mua kèm: nhãn/gợi ý "mua kèm mũ để được giảm X" khớp cấu hình combo của admin.
- Trạng thái lỗi: API ưu đãi lỗi/hết hạn → hiện giá gốc + thông báo, không vỡ layout.

**Out of scope**
- Đổi biến thể cập nhật giá/tồn — `WEB-7b` (#212).
- Áp ưu đãi khi đặt hàng — CHK-2.
- Badge giá trong giỏ — WEB-3 (#63).

**UI mẫu**
- Figma: https://www.figma.com/design/Ciq91eTuCyaTRGcrWZGBGS/CycleGo — frame chi tiết sản phẩm / thẻ sản phẩm (cần chốt tên frame chính xác với hanhan trước khi làm).
- Ràng buộc token theo `docs/design-system.md` — không tự đặt màu/cỡ chữ mới (PRD §129).

**Acceptance criteria**
- **AC-1** Giá hiển thị khớp 100% với `GET /api/v1/promotions` ở cùng thời điểm (desktop 1366px và mobile 390px).
- **AC-2** Điều kiện mua kèm hiển thị đúng cấu hình combo đang hiệu lực; hết hạn → nhãn biến mất.
- Đường lỗi:
- **AC-3** API ưu đãi lỗi/timeout → giá gốc + thông báo nhẹ; không vỡ layout, không chặn mua hàng.
- **AC-4** Không log token, không hiển thị trường nội bộ.

**Done when**
- `npx tsc --noEmit` + `npm run build` pass; test/screenshot đối chiếu Figma; PR có `Closes #88`.

Mã việc Sheet: `HN07` · Depends on: #170 (PROMO-2a), #171 (PROMO-3a), #137 (WEB-4b), #140 (WEB-7a) · Milestone: CycleGo v1.0 · Triage: specified
```

## 7. Ticket retire + ticket thay thế ngoài Epic (phát hiện khi rà soát)

### #142 `WEB-9a` — retire
- Lý do: task nhỏ hơn bị block bởi #170/#171 (vi phạm quy tắc đánh số); body đã bị xoá từ trước.
- Scope chuyển sang **WEB-9b** (mục 6). Cách retire: trash ticket (như #210 trước đây) hoặc đánh dấu done + ghi chú thay thế — chốt với owner khi sync.

### #122 `CHK-2b Áp dụng ưu đãi vào số tiền phải trả` — đã retire + thay bằng `CHK-2d` **#229**
- Lý do: body hiện tại ghi `Depends on: #171, #173` — vi phạm quy tắc số (122 < 171/173).
- Đề xuất tạo task mới dưới Feature CHK-2 #56 (id mới > 173):

```markdown
Việc **Áp dụng ưu đãi vào tổng tiền đơn** thuộc Feature CHK-2 (#56), module Checkout (HH09). Thay thế CHK-2b #122 (retire do vi phạm quy tắc đánh số).

**Scope**
- Nối service tính giá của `PROMO-5a` (#173) vào luồng tạo đơn của `CHK-2a` (#121): giá gốc, mức giảm, phí giao, tổng cuối; ghi `order_discount`.
- Đảm bảo số tiền lưu vào đơn = số tiền mở phiên Stripe (PAY-1b #160).

**Out of scope**
- Quy tắc chọn ưu đãi — PROMO-1a #169.
- Hiển thị ưu đãi trên FE Checkout — task FE riêng (tạo sau, số lớn).

**Acceptance criteria**
- **AC-1** Giỏ có combo hợp lệ → đơn lưu giá gốc, tên ưu đãi, số tiền giảm, tổng cuối; ba giá trị trùng giữa API đơn và phiên Stripe.
- **AC-2** Khách VIP → mức giảm theo hạng, trùng API tính giá.
- Đường lỗi:
- **AC-3** Ưu đãi hết hạn trước khi xác nhận → dùng giá gốc, không lỗi 500, ghi lý do trong đơn.
- **AC-4** Không log token, không trả trường nội bộ.

**Done when**
- `pytest` cho mọi AC (seed ưu đãi từ #169); PR có `Closes #56`.

Mã việc Sheet: `HH09` · Depends on: #121, #171, #173 · Milestone: CycleGo v1.0 · Triage: specified
```

## 8. Kết quả đồng bộ (đã thực hiện 16/12+, owner duyệt "Sync toàn bộ")

- ✅ `tasks_update` #43 (body + assignee manhhuy) · #77–#81, #88 (tiêu đề + body + assignee) · #169–#173 (tiêu đề + body + assignee).
- ✅ Tạo **#228 WEB-9b** (assignee hanhan, subtask của #88) và **#229 CHK-2d** (assignee huuhuy, subtask của #56).
- ✅ Retire #142 và #122: đánh dấu done + ghi lý do + relation `duplicates` → #228 / #229 (theo mẫu #87).
- ✅ Relations `blocked`: 169←148 · 170←169 · 171←169,149 · 172←148,155,169 · 173←170,171,172 · 228←170,171,137,140 · 229←121,171,173. Subtask đã tồn tại sẵn cho cây cũ (409 khi tạo lại).
- ⚠️ Lưu ý kỹ thuật: gửi body **HTML** kèm `format=markdown` làm server sanitize thành `<!-- raw HTML omitted -->` (đã xảy ra với #56/#88 và đã khôi phục bằng markdown thuần) — mọi body gửi qua MCP phải là markdown thuần.
- ⚠️ Cần soát trên UI: edge `blocked` cũ không đọc được qua MCP (chỉ tạo/đọc được qua tạo mới), và expand `subtasks` của #43 trả rỗng dù quan hệ tồn tại — kiểm tra bằng giao diện kanban/list.
- Priority: giữ 0 (unset) cho tất cả, theo hiện trạng các ticket đã sync khác (#53, #118, #121…).

## 9. Gộp feature (lượt 2, 16/12+ — owner duyệt "gộp còn 2 BE + FE")

6 feature ban đầu mỗi cái chỉ có 1–2 Task — quá nhỏ so với định nghĩa "Feature cần nhiều PR". Cấu trúc cuối cùng của Epic Promotion #43:

| Feature | Vai | Mã việc | Task con |
| --- | --- | --- | --- |
| **#77 `PROMO-1 Ưu đãi và tính giá`** (BE, manhhuy) | feature gộp, thay #77–#81 cũ | `DH01 DH02 DH03 DH04 DH05` | #169 #170 #171 #172 #173 |
| **#88 `WEB-9 Giá ưu đãi và combo`** (FE, hanhan) | giữ nguyên | `HN07` | #228 |

Thao tác đã làm:
- #77: đổi tên + body gộp (Scope DH01–DH05, AC gộp, dòng Task list 5 task); assignee manhhuy giữ nguyên.
- Retire #78, #79, #80, #81: done + ghi lý do + relation `duplicates` → #77; sau đó owner yêu cầu "clear feature thừa" → **đã xoá hẳn (trash)** cùng #87 (bản trùng UI-6 cũ) — readback trả 404 "in the trash". Số #78–#81, #87 không tái sử dụng.
- Body task #170–#173: đổi tham chiếu "thuộc Feature PROMO-2/3/4/5 (#78–#81)" → "thuộc Feature PROMO-1 (#77) — gộp từ PROMO-2/3/4/5 16/12+".
- Subtask edge: xoá 78→170, 79→171, 80→172, 81→173; thêm 77→170/171/172/173 (77→169 đã có). Edge #88→#228 giữ nguyên.
- Dep giữa Task không đổi — vẫn hợp lệ quy tắc số.
- Lưu ý schema: `tasks_relations_delete` dùng trường `task` / `relationKind` / `otherTask` (khác tên với create).
