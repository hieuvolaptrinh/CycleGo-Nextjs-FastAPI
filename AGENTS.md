# Agent rules — CycleGo

## Quy trình đã chốt với Hữu Huy

Đọc [memory quy trình](docs/workflow-memory.md) trước khi tiếp tục các phase HH.

## Tương tác FocusProject (focusproject.manhhuy.io.vn)

Khi được yêu cầu tương tác với https://focusproject.manhhuy.io.vn/ (đọc/ghi ticket, epic,
milestone — trực tiếp hoặc gián tiếp qua việc spec/sync ticket):

1. **Kiểm tra file config trên máy trước khi thao tác**: `~/.pi/agent/mcp.json` — mục
   `mcpServers.focusproject` chứa URL `https://focusproject.manhhuy.io.vn/api/v2/mcp` và
   header `Authorization: Bearer <key>`. Có key → dùng nó để kết nối.
2. Dùng key theo thứ tự: (a) tool MCP `focusproject` nếu đã nạp vào session; (b) gọi thẳng
   MCP endpoint qua helper `fp_mcp.py` ở gốc repo (đọc key từ config máy, **không bao giờ
   in/echo giá trị key** ra output, log hay file trong repo).
3. **Không có config/key** → dừng, báo rõ và **yêu cầu người dùng** cung cấp/khôi phục key
   trước khi thao tác; không tự tạo key, không tự sửa file cấu hình MCP.
4. Sau khi kết nối được: mọi thao tác ghi vẫn phải hỏi trước (mục dưới); lỗi 502/403 tạm
   thời thì chờ vài giây và thử lại tối đa 1–2 lần, không spam.

## Spec ticket (quy tắc bắt buộc)

Khi spec ticket, epic, feature hoặc thao tác tương tự với hệ thống quản lý việc (ticket/issue):

1. **Làm việc với FocusProject thông qua MCP** — key đã cấu hình sẵn, không tự tạo key hay
   dùng cách thay thế (curl, file JSON trong repo…) khi chưa được người dùng cho phép.
2. **Mọi thao tác đều phải hỏi trước** — create, update, edit, comment, đổi trạng thái, gán
   người làm… đều phải trình bày nội dung dự định và chờ người dùng đồng ý rồi mới gọi tool.
   Việc đọc/danh sách có thể làm trực tiếp, nhưng nội dung gì sắp ghi lên FocusProject thì
   luôn hỏi trước.
3. Nếu tool MCP FocusProject chưa có trong session, nhắc người dùng đăng nhập bằng
   `/mcp login focusproject` trong session, hoặc dùng helper `fp_mcp.py` theo mục
   "Tương tác FocusProject" ở trên (config/key nằm ở `~/.pi/agent/mcp.json`) —
   không tự sửa file cấu hình MCP.

Spec nháp vẫn soạn trong `docs/tickets/` theo mẫu `docs/ticket-templates/`; chỉ khi người dùng
chốt thì mới đồng bộ lên FocusProject (và vẫn hỏi trước từng thao tác).

## Quy tắc đánh số ticket (bắt buộc khi spec phụ thuộc)

- **Ticket số lớn hơn không được phép block ticket số nhỏ.** Mọi quan hệ `blocked by` /
  `Depends on` phải trỏ về ticket có số nhỏ hơn.
- Khi việc blocking chỉ phát hiện sau (ticket mới sẽ có số lớn): **gộp scope** việc đó vào
  ticket số nhỏ đang cần, hoặc retire ticket cũ để ticket số lớn đúng vai trò block. Không giữ
  dep "số lớn block số nhỏ" dưới mọi hình thức.
- Khi rà soát spec: liệt kê mọi cạnh phụ thuộc, chỉ ra vi phạm, đề xuất gộp/retire, rồi mới ghi.
- **Không có feature "chỉ để test".** Task test (key `TEST-XX`) nằm trong feature mà nó kiểm
  thử; feature test riêng lẻ bị retire và re-parent task về feature đích.
