# HN12 · Kiểm thử liên hoàn luồng mua hàng

## Kiểm thử lại ngày 31/12/2026

**Đạt luồng tạo, giữ hàng và hủy đơn trên cả hai màn hình.** Phạm vi theo [đối chiếu VH07](vh07-mapping.md). Đợt này chưa chạy thanh toán Stripe hay gửi thư Mailtrap thật.

| Màn hình | Mã đơn thử | Sau khi tải lại | Sau khi hủy |
| --- | --- | --- | --- |
| 390 px | CG-31122026-K4T75X | PENDING_PAYMENT, còn 0 xe khả dụng | Đã hủy, còn 1 xe |
| 1366 px | CG-31122026-PMYS6G | PENDING_PAYMENT, còn 0 xe khả dụng | Đã hủy, còn 1 xe |

- Mở Checkout với giỏ trống thấy hướng dẫn xem sản phẩm. Từ trang chủ thêm Trail X1 M và mũ Trail. [HN06](../hn06/README.md) ghi hình bước thêm giỏ, thử vượt tồn và giảm về 1 xe.
- Kiểm tra hai SKU và đổi giao thường → nhanh → thường. Tổng tiền lần lượt 4.410.000 → 4.470.000 → 4.410.000 đ. Sale giảm 450.000 đ được chọn thay cho combo giảm 200.000 đ.
- Bấm xác nhận hai lần liên tiếp chỉ phát sinh một POST tạo đơn hợp lệ. Gửi lại cùng nội dung trả 200 và giữ nguyên mã đơn. Tải lại chi tiết rồi hủy. Gọi hủy lần nữa trả 200, tồn vẫn là 1 và giỏ còn mỗi SKU một món. Không tạo đơn trên hệ thống nhóm.

[Ảnh và video trên Google Drive](https://drive.google.com/drive/folders/1dkmSaq-IxCdSVFi-L76MtBp7o-hvhYfq) · Edge 159, mobile giả lập cảm ứng 390 × 844 và desktop 1366 × 900. Chạy bản production local từ `892cb77` với FastAPI và PostgreSQL riêng.

## Lịch sử kiểm thử


**[Kiểm tra lại 30/12/2026 · c2c0e1d](../retest-2026-12-30.md)** · Đặt và hủy đơn đạt ở 390 và 1366 px. Bộ sale gốc đạt 14/14, không tái hiện HN12-VH07-01.

**Cập nhật 29/12/2026** · Đã nhận VH07. Luồng mua đến khi tạo và hủy đơn đạt ở hai kích thước. Chưa xác nhận Stripe và Mailtrap thật. [Kết quả và video](vh07-retest.md) · [Đối chiếu HN04–HN12](vh07-mapping.md) · [Phiếu lỗi](Phieu_Loi_BugLog.csv)

Cao Thị Hân · 26/12/2026 · [Phân công, dòng 16](https://docs.google.com/spreadsheets/d/1oWJbf8u5xGzHfyrTXOfbTPt03X9njaRQ/edit?gid=1700282819#gid=1700282819&range=A16:P16) · [Thư mục minh chứng](https://drive.google.com/drive/folders/17viquAaW_I--MhzRKp5d0FtLQH__Ibdq)

## Lượt đầu ngày 26/12/2026

**Cả hai lượt đều tạo được đơn, kiểm tra trạng thái chờ thanh toán và hủy đơn để hoàn tồn.** Hai lỗi vùng bấm đã được sửa. HN-QA-05 cần xác nhận thời điểm cảnh báo vượt tồn. Chưa có bộ ca VH07 của Vy Hậu để đối chiếu, nên bảng dưới dùng tiêu chí HN12 và các bước thực tế đã chạy. Chưa kiểm tra giao dịch Stripe hay thanh toán thành công.

## Điều kiện và phiên bản

- So sánh bản Next.js production từ `e2e0311` và bản sửa `d7a3f17`. Dùng Edge 159.0.4402.78 qua Playwright, giả lập cảm ứng 390 × 844 và desktop 1366 × 900.
- [API nhóm](https://api.cyclego.vndtech.vn/api/v1/products?page_size=1) trả tổng 0 sản phẩm khi kiểm tra. Dùng FastAPI và PostgreSQL riêng đã chạy migration và seed_shop. Không tạo đơn trên hệ thống nhóm.
- Mỗi lượt dùng tài khoản thử đã xác thực, địa chỉ TP.HCM và giỏ trống. Gán hai ảnh thử khác nhau cho hai SKU trong dữ liệu cục bộ để kiểm tra đổi ảnh. Chưa xác minh ảnh thương mại của từng màu.
- Video HN12 [390](https://drive.google.com/file/d/1oRZRp65bEfkqOPPyYqkEBR9CcA7AuZMT/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/134jp4YpqfVFnG0cblcEhZbqkf7sv0kEG/view?usp=drivesdk). Xem các bước chọn xe, thêm giỏ và Checkout trong [HN05](../hn05/README.md), [HN06](../hn06/README.md) và [HN08](../hn08/README.md). Video chia theo task, bỏ đoạn đăng nhập.

## Các ca chạy lại trên d7a3f17

| Ca | Thao tác và kết quả quan sát được trên cả hai màn hình | 390 px | 1366 px | Minh chứng theo chiều rộng |
| --- | --- | --- | --- | --- |
| 01 | Trang chủ → Xe đạp → Trail X1. Đổi nhanh L đỏ và M đen hai lượt. L hết hàng, M còn 1, giá 4.500.000 ₫ và ảnh khớp dữ liệu thử sau lần chọn cuối | Đạt | Đạt | [390](https://drive.google.com/file/d/1DBA61JGvZt-no6VB6gTlWQ51qbNTIuCg/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/1i_jNEORxj5R-5Hw0XTCC84txSrX-ye5B/view?usp=drivesdk) |
| 02 | Bấm thêm 3 lần khi yêu cầu chậm 1,4 giây. Chỉ có một yêu cầu thêm xe. Thêm Mũ Trail rồi tải lại giỏ, API vẫn trả mỗi SKU một chiếc | Đạt | Đạt | [390](https://drive.google.com/file/d/1cHDtzhGOp8kDSGZ9VxG2qtg1CJJbZPbi/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/1WHYBq33egfRgncB_10nsd1DNzChCzjdW/view?usp=drivesdk) |
| 03 | Tăng xe lên 2. Checkout chặn vượt tồn. Bấm “Giảm còn 1” và quay về giỏ kiểm tra lại hai dòng | Chờ quy tắc giỏ | Chờ quy tắc giỏ | [390](https://drive.google.com/file/d/1Mr64QO8pjMJ2pkWRk7ASExaUiHN7o6LX/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/1pPtoIQLhNoPpCFQxlNCkAMkGR9yx-eQl/view?usp=drivesdk) |
| 04 | Quay lại Checkout. Tiền hàng 4.800.000 ₫ trừ 450.000 ₫, cộng phí 60.000 ₫ thành 4.410.000 ₫. Đổi sang giao nhanh thành 4.470.000 ₫ rồi chọn lại giao thường | Đạt | Đạt | [390](https://drive.google.com/file/d/1G7Ke_kQUZPuACii7zfX2IL4fu0jf-KoE/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/1e3QaPhqe587d0zJncU3RZnBUHbtmSagj/view?usp=drivesdk) |
| 05 | Bấm “Xác nhận và giữ hàng”. Tồn xe M giảm từ 1 về 0. Mở kết quả thanh toán và tải lại, đơn vẫn chờ thanh toán 4.410.000 ₫, có liên kết tiếp tục thanh toán | Đạt | Đạt | [390](https://drive.google.com/file/d/1W3as5RX_oZBV0W9Y7SH9rFonfqqAfwyN/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/1SgBKCK6j0GwTmDiSanprKmLKwxd-ZXhQ/view?usp=drivesdk) |
| 06 | Xem chi tiết đơn → Hủy đơn và trả lại hàng → xác nhận. Trạng thái chuyển thành Đã hủy, API trả tồn xe M về 1 | Đạt | Đạt | [390](https://drive.google.com/file/d/1chWL3b5ANWjbDauf6f8zvrdo008nSptI/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/1UH6C3DpYdhmCZ1aaOuK1UBRskcTqXmqa/view?usp=drivesdk) |

Đơn thử đã hủy sau bản sửa gồm `CG-26122026-EB2474` (390 px) và `CG-26122026-T66RP5` (1366 px). Hai đơn đối chứng trước sửa `CG-26122026-2YWE9T` và `CG-26122026-CMZMB3` cũng đã hủy.

## Phiếu lỗi và kết quả kiểm tra lại

Mức độ và người phụ trách dưới đây là đề xuất để nhóm rà soát. Các mã dùng lại từ báo cáo trước. Chưa gửi phiếu lên hệ thống quản lý công việc.

### HN-QA-05 · Giỏ nhận số lượng vượt tồn

- **Trung bình · Trần Minh Chiến (MC02/MC03) xác nhận quy tắc.** Thêm một xe M khi còn một chiếc, thêm mũ rồi tăng xe lên hai.
- Mong đợi giỏ cảnh báo khi vượt tồn và hệ thống chặn tạo đơn thiếu hàng. Trên cả hai bản, giỏ hiện tồn 1 nhưng nhận 2 xe, tổng 3 món, chưa cảnh báo rõ. Checkout đã chặn và cho giảm còn 1 trên bản kiểm tra lại.
- **Còn mở** vì giỏ chưa giữ hàng. Cần xác nhận có yêu cầu cảnh báo sớm tại giỏ. Ảnh giỏ [390](https://drive.google.com/file/d/1wALvNRst-FdQIGMPx33idQ43MjfnF6A0/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/1gHdJmqG5A5sGtuIAnvcvXop5p2DjNm0f/view?usp=drivesdk), bước chặn [390](https://drive.google.com/file/d/1Mr64QO8pjMJ2pkWRk7ASExaUiHN7o6LX/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/1pPtoIQLhNoPpCFQxlNCkAMkGR9yx-eQl/view?usp=drivesdk).

### HN-QA-08 · Nút thêm giỏ nhỏ

- **Trung bình · Cao Thị Hân (HN08).** Mở Trail X1, chọn M đen, đo chiều cao nút thêm giỏ. Mong đợi ít nhất 44 px, đo được 32 px ở `e2e0311`.
- **Đã sửa và kiểm tra lại** trên `d7a3f17`, đạt ít nhất 44 px trên cả hai màn hình. Trước [390](https://drive.google.com/file/d/1ooMsFbnsCdUhq-J8YGPOzs2Ib4sVndwg/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/1iguo-kmnulpAxz1W6Bfl5vuqJarBnvzP/view?usp=drivesdk), sau [390](https://drive.google.com/file/d/1vpanZK7Vv9UxluI3gV3top5aAEMwwxr2/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/1m4otlvnkaWuYpoGmYRVvKXSzVBQS0bhH/view?usp=drivesdk).

### HN-QA-10 · Liên kết sửa số lượng nhỏ

- **Trung bình · Cao Thị Hân (HN08).** Mở Checkout với xe và mũ, đo “Sửa số lượng trong giỏ”. Mong đợi ít nhất 44 px, đo được 21 px ở `e2e0311`.
- **Đã sửa và kiểm tra lại** trên `d7a3f17`, đạt ít nhất 44 px và quay về đúng giỏ ở cả hai kích thước. Trước [390](https://drive.google.com/file/d/1LW1xzbOpKREFUW1drg_aq5UhNHxbM1DC/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/1KSp89uucWzddAUTB92S2VihxGg-KZOjV/view?usp=drivesdk), sau [390](https://drive.google.com/file/d/1gacEZBx8UbmfNJBIw_eZaV0O2Vjety7i/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/1im79jKGsXmhwdrXzgbS5hzgSSZo_OdEh/view?usp=drivesdk).

Các mã HN-QA-03, HN-QA-04, HN-QA-09 và HN-QA-11 không tái hiện trong môi trường cục bộ này. Khi nhận VH07, cần đối chiếu từng ca và chạy bổ sung những bước còn thiếu.
