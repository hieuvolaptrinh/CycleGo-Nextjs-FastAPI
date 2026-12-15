# CycleGo — Bản đồ ticket trên FocusProject

| Mục | Giá trị |
| --- | --- |
| Công cụ | FocusProject (Vikunja), dự án `CNF · CycleGo-Nextjs-FastAPI` (project id 3) |
| Milestone | [#18](https://focusproject.manhhuy.io.vn/tasks/18) — CycleGo v1.0, hạn 11/01/2027 |
| Epic | **16 epic = 16 module** của hệ thống, mỗi epic là subtask của milestone |
| Phủ việc | 90/90 mã việc trong Google Sheet, mỗi mã thuộc đúng một module |
| Kết nối agent | MCP `focusproject` trong `~/.pi/agent/mcp.json` → `https://focusproject.manhhuy.io.vn/api/v2/mcp`, header `Authorization: Bearer <API token>` |
| Cập nhật | 15/12/2026 |

Tài liệu này là bản đồ giữa **mã việc trong Google Sheet** và **module/epic trên FocusProject**, để khi
bàn giao hoặc họp nhóm mọi người nói cùng một mã. Ticket là nơi ghi chú thực thi; **trạng thái tiến độ
vẫn theo Google Sheet**.

## 16 epic theo module

| Epic | ID | Module | Việc | Xong | Hạn | Phụ trách | Mã việc |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [M-01](https://focusproject.manhhuy.io.vn/tasks/34) | #34 | Database — Nền tảng dữ liệu, migration và dữ liệu mẫu | 2 | 2 | 2026-12-17 | Huy | `HH01 HH02` |
| [M-02](https://focusproject.manhhuy.io.vn/tasks/35) | #35 | Product API — Danh mục và sản phẩm | 2 | 2 | 2026-12-20 | Huy | `HH03 HH04` |
| [M-03](https://focusproject.manhhuy.io.vn/tasks/36) | #36 | Inventory — Giữ hàng, chốt, nhả và hết hạn giữ | 2 | 0 | 2026-12-23 | Huy | `HH05 HH06` |
| [M-04](https://focusproject.manhhuy.io.vn/tasks/37) | #37 | Checkout — Xác nhận đơn, tính tiền và mở thanh toán | 3 | 0 | 2026-12-28 | Huy | `HH07 HH08 HH09` |
| [M-05](https://focusproject.manhhuy.io.vn/tasks/38) | #38 | Authentication — Đăng nhập, tài khoản và phân quyền | 9 | 1 | 2026-12-27 | Khanh | `TK01 TK02 TK03 TK04 TK05 TK06 TK07 TK08 TK09` |
| [M-06](https://focusproject.manhhuy.io.vn/tasks/39) | #39 | Cart — Giỏ hàng và nút thêm vào giỏ | 3 | 0 | 2026-12-27 | Chiến | `MC02 MC03 MC09` |
| [M-07](https://focusproject.manhhuy.io.vn/tasks/40) | #40 | Order — Vòng đời đơn, lưu đơn và tra cứu | 6 | 1 | 2026-12-25 | Chiến | `MC01 MC04 MC05 MC06 MC07 MC08` |
| [M-08](https://focusproject.manhhuy.io.vn/tasks/41) | #41 | Payment — Stripe Checkout và webhook xác nhận | 5 | 0 | 2026-12-24 | Hoàng | `MH01 MH02 MH03 MH04 MH05` |
| [M-09](https://focusproject.manhhuy.io.vn/tasks/42) | #42 | Email — Thư xác nhận đơn qua Mailtrap | 3 | 0 | 2026-12-28 | Hoàng | `MH06 MH07 MH08` |
| [M-10](https://focusproject.manhhuy.io.vn/tasks/43) | #43 | Promotion — Khuyến mãi, combo và hạng VIP | 5 | 0 | 2026-12-27 | Huy | `DH01 DH02 DH03 DH04 DH05` |
| [M-11](https://focusproject.manhhuy.io.vn/tasks/44) | #44 | Storefront UI — Design system và giao diện cửa hàng | 9 | 0 | 2026-12-28 | Hân | `HN01 HN02 HN03 HN04 HN05 HN06 HN07 HN08 HN09` |
| [M-12](https://focusproject.manhhuy.io.vn/tasks/45) | #45 | Admin — Trang quản trị sản phẩm, tồn kho, đơn và ưu đãi | 6 | 0 | 2026-12-29 | Hậu | `VH01 VH02 VH03 VH04 VH05 VH10` |
| [M-13](https://focusproject.manhhuy.io.vn/tasks/46) | #46 | RAG — Chatbot tư vấn chọn xe | 4 | 0 | 2026-12-28 | Hiếu | `HI04 HI05 HI06 HI07` |
| [M-14](https://focusproject.manhhuy.io.vn/tasks/47) | #47 | Deploy — Môi trường demo, tích hợp và đóng gói bản nộp | 5 | 1 | 2026-12-31 | Hiếu | `HI01 HI02 HI03 HI08 HI09` |
| [M-15](https://focusproject.manhhuy.io.vn/tasks/48) | #48 | QA — Kiểm thử luồng mua, phân quyền và tình huống lỗi | 7 | 0 | 2027-01-08 | Hậu, Hân, Chiến, Hoàng | `VH07 VH08 VH09 VH11 HN12 MC11 MH10` |
| [M-16](https://focusproject.manhhuy.io.vn/tasks/49) | #49 | Documentation & Demo — Báo cáo PTTK, nộp bài và thuyết trình | 19 | 0 | 2027-01-11 | Hậu, Huy, Chiến, Hoàng, Huy, Hiếu, Khanh, Hân | `VH06 VH12 VH13 VH14 HH10 MC10 MH09 DH06 HI10 TK10 HN10 HI11 HI12 HI13 HI14 HH11 TK11 HN11 DH07` |

## Quy ước ticket

- **Milestone** (`label: MILESTONE`): tổng quan dự án — mục tiêu, phạm vi, kiến trúc, dữ liệu, phân công, mốc, định nghĩa hoàn thành, rủi ro.
- **Epic** (`label: EPIC`): **đúng một module** của hệ thống, có yêu cầu và tiêu chí nghiệm thu riêng, giao cho một người chịu trách nhiệm chính.
- Ticket công việc lẻ (khi cần tách) đặt dưới epic và giữ nguyên mã việc Sheet trong tiêu đề, ví dụ `HH05 · Giữ hàng theo SKU`.
- Mỗi ticket ghi rõ: mục tiêu, mô tả, yêu cầu, tiêu chí nghiệm thu, phạm vi/ngoài phạm vi, việc cần làm, tham chiếu `file:line`.
- Hạn chót của epic = hạn muộn nhất trong các mã việc thuộc module đó.
- Việc liên quan ở module khác được ghi thành mục riêng, không nhân bản mã việc sang hai epic.
- Mẫu ticket dùng khi tạo mới: [`docs/ticket-templates/`](ticket-templates/README.md) (`milestone`, `epic`, `feature`, `task`, `bug`, `qa-clarification`).

## Bảng module → mã việc

| Module | Epic | Mã việc | Chủ trì |
| --- | --- | --- | --- |
| Database | M-01 | `HH01`, `HH02` | Hồ Hữu Huy |
| Product API | M-02 | `HH03`, `HH04` | Hồ Hữu Huy |
| Inventory | M-03 | `HH05`, `HH06` | Hồ Hữu Huy |
| Checkout | M-04 | `HH07`, `HH08`, `HH09` | Hồ Hữu Huy |
| Authentication | M-05 | `TK01`–`TK09` | Trần Đặng Tuấn Khanh |
| Cart | M-06 | `MC02`, `MC03`, `MC09` | Trần Minh Chiến |
| Order | M-07 | `MC01`, `MC04`–`MC08` | Trần Minh Chiến |
| Payment | M-08 | `MH01`–`MH05` | Võ Minh Hoàng |
| Email | M-09 | `MH06`–`MH08` | Võ Minh Hoàng |
| Promotion | M-10 | `DH01`–`DH05` | Trần Đình Mạnh Huy |
| Storefront UI | M-11 | `HN01`–`HN09` | Cao Thị Hân |
| Admin | M-12 | `VH01`–`VH05`, `VH10` | Nguyễn Thị Vy Hậu |
| RAG | M-13 | `HI04`–`HI07` | Võ Nguyễn Đại Hiếu |
| Deploy | M-14 | `HI01`–`HI03`, `HI08`, `HI09` | Võ Nguyễn Đại Hiếu |
| QA | M-15 | `VH07`–`VH09`, `VH11`, `HN12`, `MC11`, `MH10` | Nguyễn Thị Vy Hậu |
| Documentation & Demo | M-16 | `VH06`, `VH12`–`VH14`, `HH10`, `MC10`, `MH09`, `DH06`, `HI10`, `TK10`, `HN10`, `HI11`–`HI14`, `HH11`, `TK11`, `HN11`, `DH07` | Vy Hậu + Đại Hiếu |

## Tham chiếu

- [`PRD.md`](PRD.md) — yêu cầu, quy tắc nghiệp vụ, lịch, định nghĩa hoàn thành
- [`coding-standards.md`](coding-standards.md), [`design-system.md`](design-system.md), [`key-rotation.md`](key-rotation.md), [`restore.md`](restore.md)
- Google Sheet kế hoạch 90 việc (nguồn tiến độ, 8 tab thành viên)
