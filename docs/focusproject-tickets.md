# CycleGo — Bản đồ ticket trên FocusProject

> **Từ 16/12/2026:** các file đặc tả trong repo (`docs/tickets/*`, `docs/ticket-templates/*`) sẽ bị
> xóa — **ticket trên FocusProject là nguồn sự thật duy nhất** cho đặc tả (mô tả, scope, AC, done
> when nằm trực tiếp trong body). Không link ticket ra file spec nào trong repo. Doc này giữ vai
> trò bản đồ + quy ước.

| Mục | Giá trị |
| --- | --- |
| Công cụ | FocusProject (Vikunja), dự án `CNF · CycleGo-Nextjs-FastAPI` (project id 3) |
| Milestone | [#18](https://focusproject.manhhuy.io.vn/tasks/18) — `Milestone: CycleGo v1.0`, hạn 11/01/2027 |
| Epic | **16 Epic = 16 module**, mỗi Epic là subtask của milestone #18 |
| Phủ việc | 90/90 mã việc trong Google Sheet, mỗi mã thuộc đúng một module |
| Mẫu ticket | [`docs/ticket-templates/`](ticket-templates/README.md) — quy ước chính thức cho mọi ticket |
| Kết nối agent | MCP `focusproject` trong `~/.pi/agent/mcp.json` → `https://focusproject.manhhuy.io.vn/api/v2/mcp` |
| Cập nhật | 17/12/2026 — sync assignee theo Google Sheet (8 epic + 9 feature + 19 task; sửa #216, #250) và áp dụng nguyên tắc **task FE và task BE không block lẫn nhau**: xoá 33 cạnh FE↔BE (chi tiết `tickets/task-code-audit.md` mục 8b) |

Ticket trên FocusProject theo đúng quy ước trong [`ticket-templates/README.md`](ticket-templates/README.md):
loại ticket là **label** (`MILESTONE`, `EPIC`, `FEATURE`, `TASK`, `BUG`), cấp cha dùng quan hệ subtask,
phụ thuộc dùng "blocked by", và **mỗi Epic là một module**. Trạng thái tiến độ vẫn theo Google Sheet.

**Hiện trạng nội dung:** milestone `#18` và 16 Epic `#34`–`#49` đã spec + gán assignee
([`milestone-18-cyclego-v1.md`](tickets/milestone-18-cyclego-v1.md), [`epics-spec.md`](tickets/epics-spec.md)).
15 Epic cụm tính năng cũ `#19`–`#33` (CNF-2–CNF-16) đã **xóa hẳn** (trash + purge) ngày 16/12/2026.
Feature + Task: đợt 1 (DB, PROD, INV, CHK — 7 Feature + 9 Task) đã spec + gán Hữu Huy theo
[`feature-task-specs.md`](tickets/feature-task-specs.md); các cụm còn lại (AU, CART, ORD, PAY, MAIL,
PROMO, UI, ADMIN, RAG, DEPLOY, QA, DOC) vẫn còn body trống. 16/12+ (lượt 2): **PROMO gộp 5 feature BE thành `PROMO-1` #77** (`DH01`–`DH05`; #78–#81 + #87 đã xoá hẳn trash sau khi gộp; task #169–#173 giữ nguyên dep) và giữ `WEB-9` #88 cho FE (`HN07`, task #228 thay #142 đã retire); thay thế `CHK-2b` #122 bằng `CHK-2d` #229 (vi phạm quy tắc đánh số). Chi tiết: `tickets/promotion-spec.md`. 16/12+ (lượt 3): **Storefront UI #44 đã spec**: `WEB-2` #82 (`HN01 HN02`, task #136 #137), `WEB-5` #83 (`HN03`, task #138 + #235 `WEB-5b` nối dữ liệu thật), mới `WEB-16` #234 (`HN08 HN09`, task #236 #237 thay TEST-11/12 #143/#144 đã retire); #86 (WEB-8), #89 (WEB-10) đã trash. Chi tiết: `tickets/ui-spec.md`. Nội dung đặc tả cũ lưu ở Agent Drive
`/CycleGo-Nextjs-FastAPI/archive/focusproject-tickets-full-backup-2026-12-15.json`.

**Ràng buộc của FocusProject:** mỗi ticket chỉ giữ **một** label (gắn label thứ hai sẽ gỡ label cũ), nên
loại ticket dùng label `MILESTONE/EPIC/FEATURE/TASK`, còn priority dùng trường số (`P0` = 4–5, `P1` = 3,
`P2` = 2) và triage ghi bằng dòng `Triage: agent-ready|specified` trong body khi cần.

## Milestone

`#18 · Milestone: CycleGo v1.0` — mô tả gồm một đoạn tổng quan và **Exit conditions** (9 điều kiện
quan sát được, mỗi điều kiện ghi kèm cách quan sát và mã việc đo), không có acceptance criteria	heo đúng `milestone.md`. Bản spec đầy đủ: [`docs/tickets/milestone-18-cyclego-v1.md`](tickets/milestone-18-cyclego-v1.md).

## Bảng Epic và prefix

Prefix dùng để đặt key cho Feature/Task/Bug: Feature `AU-1`, Task `AU-1a`, Bug `PAY-B1`.

**Cấu trúc cây (chốt lại 16/12/2026):** mỗi **Epic = một module chức năng**; bên trong là các
**Feature chức năng thuộc module đó** (cả feature API lẫn feature giao diện); bên trong Feature là
các **Task cả FE lẫn BE**. Epic UI #44 chỉ còn feature giao cắt không gắn module nào (WEB-4 design
system, WEB-5 trang chủ, WEB-10 rà responsive).

**Quy ước key theo bản chất việc (chốt lại 16/12/2026):**
- **Feature FE** → `WEB-<n>` đánh số tăng dần toàn dự án (hiện WEB-1–WEB-13); feature khác giữ key
  module (`AU-1`, `CHK-2`…).
- **Task BE** → key module, kể cả khi feature cha là feature WEB (VD: API hồ sơ trong WEB-2 →
  `AU-4a` #130).
- **Task FE** → key `WEB-*`: dưới feature WEB là `WEB-<n>a/b/c` (theo số feature cha); dưới feature
  module là số WEB tăng dần toàn dự án tiếp theo (`WEB-14` #213, `WEB-15` #214…). Bộ đếm WEB dùng
  chung cho feature FE và task FE độc lập — số mới luôn là max hiện có + 1.

**Thứ tự ưu tiên spec/thực hiện (owner chốt 16/12/2026):** Database → **Auth** → Product →
Inventory → Checkout → các module còn lại. Epic Auth #38 đặt ngay sau Epic Database #34.

| Epic | Prefix | Module | Ticket | Việc | Chủ trì | Mã việc (Sheet) |
| --- | --- | --- | --- | --- | --- | --- |
| [DB](https://focusproject.manhhuy.io.vn/tasks/34) | `DB` | Database | #34 | 2 | Hồ Hữu Huy | `HH01 HH02` |
| [PROD](https://focusproject.manhhuy.io.vn/tasks/35) | `PROD` | Product | #35 | 2 API + 2 UI | Hồ Hữu Huy + Cao Thị Hân | `HH03 HH04` + `HN04 HN05` (WEB-6, WEB-7; đổi tên epic từ "Product API" thành "Product" 16/12/2026) |
| [INV](https://focusproject.manhhuy.io.vn/tasks/36) | `INV` | Inventory | #36 | 2 | Hồ Hữu Huy | `HH05 HH06` |
| [CHK](https://focusproject.manhhuy.io.vn/tasks/37) | `CHK` | Checkout | #37 | 3 | Hồ Hữu Huy | `HH07 HH08 HH09` |
| [AU](https://focusproject.manhhuy.io.vn/tasks/38) | `AU` | Auth | #38 | 9 | Trần Đặng Tuấn Khanh | `TK01 TK02 TK03 TK04 TK05 TK06 TK07 TK08 TK09` |
| [CART](https://focusproject.manhhuy.io.vn/tasks/39) | `CART` | Cart | #39 | 3 + 1 UI | Trần Minh Chiến + Cao Thị Hân | `MC02 MC03 MC09` + `HN06` (WEB-8 dời vào từ 16/12/2026) |
| [ORD](https://focusproject.manhhuy.io.vn/tasks/40) | `ORD` | Order | #40 | 6 | Trần Minh Chiến | `MC01 MC04 MC05 MC06 MC07 MC08` |
| [PAY](https://focusproject.manhhuy.io.vn/tasks/41) | `PAY` | Payment | #41 | 5 | Võ Minh Hoàng | `MH01 MH02 MH03 MH04 MH05` |
| [MAIL](https://focusproject.manhhuy.io.vn/tasks/42) | `MAIL` | Email | #42 | 3 | Võ Minh Hoàng | `MH06 MH07 MH08` |
| [PROMO](https://focusproject.manhhuy.io.vn/tasks/43) | `PROMO` | Promotion | #43 | 5 + 1 UI | Trần Đình Mạnh Huy + Cao Thị Hân | `DH01 DH02 DH03 DH04 DH05` + `HN07` (WEB-9 dời vào từ 16/12/2026) |
| [UI](https://focusproject.manhhuy.io.vn/tasks/44) | `UI` | Storefront UI | #44 | 5 | Cao Thị Hân | `HN01 HN02 HN03 HN08 HN09` — chỉ giữ feature giao cắt (WEB-4, WEB-5, WEB-10); HN04 HN05 → PROD, HN06 → CART, HN07 → PROMO (16/12/2026) |
| [ADMIN](https://focusproject.manhhuy.io.vn/tasks/45) | `ADMIN` | Admin | #45 | 6 | Nguyễn Thị Vy Hậu | `VH01 VH02 VH03 VH04 VH05 VH10` |
| [RAG](https://focusproject.manhhuy.io.vn/tasks/46) | `RAG` | RAG | #46 | 4 | Võ Nguyễn Đại Hiếu | `HI04 HI05 HI06 HI07` |
| [DEPLOY](https://focusproject.manhhuy.io.vn/tasks/47) | `DEPLOY` | Deploy | #47 | 5 | Võ Nguyễn Đại Hiếu | `HI01 HI02 HI03 HI08 HI09` |
| [QA](https://focusproject.manhhuy.io.vn/tasks/48) | `QA` | QA | #48 | 7 | Nguyễn Thị Vy Hậu | `VH07 VH08 VH09 VH11 HN12 MC11 MH10` |
| [DOC](https://focusproject.manhhuy.io.vn/tasks/49) | `DOC` | Documentation & Demo | #49 | 19 | Vy Hậu + Đại Hiếu | `VH06 VH12 VH13 VH14 HH10 MC10 MH09 DH06 HI10 TK10 HN10 HI11 HI12 HI13 HI14 HH11 TK11 HN11 DH07` |

## Quy ước khi tạo ticket mới — chuẩn "Epic Admin" (chốt 16/12+, áp dụng cho mọi epic còn lại)

Chuẩn này rút ra từ lượt spec Epic Admin #45 (2 lượt sync, 0 vi phạm đánh số) — áp dụng nguyên văn
khi triển khai các epic chưa spec: **RAG #46, DEPLOY #47, QA #48, DOC #49**.

### 1. Cây ticket chuẩn

```
Milestone #18 (CycleGo v1.0)
└─ Epic (1 module, key EPIC)
   └─ Feature (1 chức năng chính của module, key <PREFIX>-<n>)
      └─ Task (1 chức năng nhỏ ~20–30 file = 1 PR)
         ├─ Task BE  → key <PREFIX>-<n><chữ>        (VD ADMIN-3a)
         ├─ Task FE  → key WEB-<m><chữ>              (VD WEB-18a, WEB-18b)
         └─ Task test/chạy thử → TEST-<xx> hoặc <PREFIX>-<n><chữ> (không dùng WEB)
```

- **Epic**: đúng một module; body = 1 đoạn mô tả + `## Scope` (mỗi bullet một Feature, kèm mã việc
  Sheet + số ticket) + `## Out of scope` + dòng `Milestone: CycleGo v1.0`; **không** AC, không
  `Done when`; gán assignee = người chủ trì epic (áp cho cả cây con).
- **Feature**: key `<PREFIX>-<n>`, tiêu đề `<PREFIX>-<n> <Danh từ cụm>`; **một Epic khép kín cả API
  lẫn màn hình** — feature chứa cả task BE lẫn task FE của đúng một chức năng. Body = Mô tả +
  `## Scope` (liệt kê task con kèm key + id) + `## Out of scope` (kèm epic/ticket nhận phần việc) +
  footer `Mã việc Sheet · Milestone · Triage: specified`.
- **Task**: một chức năng nhỏ, **~20–30 file, vừa đủ một PR**; tách theo tầng, không trộn BE + FE
  trong một task (trừ khi phần còn lại quá nhỏ). Mỗi task có AC kiểm thử được (AC-1… + mục "Đường
  lỗi"), `Done when`, footer `Mã việc Sheet: <code> · Depends on: #… · Milestone · Triage: specified`.

### 2. Cách cấp số

- **Task BE / chạy thử**: giữ key module `<PREFIX>-<n><chữ>` (ADMIN-2a, ADMIN-6b…). Chữ tăng dần
  trong feature; số không tái sử dụng kể cả khi ticket đã retire.
- **Task FE**: cấp **một số `WEB-<m>` cho cụm màn hình FE của mỗi feature** — số tăng dần theo toàn
  dự án (theo ticket id, không theo epic), các task FE trong cùng feature dùng chung số kèm chữ:
  `WEB-<m>a`, `WEB-<m>b`… (VD ADMIN-3 → WEB-18a Bảng sản phẩm, WEB-18b Form tạo/sửa). Nếu feature
  chỉ có 1 task FE vẫn kèm chữ (`WEB-17a`) — đồng bộ với tiền lệ `WEB-12a`.
- Số `WEB-<m>` đã cấp không tái sử dụng, kể cả khi cụm task đã retire (WEB-16 #234 đã trash — số
  16 bỏ hóng, số kế tiếp là 17). Key cũ (`ADMIN-2b`…) giữ trong body task dưới dòng "Key cũ" để truy vết.
- Task test tự động: key `TEST-<xx>` tăng dần toàn dự án, **nằm trong feature mà nó kiểm thử**
  (không lập feature test riêng); task chạy thử thủ công cuối feature/epic giữ key module
  (VD `ADMIN-6b Chạy thử…`).

### 3. Body chuẩn từng cấp

- **Task BE**: `## Scope` (route/endpoint + mã lỗi + log), AC đánh số (`AC-1`…; đường lỗi gạch đầu
  dòng "Đường lỗi:"), `Done when` (pytest/test nào, PR `Closes #id`).
- **Task FE**: thêm mục **"UI mẫu"** — link Figma `https://www.figma.com/design/Ciq91eTuCyaTRGcrWZGBGS/CycleGo`
  + tên frame + ràng buộc token `docs/design-system.md` (không tự đặt màu/cỡ chữ mới); AC màn hình
  đánh dấu `(manual)` kèm người kiểm; test unit cho form/logic.
- **Task chạy thử**: mô tả các bước đối chiếu + ghi kết quả vào Google Sheet và ticket; lỗi phát
  hiện mở BUG riêng.
- **Không dùng checklist `- [ ]`** trong body; AC viết dạng `**AC-n**`.
- **Body footer chuẩn**: `Mã việc Sheet: <code>VH03</code> · Depends on: #x · #y · Milestone: CycleGo v1.0 · Triage: specified`.

### 4. Phụ thuộc, đánh số, retire

- **Quan hệ blocked chỉ giữa Task với Task**; thứ tự Epic/Feature thể hiện qua cây subtask.
- **Quy tắc sắt: ticket số lớn không block ticket số nhỏ.** Dep của task mới luôn trỏ về id nhỏ hơn.
- Blocker phát hiện sau (task cần dep số lớn hơn mình) → **retire task cũ, tạo task thay thế số
  lớn hơn**, giữ mã việc + scope (tiền lệ: #133 → TEST-17 #233; #185 → ADMIN-6b #248).
- **Retire**: `done = true` + relation `duplicates` → task thay thế + ghi chú retire đầu body
  (nêu lý do + task thay thế). Không xoá relation cũ trên ticket đã retire nếu không cần.

### 5. Label

- Đúng một label loại: `EPIC` / `FEATURE` / `TASK` / `BUG` / `MILESTONE`. Thực tế toàn project chỉ
  dùng label loại (122 task = `TASK`); **không** gắn priority, **không** dùng label `specified`
  (triage ghi chữ trong footer body). Ticket tạo mới luôn gắn label loại ngay khi tạo.

### 6. Quy trình spec một epic (5 bước)

1. **Rà hiện trạng**: GET từng ticket trong epic (epic, feature, task) — ghi title/desc/relations;
   đối chiếu key gốc từ backup Agent Drive `archive/epic-spec-full-before-templates.json` + bảng
   mã ở `tickets/task-code-audit.md`.
2. **Kiểm chứng code**: đọc repo thật (endpoint nào đã có, model nào đã có, FE còn boilerplate
   không) — scope/AC phải bám code, không bám nhớ.
3. **So nháp** `docs/tickets/<module>-spec.md`: hiện trạng → rà phụ thuộc (bảng cạnh dep, chỉ ra
   vi phạm + cách khắc phục) → kiểm chứng code → spec từng feature + task (bảng cây) → thứ tự
   thực hiện → bảng kế hoạch ghi.
4. **Duyệt trước từng thao tác ghi** lên FocusProject (update/create/retire) — trình bày nội dung
   rồi mới gọi tool.
5. **Sync + kiểm lại**: sau ghi, GET lại từng ticket đối chiếu (title/body/dep/assignee/label);
   cập nhật `focusproject-tickets.md` (mục Lịch sử cấu trúc + bảng WEB) và lưu bản spec lên Agent
   Drive `/CycleGo-Nextjs-FastAPI/docs/tickets/`.

## Bảng mã FE (WEB-XX)

Đánh số theo ticket id tăng dần; key cũ chỉ dùng để truy vết. Từ chuẩn "Epic Admin" (16/12+): mỗi
**feature cần màn hình FE** được cấp một số `WEB-<m>` cho cụm task FE của nó — task cụ thể mang
`WEB-<m>a/b/c` (kể cả khi feature chỉ có 1 task FE). Hàng "cụm" dưới đây không có ticket feature
riêng — số cấp thẳng cho task FE của feature module (`ADMIN-2`…`ADMIN-6`).

| WEB | Feature | Ticket | Key cũ | Tên feature | Epic chứa | Assignee | Tasks |
| --- | --- | --- | --- | --- | --- | --- | --- |
| WEB-1 | Trang xác nhận đơn | #55 | CHK-1 | Trang xác nhận đơn | CHK #37 | huuhuy | WEB-1a #120 |
| WEB-2 | Hồ sơ và sổ địa chỉ | #60 | AU-4 | Hồ sơ và sổ địa chỉ | AU #38 | tuankhanh | AU-4a #130 (BE), WEB-2a #131, WEB-2b #132 |
| WEB-3 | Trang giỏ hàng | #63 | CART-2 | Trang giỏ hàng | CART #39 | minhchien | WEB-3a #150 |
| WEB-4 | Token và thành phần dùng chung | #82 | UI-1 | Token và thành phần dùng chung | UI #44 | hanhan | WEB-4a #136, WEB-4b #137 |
| WEB-5 | Bố cục và trang chủ | #83 | UI-2 | Bố cục và trang chủ | UI #44 | hanhan | WEB-5a #138 |
| WEB-6 | Danh sách và bộ lọc | #84 | UI-3 | Danh sách và bộ lọc | PROD #35 | hanhan | WEB-6a #139 |
| WEB-7 | Chi tiết sản phẩm | #85 | UI-4 | Chi tiết sản phẩm | PROD #35 | hanhan | WEB-7a #140 |
| WEB-8 | Nút thêm vào giỏ | #86 | UI-5 | Nút thêm vào giỏ | CART #39 | hanhan | WEB-8a #141 |
| WEB-9 | Giá ưu đãi và combo | #88 | UI-6 | Giá ưu đãi và combo | PROMO #43 | hanhan | WEB-9a #142 |
| WEB-10 | Rà soát responsive và trạng thái | #89 | UI-7 | Rà soát responsive và trạng thái | UI #44 | hanhan | WEB-10a #143, WEB-10b #144 |
| WEB-11 | Lịch sử và chi tiết đơn | #68 | ORD-4 | Lịch sử và chi tiết đơn | ORD #40 | minhchien | WEB-11a #153 |
| WEB-12 | Khung quản trị và phân quyền | #90 | ADMIN-1 | Khung quản trị và phân quyền | ADMIN #45 | vyhau | WEB-12a #176 |
| WEB-13 | API và khung chat | #98 | RAG-3 | API và khung chat | RAG #46 | daihieu | RAG-3a #195 (BE), WEB-13a #216 (FE) |
| WEB-14 | (trong AU-1) | #213 | — | Nút đăng nhập Google trên trang đăng nhập | AU #38 | tuankhanh | WEB-14 (bản thân là task) |
| WEB-15 | (trong AU-1) | #214 | — | Nút đăng nhập Facebook trên trang đăng nhập | AU #38 | tuankhanh | WEB-15 (bản thân là task) |
| WEB-16 | Rà soát responsive và trạng thái | #234 | UI-7b | *(đã trash)* | UI #44 | hanhan | — số bỏ, không tái sử dụng |
| WEB-17 | (cụm FE của ADMIN-2) | #238 | ADMIN-2b | Màn hình quản lý danh mục | ADMIN #45 | vyhau | WEB-17a #238 |
| WEB-18 | (cụm FE của ADMIN-3) | #239, #241 | ADMIN-3b | Sản phẩm: bảng + form | ADMIN #45 | vyhau | WEB-18a #239, WEB-18b #241 |
| WEB-19 | (cụm FE của ADMIN-4) | #240, #242 | ADMIN-4b | Biến thể + tồn: bảng + form | ADMIN #45 | vyhau | WEB-19a #240, WEB-19b #242 |
| WEB-20 | (cụm FE của ADMIN-5) | #243–#245 | ADMIN-5b/c/d | Đơn + khách: 3 màn | ADMIN #45 | vyhau | WEB-20a #243, WEB-20b #244, WEB-20c #245 |
| WEB-21 | (cụm FE của ADMIN-6) | #246, #247 | ADMIN-6b phần FE | Ưu đãi: sale + combo | ADMIN #45 | vyhau | WEB-21a #246, WEB-21b #247 |

## Lịch sử cấu trúc

16/12+ (lượt 4): **Epic Admin #45 (CNF-28) đã spec + tách chi tiết**: lượt 1 điền body epic + assignee
vyhau; features #91 `ADMIN-2` (VH02), #92 `ADMIN-3` (VH03), #93 `ADMIN-4` (VH04), #94 `ADMIN-5`
(VH05), #95 `ADMIN-6` (VH10) đặt title + body; tasks #176 WEB-12a (VH01, deps #125 #127 #137),
#177 ADMIN-2a (VH02, dep #125), #178 ADMIN-3a (VH03, dep #177), #179 ADMIN-4a (VH04, dep #178),
#180 ADMIN-5a (VH05), #185 ADMIN-6a (VH10) đặt body + dep + assignee. Lượt 2 tách chi tiết theo quy
ước **task FE mang mã `WEB-<n><chữ>` trong feature**: #238→`WEB-17a`, #239→`WEB-18a` + #241→`WEB-18b`,
#240→`WEB-19a` + #242→`WEB-19b`, #243→`WEB-20a` + #244→`WEB-20b` + #245→`WEB-20c`, #246→`WEB-21a` +
#247→`WEB-21b`; tạo `ADMIN-6b` #248 (chạy thử VH10, deps #246 #247 #172 #165 #216 #176); re-scope
`ADMIN-5a` #180 thành BE thuần (bỏ dep #172, thêm #225); **retire `ADMIN-6a` #185** (done +
duplicates → #248; lý do: cần dep #216 > 185). Gắn label `TASK` cho 16 task thiếu (229–233, 238–248). Sửa dep ADMIN-6: #246 #173→#170 (PROMO-2a), #247 #173→#171 (PROMO-1c),
#248 thêm #173 + sửa footer. Lượt 5: làm rõ ADMIN-6 — viết lại
body #246/#247/#248 (contract + 6 kịch bản); mở rộng #170 (GET admin promotions + DELETE) và #171
(list kind=combo + DELETE); #185 set lại done=True (state bị lật) + ghi chú retire dùng tên WEB-21a/b.
Lượt 9: chuyển 75 task đã spec (body đủ Scope + AC + Done when) vào bucket **Specified** của view
Kanban (view 12); 41 task body placeholder còn ở To-Do. Lượt 8: dọn trash 9 ticket retire-có-thay thế (#119 #122 #128 #129 #133 #153 #185 #224 #226 — xem `task-code-audit.md` §8); live còn 180.
Lượt 7 (rà mã toàn project, xem `tickets/task-code-audit.md` §7): xoá edge #180←#225 (lỗi dep) + #170←#178 (stale);
retire #153→WEB-11c #249, #226→WEB-11d #250, #224→TEST-20 #251; retitle #213→WEB-14a, #214→WEB-14b.
Lượt 6: #185 retitle "ADMIN-6a (RETIRED — thay bằng #246 #247 #248)" + body chỉ còn giải thích retire;
#248 retitle "Chạy thử 6 kịch bản ưu đãi trên demo và ghi kết quả VH10" + mục Nhiệm vụ đầu body.
Quy tắc đánh số: 0 vi phạm. Lưu ý: #185 đã retire còn giữ 3 quan hệ blocked cũ (#122, #196, #165) —
chờ owner xác nhận xoá. Chi tiết: `tickets/admin-spec.md`.

15 epic theo cụm tính năng đầu tiên (`#19`–`#33`) đã được thay bằng 16 Epic theo module (`#34`–`#49`)
và **đã xóa hẳn khỏi project** ngày 16/12/2026 (trash + purge qua API; GET từng ticket trả 404, thùng
rác trống). Bản đồ Epic và phân công là bảng ở đầu tài liệu này, không còn ticket CNF-2 riêng. Nội
dung đặc tả đầy đủ của chúng (yêu cầu + tiêu chí nghiệm thu từng module) đã lưu ở Agent Drive:
`/CycleGo-Nextjs-FastAPI/archive/epic-spec-full-before-templates.json` — dùng làm nguồn khi tách
Feature/Task.

## Cây ticket

| Cấp | Số lượng | Ghi chú |
| --- | --- | --- |
| Milestone | 1 | `#18 Milestone: CycleGo v1.0` |
| Epic | 15 sống | `#34`–`#49` trừ `#40 Epic: Order` (đã trash từ trước — nhập vào Cart & Order #39); 15 Epic cũ `#19`–`#33` cũng đã xóa hẳn |
| Feature | 48 sống | `#50`–`#113` (đã tạo 63, một số đã trash/retire: `#86` WEB-8, `#89` WEB-10, feature của `#40` Order…); `#87` là bản tạo lặp của `UI-6` đã đánh dấu done và liên kết `duplicates` tới `#88` |
| Task | 122 | `#114`–`#203` + `#204`–`#216` + `#217`–`#248` (tách nhỏ theo chuẩn "Epic Admin"); mỗi Task = một chức năng nhỏ (~20–30 file/PR), tách BE/FE rõ ràng; mã việc Sheet giữ trong body — một mã việc có thể nằm trên nhiều Task |

## Tham chiếu

- [`PRD.md`](PRD.md) — yêu cầu, quy tắc nghiệp vụ, lịch, định nghĩa hoàn thành
- [`coding-standards.md`](coding-standards.md), [`design-system.md`](design-system.md), [`key-rotation.md`](key-rotation.md), [`restore.md`](restore.md)
- [`ticket-templates/README.md`](ticket-templates/README.md)
- Google Sheet kế hoạch 90 việc (nguồn tiến độ, 8 tab thành viên)
