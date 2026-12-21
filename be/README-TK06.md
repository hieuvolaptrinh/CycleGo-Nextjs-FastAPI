# TK06 — Hồ sơ và địa chỉ tài khoản

UI `/account`, `/account/addresses` và `/checkout` đọc dữ liệu của người đăng nhập từ FastAPI. Hồ sơ và sổ địa chỉ không còn được lấy từ localStorage. Khi đổi tài khoản hoặc đăng xuất, state tài khoản cũ được xóa; phản hồi của phiên cũ không được ghi vào phiên mới.

## Khởi động

Chạy `python -m alembic upgrade head` từ `be/` trước khi dùng API mới. Revision `fa06b1c2d3e4` bổ sung `label`, `city`, `postal_code` vào `user_addresses`, giữ nguyên địa chỉ cũ. Với Compose ở gốc repo, `docker compose up -d --build backend` tự chạy migration. Địa chỉ cũ chưa có city cần được bổ sung trên UI tài khoản trước khi chọn ở Checkout.

## Hợp đồng API

Tất cả endpoint dưới đây yêu cầu bearer token hợp lệ. Thành công trả envelope `{success, message, data, errors}`, trừ DELETE trả 204 không có body.

| Method | Path | Body / kết quả |
| --- | --- | --- |
| GET | `/api/v1/user/me` | Hồ sơ của người đăng nhập; `/api/v1/auth/me` vẫn hoạt động. |
| PATCH | `/api/v1/user/me` | JSON gồm một hoặc nhiều trường `full_name`, `phone_number`, `email`. Trả hồ sơ đã lưu; email mới chờ OTP, xem README-auth.md. |
| GET | `/api/v1/user/me/addresses` | Danh sách địa chỉ của người đăng nhập, mặc định trước rồi ID tăng dần. |
| POST | `/api/v1/user/me/addresses` | Tạo địa chỉ, trả 201. |
| PATCH | `/api/v1/user/me/addresses/{address_id}` | Cập nhật một hoặc nhiều trường; trả địa chỉ sau cập nhật. |
| DELETE | `/api/v1/user/me/addresses/{address_id}` | Xóa địa chỉ thuộc người đăng nhập, trả 204. |

Ví dụ body tạo địa chỉ:

```json
{
  "label": "Home",
  "recipient_name": "Nguyen An",
  "recipient_phone": "0901234567",
  "address_text": "12 Nguyen Van Bao",
  "city": "Ho Chi Minh City",
  "postal_code": "70000",
  "is_default": true
}
```

`label`, `recipient_name`, `recipient_phone`, `address_text`, `city` bắt buộc khi tạo. Các chuỗi được trim; phone có 8–15 chữ số, cho phép dấu `+` đầu chuỗi và dấu cách, ngoặc, chấm, gạch nối. `postal_code` là tùy chọn và có thể xóa bằng null. PATCH bỏ qua trường không gửi; body rỗng, trường bắt buộc null/rỗng, sai định dạng hoặc trường lạ như `user_id`, `role` trả 422 với chi tiết trường.

Địa chỉ đầu tiên tự làm mặc định. Chọn mặc định bằng PATCH `{"is_default": true}`; các thao tác địa chỉ cùng user được tuần tự hóa bằng khóa hàng user trong một giao dịch. Không bỏ mặc định trực tiếp bằng false: chọn địa chỉ khác trước. Xóa địa chỉ mặc định sẽ chọn địa chỉ còn lại có ID nhỏ nhất. Địa chỉ thuộc user khác hoặc không tồn tại trả cùng 404. Các route quản trị `/user/{user_id}` vẫn yêu cầu admin và trả 403 cho customer. Email local trùng (không phân biệt hoa thường/khoảng trắng) trả 400; thay đổi thất bại được rollback.

Checkout bỏ địa chỉ mẫu. Có địa chỉ hợp lệ thì chọn mặc định; chưa có thì form mới điền sẵn tên và số điện thoại từ hồ sơ, để trống địa chỉ giao hàng. Form tài khoản chỉ báo lưu thành công sau khi API xác nhận, giữ form và báo lỗi khi request thất bại.

## Kiểm thử

Backend chạy trên PostgreSQL local với DB tên kết thúc `_test`. Fixture TK06 tạo và dọn schema riêng, không xóa bảng ứng dụng. Từ `be/`, đặt credentials và DB test local trong environment rồi chạy:

```powershell
$env:DB_HOST = "127.0.0.1"
$env:DB_PORT = "1543"
$env:DB_NAME = "cyclego_auth_test"
# Dùng credentials trong .env ở gốc repository, không in ra terminal.
& .venv/Scripts/python.exe -c "from dotenv import load_dotenv; load_dotenv('../.env'); import pytest; raise SystemExit(pytest.main(['--noconftest', '-q', 'tests/integration_tests/test_profile_router.py']))"
```

Dùng port/user/database phù hợp với môi trường của bạn. Trên môi trường đã export cấu hình DB test, lệnh tương đương là `python -m pytest --noconftest -q tests/integration_tests/test_profile_router.py`.

Frontend: từ `fe/`, chạy `npm run test:unit`, `npx tsc --noEmit`, `npm run lint`, `npm run build`. Smoke test `node scripts/verify-tk06.mjs` cần Playwright và Microsoft Edge; nếu Playwright được cài ngoài dự án, đặt `TK06_PLAYWRIGHT_MODULE` trỏ đến `playwright/index.mjs`. Script chỉ chấp nhận localhost/127.0.0.1, tạo hai tài khoản giả trên API local và không lưu mật khẩu/token vào bằng chứng. Có thể đặt `TK06_FRONTEND_URL`, `TK06_API_URL`, `TK06_OUTPUT` để đổi URL và thư mục kết quả.

Xem [bằng chứng kiểm thử TK06](../docs/evidence/tk06/README.md). Checkout hiện có vẫn dùng giỏ và đơn demo; smoke test seed riêng giỏ demo để mở bước shipping, còn hồ sơ và địa chỉ đều đi qua API thật. TK06 chưa thay thế luồng tạo đơn/thanh toán demo.


Sau khi tích hợp xác thực email, thay đổi `email` gửi mã 6 số đến email mới và trả thêm `email_verification`. Email hiện tại chỉ đổi sau `POST /api/v1/user/me/email-change/verify`. Tên/số điện thoại vẫn lưu như bình thường. Xem [luồng đổi email](README-auth.md#verifying-a-changed-profile-email).


Các script nghiệm thu TK06/TK07 hiện xác thực OTP ngay sau khi tạo tài khoản giả. Khi chạy tương tác, nhập mã từ Mailtrap ở terminal. Với SMTP giả lập, đặt `CYCLEGO_TEST_OUTBOX` tới outbox JSONL chứa các trường `email`, `code`, `purpose`; script chỉ đọc mã của chính tài khoản test và không ghi token/mã vào bằng chứng.
