# HN11 · Tình huống chọn xe

## Kiểm thử lại ngày 31/12/2026

**Đạt khi tra từng SKU. Câu hỏi gộp theo tên vẫn chưa trả thẻ sản phẩm trên cả hai màn hình.**

Đã kiểm tra [web nhóm](https://cyclego.vndtech.vn/) và API nhóm. Trang quản trị trả 20 tài liệu danh mục, không cần đồng bộ. Không đặt đơn.

1. Khách hỏi xe địa hình cỡ M dưới 15 triệu, nêu tên Velnori Đỉnh Mây 29 và mũ Aeruvo Airflow. Hỏi tiếp về Nimora Bến Bạc nếu xe chính hết hàng. Với cả hai câu, API trả 200 nhưng yêu cầu nhập tên hoặc SKU, không có thẻ. Câu hỏi và phản hồi nằm trong `guest/chat-*.json`. Các trang chi tiết ở video khách được mở bằng liên kết trực tiếp để kiểm tra riêng. Bấm thêm mũ chuyển đến đăng nhập.
2. Trong phiên đăng nhập, hỏi “Giá và tồn kho” kèm từng mã bên dưới. Mở thẻ thật, kiểm tra biến thể rồi thêm vào giỏ. Giá và tồn khớp dữ liệu công khai tại thời điểm thử.

| SKU cỡ M | Giá (đ) | Tồn | Kết quả ở cả hai kích thước |
| --- | ---: | ---: | --- |
| CG-D27-01 · Velnori Đỉnh Mây 29 | 13.990.000 | 12 | Thêm xe trả 201 |
| CG-D27-17 · Aeruvo Airflow | 890.000 | 24 | Thêm mũ trả 201, tải lại còn đủ xe và mũ, mỗi loại 1 |
| CG-D27-10 · Nimora Bến Bạc | 7.490.000 | 12 | Thử riêng xe dự phòng, thêm trả 201 |

Các lượt xóa dòng thử trả 204. Đã đối chiếu mã dòng, biến thể và số lượng của món có sẵn sau khi dọn giỏ. Video `HN11-cart-*` ghi phiên đã đăng nhập, che đầu trang và rút ngắn thời gian chờ. Không ép xe thật hết hàng. Đề nghị HI11/HI12 kiểm tra cách nhận tên trong câu hỏi có nhiều điều kiện.

[Ảnh và video trên Google Drive](https://drive.google.com/drive/folders/195sE_KKE_l-ozvkNac4nnmTlsxRPRVrs) · Edge 159, mobile giả lập cảm ứng 390 × 844 và desktop 1366 × 900. Dùng web và API nhóm, chưa xác định mã commit đang triển khai.

## Lịch sử kiểm thử


**[Kết quả ngày 30/12/2026](product-detail-retest.md)** · Đạt trên bản sửa local kết nối API nhóm ở 390 px và 1366 px. Đã kiểm tra thẻ thật, chọn cỡ M, thêm xe và mũ, tải lại giỏ và thử xe dự phòng. Cần triển khai bản sửa trước khi demo trên tên miền nhóm.

[Ảnh và video trên Google Drive](https://drive.google.com/drive/folders/14klwGTWo-05UHY3KAAsJ7ZjFYE0K5tkb) · [Kịch bản và kết quả](product-detail-retest.md)

## Lần kiểm tra trước khi đồng bộ danh mục

**[Kiểm tra lại 30/12/2026 · c2c0e1d](../retest-2026-12-30.md)** · Cả hai yêu cầu tư vấn đều trả HTTP 500 trên API nhóm. Chưa xác minh được thẻ xe chính và dự phòng.

## Kiểm thử lại ngày 28/12/2026

**Chưa nghiệm thu toàn luồng.** Trên [bản 5377163](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/tree/5377163f7955864525b123a51671d21ff3bc242d), API nhóm đã có sản phẩm. Danh sách tài liệu chatbot trống. Bot chưa đưa ra thẻ để bắt đầu mua hàng. Đề nghị Đại Hiếu đối chiếu HI11 và kiểm tra dữ liệu HI12 trên đúng môi trường demo.

| Phần kiểm tra | Mobile 390 px | Desktop 1366 px |
|---|---|---|
| Chatbot thật, câu hỏi xe và mũ, phương án dự phòng | Không có gợi ý | Không có gợi ý |
| Bấm thẻ với phản hồi mô phỏng | Đúng 3 SKU | Đúng 3 SKU |
| Khách chưa đăng nhập thêm mũ | Chuyển đến đăng nhập | Chuyển đến đăng nhập |
| Mở trực tiếp, chọn M, thêm xe và mũ, tải lại giỏ admin | Đạt | Đạt |
| Thêm xe đi phố dự phòng theo tình huống giả định | Đạt | Đạt |

- [Kiểm tra HI11, HI12 và hai câu hỏi](chat-2026-12-28.md)
- [Bộ SKU, giá, tồn và kết quả giỏ hàng](cart-2026-12-28.md)
- [Minh chứng HN11 mới trên Drive](https://drive.google.com/drive/folders/11WBKVtj5sctWh2yp0-IZvWXz3Momz448) gồm 46 ảnh trong 3 tệp ZIP và 6 video. Nhóm team ghi phản hồi thật, simulated ghi thẻ mô phỏng và cart ghi thao tác giỏ đã đăng nhập.

## Biên bản cũ ngày 25/12/2026

Phần dưới ghi lại tình trạng trước khi có kết quả kiểm thử mới. Dùng bộ SKU ngày 28/12 để tập dượt với API nhóm.


**Chờ HI11 và dữ liệu nhóm.** Đã thử độc lập sản phẩm và giỏ trên máy. Chưa có đường dẫn do bot đề xuất để kiểm thử xuyên suốt. Xem [kịch bản và SKU](scenario.md) và [kết quả 8 ca kiểm thử](verification.md).

[Thư mục minh chứng](https://drive.google.com/drive/folders/1JQEwI1ndYJ5h6__mcdiecKVkerurob1A) · [PDF cho Đại Hiếu](https://drive.google.com/file/d/1oKA2m8YfF1kd6lQNTRWZNIOBn-QpTD1D/view?usp=drivesdk) · [Phản hồi API nhóm](https://drive.google.com/file/d/1NlCKtO0stUQgSFY1rkuULL9RQ2tNJWws/view?usp=drivesdk)

| Ảnh trên Google Drive | Nội dung đối chiếu trên máy |
|---|---|
| [HN11-01-chatbot.png](https://drive.google.com/file/d/1-5hH8sYrtSadLTpsGXKKxqOwzJ842xEl/view?usp=drivesdk) | Chưa có tài liệu, nút Gửi bị khóa. Hai câu hỏi đã được thử trực tiếp qua API nhóm. |
| [HN11-02-trail-x1-m.png](https://drive.google.com/file/d/1u-UFuNTDL_0Jp9S2zJWSH-yyyzRXPdkh/view?usp=drivesdk) | Trail X1 cỡ M còn hàng. |
| [HN11-03-helmet.png](https://drive.google.com/file/d/1EVfI1FzJEHwwsW5o7KYoZd-y2LrDUqy2/view?usp=drivesdk) | Mũ Trail còn hàng. |
| [HN11-04-cart-reload.png](https://drive.google.com/file/d/1Y58kJeiuc_z9UV0UOWAhouDJmU5OZW-q/view?usp=drivesdk) | Sau khi thêm qua API và tải lại, giỏ có X1 và mũ. |
| [HN11-05-out-of-stock.png](https://drive.google.com/file/d/1pzdv7aAc_Ht8amc_P1ChLl0b0jnNkx6s/view?usp=drivesdk) | X1 đỏ L hết hàng. Giao diện gợi ý M. |
| [HN11-06-backup.png](https://drive.google.com/file/d/17QdzhsjLuS9FYqPg0CGTbvu6SotvlxFX/view?usp=drivesdk) | X2 đen L là mẫu dự phòng tạo riêng cho ca thử. |
| [HN11-07-backup-cart.png](https://drive.google.com/file/d/19bViX0-spLhtUtmXHutTb9eTc3Ot10hG/view?usp=drivesdk) | Giỏ thứ hai hiển thị X2 cỡ L sau khi thêm bằng API. |

Đã kiểm tra quyền xem bằng liên kết, tên và dung lượng 7 ảnh. Không có video toàn luồng vì bước mở link từ bot và nút thêm giỏ chưa kiểm thử được cùng nhau.
