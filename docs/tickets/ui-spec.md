# UI-spec — Epic Storefront UI (#44) · rà soát + spec + break task

> Nguồn sự thật: FocusProject project 3. Nháp trước khi sync, theo `docs/ticket-templates/` +
> quy ước `docs/focusproject-tickets.md`. Mã việc Epic: `HN01 HN02 HN03 HN08 HN09`
> (`HN04`/`HN05` → PROD #35, `HN06` → CART #39, `HN07` → PROMO #43 — dời 16/12).
> Chủ trì: hanhan (toàn bộ FE Epic này).

## 1. Hiện trạng đã kiểm tra

| Ticket | Hiện trạng |
| --- | --- |
| #44 `Epic: Storefront UI` | **body rỗng**, không assignee |
| #82 `WEB-2 Token và thành phần dùng chung` | body chỉ còn note key — **note sai** ("đánh số lại thành WEB-4", thực tế WEB-4 giờ là giỏ #63; key đúng theo title là **WEB-2**) |
| #83 `WEB-5 Bố cục và trang chủ` | body chỉ còn note key (WEB-5 — đúng) |
| #86 `WEB-8 Nút thêm vào giỏ` | **đã vào trash từ trước** — hợp lý: nút thêm đã gộp vào `WEB-4` #63 (task `WEB-4b` #221) |
| #89 `WEB-10 Rà soát responsive và trạng thái` | **đã vào trash từ trước** — task con #143/#144 còn sống nhưng **mồ côi** (mất feature cha) |
| #136 `WEB-2a`, #137 `WEB-2b`, #138 `WEB-5a` | title đúng, **body rỗng** |
| #143 `TEST-11`, #144 `TEST-12` | title đúng, **body rỗng** |

Ghi chú ngoài Epic (chưa sửa): note key cũ trong body #55 ("WEB-1" → thực tế WEB-3) và #63
("WEB-3" → thực tế WEB-4) đã lệch sau đợt đổi số — sửa khi rà CART/CHK.

## 2. Rà phụ thuộc — vi phạm & cách khắc phục

Quy tắc: số lớn không block số nhỏ; quan hệ blocked chỉ giữa Task↔Task.

| Cạnh | Vấn đề | Khắc phục |
| --- | --- | --- |
| #138 WEB-5a ← #140/#139/#206? | `HN03` "mở được một sản phẩm từ trang chủ" cần trang chi tiết (#140) và API danh sách (#206) — đều **lớn hơn 138** | Tách: #138 giữ bố cục + điều hướng (dep #137); **tạo `WEB-5b`** (id mới) "Nối trang chủ với dữ liệu thật" deps #138, #139, #140, #206 |
| #143 TEST-11, #144 TEST-12 ← #150 (giỏ) | Rà responsive/thông báo phải phủ giỏ (#150 > 143/144) | **Retire #143, #144** → tạo **TEST-18** / **TEST-19** (id mới), deps đều trỏ số nhỏ hơn |
| Feature cha của #143/#144 (#89 WEB-10) đã trash | Số `WEB-10` đã dùng, không tái sử dụng | Tạo feature mới **`WEB-16 Rà soát responsive và trạng thái`** (max WEB = 15 → 16), cha của TEST-18/19 |

Chuỗi dep sau sửa (đều hợp lệ): #136 (không dep) → #137 ← #136 → #138 ← #137 → `WEB-5b` ←
#138, #139, #140, #206 → TEST-18 ← #138, #139, #140, #150, `WEB-5b` → TEST-19 ← #139, #140,
#150, #211, `WEB-5b`.

## 3. Kiểm chứng code (đã đọc)

- `fe/app/globals.css`: đang là token boilerplate Next.js (`--background`, Geist, Arial) — **chưa có token design-system nào**.
- `fe/app/layout.tsx`: boilerplate, metadata "Create Next App".
- `docs/design-system.md` mục 1: token Tailwind 4 hoàn chỉnh (`--color-brand-50…900`, neutral, danger; quy ước component chỉ dùng tên token, không hex).
- Kết luận: #136 là việc thật (thay token), #137 dựng component từ 0, #138 dựng layout + trang chủ.

## 4. Body Epic #44 (sync bằng format=markdown)

```markdown
Giao diện cửa hàng theo design-system: token và thành phần dùng chung, bố cục trang chủ, rà responsive và trạng thái trống. `HN04`/`HN05` đã dời sang Epic PROD #35 (`WEB-6` #84, `WEB-7` #85), `HN06` sang CART #39 (`WEB-4` #63), `HN07` sang PROMO #43 (`WEB-9` #88) — không thuộc Epic UI nữa.

**Scope**
- Theme + kiểu chữ: bảng màu có mã màu, cỡ chữ, trạng thái nút mua, quy tắc hiển thị giá gốc/giảm (`HN01`).
- Màn hình + thành phần chung dùng được cho desktop và mobile (`HN02`).
- Trang chủ: bố cục + điều hướng đến xe, phụ kiện, tài khoản, giỏ; mở được một sản phẩm từ trang chủ (`HN03`).
- Rà mobile/desktop 390/1366: đọc giá, đổi size, thêm giỏ, thấy nút đặt hàng (`HN08`).
- Thông báo: đang tải, hết hàng, tìm kiếm rỗng đều có thông báo + thao tác tiếp theo (`HN09`).

**Out of scope**
- Màu/cỡ chữ mới ngoài `docs/design-system.md` — frontend không tự đặt (PRD §129).
- Danh mục/chi tiết xe — PROD #35; giỏ — CART #39; ưu đãi — PROMO #43; quản trị — ADMIN #45.
- PWA, offline, thông báo push.

Mã việc Sheet: `HN01 HN02 HN03 HN08 HN09` · Milestone: CycleGo v1.0 · Triage: specified
```

## 5. Body Feature (2 giữ + 1 mới)

### #82 — `WEB-2 Token và thành phần dùng chung` (HN01, HN02)

```markdown
Feature FE thuộc module **Storefront UI**. Key cũ: `UI-1` — key hiện tại `WEB-2` (note cũ trong body ghi "WEB-4" là lỗi thời; WEB-4 giờ là giỏ #63).

**Scope**
- Token design-system vào code: màu brand/neutral/danger, cỡ chữ, trạng thái nút mua, quy tắc hiển thị giá gốc/giảm (`HN01`).
- Thành phần dùng chung dùng được desktop + mobile: nút, ô nhập, card, badge, giá, skeleton, empty state, khung header/footer (`HN02`).

**Out of scope**
- Trang cụ thể — `WEB-5` #83 và feature WEB khác.
- Thêm/đổi token ngoài `docs/design-system.md`.

**Acceptance criteria** (khi mọi Task con đã merge)
- **AC-1** Component chỉ dùng tên token (`bg-brand-600`, `text-danger-600`…), không viết hex — đúng `docs/design-system.md` mục 1.
- **AC-2** Thành phần hiển thị đúng ở 390px và 1366px, không vỡ layout.

**Done when**
- Mọi Task con đã đóng; một người không phải tác giả dựng được một màn mới chỉ bằng component + token.

Task: `WEB-2a` #136 (chốt theme và kiểu chữ) · `WEB-2b` #137 (vẽ màn hình và thành phần chung).
Mã việc Sheet: `HN01 HN02` · Milestone: CycleGo v1.0 · Triage: specified
```

### #83 — `WEB-5 Bố cục và trang chủ` (HN03)

```markdown
Feature FE thuộc module **Storefront UI**. Key cũ: `UI-2` — key hiện tại `WEB-5`.

**Scope**
- Bố cục khung cửa hàng (header, điều hướng, footer) và trang chủ: section xe nổi bật, phụ kiện, link đến danh mục/giỏ/tài khoản (`HN03`).
- Trang chủ đọc dữ liệu thật từ API danh sách sản phẩm; mở được một sản phẩm từ trang chủ.

**Out of scope**
- Component nền — `WEB-2` #82.
- Trang danh mục/chi tiết — PROD #35 (`WEB-6` #84, `WEB-7` #85).

**Acceptance criteria** (khi mọi Task con đã merge)
- **AC-1** Từ trang chủ đi được đến danh mục, phụ kiện, tài khoản, giỏ; mở được một sản phẩm.
- **AC-2** Section sản phẩm render từ API thật, không dữ liệu cứng.

**Done when**
- Mọi Task con đã đóng; kiểm tra thủ công trên URL demo được.

Task: `WEB-5a` #138 (bố cục và điều hướng) · `WEB-5b` (mới — nối dữ liệu thật, xem mục 6).
Mã việc Sheet: `HN03` · Milestone: CycleGo v1.0 · Triage: specified
```

### MỚI — `WEB-16 Rà soát responsive và trạng thái` (HN08, HN09)

Feature cha mới cho 2 task rà soát, thay `WEB-10` #89 (đã trash — số không tái sử dụng; max WEB = 15 → 16).

```markdown
Feature FE thuộc module **Storefront UI**. Thay `WEB-10` #89 (đã trash 16/12+; số `WEB-10` không tái sử dụng).

**Scope**
- Rà mobile/desktop 390/1366 trên các màn storefront: đọc giá, đổi size, thêm giỏ, thấy nút đặt hàng (`HN08`).
- Thông báo: đang tải, hết hàng, tìm kiếm rỗng có thông báo + thao tác tiếp theo (`HN09`).

**Out of scope**
- Sửa UI theo mướng mới — màu/cỡ chữ ngoài design-system không cho phép.
- Trang quản trị — ADMIN #45.

**Acceptance criteria** (khi mọi Task con đã merge)
- **AC-1** Không màn nào vỡ layout ở 390/1366; mọi trạng thái đặc biệt có thông báo + thao tác tiếp theo.

**Done when**
- Mọi Task con đã đóng; bảng rà soát lưu trong ticket/repo.

Task: `TEST-18` (rà mobile và desktop) · `TEST-19` (rà thông báo và trạng thái trống).
Mã việc Sheet: `HN08 HN09` · Milestone: CycleGo v1.0 · Triage: specified
```

## 6. Body Task (3 giữ + 3 mới)

### #136 — `WEB-2a Chốt theme và kiểu chữ` (HN01) · S · hanhan

```markdown
Việc **Chốt theme và kiểu chữ** thuộc Feature WEB-2 (#82), module Storefront UI. Việc FE đầu tiên — không có dep.

**Scope**
- Thay token boilerplate trong `fe/app/globals.css` bằng token `docs/design-system.md` mục 1 qua `@theme` (Tailwind 4): `--color-brand-50/100/200/400/600/700/900`, neutral, danger, thang cỡ chữ.
- Đổi font: bỏ Geist/Arial, dùng font theo design-system qua `next/font`.
- Class trạng thái nút mua: hover / pressed / disabled theo bảng trạng thái design-system.

**Out of scope**
- Component — `WEB-2b` #137.
- Thêm màu/cỡ chữ mới ngoài design-system (PRD §129).

**UI mẫu**
- Figma: https://www.figma.com/design/Ciq91eTuCyaTRGcrWZGBGS/CycleGo — frame style guide/token (chốt tên frame chính xác với hanhan trước khi làm).

**Acceptance criteria**
- **AC-1** `bg-brand-600`, `text-danger-600`… render đúng mã màu trong design-system.md; không hex trong component.
- **AC-2** Nút mua có đủ trạng thái hover/pressed/disabled theo token.
- **AC-3** `npx tsc --noEmit` + `npm run build` pass.

**Done when**
- Có screenshot đối chiếu design-system; PR liệt kê file đổi.

Mã việc Sheet: `HN01` · Depends on: (không) · Milestone: CycleGo v1.0 · Triage: specified
```

### #137 — `WEB-2b Vẽ màn hình và thành phần chung` (HN02) · M · hanhan

```markdown
Việc **Vẽ màn hình và thành phần chung** thuộc Feature WEB-2 (#82), module Storefront UI. Làm sau khi token sẵn sàng (#136).

**Scope**
- Component dùng chung trong `fe/`: Button (4 trạng thái), Input, Card, Badge, `Price` (giá gốc/giảm theo quy tắc HN01), Skeleton, EmptyState, Header + Footer khung.
- Mọi component dùng token của #136, responsive ở 390 và 1366px.

**Out of scope**
- Nội dung trang cụ thể — các feature WEB khác.
- Logics gọi API — task của từng feature.

**UI mẫu**
- Figma: https://www.figma.com/design/Ciq91eTuCyaTRGcrWZGBGS/CycleGo — frames thành phần chung (chốt tên frame với hanhan).
- Ràng buộc token theo `docs/design-system.md`.

**Acceptance criteria**
- **AC-1** Các component import và dựng được một khối màn hoàn chỉnh chỉ bằng component + token.
- **AC-2** Không component nào chứa hex/cỡ chữ ngoài token; hiển thị đúng 2 bề rộng.
- Đường lỗi:
- **AC-3** `npx tsc --noEmit` + `npm run build` pass.

**Done when**
- PR liệt kê component; screenshot đối chiếu Figma.

Mã việc Sheet: `HN02` · Depends on: #136 (WEB-2a) · Milestone: CycleGo v1.0 · Triage: specified
```

### #138 — `WEB-5a Dựng bố cục và điều hướng` (HN03) · M · hanhan

```markdown
Việc **Dựng bố cục và điều hướng** thuộc Feature WEB-5 (#83), module Storefront UI. Làm sau khi có component chung (#137). Phần nối dữ liệu thật tách sang `WEB-5b` (task mới) để không phụ thuộc ticket số lớn hơn.

**Scope**
- Root layout: Header (logo, điều hướng xe/phụ kiện/tài khoản/giỏ, badge giỏ — badge nối số ở `WEB-4b` #221) + Footer theo design-system.
- Trang chủ khung: hero, section xe nổi bật, section phụ kiện, CTA — dữ liệu mẫu tĩnh, đánh dấu chỗ nối API.
- Route khung cho các đích điều hướng (link tĩnh, chưa nối dữ liệu).

**Out of scope**
- Dữ liệu thật từ API — `WEB-5b`.
- Trang danh mục/chi tiết — `WEB-6` #84, `WEB-7` #85.

**UI mẫu**
- Figma: https://www.figma.com/design/Ciq91eTuCyaTRGcrWZGBGS/CycleGo — frame trang chủ + khung (chốt tên frame với hanhan).

**Acceptance criteria**
- **AC-1** Từ mọi trang đi được đến xe, phụ kiện, tài khoản, giỏ qua header/footer.
- **AC-2** Trang chủ đủ section theo frame Figma, không vỡ layout 2 bề rộng.
- **AC-3** `npx tsc --noEmit` + `npm run build` pass.

**Done when**
- PR có screenshot desktop + mobile.

Mã việc Sheet: `HN03` (phần bố cục) · Depends on: #137 (WEB-2b) · Milestone: CycleGo v1.0 · Triage: specified
```

### MỚI — `WEB-5b Nối trang chủ với dữ liệu thật` (HN03) · S · hanhan

Task mới (id sẽ > deps) để khắc phục vi phạm đánh số: `HN03` "mở được một sản phẩm từ trang chủ" cần trang chi tiết (#140) và API danh sách (#206) — đều lớn hơn #138.

```markdown
Việc **Nối trang chủ với dữ liệu thật** thuộc Feature WEB-5 (#83), module Storefront UI. Thay phần nối API tách khỏi `WEB-5a` #138 (tạo 16/12+ để tuân quy tắc đánh số).

**Scope**
- Section xe nổi bật / phụ kiện trên trang chủ render từ `GET /api/v1/products` (PROD-1b #206).
- Link sản phẩm trên trang chủ mở đúng trang chi tiết `WEB-7a` #140.

**Out of scope**
- Bố cục/khung — `WEB-5a` #138.
- Lọc/trang danh sách — `WEB-6b` #211.

**UI mẫu**
- Figma: https://www.figma.com/design/Ciq91eTuCyaTRGcrWZGBGS/CycleGo — frame trang chủ (dạng có dữ liệu).

**Acceptance criteria**
- **AC-1** Từ trang chủ mở được một sản phẩm → trang chi tiết mở đúng sản phẩm đó.
- **AC-2** Section sản phẩm render từ API thật (không còn dữ liệu cứng của #138).
- Đường lỗi:
- **AC-3** API lỗi/rỗng → hiện EmptyState (#137), không vỡ layout.

**Done when**
- `npx tsc --noEmit` + `npm run build` pass; PR có `Closes #83`.

Mã việc Sheet: `HN03` (phần nối dữ liệu) · Depends on: #138 (WEB-5a), #139 (WEB-6a), #140 (WEB-7a), #206 (PROD-1b) · Milestone: CycleGo v1.0 · Triage: specified
```

### MỚI — `TEST-18 Rà mobile và desktop` (HN08) · S · hanhan

Thay `TEST-11` #143 (retire — cần rà cả giỏ #150 nhưng 150 > 143).

```markdown
Việc **Rà mobile và desktop** thuộc Feature WEB-16, module Storefront UI (`HN08`). Thay `TEST-11` #143 (retire 16/12+ do vi phạm quy tắc đánh số).

**Scope**
- Rà các màn storefront ở 390px và 1366px: danh sách (#139), chi tiết (#140), giỏ (#150), trang chủ (#138 + WEB-5b): đọc được giá, đổi size, thêm giỏ, thấy nút đặt hàng.
- Ghi bảng rà soát (màn × bề rộng × kết quả) vào ticket/repo; lỗi nghiêm trọng mở BUG.

**Out of scope**
- Thông báo/trạng thái trống — `TEST-19`.
- Sửa style ngoài token.

**UI mẫu**
- Figma: https://www.figma.com/design/Ciq91eTuCyaTRGcrWZGBGS/CycleGo — đối chiếu theo từng màn đã làm.

**Acceptance criteria**
- **AC-1** Không màn nào trong phạm vi vỡ layout ở 390/1366; đọc được giá, đổi size, thêm giỏ, thấy nút đặt hàng ở cả hai bề rộng.
- **AC-2** Bảng rà soát lưu lại, mỗi lỗi có screenshot hoặc bước tái hiện.

**Done when**
- Bảng rà soát hoàn tất; PR chỉ chứa fix nhỏ nếu có (lỗi lớn mở BUG riêng).

Mã việc Sheet: `HN08` · Depends on: #138, #139, #140, #150 (WEB-4a), WEB-5b · Milestone: CycleGo v1.0 · Triage: specified
```

### MỚI — `TEST-19 Rà thông báo và trạng thái trống` (HN09) · S · hanhan

Thay `TEST-12` #144 (retire — cùng lý do #143).

```markdown
Việc **Rà thông báo và trạng thái trống** thuộc Feature WEB-16, module Storefront UI (`HN09`). Thay `TEST-12` #144 (retire 16/12+ do vi phạm quy tắc đánh số).

**Scope**
- Kiểm từng trạng thái đặc biệt: đang tải (skeleton), hết hàng, tìm kiếm rỗng (#211), giỏ rỗng (#150), API lỗi — mỗi trạng thái có thông báo + thao tác tiếp theo.
- Ghi bảng kết quả vào ticket/repo; thiếu chỗ nào mở BUG hoặc task bổ sung.

**Out of scope**
- Bề rộng màn hình — `TEST-18`.
- Thông báo push.

**UI mẫu**
- Figma: https://www.figma.com/design/Ciq91eTuCyaTRGcrWZGBGS/CycleGo — frame trạng thái trống/thông báo (chốt tên frame với hanhan).

**Acceptance criteria**
- **AC-1** Mọi trạng thái đặc biệt trong phạm vi có thông báo rõ + thao tác tiếp theo (VD: "Xóa bộ lọc", "Tiếp tục mua sắm").
- **AC-2** Bảng rà soát lưu lại, mỗi thiếu sót có bước tái hiện.

**Done when**
- Bảng rà soát hoàn tất; PR chỉ chứa fix nhỏ nếu có.

Mã việc Sheet: `HN09` · Depends on: #139, #140, #150 (WEB-4a), #211 (WEB-6b), WEB-5b · Milestone: CycleGo v1.0 · Triage: specified
```

## 7. Kế hoạch đồng bộ lên FocusProject (CHỜ DUYỆT — chưa ghi gì)

1. `tasks_update` **#44** — body mục 4 + assignee hanhan (id 8).
2. `tasks_update` **#82** — body mục 5 (sửa note key sai WEB-4 → WEB-2) + assignee hanhan.
3. `tasks_update` **#83** — body mục 5 + assignee hanhan.
4. `tasks_update` **#136, #137, #138** — body mục 6 + assignee hanhan.
5. `tasks_create` **WEB-16 Rà soát responsive và trạng thái** — feature cha của TEST-18/19, subtask của #44.
6. `tasks_create` **WEB-5b Nối trang chủ với dữ liệu thật** — subtask của #83.
7. Retire **#143, #144** (done + duplicates) → `tasks_create` **TEST-18**, **TEST-19** — subtask của WEB-16.
8. `tasks_relations_create` — subtask: 44→82, 44→83, 44→WEB-16; 82→136, 82→137; 83→138, 83→WEB-5b; WEB-16→TEST-18/19. Blocked: 137←136; 138←137; WEB-5b←138,139,140,206; TEST-18←138,139,140,150,WEB-5b; TEST-19←139,140,150,211,WEB-5b.
9. Assignee hanhan cho mọi ticket mới.

Không đồng bộ gì cho đến khi owner xác nhận.

## 8. Kết quả đồng bộ (đã thực hiện 16/12+, owner duyệt "Sync toàn bộ")

- ✅ #44 body + assignee hanhan; #82 body (sửa note key WEB-4 → WEB-2); #83, #136, #137, #138 body + assignee.
- ✅ Tạo **#234 WEB-16** (feature rà soát, subtask #44) · **#235 WEB-5b** (subtask #83) · **#236 TEST-18** · **#237 TEST-19** (subtask #234) — assignee hanhan, dep/subtask đầy đủ.
- ✅ Retire #143, #144 (done + duplicates → #236/#237).
- ✅ Quét lại toàn project: **0 vi phạm** quy tắc số theo body `Depends on`.
- Ghi chú: #86 (WEB-8), #89 (WEB-10) đã trash từ trước, giữ nguyên; note key stale ở #55/#63 (ngoài epic) chờ rà CART/CHK.
