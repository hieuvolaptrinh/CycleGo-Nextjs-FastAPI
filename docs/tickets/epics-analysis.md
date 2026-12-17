# Phân tích cấu trúc Epic cho Milestone: CycleGo v1.0

Nguồn suy ra: `docs/tickets/milestone-18-cyclego-v1.md` (EC-1…EC-9), `docs/PRD.md` (FR-1…FR-12,
§13 đường găng, §15 quyết định cần chốt), Google Sheet 90 mã việc, cây FocusProject hiện tại.

## Nguyên tắc chia Epic

1. **Một Epic = một module** (quy ước đã ghi trong `docs/focusproject-tickets.md`) — mỗi Epic có
   prefix riêng, chủ trì riêng, và phủ trọn các mã việc Sheet của module đó, mỗi mã thuộc đúng một
   Epic (không trùng lặp, đủ 90/90).
2. Epic chỉ có `Scope` + `Out of scope` + `Milestone:`, **không có AC** (theo `epic.md`).
3. Mỗi Exit condition của milestone phải được phủ bởi **ít nhất một Epic** có việc đo — cột "Phục
   vụ EC" dưới đây là bằng chứng phủ kín EC-1…EC-9.

## Bảng 16 Epic

| # | Epic | Prefix | FocusProject | Mã việc (Sheet) | PRD | Phục vụ EC | Bị chặn bởi (cốt lõi) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Database | `DB` | #34 | HH01, HH02 | §7, FR nền | EC-1 | — (điểm bắt đầu) |
| 2 | Product API | `PROD` | #35 | HH03, HH04 | FR-2 | EC-2 | DB |
| 3 | Inventory | `INV` | #36 | HH05, HH06 | FR-5 | EC-3, EC-4 | PROD, ORD (MC04) |
| 4 | Checkout | `CHK` | #37 | HH07, HH08, HH09 | FR-4 | EC-2, EC-3 | UI, AU, CART, INV, PAY, PROMO |
| 5 | Auth | `AU` | #38 | TK01–TK09 | FR-1 | EC-2, EC-5 | DB (DEPLOY cho TK04/TK05) |
| 6 | Cart | `CART` | #39 | MC02, MC03, MC09 | FR-3 | EC-2 | AU, PROD |
| 7 | Order | `ORD` | #40 | MC01, MC04–MC08 | FR-4, FR-8 | EC-2, EC-3, EC-5 | CART, INV, PAY, AU |
| 8 | Payment | `PAY` | #41 | MH01–MH05 | FR-6 | EC-2, EC-3 | ORD, DEPLOY (webhook URL) |
| 9 | Email | `MAIL` | #42 | MH06–MH08 | FR-10 | EC-2 | PAY |
| 10 | Promotion | `PROMO` | #43 | DH01–DH05 | FR-7 | EC-2 | ORD, CART |
| 11 | Storefront UI | `UI` | #44 | HN01–HN09 | FR-2, FR-3, FR-7 + design-system | EC-2 | PROD (HN01 không chặn) |
| 12 | Admin | `ADMIN` | #45 | VH01–VH05, VH10 | FR-9 | EC-5 | AU, PROD, INV, ORD, PROMO |
| 13 | RAG | `RAG` | #46 | HI04–HI07 | FR-11 | EC-6 | DB, PROD, UI (HN05) |
| 14 | Deploy | `DEPLOY` | #47 | HI01–HI03, HI08, HI09 | FR-12 | EC-2, EC-7, EC-8 | DB (HI02 cần HH02) |
| 15 | QA | `QA` | #48 | VH07–VH09, VH11, HN12, MC11, MH10 | FR-12 | EC-3, EC-5, EC-7 | phần lớn Epic khác |
| 16 | Documentation & Demo | `DOC` | #49 | VH06, VH12–VH14, HH10, MC10, MH09, DH06, HI10–HI14, TK10, TK11, HN10, HN11 | FR-12 | EC-1, EC-9 | tài liệu từ mọi Epic |

Đếm phủ: 2+2+2+3+9+3+6+5+3+5+9+6+4+5+7+19 = **90/90 mã việc**, không mã nào nằm ở hai Epic.

## Phủ Exit conditions

| EC | Epic đo chính | Epic hỗ trợ |
| --- | --- | --- |
| EC-1 (90/90) | tất cả | — |
| EC-2 (luồng mua) | UI, CHK, CART, ORD, PAY, MAIL, AU, DEPLOY | PROD |
| EC-3 (tồn + webhook lặp) | INV, PAY | ORD, QA |
| EC-4 (hết hạn 15 phút) | INV | CHK |
| EC-5 (admin + phân quyền) | ADMIN, AU | ORD, QA |
| EC-6 (chatbot) | RAG | UI, PROD |
| EC-7 (pytest/build/tsc) | QA | DEPLOY (commit HI09) |
| EC-8 (README dựng lại) | DEPLOY | DOC |
| EC-9 (gói nộp + tổng duyệt) | DOC | tất cả (bàn giao tài liệu) |

→ Phủ kín EC-1…EC-9, không EC nào mồ côi.

## Đường găng đi qua các Epic (PRD §13)

```
DB → PROD → INV → CHK → PAY → ORD → QA → DOC
              └────────────┘ (HH07 cần UI, TK06)
UI song song: UI → CHK
PROMO → CHK (HH09) và → UI (HN07)
RAG chạy song song, chỉ cần DB + PROD + UI (HN05)
```

Hệ quả phân tích:

- **INV, CHK, PAY, ORD** là xương sống — Clarify trước, theo đúng thứ tự này.
- **DB, PROD, AU, UI** có thể Clarify song song vì không phụ thuộc lẫn nhau.
- **QA, DOC** Clarify sau cùng vì phạm vi phụ thuộc đầu ra của các Epic còn lại.
- 3 quyết định nhóm đang treo (PRD §15) ảnh hưởng trực tiếp phạm vi Epic:
  `MH01` (chờ duyệt) → PAY; `TK01` (chờ duyệt) → AU, CART, ADMIN; `DH01` (chưa làm) → PROMO, CHK.

## Khác biệt so với cấu trúc cũ (đã bỏ)

15 Epic theo cụm tính năng (`#19`–`#33`, ví dụ `EP-13 Chatbot RAG`) → thay bằng 16 Epic theo module
(`#34`–`#49`). Lý do: một Epic một module khớp 1-1 với chủ trì và tab Sheet, nên phạm vi Epic không
cần đàm phán lại giữa các thành viên.
