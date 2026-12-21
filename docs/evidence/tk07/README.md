# Bằng chứng TK07

## Kết quả kiểm tra

- Backend: 37/37 ca HTTP/PostgreSQL trong `test_profile_router.py` qua, gồm kiểm tra TK06 và TK07. Chạy với `--noconftest` trong database local `cyclego_auth_test`; mỗi ca dùng schema cô lập. Kiểm tra tên/số điện thoại sau lưu qua client HTTP mới và DB, dữ liệu sai trả 422 và không ghi một phần, quyền và cách ly tài khoản.
- Frontend: 20/20 unit tests qua; TypeScript, ESLint và production build qua.
- Trình duyệt: 11/11 ca kiểm tra qua trên Edge headless, không có lỗi JavaScript trang. Kết quả chi tiết ở [ui-checks.json](ui-checks.json).
- Backend Docker local đã được build lại bằng `docker compose up -d --build backend`.

Các bước lưu thành công, đăng nhập, đọc lại và request số điện thoại sai dùng FastAPI/PostgreSQL local thật. Chỉ các tình huống UI nhận lỗi 422, 503, mất mạng và chờ phản hồi được giả lập để kiểm tra thông báo/retry/khóa form. Request sai thực được ghi trong [api-responses.json](api-responses.json). Dữ liệu tài khoản trong ảnh là giả; bằng chứng không chứa mật khẩu/bearer token.

Công cụ giao diện tích hợp gặp lỗi provisioning sandbox Windows `0x80070005`, nên ảnh được chụp bằng Playwright/Edge đã có trên máy. Backend pytest có các cảnh báo deprecation/DI wiring đã tồn tại.

## Ảnh trước và sau

- [Trước khi chỉnh sửa](profile-before.png)
- [Số điện thoại sai và lỗi dưới trường nhập](profile-invalid-phone.png)
- [Lỗi API giữ bản đang sửa để thử lại](profile-save-error.png)
- [Đang lưu: khóa form và nút](profile-saving.png)
- [Lưu thành công và dữ liệu đã chuẩn hóa](profile-after-save.png)
- [Sau khi tải lại: giữ đúng dữ liệu mới](profile-after-reload.png)
- [Giao diện mobile 390px](profile-mobile.png)

## Chạy lại

Hướng dẫn API và lệnh kiểm tra: [README TK07](../../../be/README-TK07.md). Kịch bản trình duyệt: [verify-tk07.mjs](../../../fe/scripts/verify-tk07.mjs). Chạy từ `fe/`, cần hai dịch vụ local và Playwright/Edge.
