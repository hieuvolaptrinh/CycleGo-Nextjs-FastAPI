# Memory quy trình làm việc của Hữu Huy

Đây là ghi nhớ trong repository để các phiên làm việc sau đọc được. Cập nhật khi người dùng đổi yêu cầu.

- Phạm vi mặc định là các task của Hữu Huy (`HH01`–`HH11`). Đối chiếu code, tài liệu và Sheet trước khi chọn phase tiếp theo; không tự mở rộng sang task của thành viên khác.
- Mỗi phase phải nêu nghiệp vụ, đầu ra và cách kiểm tra. Ưu tiên code backend và test nghiệp vụ; làm frontend đủ dùng. Kiểm tra giao diện chi tiết có thể thực hiện sau theo yêu cầu của người dùng.
- Tên nhánh mô tả việc làm, ví dụ `feat/checkout-stripe-confirmation`, `docs/checkout-report-handoff`. Theo lựa chọn trực tiếp của người dùng, không thêm số phase, mã task hay tiền tố `codex/` vào tên nhánh; lựa chọn này ưu tiên hơn mẫu số nhánh trong `docs/coding-standards.md` §2.1.
- Chia commit theo mục đích: backend và test liên quan; frontend; migration riêng; tài liệu hoặc cấu hình. Dùng Conventional Commits, không gộp thay đổi không liên quan.
- Khi được yêu cầu commit/push/merge: kiểm tra diff và trạng thái, chạy kiểm tra phù hợp, push nhánh, mở PR và kiểm tra CI hiện có. Kéo `main` mới trước khi tích hợp, giữ các thay đổi của nhóm khi giải quyết conflict và kiểm tra lại phần bị ảnh hưởng.
- Merge bằng tiêu đề mô tả công việc, không chèn chủ repository `hieuvolaptrinh` vào tiêu đề. Sau merge, chuyển về `main`, `pull --ff-only`, xác nhận `HEAD` khớp `origin/main` và báo trạng thái working tree.
- Báo chính xác kiểm tra nào đã chạy, kiểm tra nào còn thiếu. Test Stripe dùng mock không có nghĩa đã thanh toán Stripe thật; tài liệu bàn giao trong repo không có nghĩa người nhận đã xác nhận. Không tự ghi trạng thái lên Sheet hay FocusProject.
- Chỉ ghi dữ liệu demo vào môi trường local/test được chọn rõ ràng. Không dùng database đang phục vụ người dùng cho bộ test reset schema. Không in bí mật từ `.env` hoặc credential helper.

Yêu cầu ngày chốt phiên này: hoàn tất các phase HH còn lại và merge từng phase. Quyền này áp dụng cho công việc đang được yêu cầu, không thay thế yêu cầu xin phép riêng khi ghi lên FocusProject trong `AGENTS.md`.
