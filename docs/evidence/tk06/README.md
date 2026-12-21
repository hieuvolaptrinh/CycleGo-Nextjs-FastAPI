# Bằng chứng TK06

## Kết quả

- 21 kiểm thử HTTP/PostgreSQL mới: thành công, trim/validation, dữ liệu thiếu/null, body lạ, email trùng, hai tài khoản, quyền truy cập chéo, mặc định/xóa, cập nhật đồng thời và hợp đồng OpenAPI. Chạy với `--noconftest` trên schema cô lập trong database local `cyclego_auth_test`.
- 12 smoke checks UI qua Microsoft Edge headless và API local thật: [ui-checks.json](ui-checks.json). Bao gồm lỗi lưu, retry, reload, Checkout desktop/mobile 390px, đăng xuất nhiều tab và chuyển tài khoản. Không có lỗi JavaScript trang.
- Frontend: 17 unit tests qua; `npx tsc --noEmit`, `npm run lint`, `npm run build` qua.
- Backend Compose local đã build lại và áp dụng revision `fa06b1c2d3e4` (head).
- Còn các cảnh báo deprecation có sẵn của SQLModel/SQLAlchemy/datetime và DI wiring trong quá trình pytest.

## Phản hồi và ảnh

[api-responses.json](api-responses.json) lưu phản hồi HTTP mẫu của tài khoản giả An/Binh: lưu hồ sơ, đọc địa chỉ, truy cập chéo bị từ chối và dữ liệu thiếu trả 422. File không chứa bearer token hay mật khẩu.

- [Hồ sơ điền sẵn sau reload](profile-prefilled.png)
- [Form sửa địa chỉ điền sẵn](address-form-prefilled.png)
- [Checkout chọn địa chỉ mặc định](checkout-prefilled.png)
- [Checkout trên mobile](checkout-mobile.png)
- [Checkout của tài khoản thứ hai chưa có địa chỉ](checkout-second-account.png)

Smoke test seed giỏ demo hiện có chỉ để mở bước shipping; không seed hồ sơ/địa chỉ. Các thông tin cá nhân trong ảnh đều là dữ liệu giả. Kiểm thử không đặt hàng/thanh toán thật. Công cụ UI tích hợp bị lỗi provisioning sandbox Windows nên ảnh được chụp bằng Playwright/Edge headless.

Cách chạy lại và hợp đồng API: [README TK06](../../../be/README-TK06.md), script [verify-tk06.mjs](../../../fe/scripts/verify-tk06.mjs).
