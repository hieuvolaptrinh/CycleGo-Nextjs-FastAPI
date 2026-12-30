# Kế hoạch TK10–TK11: Bàn giao và demo tài khoản

Mục tiêu là chuẩn bị bộ bàn giao auth cho Vy Hậu và bộ kiểm tra tài khoản trình diễn cho Đại Hiếu. Bộ kết quả phải mô tả đúng luồng hiện tại, chỉ dùng dữ liệu demo an toàn và phân biệt rõ phần đã kiểm tra với phần còn phụ thuộc môi trường hoặc provider.

## In scope

- TK10: sơ đồ đăng nhập thường và OAuth, đánh dấu bước tạo phiên; bảng quyền; ảnh kết quả đăng nhập Google và Facebook gồm thành công và hủy; kiểm tra link và che dữ liệu nhạy cảm.
- TK11: kiểm tra tài khoản khách và quản trị trên bản deploy trong hai phiên trình duyệt độc lập; kiểm tra menu sau đăng xuất và đăng nhập lại; chuẩn bị hướng dẫn dùng tài khoản thử qua kênh riêng.
- Đối chiếu với tài liệu hiện có: `docs/qa/auth-browser-check.md`, `docs/qa/email-auth-check.md`, `docs/handoff/hh11/README.md`.

## Findings

- Luồng local, đăng nhập, đăng xuất, bảo vệ trang tài khoản và từ chối customer vào admin đã có kết quả browser verification.
- OAuth Google/Facebook chưa được kiểm tra bằng tài khoản provider thật; cần provider credentials, callback đã đăng ký và deploy public phù hợp.
- Tài liệu HH11 có domain deploy tham chiếu nhưng ghi rõ chưa xác minh deployment.
- Không commit mật khẩu, token, cookie, URL session hoặc credential vào repo hay ảnh bàn giao.

## Open questions

- Môi trường chính là `https://cyclego.vndtech.vn/`.
- Đã có tài khoản test local cho vai trò admin và customer do người dùng cung cấp trong chat. Mật khẩu không được ghi vào brief, repo, ảnh hoặc hướng dẫn bàn giao.
- OAuth Google/Facebook trên deploy đã được xác nhận là đã cấu hình và có tài khoản test.
- Việc đọc URL deploy bằng công cụ web trong bước lập kế hoạch chưa thành công, nên trạng thái deployment vẫn cần được kiểm tra trực tiếp khi bắt đầu thực hiện.

## Handoff boundary

- Hướng dẫn dùng tài khoản thử của TK11 sẽ được bàn giao bằng một file DOCX.
- DOCX có chứa đầy đủ tài khoản thử theo lựa chọn của người dùng; file không được đưa lên repo công khai hoặc đính kèm vào ảnh minh chứng.

## Final plan

1. Kiểm tra deploy, link đăng nhập, callback OAuth và trạng thái tài khoản bằng hai phiên trình duyệt độc lập.
2. Chạy TK10: local login và OAuth Google/Facebook; ghi nhận thành công, hủy, callback và bước tạo session; chụp ảnh sau khi che email, token, cookie và dữ liệu nhạy cảm.
3. Lập sơ đồ hai luồng đăng nhập và bảng quyền customer/admin, đối chiếu với hành vi menu thực tế.
4. Chạy TK11: customer và admin ở hai phiên riêng; kiểm tra menu sau logout, browser back/reload và login lại.
5. Tạo DOCX hướng dẫn dùng tài khoản thử, gồm URL deploy, vai trò, credentials, thứ tự kiểm tra và lưu ý an toàn.
6. Rà soát link, ảnh, quyền truy cập file và ghi rõ ca đã pass hoặc bị chặn.

## Verification evidence

- Ảnh đăng nhập local, OAuth success/cancel, callback và menu theo vai trò.
- Bảng quyền khớp với kết quả customer bị từ chối ở admin và admin truy cập được menu quản trị.
- Checklist logout, browser back/reload và login lại hoàn tất cho cả hai vai trò.
- DOCX mở được, link đúng và không chứa token/cookie/secret ngoài credentials demo đã được chốt.

## Completion notes

- Deploy đã kiểm tra: customer login/logout, bảo vệ `/account`, admin login/logout/login lại đều PASS.
- Google OAuth và Facebook OAuth đều PASS qua callback về CycleGo và tạo session hiển thị tài khoản.
- Ca hủy OAuth chưa được tái lập độc lập vì provider đã ghi nhớ phiên; DOCX ghi rõ trạng thái này, không đánh dấu PASS.
- Tài liệu bàn giao: [cyclego-tk10-tk11-handoff.docx](handoff/tk10-tk11/cyclego-tk10-tk11-handoff.docx).

## Proposed verification order

1. Xác nhận môi trường, callback OAuth và tài khoản test.
2. Kiểm tra link, trạng thái hiện tại và quyền của hai vai trò.
3. Thu ảnh minh chứng theo từng ca thành công, hủy và đăng xuất.
4. Vẽ/cập nhật sơ đồ, bảng quyền và hướng dẫn; rà soát che dữ liệu nhạy cảm.
5. Kiểm tra lại toàn bộ link và nội dung trước khi bàn giao.

## Done when

- Vy Hậu có bộ tài liệu gồm sơ đồ, bảng quyền và ảnh đã kiểm tra; mỗi ảnh ghi rõ môi trường và ca kiểm thử.
- Đại Hiếu có hướng dẫn tài khoản thử qua kênh riêng; hai vai trò đã được kiểm tra độc lập, gồm đăng xuất và đăng nhập lại.
- Báo cáo nêu rõ phần đã xác minh, phần chưa xác minh và nguyên nhân.
