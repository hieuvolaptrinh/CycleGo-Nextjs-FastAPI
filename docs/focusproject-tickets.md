# CycleGo — Bản đồ ticket trên FocusProject

| Mục | Giá trị |
| --- | --- |
| Công cụ | FocusProject (Vikunja), dự án `CNF · CycleGo-Nextjs-FastAPI` (project id 3) |
| Milestone | [#18](https://focusproject.manhhuy.io.vn/tasks/18) — CycleGo v1.0, hạn 11/01/2027 |
| Epic | 15 epic, mỗi epic là subtask của milestone |
| Phủ việc | 90/90 mã việc trong Google Sheet, mỗi mã thuộc đúng một epic |
| Kết nối agent | MCP `focusproject` trong `~/.pi/agent/mcp.json` (`https://focusproject.manhhuy.io.vn/api/v2/mcp`, header `Authorization: Bearer <API token>`) |
| Cập nhật | 15/12/2026 |

Tài liệu này là bản đồ giữa **mã việc trong Google Sheet** và **ticket trên FocusProject**, để khi bàn giao
hoặc họp nhóm thì mọi người nói cùng một mã. Ticket là nơi ghi chú thực thi; **trạng thái tiến độ vẫn
theo Google Sheet**.

## Milestone

| Epic | ID | Tên | Việc | Xong | Hạn | Phụ trách | Mã việc |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [EP-01](https://focusproject.manhhuy.io.vn/tasks/19) | #19 | Nền tảng dữ liệu, môi trường & bản demo đầu tiên | 4 | 3 | 2026-12-17 | Huy, Hiếu | `HH01 HH02 HI01 HI02` |
| [EP-02](https://focusproject.manhhuy.io.vn/tasks/20) | #20 | Danh mục & sản phẩm: API đọc cho cửa hàng | 2 | 2 | 2026-12-20 | Huy | `HH03 HH04` |
| [EP-03](https://focusproject.manhhuy.io.vn/tasks/21) | #21 | Design system & giao diện cửa hàng | 7 | 0 | 2026-12-28 | Hân | `HN01 HN02 HN03 HN04 HN05 HN08 HN09` |
| [EP-04](https://focusproject.manhhuy.io.vn/tasks/22) | #22 | Tài khoản, xác thực và phân quyền | 8 | 1 | 2026-12-23 | Khanh | `TK01 TK02 TK03 TK04 TK05 TK06 TK07 TK08` |
| [EP-05](https://focusproject.manhhuy.io.vn/tasks/23) | #23 | Giỏ hàng: API, trang giỏ và nút thêm vào giỏ | 4 | 0 | 2026-12-27 | Chiến, Hân | `MC02 MC03 MC09 HN06` |
| [EP-06](https://focusproject.manhhuy.io.vn/tasks/24) | #24 | Đặt hàng & Checkout idempotent | 4 | 0 | 2026-12-23 | Chiến, Huy | `MC04 MC05 HH07 HH08` |
| [EP-07](https://focusproject.manhhuy.io.vn/tasks/25) | #25 | Tồn kho: giữ hàng, chốt, nhả và hết hạn | 2 | 0 | 2026-12-23 | Huy | `HH05 HH06` |
| [EP-08](https://focusproject.manhhuy.io.vn/tasks/26) | #26 | Thanh toán Stripe test và webhook xác nhận | 5 | 0 | 2026-12-24 | Hoàng | `MH01 MH02 MH03 MH04 MH05` |
| [EP-09](https://focusproject.manhhuy.io.vn/tasks/27) | #27 | Email xác nhận đơn qua Mailtrap | 3 | 0 | 2026-12-28 | Hoàng | `MH06 MH07 MH08` |
| [EP-10](https://focusproject.manhhuy.io.vn/tasks/28) | #28 | Khuyến mãi, combo và hạng VIP | 7 | 0 | 2026-12-28 | Huy, Huy, Hân | `DH01 DH02 DH03 DH04 DH05 HH09 HN07` |
| [EP-11](https://focusproject.manhhuy.io.vn/tasks/29) | #29 | Vòng đời đơn hàng & tra cứu đơn | 6 | 1 | 2026-12-29 | Chiến, Hậu | `MC01 MC06 MC07 MC08 MC10 VH05` |
| [EP-12](https://focusproject.manhhuy.io.vn/tasks/30) | #30 | Trang quản trị: sản phẩm, biến thể, tồn kho và ưu đãi | 5 | 0 | 2026-12-29 | Hậu | `VH01 VH02 VH03 VH04 VH10` |
| [EP-13](https://focusproject.manhhuy.io.vn/tasks/31) | #31 | Chatbot tư vấn chọn xe (RAG) | 5 | 0 | 2026-12-29 | Hiếu | `HI04 HI05 HI06 HI07 HI10` |
| [EP-14](https://focusproject.manhhuy.io.vn/tasks/32) | #32 | Kiểm thử, QA và sửa lỗi trước khi nộp | 8 | 0 | 2027-01-08 | Hậu, Hân, Chiến, Khanh, Hoàng | `VH07 VH08 VH09 VH11 HN12 MC11 TK09 MH10` |
| [EP-15](https://focusproject.manhhuy.io.vn/tasks/33) | #33 | Tài liệu, README, nộp bài và thuyết trình | 20 | 0 | 2027-01-11 | Hậu, Hiếu, Huy, Hoàng, Huy, Hân, Khanh | `VH06 VH12 VH13 VH14 HI03 HI08 HI09 HI11 HI12 HI13 HI14 HH10 HH11 MH09 DH06 DH07 HN10 HN11 TK10 TK11` |

## Quy ước ticket

- **Milestone** (`label: MILESTONE`): tổng quan dự án — mục tiêu, phạm vi, kiến trúc, dữ liệu, phân công, mốc, định nghĩa hoàn thành, rủi ro.
- **Epic** (`label: EPIC`): một nhóm chức năng giao được cho một người, có yêu cầu và tiêu chí nghiệm thu riêng.
- Ticket công việc lẻ (khi cần) đặt dưới epic tương ứng và giữ nguyên mã việc Sheet trong tiêu đề, ví dụ `HH05 · Giữ hàng theo SKU`.
- Mỗi ticket ghi rõ: mục tiêu, mô tả, yêu cầu, tiêu chí nghiệm thu, phạm vi/ngoài phạm vi, việc cần làm, tham chiếu `file:line`.
- Hạn chót của epic = hạn muộn nhất trong các mã việc thuộc epic đó.

## Tham chiếu

- [`PRD.md`](PRD.md) — yêu cầu, quy tắc nghiệp vụ, lịch, định nghĩa hoàn thành
- [`coding-standards.md`](coding-standards.md), [`design-system.md`](design-system.md), [`key-rotation.md`](key-rotation.md), [`restore.md`](restore.md)
- Google Sheet kế hoạch 90 việc (nguồn tiến độ, 8 tab thành viên)
