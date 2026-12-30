# HN05 · Chọn màu, size và mua Trail X1

## HN05 · Kiểm thử lại ngày 27/12/2026 trên main 5bc3b42

Bản production [5bc3b42](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/tree/5bc3b429fd59a5ca87d0085d823e3768a306b4f3) chạy cùng FastAPI và PostgreSQL riêng trên máy. Edge 159.0.4402.78, cảm ứng giả lập 390 × 844 và desktop 1366 × 900. Kết quả dưới đây áp dụng cho cả hai lượt, chưa xác nhận trên môi trường nhóm.

| Mã | Thao tác và kết quả | Đánh giá |
|---|---|---|
| HN-QA-03 | Chọn Trail X1 M đen → L đỏ, sau đó đổi nhanh L → M → L → M. Ảnh, giá và mã cuối cùng khớp DEMO-X1-M-BLK, 4.500.000 ₫. Không có lựa chọn M đỏ ngoài hai tổ hợp API trả về. | Đạt với bộ chọn theo tổ hợp SKU |
| HN-QA-04 | L đỏ có giá 4.600.000 ₫, tồn 0, nút Hết hàng bị khóa. M đen còn 1, nút mua hoạt động. Giỏ nhận đúng variant_id 1. | Đạt |

Ảnh M, L và rapid ghi lại ba trạng thái. Để kiểm tra đổi ảnh, cơ sở dữ liệu thử sử dụng nội dung hai tệp trail.webp và gravel.webp của dự án cho hai SKU. Đây là ảnh đối chứng, chưa xác nhận ảnh sản phẩm triển khai thực tế.

[Thư mục đợt kiểm thử](https://drive.google.com/drive/folders/1pPaE0OoveIpN-qhk9M4RS5ec34GMq3if) · [Ảnh HN05 (ZIP)](https://drive.google.com/file/d/1rose2kmvuYuP-xVoR7YQWwTkenJEBInM/view) · [Video luồng mua mobile](https://drive.google.com/file/d/1UrVDOGtt3HGgfeE8zRQtbb0m9xve-32z/view) · [Video luồng mua desktop](https://drive.google.com/file/d/1q4uWOpNVNXl-vuwezKdeqZUSYWAwZ1mO/view)

---


## Kiểm tra lại ngày 26/12/2026

[Ảnh và video HN05 trên Drive](https://drive.google.com/drive/folders/1-5qEEFTaQNwERYvpAMiydazqKoEXrejs) · Edge 159.0.4402.78 · Cảm ứng giả lập 390 × 844 và desktop 1366 × 900. Hậu tố tên tệp chỉ chiều rộng. Bản production từ `e2e0311`, kiểm tra lại với thay đổi HN08 ở `d7a3f17`. Dùng FastAPI và PostgreSQL riêng vì API nhóm trả 0 sản phẩm.

**HN-QA-03 và HN-QA-04 không còn tái hiện trong hai lượt kiểm tra cục bộ.** Từ trang chủ mở Xe đạp → Trail X1, đối chiếu các lựa chọn với API và nút mua.

| Lựa chọn | Kết quả ở cả hai kích thước | Ảnh |
| --- | --- | --- |
| M đen | DEMO-X1-M-BLK, 4.500.000 ₫, còn 1, thêm được vào giỏ | HN05-M |
| L đỏ | DEMO-X1-L-RED, 4.600.000 ₫, tồn 0, nút Hết hàng bị khóa | HN05-L |
| M đỏ | API chỉ cung cấp hai tổ hợp trên. Không có lựa chọn M đỏ để đặt nhầm | HN05-M, HN05-L |
| Đổi nhanh | Chọn L → M → L → M. Ảnh, giá, SKU và nút mua kết thúc ở M đen. Giỏ nhận variant_id 1 | HN05-rapid |

Dữ liệu gốc không có ảnh cho từng SKU. Đã gắn riêng `trail.webp` và `gravel.webp` vào hai biến thể trong cơ sở dữ liệu thử để kiểm tra đổi nguồn ảnh và tải thành công. Chưa xác nhận độ chính xác ảnh thương mại trên API nhóm.

## Biên bản lần đầu (giữ để đối chiếu)

[Minh chứng HN05 trên Google Drive](https://drive.google.com/drive/folders/1HTAle1qx-CtB-NyocEXUGaJ0DmnN4T_Y)

**Kết quả nghiệm thu: chờ HH04 sửa giao diện thật.** Hai biến thể hiển thị đúng dữ liệu API khi mở theo ID. Cả mobile và desktop đều thiếu bộ chọn và nút mua trên trang chi tiết của sản phẩm từ database.

## Bản kiểm thử

Hân cung cấp repo CycleGo. Cột P của HH04 trong tab Hồ Hữu Huy còn trống lúc kiểm tra. Danh sách nhánh và PR của repo chưa chỉ ra một bản FE bàn giao riêng cho HH04. Bài thử dùng [main tại 381f00c](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/tree/381f00c26706b00f030e2a5468cc651d74600500), sau khi PR #33 đã merge. [Đường render trang chi tiết thật](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/blob/381f00c26706b00f030e2a5468cc651d74600500/fe/app/%28storefront%29/products/%5Bslug%5D/page.tsx)

Edge chạy bản production build với viewport 390 × 844 và 1366 × 900. FastAPI dùng PostgreSQL riêng, migration đến head và seed chuẩn. Mở danh mục Xe đạp, bấm Trail X1 để vào SKU mặc định. Với SKU đỏ, mở URL có variant_id lấy từ API vì trên trang chưa có thao tác đổi màu hoặc size.

## Đối chiếu dữ liệu thật

| Ca | Đối chiếu API và giao diện | 390 px | 1366 px |
| --- | --- | --- | --- |
| M / Đen | ID 1, DEMO-X1-M-BLK, 4.500.000 ₫, tồn 1. Trang hiển thị đúng SKU, màu, size, giá và “Còn hàng”. | [Ảnh mobile](https://drive.google.com/file/d/1qpMSUiN7cMXO0fhSBxUPzWmIlBCsfzOQ/view?usp=drivesdk) | [Ảnh desktop](https://drive.google.com/file/d/1gt4jiyzdz1bR6IC5Ck3H1Fo74YfuBQh0/view?usp=drivesdk) |
| L / Đỏ | ID 2, DEMO-X1-L-RED, 4.600.000 ₫, tồn 0. Trang hiển thị đúng SKU, màu, size, giá và “Hết hàng”. | [Ảnh mobile](https://drive.google.com/file/d/1I1SYn3LmxTEMsTx7iM2imB_ZVlVEHF61/view?usp=drivesdk) | [Ảnh desktop](https://drive.google.com/file/d/1bQeXafUltOimf4ZiwJPji_hf43omMIq-/view?usp=drivesdk) |
| M / Đỏ | Danh sách variants của Trail X1 không có tổ hợp này. Chưa thử được cách UI xử lý khi khách chọn. | Bị chặn | Bị chặn |
| Đổi nhanh đen → đỏ → đen | Chưa kích hoạt được các lần đổi bằng UI để kiểm tra phản hồi về sai thứ tự. | Bị chặn | Bị chặn |
| Nút mua và MC02 | Trên trang SKU còn hàng không có nút để thêm vào giỏ. Trên SKU hết hàng cũng không có nút để kiểm tra trạng thái khóa. | Bị chặn | Bị chặn |
| Ảnh SKU | Mảng ảnh của cả hai biến thể và ảnh chung đều rỗng trong seed. Cần dữ liệu có hai ảnh phân biệt để kiểm tra đổi ảnh. | Thiếu dữ liệu | Thiếu dữ liệu |

Phép thử API riêng với ID 3 của Mũ Trail trên URL Trail X1 trả 404. Đây là ca ID thuộc sản phẩm khác. [Phản hồi API](api-sku.json) · [Nội dung UI và điều khiển tìm thấy trên từng trang](ui-observations.json)

## Bàn giao cho HH04

| Mã | Cách tái hiện và kết quả | Điều kiện kiểm lại |
| --- | --- | --- |
| HN-QA-03 | Vào Xe đạp → Trail X1. Trang chỉ hiện “Đen · M” dạng chữ. Không thể chọn L/Đỏ, thử tổ hợp M/Đỏ hoặc đổi nhanh. Tái hiện ở hai viewport. | Hiện hai nhóm màu/size. Chạy đổi nhanh với mạng chậm và xác nhận ảnh, giá, tồn, SKU cùng theo lựa chọn cuối. Với tổ hợp thiếu, hiển thị hướng dẫn và chặn mua. |
| HN-QA-04 | Mở cả ID 1 và 2. Trong phần chi tiết chỉ có liên kết về danh mục. SKU còn hàng thiếu nút mua và SKU hết hàng thiếu trạng thái nút. Tái hiện ở hai viewport. | Thêm SKU đen bằng UI và đối chiếu variant_id trong yêu cầu MC02 và dòng giỏ. SKU đỏ, tổ hợp thiếu và lúc chờ tải đều phải khóa mua. |

Đề nghị HH04 cung cấp commit sửa và dữ liệu có ảnh SKU. Chạy lại các ca trên cùng hai viewport, đính kèm phản hồi MC02, ảnh sau sửa và ghi commit vào mục này trước khi chốt HN05. Hai mã trên là mã trong biên bản local.

## Mẫu tương tác dành cho người triển khai

Mở [mẫu chọn biến thể](mau-chon-bien-the.html) bằng trình duyệt. Mẫu minh họa trạng thái còn hàng, đang tải, hết hàng và tổ hợp thiếu. Trong khi tải, xóa giá/SKU trước đó và khóa nút. Khi có kết quả, ưu tiên ảnh của SKU, sau đó ảnh chung của sản phẩm, cuối cùng dùng khung “Chưa có ảnh sản phẩm”. Mẫu dùng trường hợp không có ảnh của seed. Nút mua trong mẫu cho thấy SKU dự kiến gửi, không tạo dòng giỏ.

Đã thử riêng trên mẫu ở hai kích thước: M/Đen cho phép thao tác, M/Đỏ báo thiếu tổ hợp, L/Đỏ báo hết hàng và khóa nút, chuyển lại M/Đen khôi phục đúng mã. [Mẫu mobile](https://drive.google.com/file/d/1derNH1ekiJui9Z8fzImLQQOp3Hckpkgo/view?usp=drivesdk) · [Mẫu desktop](https://drive.google.com/file/d/1zTQAQsMJvFEkV6Yp5fN7VEIWfZhbj02v/view?usp=drivesdk)
