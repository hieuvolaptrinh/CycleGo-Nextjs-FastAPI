# Audit mã task — project 3 (ngày kiểm: 16/12+)

> Rà toàn bộ 171 task còn sống của FocusProject project 3 (đọc qua MCP `fp_mcp.py`; so với
> backup Agent Drive `archive/focusproject-tickets-full-backup-2026-12-15.json` và quy ước
> trong `docs/focusproject-tickets.md`). Chỉ đọc, chưa sửa gì.

## 1. Tổng quan

| Hạng mục | Kết quả |
| --- | --- |
| Task còn sống | 171 (110 có mã, **61 còn tiêu đề `-`**) |
| Trùng key giữa các task còn tiêu đề | **Không có** |
| Bộ đếm WEB | max **WEB-15** (#214) → số tiếp theo **WEB-16** |
| Vi phạm "số lớn block số nhỏ" trong body | **5 cạnh** (mục 3) |
| Epic Promotion | Đã sạch: #77 (5 task) + #88 (#228); #78–#81, #87 đã trash |

Ghi chú: các cặp "WEB-1 #60 sau WEB-11 #68"… **không phải lỗi** — số WEB được gán lại khi đổi
key ngày 16/12 (key cũ `AU-4`, `UI-1`… → `WEB-n`), thứ tự theo id chỉ đúng cho ticket tạo mới.

## 2. 61 task còn tiêu đề `-` (chưa spec lại)

Đều nằm ở các module chưa đến lượt spec (thứ tự ưu tiên: Database → Auth → Product →
Inventory → Checkout → còn lại). Mã gốc tra được trong backup:

| Module | Số lượng | Task id (mã gốc trong backup) |
| --- | --- | --- |
| ADMIN | 10 | #91–#95 (ADMIN-2…6), #177–#180 (ADMIN-2a…5a), #185 (ADMIN-6a) |
| DEPLOY | 10 | #100–#104 (DEPLOY-1…5), #190–#192, #197, #198 |
| DOC | 24 | #109–#113, #123, #124, #134, #135, #145, #146, #157, #167, #174, #175, #181, #187–#189, #199–#203 |
| QA | 11 | #105–#108, #147, #158, #168, #182–#184, #186 |
| RAG | 6 | #96, #97, #99, #193, #194, #196 |

## 3. Vi phạm quy tắc "ticket số lớn không được block ticket số nhỏ" (theo body `Depends on`)

| # | Cạnh vi phạm | Bối cảnh | Đề xuất khắc phục |
| --- | --- | --- | --- |
| 1 | **#119 TEST-02** ← #151 (TEST-03) | TEST-02 "Chốt tồn khi thanh toán được xác minh (HH06)" lại treo dep vào TEST-03 (số lớn hơn). Semantically đúng hơn: chốt tồn xảy ra ở webhook (#161) | Retire #119 → tạo **TEST-16** "Kiểm thử chốt tồn khi thanh toán được xác minh (HH06)", deps #118, #161 (+#160 nếu cần); kiểm tra edge cũ #119←#151 trên UI rồi xoá |
| 2 | **#121 CHK-2a** ← #160 (PAY-1b) | Tạo đơn (#121) lại "depends on" tạo phiên Stripe (#160) — nghịch flow: PAY-1b phải block sau CHK-2a | Sửa body #121: bỏ #160 khỏi `Depends on`, ghi chú "PAY-1b #160 block sau"; PAY-1b #160 giữ dep về #121 (đã đúng chiều) |
| 3 | **#121 CHK-2a** ← #152 (ORD-3a) | #152 **đã vào thùng rác** — stale ref | Sửa body #121: xoá tham chiếu #152 |
| 4 | **#128 AU-2a**, **#129 AU-3a** ← #191 (DEPLOY-2a) | "Đăng nhập Google/Facebook **trên bản deploy**" cần môi trường demo (#191) — blocker phát hiện sau | Retire #128, #129 → tạo **AU-2b** / **AU-3b** (id > 191) cùng scope, deps #126, #191 |
| 5 | **#133 TEST-09** ← #180 (ADMIN-5a) | Bảng kịch bản hai vai trò cần tính năng admin (#180) | Retire #133 → tạo **TEST-17** "Soạn bảng kịch bản kiểm thử hai vai trò (TK09)", deps #127, #180 |

False positive loại trừ: #122 (body retire trích dẫn dep cũ); dep #121←#120 (WEB-1a) nhỏ hơn
nên hợp lệ về số, nhưng **semantics đáng ngờ** (tạo đơn phụ thuộc trang hồ sơ?) — cần owner
xác nhận có phải ý đồ thật hay thừa từ đợt re-scope.

## 4. Đổi key hợp lệ (đã đối chiếu backup)

- Feature FE: `CHK-1`→`WEB-3` (#55), `AU-4`→`WEB-1` (#60), `CART-2`→`WEB-4` (#63), `ORD-4`→`WEB-11` (#68), `UI-1..7`→`WEB-2/5/6/7/9/10` (#82–#89), `ADMIN-1`→`WEB-12` (#90), `RAG-3`→`WEB-13` (#98).
- Task TEST tách từ task module: #118 (INV-1a→TEST-01), #119 (INV-2a→TEST-02), #133 (AU-5a→TEST-09), #143/#144 (UI-7a/b→TEST-11/12), #151 (ORD-2a→TEST-03), #154 (ORD-5a→TEST-04), #162/#163 (PAY-4a/b→TEST-13/14), #166 (MAIL-2b→TEST-15).
- PAY dồn số: #160 PAY-2a→PAY-1b, #161 PAY-3a→PAY-2a (sau khi PAY-1a gộp/đổi).
- Task tạo mới sau backup (không có mã cũ): #204–#229 — key tăng dần đúng quy ước.

## 5. Đã xử lý (owner duyệt "sửa hết 5 cạnh")

- ✅ Body #121: bỏ stale ref #152 (trash) và dep nghịch #160 — ghi chú "PAY-1b #160 block sau ticket này".
- ✅ Tạo 4 task thay thế, subtask + dep + assignee đầy đủ:
  - **#230 TEST-16** Kiểm thử chốt tồn khi thanh toán được xác minh (HH06) — subtask INV-2 #54, deps #118 #161, huuhuy.
  - **#231 AU-2b** Đăng nhập Google trên bản deploy — subtask AU-2 #58, deps #126 #191, tuankhanh.
  - **#232 AU-3b** Đăng nhập Facebook trên bản deploy — subtask AU-3 #59, deps #126 #191, tuankhanh.
  - **#233 TEST-17** Soạn bảng kịch bản kiểm thử hai vai trò (TK09) — subtask AU-1 #57, deps #127 #180, tuankhanh.
- ✅ Retire #119, #128, #129, #133 (done + duplicates → ticket thay thế).
- ✅ Xoá edge vi phạm còn tồn tại: 128←191, 129←191, 133←180. Edge 119←151 và 121←160 **không tồn tại** dưới dạng relation (chỉ là chữ trong body — đã sửa body); edge 121←152 không xoá được vì #152 đã vào thùng rác.
- ✅ Quét lại toàn project sau sửa: **0 vi phạm** quy tắc số theo body `Depends on` (loại trừ ghi chú retire).
- ⏳ Còn mở: dep #121 ← #120 (WEB-1a trang hồ sơ) — hợp lệ về số nhưng nghi ngờ semantics, chờ owner xác nhận; 61 task tiêu đề `-` ở 5 module chờ spec (mục 2).

## 6. Rà lại riêng Epic Promotion (lượt 2) + clear task thừa

Phát hiện state bị lật (không rõ nguyên nhân — có thể thao tác tay trên UI): **#228 WEB-9b bị done=True**, **#142 retire lại done=False** → đã sửa lại đúng (done=False / done=True, body giữ nguyên).

Rà mã task Promotion sau sửa:

| Ticket | Key | Deps | Đánh giá |
| --- | --- | --- | --- |
| #43 Epic: Promotion | — | — | OK |
| #77 PROMO-1 Ưu đãi và tính giá | feature gộp | — | OK |
| #88 WEB-9 Giá ưu đãi và combo | feature FE | — | OK |
| #169 PROMO-1a | #148 | ✓ |
| #170 PROMO-2a | #169 | ✓ |
| #171 PROMO-3a | #169, #149 | ✓ |
| #172 PROMO-4a | #148, #155, #169 | ✓ |
| #173 PROMO-5a | #170, #171, #172 | ✓ |
| #228 WEB-9b | #170, #171, #137, #140 | ✓ |
| #142 WEB-9a (retire) | — | **đã clear (trash)** theo yêu cầu owner |

Không còn task thừa nào trong Promotion. Lưu ý: key `PROMO-2a…5a` của #170–#173 là key gốc tham chiếu feature cũ đã gộp — giữ nguyên để truy vết (body ghi rõ "gộp từ PROMO-x"), không đổi tên. #122 (CHK-2b, ngoài Promotion) vẫn giữ done + duplicates → #229.


## 7. Rà quy ước chuẩn "Epic Admin" toàn project (16/12+, lượt 5)

Quét 186 ticket sống: label/keys/pattern WEB. Kết quả + đã xử lý:

**Đã sửa:**
- ✅ Xoá edge `#180 ADMIN-5a ← #225 ORD-1b` (lỗi tạo dep khi re-scope, 225 > 180) — body #180 ghi chú
  "#225 là tham chiếu hợp đồng, block sau"; edge `#170 PROMO-1b ← #178 ADMIN-3a` stale (promotion-spec
  đã chốt bỏ dep VH03) — xoá.
- ✅ Retire `#153 WEB-11a` (body rỗng, cần dep #225 > 153) → tạo **`WEB-11c` #249 Trang lịch sử đơn**
  (deps #225, #137, minhchien); retire `#226 WEB-11b` (cùng cụm, nối lại dep đúng chiều) → tạo
  **`WEB-11d` #250 Trang chi tiết đơn** (deps #225, #249, hanhan) — cả hai subtask ORD `#68`.
- ✅ Retire `#224 TEST-08` (cần dep `CART-1c` #227 > 224) → tạo **`TEST-20` #251** (dep #227, minhchien,
  subtask CART-1 `#62`); xoá edge placeholder `#157 ← #224` (nối lại khi spec DOC theo số đúng).
- ✅ Retitle `#213` → `WEB-14a`, `#214` → `WEB-14b` (chuẩn FE kèm chữ; số WEB-15 bỏ, không tái sử dụng).

**Còn mở (chờ):**
- ⏳ 8 cạnh giữa các placeholder (`#124/#135/#146/#158/#168/#175 ← #200`, `#147 ← #182`, `#189 ← #198`)
  — xử lý khi spec RAG/DEPLOY/QA/DOC theo quy trình 5 bước.
- ⏳ `#143 TEST-11 ← #221` + state: TEST-18/19 (#236/#237) **đã bị trash từ ngoài** (không restore được
  qua API) — cần owner khôi phục qua thùng rác web rồi nối lại; TEST-11/12 (#143/#144) giữ done=False
  cho tới khi có chỗ thay thế.
- ⏳ `#213/#214` đang dep vào ticket đã retire (#128 AU-2a, #129 AU-3a) — hợp lệ về số nhưng stale;
  khi làm AU sẽ retire/cặp thay thế hoặc đổi dep sang #231/#232 (cần retire vì 231/232 > 213/214).
- ⏳ State lật tay đã lần 3 (#228/#142, #185 done, #236/#237 trash) — nên giới hạn quyền sửa trên UI.

## 8b. Sync assignee + gỡ cạnh FE↔BE (17/12+, lượt 7 — từ Google Sheet kế hoạch cá nhân)

Đối chiếu Sheet 90 mã việc (8 tab cá nhân) + repo + code, sau đó ghi (đã duyệt):

**Assignee (36 ticket, 0 lỗi sau kiểm lại):** 8 Epic còn thiếu — #37 CHK huuhuy, #39 CART minhchien,
#41 PAY minhhoang, #42 MAIL minhhoang, #46 RAG daihieu, #47 DEPLOY daihieu, #48 QA vyhau, #49 DOC vyhau;
9 Feature — #62/#63/#65/#68 (CART-1, WEB-4, ORD-1, WEB-11) minhchien, #71/#72/#75 (PAY-1/2, MAIL-1)
minhhoang, #90 WEB-12 vyhau, #98 WEB-13 daihieu; Task — #148 #149 #150 #151 #154 #155 minhchien,
#159–#166 minhhoang, #195 daihieu, #143 #144 hanhan; **sửa 2 ticket gán sai Sheet:** #216 WEB-13a
minhchien→daihieu (HI06), #250 WEB-11d hanhan→minhchien (MC06, khớp #249).

**Nguyên tắc mới (owner 17/12): task FE và task BE không block lẫn nhau** — FE = key `WEB-*`,
BE = key module; TEST-* và task chạy thử (ADMIN-6b #248) coi trung tính. Đã xoá **33 cạnh** vi phạm
(BE→FE 24, FE→BE 9, gồm feature-level #52→#55); sau gỡ mọi task FE vẫn còn blocker cùng phía
(WEB-2b #137, WEB-5a #138…) hoặc sẵn sàng bắt đầu — FE làm theo contract trong body + Figma.
Không tạo cạnh mới ⇒ quy tắc đánh số không đổi; quét lại toàn project: 0 cạnh FE↔BE, các cạnh
vi phạm đánh số còn lại đúng 9 cạnh placeholder đã ghi ở mục 7 (chờ spec RAG/DEPLOY/QA/DOC).

## 8. Dọn thùng rác ticket retire (16/12+, lượt 6)

Chuyển vào trash 9 ticket đã retire-có-thay thế (done + duplicates, mọi phần việc đã có task thay thế
sống; trash còn khôi phục được):
`#119` TEST-02→#230 · `#122` CHK-2b→#229 · `#128` AU-2a→#231 · `#129` AU-3a→#232 · `#133` TEST-09→#233 ·
`#153` WEB-11a→#249 · `#185` ADMIN-6a→#246/#247/#248 · `#224` TEST-08→#251 · `#226` WEB-11b→#250.
(#87/#142/#156/#210 đã nằm trong trash từ trước.) Sau dọn: 180 ticket sống; các feature không còn
task con "ma" (ADMIN-6, WEB-11, CART-1 đã kiểm cây sạch).
