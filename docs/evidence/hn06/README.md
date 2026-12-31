# HN06 · Kiểm thử nút thêm giỏ MC02

## Kiểm thử lại ngày 31/12/2026

**Thêm giỏ và tải lại đạt trên cả hai màn hình. HN-QA-05 vẫn tái hiện ở bước tăng số lượng.**

| Thao tác | Kết quả giống nhau ở 390 và 1366 px |
| --- | --- |
| Mở Trail X1 màu đen, cỡ M, tồn 1. Bấm thêm 3 lần khi giữ yêu cầu đầu 1,4 giây | Chỉ 1 POST thêm giỏ. API trả 1 xe DEMO-X1-M-BLK, biểu tượng giỏ hiện 1. |
| Thêm DEMO-HELMET rồi tải lại giỏ | Đủ 2 SKU, mỗi loại 1, biểu tượng giỏ hiện 2. Nút tăng, giảm và xóa cao 44 px. |
| Tăng xe lên 2 | Giỏ ghi còn 1 nhưng vẫn lưu 2. Nút xác nhận đơn vẫn bấm được. |
| Xác nhận rồi chọn **Giảm còn 1** | API tạo đơn trả 409 khi vượt tồn. Sau điều chỉnh, giỏ còn 1 xe và 1 mũ. [HN12](../hn12/README.md) tiếp tục từ đây. |

Đề nghị chặn tăng hoặc báo vượt tồn ngay tại giỏ. Vẫn cần kiểm tra tồn tại máy chủ khi đặt đơn.

[Ảnh và video trên Google Drive](https://drive.google.com/drive/folders/19Hvt7X0UZDsI1EuQxx-NtNZWyBYRJ_tt) · Edge 159, mobile giả lập cảm ứng 390 × 844 và desktop 1366 × 900. Chạy bản production local từ `892cb77` với FastAPI và PostgreSQL riêng.

## Lịch sử kiểm thử


**[Kiểm tra lại 30/12/2026 · c2c0e1d](../retest-2026-12-30.md)** · Đạt TC-KH-21 trên máy thử. HN-QA-05 còn chờ thống nhất cảnh báo sớm tại giỏ.

## HN06 · Kiểm thử lại ngày 27/12/2026 trên main 5bc3b42

Bản production [5bc3b42](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/tree/5bc3b429fd59a5ca87d0085d823e3768a306b4f3) chạy cùng FastAPI và PostgreSQL riêng trên máy. Edge 159.0.4402.78, cảm ứng giả lập 390 × 844 và desktop 1366 × 900. Kết quả dưới đây áp dụng cho cả hai lượt, chưa xác nhận trên môi trường nhóm.

**HN-QA-05 vẫn cần Minh Chiến (MC02/MC03) xác nhận thời điểm cảnh báo.** Giỏ cho phép vượt tồn. Checkout chặn tạo đơn khi xác nhận.

1. Với giỏ trống, trì hoãn yêu cầu 1,4 giây và bấm mua M đen ba lần liên tiếp. Chỉ có một POST cho variant_id 1, số lượng 1. Thêm Mũ Trail rồi tải lại trang. Giỏ và API cùng có hai SKU, mỗi SKU một đơn vị.
2. Tăng Trail X1 từ 1 lên 2 trong khi tồn 1. API giỏ nhận 2 và giao diện vẫn hiển thị còn 1. Xem ảnh over.
3. Bấm xác nhận tại Checkout. POST /api/v1/orders trả 409, hiển thị số lượng có thể mua. Bấm Giảm còn 1 rồi trở lại giỏ. API xác nhận 1 xe và 1 mũ. Xem ảnh block.

[CartService](../../../be/app/services/cart_service.py) để Checkout kiểm tra tồn cuối cùng. Cần thống nhất có phải cảnh báo ngay khi tăng số lượng tại giỏ trước khi đóng mã này.

[Thư mục đợt kiểm thử](https://drive.google.com/drive/folders/1pPaE0OoveIpN-qhk9M4RS5ec34GMq3if) · [Ảnh HN06 (ZIP)](https://drive.google.com/file/d/1U9K-0T5XACe2BTjOnNM3q4RuW17WSwH2/view) · [Video luồng mua mobile](https://drive.google.com/file/d/1UrVDOGtt3HGgfeE8zRQtbb0m9xve-32z/view) · [Video luồng mua desktop](https://drive.google.com/file/d/1q4uWOpNVNXl-vuwezKdeqZUSYWAwZ1mO/view)

---


## Kiểm tra lại ngày 26/12/2026

[Ảnh và video HN06 trên Drive](https://drive.google.com/drive/folders/1dYZwEM84gHrVIzAgV6RBPc0SUxLtN2RP) · Edge 159.0.4402.78 · Cảm ứng giả lập 390 × 844 và desktop 1366 × 900. Hậu tố tên tệp chỉ chiều rộng. Bản production từ `e2e0311`, kiểm tra lại với thay đổi HN08 ở `d7a3f17`. Dùng FastAPI và PostgreSQL riêng vì API nhóm trả 0 sản phẩm.

**Đạt luồng thêm và tải lại giỏ. HN-QA-05 còn chờ xác nhận quy tắc cảnh báo.**

1. Đăng nhập bằng tài khoản thử có giỏ trống. Chọn Trail X1 cỡ M, giữ yêu cầu thêm giỏ 1,4 giây để thử bấm liên tiếp 3 lần. Ghi nhận đúng một POST cho variant_id 1, số lượng 1, huy hiệu giỏ hiện 1. Xem HN06-rapid.
2. Mở Phụ kiện và thêm Mũ Trail. Huy hiệu lên 2. Tải lại trang giỏ và đối chiếu GET /cart. DEMO-X1-M-BLK và DEMO-HELMET mỗi mã một dòng, số lượng 1. Xem HN06-helmet và HN06-reload.
3. Tăng xe lên 2 khi còn 1. Giỏ nhận 2 xe, hiển thị tồn 1, tổng cộng 3 món. Xem HN06-over. Tại bước xác nhận, hệ thống báo thiếu hàng. Bấm “Giảm còn 1”, kiểm tra lại API có đúng hai dòng ban đầu. Xem HN06-block.

Giỏ chưa giữ hàng theo thiết kế hiện tại của CartService. Cần MC02 xác nhận có yêu cầu cảnh báo ngay lúc tăng số lượng hay chỉ tại Checkout. Không ghi nhận đơn vượt tồn được tạo.

## Biên bản lần đầu (giữ để đối chiếu)

[Minh chứng HN06 trên Google Drive](https://drive.google.com/drive/folders/145cJNg7NhVHA8i3X1pjezTQT0ag4qYJL)

**Chờ kiểm lại trên web nhóm.** Main được kiểm tra tại [177e589](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/tree/177e589ddec0857a903afc8ec21e4215632122d1) đã chứa [PR #14 — Cart API](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/pull/14) và [PR #16 — Cart UI](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/pull/16). Trang chi tiết dùng dữ liệu thật hiển thị SKU nhưng thiếu nút mua (HN-QA-04). Client giỏ hiện có hàm đọc, sửa và xóa; thao tác thêm của giao diện demo dùng store riêng.

## Video trên API nhóm

FE production chạy local, cấu hình `NEXT_PUBLIC_API_URL=https://api.cyclego.vndtech.vn`. Bản ghi ngày 24/12/2026 dùng phiên khách mới trong Edge. [Video 390 × 844](https://drive.google.com/file/d/1zpSuOwARgkmEjdAp-cBUSnvaVcTk_S1L/view?usp=drivesdk) · [Video 1366 × 900](https://drive.google.com/file/d/1Q_JKMxkk_sOT4bbP4WpG2iXPLYYarz8I/view?usp=drivesdk) · [Giờ chạy, truy vấn API và kết quả từng màn](ket-qua.json)

| Ca | Quan sát ở cả hai kích thước | Kết luận |
| --- | --- | --- |
| Từ trang chủ mở Xe đạp, rồi Phụ kiện | Cả hai trang đều hiện “Không tìm thấy sản phẩm”. API danh mục chung và hai truy vấn lọc loại/còn hàng trả HTTP 200, total = 0. | Chưa có xe M và phụ kiện để chọn. |
| Thêm từng món, kiểm badge, bấm nhanh khi đang gửi | Không có thẻ sản phẩm để bắt đầu. | Chưa chạy được trên web nhóm; chưa có bằng chứng về số POST khi bấm nhanh. |
| Thử đưa số lượng lên N+1 | Không có SKU còn hàng trên API nhóm. | Chưa xác nhận cảnh báo trên UI. Kết quả local bên dưới. |
| Mở giỏ và tải lại | Trang vẫn yêu cầu đăng nhập. GET /cart của khách trả 401. | Đã kiểm tra trạng thái khách. Ca tải lại giỏ đã đăng nhập có hai dòng còn chờ. |

## Đối chiếu FastAPI local

Chạy cùng commit trên PostgreSQL riêng, dùng tài khoản QA đã xác thực và đăng nhập qua endpoint sign-in. Chỉ ghi trường SKU, tồn, số lượng và mã HTTP vào [nhật ký API](api-local.json).

1. POST 1 xe M đen DEMO-X1-M-BLK và 1 phụ kiện DEMO-HELMET. Cả hai lần trả 201. GET /cart tiếp theo trả 200 với đúng hai SKU, mỗi SKU số lượng 1.
2. POST thêm 1 xe M khi xe có tồn 1 và trong giỏ đã có 1. API trả 201, cùng một dòng xe tăng lên 2, available_quantity vẫn là 1.
3. **HN-QA-05 — giao MC02 đối chiếu quy tắc vượt tồn.** Sheet yêu cầu báo thiếu tồn. Backend và test_same_sku_merges hiện cho phép giỏ vượt tồn khi SKU còn ít nhất một đơn vị. Cần xác nhận UI cảnh báo/chặn thế nào và nhóm có chủ ý dời kiểm tra cuối sang checkout hay không. Kết quả 201 trên là quan sát local; phần UI chưa nghiệm thu.

Chạy riêng bộ tests/integration_tests/test_cart_api.py hiện có cho kết quả 1 đạt, 6 lỗi. Fixture tạo token trực tiếp; các request cần đăng nhập trong bộ test bị từ chối hoặc thiếu dữ liệu trả về. Phép thử local ở trên đi qua đăng nhập tạo phiên thật.

## Điều kiện kiểm lại

Dùng tài khoản test có giỏ rỗng, môi trường có xe size M và phụ kiện còn hàng, cùng bản FE có nút mua nối POST /cart/items. Quay thao tác thêm 1 + 1, bấm nhanh khi request còn chờ, thử N+1 và tải lại bằng cùng tài khoản ở cả hai viewport. Đối chiếu SKU, số dòng, badge và phản hồi GET /cart. Ghi commit sửa và link video sau sửa trước khi chốt HN06.
