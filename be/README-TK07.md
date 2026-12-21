# TK07 — Chỉnh sửa hồ sơ cá nhân

Trang `/account` (đường dẫn `/account/profile` chuyển về đây) đọc hồ sơ của người đăng nhập từ API. Form cho phép sửa tên, số điện thoại và cho phép đổi email qua bước xác thực OTP 6 số trước khi áp dụng email mới.

## Luồng lưu

1. UI trim tên/số điện thoại, kiểm tra tên bắt buộc và tối đa 100 ký tự; số điện thoại có 8–15 chữ số ASCII `0–9`, tối đa 32 ký tự kể cả phân cách. Cho phép dấu `+` ở đầu, khoảng trắng, ngoặc, chấm và gạch ngang. Email được kiểm tra theo input email.
2. Gửi JSON tới `PATCH /api/v1/user/me` với bearer token của phiên hiện tại. API lấy user ID từ phiên, kiểm tra schema rồi gọi `ProfileService` → `UserRepository.update_profile()` → commit PostgreSQL → trả `UserResponse` trong envelope `{success, message, data, errors}`.
3. UI chỉ báo thành công sau khi nhận phản hồi, lấy dữ liệu đã chuẩn hóa từ API để cập nhật form/store. Trong lúc chờ, khóa các input và nút, hiển thị `Saving…`, chặn gửi lặp.
4. Tải lại trang lấy hồ sơ từ `GET /api/v1/auth/me`; `GET /api/v1/user/me` cũng trả cùng hồ sơ. Thông tin hồ sơ không được lưu vào localStorage.

Ví dụ request:

```json
{"full_name": "Nguyễn An", "phone_number": "+84 (91) 234-56.78"}
```

Tên/số điện thoại sai trả `422` kèm `errors[].field` và `errors[].message`; toàn bộ request bị từ chối trước khi ghi DB. UI hiển thị lỗi ngay dưới trường, đánh dấu `aria-invalid`, liên kết mô tả và focus trường sai đầu tiên khi kiểm tra phía client. Lỗi API/mạng giữ bản đang sửa và mở lại nút cho retry. Email local trùng vẫn trả `400`, thiếu/không hợp lệ phiên đăng nhập bị từ chối theo guard hiện có.

Backend dùng chung kiểu `Phone` cho hồ sơ và địa chỉ: cả hai chỉ nhận chữ số ASCII để thống nhất với form web. Các định dạng số điện thoại thông thường đã được TK06 hỗ trợ vẫn hoạt động. Không cần migration mới.

## Kiểm tra

Từ `be/`, dùng database PostgreSQL local riêng có tên kết thúc `_test`. Không chạy fixture reset DB của toàn dự án trên database ứng dụng.

```powershell
$env:DB_HOST = "127.0.0.1"
$env:DB_PORT = "1543"
$env:DB_NAME = "cyclego_auth_test"
& .venv/Scripts/python.exe -c "from dotenv import load_dotenv; load_dotenv('../.env'); import pytest; raise SystemExit(pytest.main(['--noconftest', '-q', 'tests/integration_tests/test_profile_router.py']))"
```

Fixture tạo/dọn từng schema riêng. 37 ca kiểm tra gồm các ca TK06 hiện có và TK07: giới hạn/định dạng số điện thoại, chuẩn hóa khoảng trắng, cập nhật nguyên tử, đọc lại bằng HTTP client mới, đối chiếu DB và cách ly hai tài khoản.

Từ `fe/`:

```powershell
npm run test:unit
npx tsc --noEmit
npm run lint
npm run build
node scripts/verify-tk07.mjs
```

Script trình duyệt cần Playwright và Microsoft Edge. Nếu Playwright cài ngoài dự án, đặt `TK07_PLAYWRIGHT_MODULE` tới `playwright/index.mjs`. Có thể đặt `TK07_FRONTEND_URL`, `TK07_API_URL`, `TK07_OUTPUT`; mặc định localhost:3333, 127.0.0.1:8888/api/v1 và `docs/evidence/tk07/`. Script chỉ nhận localhost/127.0.0.1, tạo tài khoản giả và không lưu mật khẩu/token vào bằng chứng. Khởi động frontend/backend local theo README trước khi chạy.

Xem [ảnh và kết quả TK07](../docs/evidence/tk07/README.md).


## Đổi email sau khi tích hợp OTP

Lưu email khác sẽ mở phần xác thực trên trang hồ sơ. API giữ email cũ, gửi mã đến email mới; xác thực đúng mới đổi email đăng nhập. Có gửi lại mã, thời gian chờ, giới hạn nhập sai và khôi phục yêu cầu đang chờ khi tải lại trang. Xem [README-auth.md](README-auth.md#verifying-a-changed-profile-email).


Các script nghiệm thu TK06/TK07 hiện xác thực OTP ngay sau khi tạo tài khoản giả. Khi chạy tương tác, nhập mã từ Mailtrap ở terminal. Với SMTP giả lập, đặt `CYCLEGO_TEST_OUTBOX` tới outbox JSONL chứa các trường `email`, `code`, `purpose`; script chỉ đọc mã của chính tài khoản test và không ghi token/mã vào bằng chứng.
