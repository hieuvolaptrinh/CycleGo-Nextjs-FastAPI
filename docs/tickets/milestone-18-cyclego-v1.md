# #18 · Milestone: CycleGo v1.0

Nguồn: FocusProject project 3, task index 1 → id `#18` · Due date **11/01/2027 23:59 (VN)**.
Spec làm rõ theo `docs/ticket-templates/milestone.md`, kiểm chứng với repo `main` (`ed961b9`),
PRD 2.0 (15/12/2026) và Google Sheet 90 mã việc (8 tab thành viên, 15/12/2026).

---

CycleGo v1.0 đạt mốc khi website bán xe đạp và phụ kiện chạy được end-to-end trên một URL demo công
khai — khách lạ tự duyệt, chọn biến thể, đặt hàng, thanh toán thẻ test, nhận thư xác nhận; tồn kho
luôn đúng; quản trị vận hành được cửa hàng; chatbot tư vấn dựa trên dữ liệu thật; và nhóm có đủ báo
cáo cùng gói nộp để bảo vệ trước hội đồng.

## Exit conditions

Mỗi điều kiện ghi kèm **cách quan sát** (ai đo, nhìn gì, ở đâu) — vẫn đúng template: không có AC,
không có `Done when`, không có con trực tiếp.

- **EC-1 — 90/90 mã việc Hoàn tất.** Toàn bộ 16 Epic (`#34`–`#49`) đóng trên FocusProject, tương
  ứng 90 mã việc trong Google Sheet ở trạng thái `Hoàn tất`, gồm cả việc nộp bài `VH14` và thuyết
  trình `HI14` diễn ra đúng ngày 11/01. Quan sát: tab *Tổng quan* của Sheet hiển thị tỷ lệ 100%;
  milestone chỉ đóng sau khi nộp và bảo vệ xong.
- **EC-2 — Luồng mua end-to-end trên URL demo.** Khách lạ hoàn thành được: lọc → chi tiết → giỏ →
  địa chỉ → đặt hàng → Stripe test → email → đơn "đã thanh toán". Quan sát: `VH08` chạy *luồng mua
  hàng đầu tiên* trên URL demo và ghi từng bước; kịch bản đối chiếu PRD §14.1 (9 bước demo).
- **EC-3 — Tồn kho đúng khi tranh chấp và sự kiện lặp.** Hai khách mua món cuối cùng chỉ một người
  thành công; webhook Stripe gửi lặp không trừ tồn lần hai. Quan sát: `VH09` mở hai tab mua cùng
  SKU còn đúng 1; `MH04` gửi lại cùng sự kiện webhook thành công; sau đó `inventory` không âm và
  tổng số đã trừ đúng số lượng đã bán (còn bán = `on_hand − reserved`, đọc qua Adminer hoặc API).
- **EC-4 — Giữ hàng hết hạn nhả tồn.** Đơn bỏ dở hết hạn giữ hàng sau **15 phút** và nhả tồn để bán
  lại. Quan sát: tạo đơn `pending_payment` không thanh toán, chờ hết hạn rồi chạy
  `python -m app.commerce.inventory.expire --limit 100`; `reserved` về 0, SKU bán lại được.
  (15 phút là cam kết cứng của mốc; nếu `MC05` chốt số khác thì sửa đúng dòng này.)
- **EC-5 — Quản trị vận hành được, phân quyền chặt.** Admin đăng nhập và chuyển trạng thái đơn theo
  vòng đời đã chốt ở `MC01`; tài khoản thường bị chặn khỏi khu vực quản trị ở cả UI lẫn API.
  Quan sát: `VH05` xử lý đơn trên admin; `VH09`/`TK09` thử user thường vào trang và API admin.
- **EC-6 — Chatbot trả lời có căn cứ.** Chatbot trả lời câu hỏi chọn size, ngân sách, phụ kiện dựa
  trên dữ liệu đã lập chỉ mục, kèm link mở đúng trang sản phẩm; câu hỏi ngoài dữ liệu được trả lời
  "chưa có thông tin". Quan sát: `HI07` chạy bộ câu hỏi demo và đối chiếu từng câu trả lời với nguồn
  (nhánh RAG đã merge; bảng `rag_documents` theo migration riêng, thứ tự merge nêu rõ).
- **EC-7 — Kiểm tra kỹ thuật xanh trên commit nộp.** `pytest` xanh, `npm run build` và
  `npx tsc --noEmit` xanh trên **commit được đóng gói ở `HI09`** (bản nộp, có mã phiên bản); không
  có bí mật nào trong mã nguồn. Quan sát: chạy ba lệnh trên commit đó; soát `be/.env.example` đủ tên
  biến và repo không chứa token/mật khẩu thật.
- **EC-8 — README dựng lại được từ môi trường sạch.** Một thành viên khác đọc README là dựng lại
  được app, nạp lại dữ liệu thử và mở link demo. Quan sát: `HI09` — dựng từ thư mục mới, không hỏi
  lại tác giả.
- **EC-9 — Gói nộp và tổng duyệt.** Gói nộp đủ thành phần (mã nguồn + README + dữ liệu demo + báo
  cáo PTTK), có xác nhận nộp; buổi tổng duyệt chạy hết kịch bản demo. Quan sát: `VH14` lưu xác nhận
  nộp; `HI13` bấm giờ chạy toàn bộ kịch bản trước ngày 11/01.

## Điểm đã kiểm chứng khi soạn spec (không đưa vào body)

| Kiểm chứng | Kết quả |
| --- | --- |
| `stripe` chưa có trong `be/requirements.txt` | Gap đã ghi trong PRD §6 — xử lý ở `MH02`, không phải việc của milestone |
| RAG chưa merge `main` | Đúng — EC-6 chỉ đạt khi merge xong; thứ tự migration ghi ở PRD §7 |
| `fe/package.json` có `build`, `lint`; `tsc` qua npx | Đủ để đo EC-7 |
| Giữ hàng 15 phút là mặc định chưa chốt chính thức | Đã cam kết trong EC-4, ghi chú nguồn chốt `MC05` |
