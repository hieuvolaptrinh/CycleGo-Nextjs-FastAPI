# CycleGo — Bản đồ ticket trên FocusProject

| Mục | Giá trị |
| --- | --- |
| Công cụ | FocusProject (Vikunja), dự án `CNF · CycleGo-Nextjs-FastAPI` (project id 3) |
| Milestone | [#18](https://focusproject.manhhuy.io.vn/tasks/18) — `Milestone: CycleGo v1.0`, hạn 11/01/2027 |
| Epic | **16 Epic = 16 module**, mỗi Epic là subtask của milestone #18 |
| Phủ việc | 90/90 mã việc trong Google Sheet, mỗi mã thuộc đúng một module |
| Mẫu ticket | [`docs/ticket-templates/`](ticket-templates/README.md) — quy ước chính thức cho mọi ticket |
| Kết nối agent | MCP `focusproject` trong `~/.pi/agent/mcp.json` → `https://focusproject.manhhuy.io.vn/api/v2/mcp` |
| Cập nhật | 15/12/2026 |

Ticket trên FocusProject theo đúng quy ước trong [`ticket-templates/README.md`](ticket-templates/README.md):
loại ticket là **label** (`MILESTONE`, `EPIC`, `FEATURE`, `TASK`, `BUG`), cấp cha dùng quan hệ subtask,
phụ thuộc dùng "blocked by", và **mỗi Epic là một module**. Trạng thái tiến độ vẫn theo Google Sheet.

**Hiện trạng nội dung:** toàn bộ body của 186 ticket đã được làm sạch, chỉ còn dòng `Milestone: CycleGo v1.0`.
Cấu trúc (milestone → epic → feature → task), quan hệ phụ thuộc, label loại, priority số và hạn chót vẫn giữ
nguyên. Nội dung đặc tả cũ lưu ở Agent Drive
`/CycleGo-Nextjs-FastAPI/archive/focusproject-tickets-full-backup-2026-12-15.json`.

**Ràng buộc của FocusProject:** mỗi ticket chỉ giữ **một** label (gắn label thứ hai sẽ gỡ label cũ), nên
loại ticket dùng label `MILESTONE/EPIC/FEATURE/TASK`, còn priority dùng trường số (`P0` = 4–5, `P1` = 3,
`P2` = 2) và triage ghi bằng dòng `Triage: agent-ready|specified` trong body khi cần.

## Milestone

`#18 · Milestone: CycleGo v1.0` — mô tả gồm một đoạn tổng quan và **Exit conditions** (8 điều kiện
quan sát được), không có acceptance criteria theo đúng `milestone.md`.

## Bảng Epic và prefix

Prefix dùng để đặt key cho Feature/Task/Bug: Feature `AU-1`, Task `AU-1a`, Bug `PAY-B1`.

| Epic | Prefix | Module | Ticket | Việc | Chủ trì | Mã việc (Sheet) |
| --- | --- | --- | --- | --- | --- | --- |
| [DB](https://focusproject.manhhuy.io.vn/tasks/34) | `DB` | Database | #34 | 2 | Hồ Hữu Huy | `HH01 HH02` |
| [PROD](https://focusproject.manhhuy.io.vn/tasks/35) | `PROD` | Product API | #35 | 2 | Hồ Hữu Huy | `HH03 HH04` |
| [INV](https://focusproject.manhhuy.io.vn/tasks/36) | `INV` | Inventory | #36 | 2 | Hồ Hữu Huy | `HH05 HH06` |
| [CHK](https://focusproject.manhhuy.io.vn/tasks/37) | `CHK` | Checkout | #37 | 3 | Hồ Hữu Huy | `HH07 HH08 HH09` |
| [AU](https://focusproject.manhhuy.io.vn/tasks/38) | `AU` | Auth | #38 | 9 | Trần Đặng Tuấn Khanh | `TK01 TK02 TK03 TK04 TK05 TK06 TK07 TK08 TK09` |
| [CART](https://focusproject.manhhuy.io.vn/tasks/39) | `CART` | Cart | #39 | 3 | Trần Minh Chiến | `MC02 MC03 MC09` |
| [ORD](https://focusproject.manhhuy.io.vn/tasks/40) | `ORD` | Order | #40 | 6 | Trần Minh Chiến | `MC01 MC04 MC05 MC06 MC07 MC08` |
| [PAY](https://focusproject.manhhuy.io.vn/tasks/41) | `PAY` | Payment | #41 | 5 | Võ Minh Hoàng | `MH01 MH02 MH03 MH04 MH05` |
| [MAIL](https://focusproject.manhhuy.io.vn/tasks/42) | `MAIL` | Email | #42 | 3 | Võ Minh Hoàng | `MH06 MH07 MH08` |
| [PROMO](https://focusproject.manhhuy.io.vn/tasks/43) | `PROMO` | Promotion | #43 | 5 | Trần Đình Mạnh Huy | `DH01 DH02 DH03 DH04 DH05` |
| [UI](https://focusproject.manhhuy.io.vn/tasks/44) | `UI` | Storefront UI | #44 | 9 | Cao Thị Hân | `HN01 HN02 HN03 HN04 HN05 HN06 HN07 HN08 HN09` |
| [ADMIN](https://focusproject.manhhuy.io.vn/tasks/45) | `ADMIN` | Admin | #45 | 6 | Nguyễn Thị Vy Hậu | `VH01 VH02 VH03 VH04 VH05 VH10` |
| [RAG](https://focusproject.manhhuy.io.vn/tasks/46) | `RAG` | RAG | #46 | 4 | Võ Nguyễn Đại Hiếu | `HI04 HI05 HI06 HI07` |
| [DEPLOY](https://focusproject.manhhuy.io.vn/tasks/47) | `DEPLOY` | Deploy | #47 | 5 | Võ Nguyễn Đại Hiếu | `HI01 HI02 HI03 HI08 HI09` |
| [QA](https://focusproject.manhhuy.io.vn/tasks/48) | `QA` | QA | #48 | 7 | Nguyễn Thị Vy Hậu | `VH07 VH08 VH09 VH11 HN12 MC11 MH10` |
| [DOC](https://focusproject.manhhuy.io.vn/tasks/49) | `DOC` | Documentation & Demo | #49 | 19 | Vy Hậu + Đại Hiếu | `VH06 VH12 VH13 VH14 HH10 MC10 MH09 DH06 HI10 TK10 HN10 HI11 HI12 HI13 HI14 HH11 TK11 HN11 DH07` |

## Quy ước khi tạo ticket mới

- **Milestone** (`MILESTONE`): một mốc thời gian, có `## Exit conditions`, không có AC, không có cấp cha.
- **Epic** (`EPIC`): đúng **một module**; tiêu đề `Epic: <Tên module>`; body gồm một đoạn mô tả,
  `## Scope`, `## Out of scope`, dòng `Milestone: CycleGo v1.0`; **không** có AC và không có `Done when`.
- **Feature** (`FEATURE`): tính năng người dùng thấy được, cần nhiều PR; tiêu đề `<prefix>-<n> <Danh từ cụm>`;
  là sub-issue của Epic; có `## Scope`, `## Out of scope`, `Milestone:`.
- **Task** (`TASK`): một PR, 1–2 ngày công; tiêu đề `<prefix>-<n><chữ> <Động từ> <việc>`; có AC kiểm thử
  được; sub-issue của Feature (hoặc của Epic nếu đã đủ nhỏ).
- **Bug** (`BUG`): key `<prefix>-B<n>`, có bước tái hiện.
- **Ưu tiên**: dùng trường priority số của FocusProject, ánh xạ `P0` = 4–5, `P1` = 3, `P2` = 2.
- Số Feature/Task/Bug không tái sử dụng trong cùng module, kể cả khi ticket đã đóng.
- Mã việc Sheet (`HH05`, `TK04`…) giữ trong nội dung ticket để truy vết về Google Sheet.

## Lịch sử cấu trúc

15 epic theo cụm tính năng đầu tiên (`#19`–`#33`) đã được thay bằng 16 Epic theo module (`#34`–`#49`).
Các ticket cũ nằm trong **thùng rác** của FocusProject, chưa xoá vĩnh viễn; nội dung đặc tả đầy đủ của
chúng (yêu cầu + tiêu chí nghiệm thu từng module) đã lưu ở Agent Drive:
`/CycleGo-Nextjs-FastAPI/archive/epic-spec-full-before-templates.json` — dùng làm nguồn khi tách
Feature/Task.

## Cây ticket

| Cấp | Số lượng | Ghi chú |
| --- | --- | --- |
| Milestone | 1 | `#18 Milestone: CycleGo v1.0` |
| Epic | 16 | `#34`–`#49`, mỗi Epic một module; 15 Epic cũ `#19`–`#33` nằm trong thùng rác |
| Feature | 63 | `#50`–`#113`, key `<prefix>-<n>`; `#87` là bản tạo lặp của `UI-6` đã đánh dấu done và liên kết `duplicates` tới `#88` |
| Task | 90 | `#114`–`#203`, key `<prefix>-<n><chữ>`, mỗi Task ứng với một mã việc trong Sheet |

## Tham chiếu

- [`PRD.md`](PRD.md) — yêu cầu, quy tắc nghiệp vụ, lịch, định nghĩa hoàn thành
- [`coding-standards.md`](coding-standards.md), [`design-system.md`](design-system.md), [`key-rotation.md`](key-rotation.md), [`restore.md`](restore.md)
- [`ticket-templates/README.md`](ticket-templates/README.md)
- Google Sheet kế hoạch 90 việc (nguồn tiến độ, 8 tab thành viên)
