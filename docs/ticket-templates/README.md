# Ticket templates

Ticket FocusProject nằm trên GitHub Issues (`manhhuy140805/FocusProject`). Không dùng field "type" như OpenProject: loại ticket là **label**, còn cấp cha, thứ tự và trạng thái dùng cơ chế sẵn có của GitHub.

Cách dùng: copy phần dưới dòng `---` của file tương ứng vào body issue mới, thay mọi `<placeholder>`, xoá dòng không áp dụng.

| File | Label loại (phải tạo trước) | Khác |
| --- | --- | --- |
| `epic.md` | `epic` | Không có AC |
| `feature.md` | `feature` | Có AC end-to-end |
| `task.md` | `task` | Một PR, có AC; agent nhận được |
| `bug.md` | `bug` (label có sẵn) | Có steps to reproduce |
| `milestone.md` | **Milestone** | Có exit conditions |
| `qa-clarification.md` | Không có label: comment trên issue | Tiếng Việt |

## Quy tắc chung

- **Một label loại** cho mỗi issue: `epic`, `feature`, `task` hoặc `bug`. Không gắn hai loại cùng lúc.
- **Priority**: label `P0`, `P1`, `P2`. Mỗi issue có đúng một label priority.
- **Triage**: `specified` (người làm) hoặc `agent-ready` (agent làm). Chỉ `task` và `bug` được gắn `agent-ready`. `epic`, `feature` không bao giờ được gắn `agent-ready`.
- **Phiên bản / đợt phát hành**: GitHub Milestone (ví dụ `MVP`, `Phase 2`). Không dùng label cho việc này.
- **Cấp cha**: dùng GitHub sub-issues (Feature là cha của Task, Epic là cha của Feature).
- **Phụ thuộc**: dùng relationship "blocked by" của GitHub, đồng thời ghi `Depends on: #<n>, #<n>` trong body.
- **Mã ticket (key)**: đặt theo module (prefix) và số thứ tự, xem mục dưới.
- **Tiêu đề**: bắt đầu bằng key, rồi động từ nguyên thể, ví dụ `PAY-1a Add the saved card list`.
- **Số issue GitHub (#n)** chỉ dùng để link. Người làm việc, PR và commit dùng key.
- **PR**: body có `Closes #<n>` và liệt kê AC nào có test.

## Đặt key

Key có dạng:

| Loại | Dạng key | Ví dụ |
| ---- | -------- | ----- |
| Epic | `<prefix>` | `AU` |
| Feature | `<prefix>-<n>` | `AU-1`, `PAY-2` |
| Task | `<prefix>-<n><chữ>` | `AU-1a`, `AU-1b` |
| Bug | `<prefix>-B<n>` | `PAY-B1` |
| Milestone | Không có key (dùng tên milestone) | `MVP` |

Quy tắc:
- **Prefix** là viết tắt của module, viết hoa, không dấu, 2-5 chữ cái. Dùng chung cho mọi lớp: BE, FE hay khác đều theo module, không có prefix riêng cho FE. Module mới chọn mã chưa dùng và thêm vào bảng dưới.
- **Số Feature** tăng dần trong từng module. Số đã dùng không tái sử dụng, kể cả khi issue đã đóng.
- **Chữ của Task** đánh theo thứ tự `a`, `b`, `c`... trong Feature cha. Task cùng Feature dùng cùng số: `AU-1a`, `AU-1b` đều thuộc `AU-1`. Mỗi Feature tối đa 26 Task. Nếu cần nhiều hơn, tách thành Feature mới.
- **Số Bug** tăng dần trong từng module, dãy riêng với Feature (`AU-B1`, `AU-B2`).

Bảng prefix:

| Prefix | Module |
| ------ | ------ |
| `AU` | Auth (xác thực, đăng nhập, phiên) |
| `PAY` | Payment (thanh toán) |

Bảng chỉ có các module đã ví dụ. Bổ sung module thật của project khi tạo.

Nhãn cần tạo trên repo nếu chưa có: `epic`, `feature`, `task`, `P0`, `P1`, `P2`, `specified`, `agent-ready`. Nhãn `bug` đã có sẵn.
