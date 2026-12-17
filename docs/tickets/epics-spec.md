# Epic specs — CycleGo v1.0 (16 Epic, FokusProject #34–#49 / CNF-17–CNF-32)

Theo `docs/ticket-templates/epic.md`: một đoạn mô tả + Scope + Out of scope + `Milestone:`,
không có AC, không có `Done when`. Nguồn: PRD 2.0, README, Google Sheet 90 mã việc, mã nguồn `main`.

## DB · Epic: Database · #34 · huuhuy

Nền tảng dữ liệu của CycleGo: ERD 20 bảng, migration Alembic và dữ liệu mẫu dùng chung cho mọi module phía sau.

**Scope**
- ERD thể hiện khóa chính, khóa ngoại giữa tài khoản, SKU, giỏ, đơn, thanh toán và ưu đãi; lưu ở `docs/erd.mmd` + `docs/images/erd.png` (`HH01`).
- Migration chạy được trên database trống: PostgreSQL 16 + Adminer (cổng 9118), chuỗi Alembic kết thúc `f4a2c6e81b30`, 20 bảng theo ràng buộc trong README (`HH02`).
- Seed `app.seed_shop`: Trail X1 (2 SKU, một SKU hết hàng), mũ Trail; chạy lại bổ sung bản ghi thiếu và giữ giá/tồn cũ (`HH02`).

**Out of scope**
- Module di sản `invoice`, `post`, `tag`, OCR — giữ nguyên, không sửa ngoài phạm vi cần thiết.
- Đa kho, đa tiền tệ, dữ liệu production, tối ưu hiệu năng.

Milestone: CycleGo v1.0 · Triage: specified

## PROD · Epic: Product · #35 · huuhuy

Module Product: API đọc cho cửa hàng (danh mục, danh sách có lọc/phân trang, chi tiết theo biến thể)
cùng các màn hình duyệt sản phẩm. Tên epic đổi từ "Product API" thành "Product" ngày 16/12/2026
**Cập nhật 16/12/2026 (owner duyệt):** Epic #35 còn chứa cả tầng UI cho hai màn hình này — Feature
`UI-3` (#84) + `UI-3a` (#139) (`HN04`) và `UI-4` (#85) + `UI-4a` (#140) (`HN05`) dời từ Epic UI #44
sang đây; mỗi Epic khép kín cả API lẫn màn hình.

**Scope**
- `GET /api/v1/categories` trả `id`, tên, `slug` để dựng bộ lọc (`HH03`).
- `GET /api/v1/products`: `items`/`page`/`page_size`/`total`; lọc `q`, `category`, `product_type=bicycle|accessory`, `min_price`/`max_price` (VND, gồm cả hai đầu), `in_stock=true`; `page` từ 1, `page_size` mặc định 12 tối đa 100, thứ tự ID giảm dần; từ khóa lạ trả danh sách rỗng (`HH03`).
- `GET /api/v1/products/{slug}`: hãng, thông số xe, ảnh chung, SKU đang hiển thị kèm `available_quantity = on_hand − reserved`; đổi size/màu trả đúng SKU, ảnh, đơn giá; `selected_variant_id`/`matched_variant_id`; SKU hết hàng vẫn hiện với số lượng 0; ID SKU thuộc mẫu khác hoặc đã ẩn trả `404` (`HH04`).

**Out of scope**
- Tìm theo SKU, sắp xếp tùy chọn, gợi ý tìm kiếm.
- CRUD sản phẩm cho admin — Epic ADMIN (`VH03`, `VH04`).

Milestone: CycleGo v1.0 · Triage: specified

## INV · Epic: Inventory · #36 · huuhuy

Tồn kho là nguồn sự thật cho việc bán: giữ hàng khi đặt, chốt khi thanh toán, nhả khi hủy hoặc hết hạn.

**Scope**
- Giữ hàng theo SKU: hai khách cùng mua món cuối chỉ một lượt giữ thành công; giỏ vượt tồn nhận lý do rõ ràng (danh sách SKU, số lượng yêu cầu, còn bán) (`HH05`).
- Ràng buộc: `0 ≤ reserved ≤ on_hand`; duy nhất `(order_id, variant_id)`; giữ đủ cả đơn trong **cùng transaction** với bên gọi, khóa SKU theo thứ tự ID; gọi lại khi lượt giữ còn hạn trả hạn giữ ban đầu (`HH05`).
- Chốt tồn sau khi thanh toán được xác minh: trừ cả `on_hand` lẫn `reserved` theo số lượng đã mua, cùng giao dịch với việc đổi trạng thái đơn; thanh toán đến sau khi giải phóng → ghi nhận đối soát (`HH06`).
- Nhả tồn: hủy đơn hoặc hết hạn giữ sau **15 phút** giảm `reserved`; CLI `python -m app.commerce.inventory.expire --limit 100`, mỗi giao dịch một đơn (`HH06`).

**Out of scope**
- Đa kho, kiểm kê, chuyển kho.
- Tự động hóa lịch chạy expire — chốt khi deploy (`HI02`/`HI08`).

Milestone: CycleGo v1.0 · Triage: specified

## CHK · Epic: Checkout · #37 · huuhuy

Checkout biến giỏ thành đơn chờ thanh toán: server tính lại tiền, giữ hàng, mở phiên Stripe.

**Scope**
- Trang xác nhận đơn: đọc đúng món trong giỏ, nhập hoặc chọn địa chỉ (nối `TK06`/`TK08`), hiển thị phí giao trước khi xác nhận (`HH07`).
- FastAPI kiểm tra lại giá và tồn, tạo đơn `pending_payment` + lượt giữ trong cùng transaction; thiếu hàng thì hoàn tác toàn bộ (`HH08`).
- Idempotent: gửi lại cùng yêu cầu nhận lại mã đơn đã tạo; cùng `checkout_key` với nội dung khác xử lý như xung đột (`HH08`).
- Áp ưu đãi vào số tiền phải trả: hiển thị giá gốc, mức giảm, phí giao, tổng cuối; số tiền trùng với đơn và Stripe khi áp dụng combo hoặc VIP (`HH09`).

**Out of scope**
- COD, API vận chuyển, mã giảm giá nhập tay.
- Xử lý webhook — Epic PAY (`MH03`); CHK chỉ mở phiên.

Milestone: CycleGo v1.0 · Triage: specified

## AU · Epic: Auth · #38 · tuankhanh

Tài khoản, phiên đăng nhập và phân quyền `customer`/`admin` cho cả API lẫn giao diện.

**Scope**
- Chốt tài khoản và vai trò: dữ liệu mẫu User + Admin; nhóm biết API nào công khai, cần đăng nhập, chỉ admin (`TK01`).
- Đăng ký/đăng nhập local: email mới thành công, email trùng bị từ chối, sai mật khẩu báo lỗi; email chuẩn hóa duy nhất trong nhóm `local`, mật khẩu băm (`TK02`).
- Đăng xuất + phân quyền: đăng xuất kết thúc phiên; chưa đăng nhập bị yêu cầu đăng nhập; user thường bị chặn ở API admin (`TK03`).
- Google + Facebook trên bản deploy: callback trả đúng trang, phiên hợp lệ; đăng nhập lại giữ nguyên hồ sơ; hủy cấp quyền quay về trang đăng nhập (`TK04`, `TK05`).
- Hồ sơ + sổ địa chỉ: API đọc tên/điện thoại/địa chỉ cho Checkout, user khác bị từ chối; trang hồ sơ sửa tên/SĐT; thêm/sửa/xóa + địa chỉ mặc định (tối đa một) (`TK06`–`TK08`).
- Kiểm tra hai vai trò trên bản demo: bảng thử trang tài khoản, đơn của người khác, trang quản trị (`TK09`).

**Out of scope**
- OTP, 2FA, xác thực email.
- Vai trò nhân viên/kế toán.

Milestone: CycleGo v1.0 · Triage: specified

## CART · Epic: Cart · #39 · minhchien

Giỏ hàng giữ qua nhiều phiên: cộng dồn theo SKU, tách dòng theo biến thể, sống sót qua lần trả tiền lỗi.

**Scope**
- API thêm/sửa giỏ: cùng SKU cộng số lượng, khác size/màu tách dòng; đổi số lượng hoặc xóa cập nhật đúng tạm tính (`MC02`).
- Trang giỏ hàng: ảnh, biến thể, số lượng, tạm tính; giỏ trống có nút quay lại cửa hàng (`MC03`).
- Khi trả tiền lỗi: khách quay lại vẫn thấy giỏ để thử lại; đơn đã trả tiền chỉ xóa đúng các món đã mua (`MC09`).

**Out of scope**
- Giỏ khách vãng lai, gộp giỏ khi đăng nhập.
- Hiển thị ưu đãi trong giỏ — Epic PROMO/UI (`DH05`, `HN07`).

Milestone: CycleGo v1.0 · Triage: specified

## ORD · Epic: Order · #40 · minhchien

Đơn hàng là sổ cái của dự án: chụp dữ liệu lúc mua, vòng đời rõ ràng, khách và admin đều tra cứu được.

**Scope**
- Chốt vòng đời: bảng chuyển trạng thái đặt hàng/thanh toán/giao/hủy dùng chung mã trạng thái (mặc định: chờ thanh toán → đã trả tiền → đang xử lý → đang giao → hoàn tất, + hủy) (`MC01`).
- Lưu đơn lúc mua: địa chỉ, giá, mức giảm, phí giao; `order_items` chụp SKU/tên/size/màu/đơn giá; đổi giá sau đó không đổi nội dung đơn cũ (`MC04`).
- Nối API tạo đơn vào Checkout: yêu cầu hợp lệ trả một mã đơn chờ thanh toán; gửi lại cùng yêu cầu giữ nguyên mã đơn (`MC05`).
- Lịch sử + chi tiết: khách chỉ xem được đơn của mình; mã, món, tổng tiền, trạng thái thanh toán (`MC06`).
- Nối thanh toán với đơn và kho trên bản deploy: đơn chuyển đã trả tiền, số lượng chỉ trừ một lần (`MC07`).
- API admin: chuyển đã trả tiền qua xử lý, đang giao, hoàn tất; bước chuyển sai bị từ chối (`MC08`).

**Out of scope**
- Vận đơn, đổi trả, hoàn tiền.
- Đặt hộ, đơn định kỳ.

Milestone: CycleGo v1.0 · Triage: specified

## PAY · Epic: Payment · #41 · minhhoang

Thanh toán Stripe test chốt đơn đúng một lần, chịu được sự kiện gửi lặp và đến đồng thời.

**Scope**
- Chốt dữ liệu thanh toán với ORD/CHK: mã đơn, tiền tệ (VND), số tiền do máy chủ tính, bộ trạng thái (`MH01`).
- Tạo phiên Stripe test từ đơn chờ: đúng mã đơn + số tiền đã lưu; đơn đã trả tiền bị chặn; cần thêm `stripe` vào `be/requirements.txt` (`MH02`).
- Webhook xác minh chữ ký, đối chiếu đúng mã đơn + số tiền trước khi cập nhật trạng thái thanh toán (`MH03`).
- Giao dịch lỗi cho phép thử lại; sự kiện lặp theo `(method, external_event_id)` không tạo thêm lần thanh toán hay trừ tồn; tối đa một payment `succeeded`/đơn; sự kiện đến sau khi chốt → ghi nhận đối soát (`MH04`).
- Chạy thử từ Checkout trên bản deploy: đối chiếu mã đơn + tổng tiền giữa Stripe và lịch sử đơn (`MH05`).

**Out of scope**
- Thanh toán thật, COD, VNPay, hoàn tiền, trả một phần.

Milestone: CycleGo v1.0 · Triage: specified

## MAIL · Epic: Email · #42 · minhhoang

Một thư xác nhận đơn qua Mailtrap sau mỗi lần thanh toán thành công.

**Scope**
- Thiết kế mẫu thư: người nhận, mã đơn, danh sách món, phí giao, mức giảm, số tiền đã thanh toán (`MH06`).
- Gửi sau thanh toán: Mailtrap nhận đúng một thư cho đơn thành công; đơn thất bại không phát sinh thư xác nhận (`MH07`).
- Khi gửi thư lỗi: mô phỏng lỗi → đơn vẫn ở trạng thái đã thanh toán, gửi lại được đúng mã đơn (`MH08`).

**Out of scope**
- Thư marketing, thư nhắc giỏ bỏ quên, SMTP thật.

Milestone: CycleGo v1.0 · Triage: specified

## PROMO · Epic: Promotion · #43 · manhhuy

Ưu đãi giải thích được: sale theo đợt, combo xe + phụ kiện, hạng VIP theo lịch sử mua.

**Scope**
- Chốt quy tắc khi sale/combo/VIP cùng hợp lệ — đề xuất: chọn ưu đãi có số tiền giảm lớn nhất (`DH01`).
- Sale theo đợt: API nhận sản phẩm, mức giảm, thời gian hiệu lực; đơn ngoài đợt dùng giá gốc (`DH02`).
- Combo: thêm đủ xe + phụ kiện mới được giảm; bỏ món thì mất ưu đãi; API trả lý do + số tiền giảm (`DH03`).
- VIP: tổng chi tiêu chỉ cộng từ đơn đã hoàn tất; API trả tổng chi tiêu + hạng khách hàng (`DH04`).
- API tính giá cho Checkout: so sánh sale/combo/VIP theo quy tắc đã chốt; giỏ thử trả đúng tên ưu đãi + mức giảm (`DH05`).

**Out of scope**
- Mã giảm giá nhập tay, freeship, tích điểm.
- Phân tích doanh thu — Epic ADMIN.

Milestone: CycleGo v1.0 · Triage: specified

## UI · Epic: Storefront UI · #44 · hanhan

Giao diện cửa hàng theo design-system: từ trang chủ đến danh mục, chi tiết xe, giỏ và các trạng thái trống.
**Cập nhật 16/12/2026 (owner duyệt):** `HN04` (UI-3 #84) và `HN05` (UI-4 #85) cùng task con dời sang
Epic PROD #35 — các mục Scope dưới đây vẫn liệt kê để truy vết, nhưng việc thực hiện thuộc Epic PROD.

**Scope**
- Theme + kiểu chữ: bảng màu có mã màu, cỡ chữ, trạng thái nút mua, quy tắc hiển thị giá gốc/giảm (`HN01`).
- Màn hình + thành phần chung dùng được cho desktop và mobile; nhóm nhận link thiết kế (`HN02`).
- Trang chủ: bố cục + điều hướng đến xe, phụ kiện, tài khoản, giỏ; mở được một sản phẩm từ trang chủ (`HN03`).
- Danh mục: tìm theo tên, lọc loại + giá, đổi trang giữ bộ lọc; khi rỗng có cách xóa bộ lọc (`HN04`).
- Chi tiết xe: ảnh, giá, size, màu; đổi biến thể đúng giá/tồn; biến thể hết hàng không thêm vào giỏ được (`HN05`).
- Nút thêm vào giỏ: chọn xe size M + một phụ kiện → giỏ đúng hai dòng và số lượng (`HN06`).
- Giá sale + gợi ý combo khớp cấu hình đang áp dụng của admin (`HN07`).
- Rà soát mobile/desktop ở 390 và 1366 px: đọc được giá, đổi size, thêm giỏ, thấy nút đặt hàng (`HN08`).
- Thông báo: đang tải, hết hàng, tìm kiếm rỗng đều có thông báo + thao tác tiếp theo (`HN09`).

**Out of scope**
- Màu/cỡ chữ mới ngoài `design-system.md` — frontend không tự đặt.
- PWA, offline, thông báo push.

Milestone: CycleGo v1.0 · Triage: specified

## ADMIN · Epic: Admin · #45 · vyhau

Trang quản trị vận hành cửa hàng: sản phẩm, tồn, đơn, khách và ưu đãi — mọi thao tác phản ánh ra cửa hàng.

**Scope**
- Khung quản trị + phân quyền: menu sản phẩm, kho, đơn hàng, ưu đãi; tài khoản thường bị chặn tại giao diện và API (`VH01`).
- Danh mục: thêm/xem/sửa/xóa danh mục trống; danh mục còn sản phẩm hiển thị lý do khi xóa (`VH02`).
- Sản phẩm: tạo/xem/sửa/xóa mẫu xe + phụ kiện; sản phẩm đã có trong đơn được ẩn bán và vẫn tra được trên đơn cũ (`VH03`).
- Biến thể + tồn: thêm size/màu, sửa tồn theo SKU, chặn số âm; cửa hàng phản ánh số lượng mới (`VH04`).
- Đơn + khách: tìm đơn, cập nhật trạng thái giao, tra hạng VIP của khách (`VH05`).
- Ưu đãi: cấu hình được sale + combo; đối chiếu giá VIP, sale hết hạn, thư xác nhận, tư vấn chatbot với dữ liệu mẫu (`VH10`).

**Out of scope**
- Phân tích doanh thu, phân quyền chi tiết (nhân viên/kế toán).
- Ảnh thương hiệu tự tải lên — `brands.logo_url` dùng URL.

Milestone: CycleGo v1.0 · Triage: specified

## RAG · Epic: RAG · #46 · daihieu

Chatbot tư vấn chọn xe trả lời có căn cứ từ dữ liệu thật, luôn kèm link sản phẩm.

**Scope**
- Dữ liệu tư vấn: xe, giá, size, phụ kiện tương thích, FAQ; mỗi mục có nguồn đối chiếu (`HI04`).
- Lập chỉ mục + truy xuất: câu hỏi về size, ngân sách, phụ kiện trả đúng dữ liệu liên quan từ danh mục và bảng size (`HI05`).
- API tư vấn + giao diện chat: gợi ý có đường dẫn sản phẩm (`slug`/`variant_id` lấy từ DB); thiếu dữ liệu thì hỏi thêm hoặc báo rõ; câu trả lời chỉ dựa trên tài liệu đã lập chỉ mục, không sinh giá/size ngoài dữ liệu (`HI06`).
- Bộ câu hỏi demo: lưu câu trả lời cho chọn size, xe dưới 8 triệu, phụ kiện, thiếu dữ liệu; so kết quả với nguồn (`HI07`).
- Kỹ thuật: module riêng `be/app/rag/` + bảng `rag_documents`; merge có chọn lọc từ nhánh `feat/CycleGo_01_Implement_Chatbot_Rag`, không kéo module di sản; nêu rõ thứ tự chạy migration khi merge.

**Out of scope**
- Hội thoại nhiều lượt có bộ nhớ dài, giọng nói.
- Gợi ý cá nhân hóa theo lịch sử mua.

Milestone: CycleGo v1.0 · Triage: specified

## DEPLOY · Epic: Deploy · #47 · daihieu

Một URL demo công khai chạy được end-to-end — nơi mọi Epic khác đóng kết quả để demo trước hội đồng.

**Scope**
- Môi trường dùng chung: Next.js gọi được FastAPI, FastAPI kết nối PostgreSQL; nhóm biết khai báo biến môi trường cần thiết (`HI01`).
- Bản đầu lên môi trường demo: URL frontend + API hoạt động, chạy được migration + seed; gửi URL callback cho `TK04`/`TK05` và webhook cho `MH03` (`HI02`).
- Kiểm tra tích hợp trên URL thật: đăng nhập trả đúng giao diện, Stripe gọi được webhook, đặt đơn thử được (`HI03`).
- README: một thành viên khác dựng được app, nạp lại dữ liệu thử, mở link demo; có file cấu hình mẫu (`HI08`).
- Đóng gói bản nộp: mã phiên bản, hướng dẫn, migration, seed; chạy thử từ thư mục mới rồi bàn giao Vy Hậu (`HI09`).

**Out of scope**
- CI/CD nhiều môi trường, giám sát, scaling.
- Hạ tầng production ngoài URL demo.

Milestone: CycleGo v1.0 · Triage: specified

## QA · Epic: QA · #48 · vyhau

Bằng chứng hệ thống đúng: bộ ca kiểm thử chung, chạy luồng thật trên deploy, theo dõi lỗi đến khi đóng.

**Scope**
- Bộ ca kiểm thử chung: dữ liệu vào, bước thử, kết quả mong đợi, nơi ghi lỗi — cho cả khách lẫn admin (`VH07`).
- Luồng mua đầu tiên trên deploy: chọn xe → giỏ → Checkout → Stripe test → tra cứu mã đơn; ghi lỗi theo người phụ trách (`VH08`).
- Phân quyền + tình huống lỗi: Google, Facebook, user vào admin, hết hàng, trả tiền lỗi, webhook lặp (`VH09`).
- Ưu đãi: cấu hình được sale + combo; đối chiếu giá VIP, sale hết hạn, thư xác nhận, tư vấn chatbot với dữ liệu mẫu (`VH10`).
- Chạy lại lỗi đã sửa: mỗi lỗi có trạng thái + kết quả tái chạy; lỗi còn ảnh hưởng demo ghi rõ người xử lý (`VH11`).
- Kiểm thử giao diện: luồng chọn xe/giỏ/đặt hàng trên mobile + desktop; báo lỗi kèm bước tái hiện, kết quả mong đợi, ảnh (`HN12`).
- Giỏ + lịch sử đơn: đổi số lượng, đối chiếu tạm tính, tìm lại mã đơn sau thanh toán (`MC11`).
- Stripe + email: thử giao dịch, mở thư theo mã đơn, gửi Đại Hiếu các bước demo (`MH10`).

**Out of scope**
- Công cụ tự động hóa E2E mới, load test.
- Kiểm thử bảo mật chuyên sâu.

Milestone: CycleGo v1.0 · Triage: specified

## DOC · Epic: Documentation & Demo · #49 · vyhau + daihieu

Đóng mốc bằng hồ sơ: báo cáo PTTK ghép từ 8 thành viên, gói nộp đầy đủ và buổi thuyết trình dẫn demo bằng một mã đơn thật.

**Scope**
- Đề cương + phân mục báo cáo: yêu cầu, use case, thiết kế dữ liệu, luồng mua, giao diện, kiểm thử; mỗi phần có người cung cấp tài liệu (`VH06`).
- Tài liệu đầu vào: ERD + sơ đồ Checkout (`HH10`), sơ đồ đăng nhập + bảng quyền (`TK10`), sơ đồ vòng đời đơn (`MC10`), minh chứng Stripe/Mailtrap (`MH09`), quy tắc tính giá (`DH06`), bộ ảnh giao diện (`HN10`), kiến trúc + sơ đồ RAG (`HI10`).
- Ghép bản nháp: phân công, ERD, sơ đồ, ảnh quản trị sản phẩm + đơn hàng, mô tả từng module, kết quả thử (`VH12`).
- Chốt báo cáo PTTK: mục lục, đánh số hình, đối chiếu với bản deploy; mở được bản PDF + bản gốc (`VH13`).
- Nộp bài: source + README + dữ liệu demo + báo cáo; lưu xác nhận nộp (`VH14`).
- Thuyết trình: kịch bản + slide + phân vai (`HI11`); môi trường demo + luồng từ gợi ý bot đến trang sản phẩm (`HI12`); tổng duyệt bấm giờ (`HI13`); thuyết trình chính + hỏi đáp (`HI14`).
- Kiểm tra tư liệu demo của từng thành viên: tài khoản trình diễn (`TK11`), tình huống chọn xe (`HN11`), bước xác nhận đơn (`HH11`), ví dụ khuyến mãi + VIP (`DH07`).

**Out of scope**
- Bài báo khoa học, video giới thiệu.
- Tài liệu API tự sinh ngoài mức cần cho báo cáo.

Milestone: CycleGo v1.0 · Triage: specified
