# CycleGo Tài khoản trình diễn và kết quả xác minh

TK10 và TK11 · Môi trường deploy: <https://cyclego.vndtech.vn/>

## Mục đích

Tài liệu này hướng dẫn Đại Hiếu dùng tài khoản khách và quản trị trên bản deploy, đồng thời ghi lại kết quả kiểm tra đăng nhập thường và OAuth cho bộ bàn giao.

## Lưu ý bảo mật

Đây là credentials demo do nhóm cung cấp. Chỉ dùng trên bản deploy CycleGo, không đưa vào ảnh minh chứng hoặc commit. Sau buổi demo nên đổi hoặc vô hiệu hóa các mật khẩu này.

## Tài khoản thử

| Vai trò | Email | Mật khẩu | Phạm vi kiểm tra |
|---|---|---|---|
| Quản trị | `admin@gmail.com` | `admin123456` | Trang `/admin` và menu quản trị |
| Khách 1 | `ttuankhanh4@gmail.com` | `11111111` | Tài khoản, đơn hàng, địa chỉ và logout |
| Khách 2 | `ttuankhanhh123@gmail.com` | `11111111` | Tài khoản khách dự phòng |

## Cách dùng tài khoản khách

1. Mở <https://cyclego.vndtech.vn/sign-in>.
2. Đăng nhập bằng tài khoản Khách 1. Menu tài khoản phải hiển thị Tài khoản, Đơn hàng và Đăng xuất.
3. Mở Tài khoản hoặc Đơn hàng để kiểm tra menu và phiên đăng nhập.
4. Chọn Đăng xuất. Header phải trở lại nút Đăng nhập.
5. Mở lại <https://cyclego.vndtech.vn/account> hoặc bấm Back rồi reload. Trang phải yêu cầu đăng nhập và không hiển thị hồ sơ cũ.
6. Đăng nhập lại để xác nhận phiên mới hoạt động.

## Cách dùng tài khoản quản trị

1. Mở <https://cyclego.vndtech.vn/sign-in> trong một phiên trình duyệt độc lập.
2. Đăng nhập bằng tài khoản Quản trị.
3. Hệ thống chuyển đến <https://cyclego.vndtech.vn/admin>.
4. Menu quản trị phải có Tổng quan, Sản phẩm, Thương hiệu, Kho, Đơn hàng, Ưu đãi, Khách và Chatbot.
5. Mở menu tài khoản để kiểm tra vai trò Quản trị viên, sau đó đăng xuất.
6. Đăng nhập lại bằng cùng tài khoản và xác nhận trang `/admin` cùng menu quản trị xuất hiện trở lại.

## Bảng quyền đã đối chiếu

| Vai trò | Khu vực được phép | Khu vực bị từ chối hoặc yêu cầu đăng nhập |
|---|---|---|
| Khách | Tài khoản, đơn hàng và địa chỉ của chính mình | Trang `/admin`; sau logout, `/account` yêu cầu đăng nhập |
| Quản trị | Tổng quan và các menu quản trị sản phẩm, kho, đơn hàng, ưu đãi, khách, chatbot | Không dùng phiên customer để truy cập `/admin` |

## Luồng tạo phiên

### Đăng nhập thường

Nhập email và mật khẩu → `POST sign-in` → backend xác thực → tạo session/token → chuyển về trang đích → header hiển thị tài khoản.

### OAuth Google hoặc Facebook

Bấm provider → chuyển đến provider → provider xác thực và trả callback về `/api/v1/auth/oauth/{provider}/callback` → backend xác minh code/profile → tạo session CycleGo → chuyển về `/auth/callback` → trang chủ hiển thị tài khoản.

Bước tạo session nằm sau khi backend xác minh callback và trước khi frontend hiển thị menu tài khoản.

## Kết quả xác minh ngày 30 12 2026

| Ca kiểm tra | Kết quả | Ghi chú |
|---|---|---|
| Customer login | PASS | Đăng nhập thành công; menu hiển thị đúng |
| Customer logout và bảo vệ `/account` | PASS | Logout xóa menu; `/account` yêu cầu đăng nhập |
| Admin login | PASS | Chuyển đến `/admin` và thấy đủ menu quản trị |
| Admin logout và login lại | PASS | Logout về sign-in; login lại mở `/admin` |
| Google OAuth success | PASS | Callback về CycleGo; tạo session và hiển thị tài khoản |
| Facebook OAuth success | PASS | Callback về CycleGo; tạo session và hiển thị tài khoản |
| Google/Facebook OAuth cancel | CHƯA THU ĐƯỢC | Provider đã ghi nhớ phiên; chưa tái lập ca hủy độc lập trong phiên này |

## Quy tắc ảnh minh chứng

- Không chụp hoặc chia sẻ mật khẩu, token, cookie, URL callback có `state`/`code` hoặc thông tin tài khoản provider.
- Nếu cần ảnh login success, chỉ giữ tên vai trò hoặc email đã được che một phần.
- Ảnh ca hủy chỉ được đánh dấu PASS khi provider thật sự trả về callback từ chối hoặc giao diện CycleGo hiển thị trạng thái hủy.
- Tài liệu này chứa credentials demo theo yêu cầu bàn giao; không đưa file lên nơi công khai.

## Tài liệu đối chiếu

- [auth-browser-check.md](../../qa/auth-browser-check.md)
- [email-auth-check.md](../../qa/email-auth-check.md)
- [HH11 README](../hh11/README.md)
- [Kế hoạch TK10 TK11](../../plan-tk10-tk11.md)
