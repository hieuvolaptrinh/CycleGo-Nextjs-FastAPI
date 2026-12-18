# Hướng dẫn sử dụng FocusProject

Tài liệu này hướng dẫn cách xem task được giao, kiểm tra quan hệ block, cập nhật trạng thái và cấu hình AI agent để kết nối FocusProject.

## Liên kết

| Trang | Link | Ghi chú |
|---|---|---|
| Trang chủ FocusProject | https://focusproject.manhhuy.io.vn/ | Điểm vào chính |
| Cài đặt API token | https://focusproject.manhhuy.io.vn/user/settings/api-tokens | Tạo key cho AI agent |
| MCP endpoint | https://focusproject.manhhuy.io.vn/api/v2/mcp | Dùng trong file cấu hình AI agent, không mở bằng trình duyệt |

Các trang ticket, feature, epic và milestone: vào từ trang chủ. Chưa xác minh được link trực tiếp của các trang này.

## Khái niệm

- **Feature:** nhóm tổng hợp các task. Feature không làm trực tiếp.
- **Task:** đơn vị công việc thực tế. Có mô tả, người phụ trách, trạng thái và quan hệ với task khác.
- **Label:** nhãn phân loại. Dùng `feature` để lọc nhóm feature.
- **Related:** mục trong task, liệt kê các task liên quan, gồm quan hệ block.

## 1. Xem task được giao

1. Mở trang chủ: https://focusproject.manhhuy.io.vn/
2. Lọc danh sách với hai điều kiện:
   - **Label** = `feature`
   - **Assignee** = tên của bạn
3. Danh sách hiện các task bạn phụ trách.

## 2. Thứ tự làm việc

1. Làm task theo thứ tự từ trên xuống.
2. Không làm trực tiếp feature. Feature chỉ để theo dõi tiến độ tổng thể.
3. Đọc toàn bộ mô tả task trước khi bắt đầu.

## 3. Kiểm tra task có bị block không

1. Mở task cần làm.
2. Xem mục **Related**.
3. Nếu có task block task này, kiểm tra:
   - task block thuộc về ai,
   - task block đang ở trạng thái nào.
4. Chỉ bắt đầu khi task block đã xong, hoặc đã được xử lý theo thoả thuận của team.
5. Để tìm nhanh task không bị block, có thể nhờ AI agent (mục 5) kiểm tra giúp.

## 4. Cập nhật trạng thái khi hoàn thành

1. Khi làm xong task, chuyển trạng thái sang hoàn thành.
2. Việc này giúp người khác biết task block của họ đã sẵn sàng.
3. Không để task đã xong ở trạng thái đang làm.

## 5. Cấu hình AI agent

AI agent kết nối trực tiếp tới FocusProject bằng API key.

### Bước 1: Tạo key

1. Mở https://focusproject.manhhuy.io.vn/user/settings/api-tokens
2. Tạo API token mới.
3. Sao chép key ngay khi tạo. Có thể không xem lại được key sau đó.

### Bước 2: Dán key vào file cấu hình

1. Dùng prompt setup do team cung cấp để AI agent hướng dẫn.
2. Mở file cấu hình trên máy:

   ```
   ~/.pi/agent/mcp.json
   ```

3. Tìm mục `mcpServers.focusproject`. Mục này có:
   - URL: `https://focusproject.manhhuy.io.vn/api/v2/mcp`
   - Header: `Authorization: Bearer <key>`
4. Thay `<key>` bằng key vừa tạo.

### Bước 3: Kiểm tra kết nối

1. Hỏi AI agent liệt kê task của bạn, ví dụ: "liệt kê task feature của tôi".
2. Nếu trả về danh sách, kết nối đã hoạt động.
3. Nếu báo lỗi `401` hoặc `403`, kiểm tra lại key. Nếu báo `502`, chờ vài giây rồi thử lại.

### Lưu ý bảo mật

- Key có đủ quyền đọc, thêm, sửa, xoá và cập nhật trạng thái.
- Không chia sẻ key. Không dán key vào chat, file trong repo hoặc commit.
- AI agent chỉ ghi lên FocusProject sau khi bạn xác nhận từng thao tác.
- Nếu nghi key bị lộ, vào trang api-tokens để thu hồi key và tạo key mới.
