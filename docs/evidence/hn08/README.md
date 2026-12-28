# HN08 · Rà soát mobile và desktop · Cao Thị Hân

## HN08 · Kiểm thử lại ngày 27/12/2026 trên main 5bc3b42

Bản production [5bc3b42](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/tree/5bc3b429fd59a5ca87d0085d823e3768a306b4f3) chạy cùng FastAPI và PostgreSQL riêng trên máy. Edge 159.0.4402.78, cảm ứng giả lập 390 × 844 và desktop 1366 × 900. Kết quả dưới đây áp dụng cho cả hai lượt, chưa xác nhận trên môi trường nhóm.

| Mã | Kết quả sau khi tải lại giỏ | Đánh giá |
|---|---|---|
| HN-QA-08 | Nút mua cao 44 px, lựa chọn phiên bản cao 50 px. Đã thêm được xe. | Đạt |
| HN-QA-09 | Nút tăng, giảm và xóa của Trail X1 đều cao 44 px. Ảnh thu gọn cạnh thông tin. Đã bấm tăng số lượng. | Đạt về bố cục |
| HN-QA-10 | Liên kết Sửa số lượng trong giỏ cao 44 px. Bấm quay lại đúng giỏ giữ cả hai SKU. | Đạt |
| HN-QA-11 | Checkout có DEMO-X1-M-BLK và DEMO-HELMET sau khi điều chỉnh tồn. Nút xác nhận cao 48 px. | Không tái hiện giỏ trống |

Đối chiếu ảnh buy, cart, lines và standard. Tổng 4.410.000 ₫ gồm xe, mũ, sale 450.000 ₫ và phí giao 60.000 ₫. Ca vượt tồn được ghi ở [HN06](../hn06/README.md).

[Thư mục đợt kiểm thử](https://drive.google.com/drive/folders/1pPaE0OoveIpN-qhk9M4RS5ec34GMq3if) · [Ảnh HN08 (ZIP)](https://drive.google.com/file/d/17j6Xg5ZcL3Z0uT1A-O6x-yG38slkaP3J/view) · [Video luồng mua mobile](https://drive.google.com/file/d/1UrVDOGtt3HGgfeE8zRQtbb0m9xve-32z/view) · [Video luồng mua desktop](https://drive.google.com/file/d/1q4uWOpNVNXl-vuwezKdeqZUSYWAwZ1mO/view)

---


## Kiểm tra lại ngày 26/12/2026

[Ảnh và video HN08 trên Drive](https://drive.google.com/drive/folders/1zIkiQlQkiA7SurQuwBJC6kJjJMfymJOy) · Edge 159.0.4402.78 · Cảm ứng giả lập 390 × 844 và desktop 1366 × 900. Hậu tố tên tệp chỉ chiều rộng. Bản production từ `e2e0311`, kiểm tra lại với thay đổi HN08 ở `d7a3f17`. Dùng FastAPI và PostgreSQL riêng vì API nhóm trả 0 sản phẩm.

**Đã sửa hai vùng bấm nhỏ và xác nhận Checkout nhận đủ sản phẩm từ giỏ.**

| Lỗi | Trước ở e2e0311 | Kiểm tra lại ở d7a3f17 trên cả hai màn hình |
| --- | --- | --- |
| HN-QA-08 | Nút thêm giỏ của SKU thật cao 32 px, thấp hơn mốc 44 px | Nút đạt tối thiểu 44 px, lựa chọn phiên bản cao 50 px. So ảnh before-buy và buy |
| HN-QA-09 | Nút tăng, giảm, xóa đã cao 44 px | Thao tác tăng và sửa số lượng thành công. Xem cart và [ảnh giỏ HN06](https://drive.google.com/drive/folders/1dYZwEM84gHrVIzAgV6RBPc0SUxLtN2RP) |
| HN-QA-10 | Liên kết “Sửa số lượng trong giỏ” cao 21 px | Đạt tối thiểu 44 px và bấm về đúng giỏ. So ảnh before-lines và lines |
| HN-QA-11 | Báo cáo cũ ghi Checkout rỗng | Không tái hiện trên main hoặc sau sửa. Hai SKU trong giỏ có mặt ở Checkout, nút xác nhận cao 48 px |

Giao thường có phí 60.000 ₫, tổng 4.410.000 ₫. Chuyển giao nhanh thấy phí 120.000 ₫, tổng 4.470.000 ₫. Chọn lại giao thường trước khi đặt. Xem ảnh standard và express. Bản sửa chỉ chỉnh vùng bấm, không thay đổi tồn kho hay giá. Build, ESLint hai tệp và 67/67 bài kiểm thử frontend đều đạt.

## Biên bản lần đầu (giữ để đối chiếu)

[Minh chứng HN08 trên Google Drive](https://drive.google.com/drive/folders/1gcY9KgBjFgRO-hHIvomRROAru9W1qdL1)

**Đã sửa các vấn đề bố cục. Chờ tích hợp để nghiệm thu luồng mua thật.** Trên cả hai kích thước, giỏ API có xe nhưng checkout hiện giỏ trống. Bản mẫu có nút “Continue to payment”. Chưa xác nhận nút đặt hàng cuối cùng trên HH07, chưa gửi đơn hay thanh toán.

Mở [trang đối chiếu](index.html) bằng trình duyệt khi có kết nối mạng để xem 14 cặp ảnh cho mỗi thiết bị. Trên Drive, tên ảnh bắt đầu bằng before hoặc after, tiếp theo là thiết bị và số bước.

| Edge 159.0.4402.78 · 24/12/2026 | Số đo trước | Số đo sau | Video sau sửa |
|---|---|---|---|
| 390 × 844, giả lập cảm ứng | [Mobile](before/mobile/metrics.json) | [Mobile](after/mobile/metrics.json) | [32 giây](https://drive.google.com/file/d/1lzz6lJDNzVyDwQt7xUdfqIIaNh2SHEw8/view?usp=drivesdk) |
| 1366 × 900 | [Desktop](before/desktop/metrics.json) | [Desktop](after/desktop/metrics.json) | [32 giây](https://drive.google.com/file/d/1c8hgZoTQwoSIT9hbhpMzlyfopqHQ0EM4/view?usp=drivesdk) |

Giao nhanh · [Mobile](https://drive.google.com/file/d/1xjPp75JboH64I66-R5RG_A44HpxpA8Wc/view?usp=drivesdk) · [Desktop](https://drive.google.com/file/d/1ODl8ui50Ou7lkdTxPgNyyVtvtDIrJdOI/view?usp=drivesdk)

## Môi trường và cách tái hiện

- [HN08 dòng 12](https://docs.google.com/spreadsheets/d/10JQLNPoqo7M8GFLemMO2iW3Emdh7SjEia1h3Z7O6CgY/edit?gid=1578011523#gid=1578011523&range=A12:P12) phụ thuộc HN06 và HH07. Kiểm tra main 3363fc4, [HN06 #40](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/pull/40) đã merge. HH07 trên Sheet ghi Chưa làm, chưa có link bàn giao. Chưa tìm thấy nhánh hoặc PR HH07 riêng. [MC05 #24](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/pull/24) là API tạo đơn.
- [API nhóm](team-api.json) trả HTTP 200, total 0. Chỉ đọc trên nhóm. Ghi hình bản build Next.js local, FastAPI và PostgreSQL riêng, dữ liệu seed_shop cộng 12 xe mẫu để phân trang. Dùng khách thử đăng nhập, không giả lập phản hồi HTTP.
- Đầu video đi từ trang chủ đến Trail X1. Chi tiết API thiếu nút mua và chọn size như HN05. Mở L đỏ bằng URL, chuẩn bị xe M và mũ qua POST /cart/items, tải lại giỏ, tăng giảm và xoá mũ bằng giao diện. Bấm “Tiếp tục xác nhận đơn”.
- Sau khi checkout báo trống, mở riêng /products/ridge-gravel-1, chọn M, đổi Pine Green sang Slate và bấm Add to Bag. Mở /checkout trực tiếp để kiểm tra giỏ mẫu. Thử gửi form trống, nhập địa chỉ thử và đổi giao thường sang nhanh. Không xác nhận đơn hợp lệ. Ảnh tóm tắt mobile sau sửa được căn giữa toàn khối để thấy cả tiêu đề.
- Giả lập cảm ứng trên Edge chưa bao gồm bàn phím ảo của thiết bị vật lý. Không có dữ liệu sale thật để nghiệm thu lại HN-QA-07.

## Các phát hiện

| Mã | Trước sửa | Sau sửa / hướng xử lý |
|---|---|---|
| HN-QA-08 | Nút mua trong nội dung mẫu bị co còn 22px trên mobile. Màu và size cao 34px | [Trước](https://drive.google.com/file/d/1goNumT5OjI5hB0rHaEbMh03i6giR97je/view?usp=drivesdk) → [sau](https://drive.google.com/file/d/1gZzZBV7Coz60vfJ6qIs231jJzKZFNT2o/view?usp=drivesdk). Các nút cao 44px. Mở rộng vùng bấm tài khoản và xoá bộ lọc. Commit fda0d79 |
| HN-QA-09 | Ảnh giỏ 326px chiếm nhiều chỗ, tăng giảm 28px, xoá 32px | [Trước](https://drive.google.com/file/d/1kcGjlO38dAajIvlW8G_LjppI5CapwOFe/view?usp=drivesdk) → [sau](https://drive.google.com/file/d/1UrEyaUlbc1cJH8AhQpgG13_6dLs-ZUI1/view?usp=drivesdk). Ảnh 96px nằm cạnh tên, nút 44px. Commit deea0b4 |
| HN-QA-10 | Edit cart cao 20px | [Trước](https://drive.google.com/file/d/1-uHccttKUmj7M0htHiyYNA8DygEPZz0m/view?usp=drivesdk) → [sau](https://drive.google.com/file/d/1DfDsFpOLSlJ74iNAGXGjZrvHjX0JDqy4/view?usp=drivesdk). Cao 44px, tiêu đề cho phép xuống dòng. Commit 7d4d20f |
| HN-QA-11 | [Giỏ còn xe](https://drive.google.com/file/d/1uoVW8V8U_f8PPNP4H8PAvvtdrw8JNp-9/view?usp=drivesdk) nhưng [checkout trống](https://drive.google.com/file/d/1Zsd3dO7xfpseDZRlhDlYCyreHGTykAj4/view?usp=drivesdk) | Còn mở. CartSection đọc useCart, Checkout đọc shop.lines từ useShop. Cần đối chiếu HH07 với giỏ MC02/MC03 rồi thử lại trên cùng tài khoản. [Desktop](https://drive.google.com/file/d/1Djr9D8tmXRax2n9WKr1FXO4-N__rkwp5/view?usp=drivesdk) |

## Kiểm tra lại ở cả 390 và 1366 px

| Ca | Kết quả ở cả hai kích thước | Ảnh |
|---|---|---|
| TC01 Điều hướng | Từ trang chủ bấm Xe đạp thành công | 01–02 |
| TC02 Danh sách | 13 xe, không tràn ngang trang | 02–03 |
| TC03 Phân trang và lọc | Sang trang 2, lọc Trail X1 còn 1 xe | 03–04 |
| TC04 Ảnh và tên | Tên đọc được, dữ liệu Trail X1 thiếu ảnh thật. Kiểm tra thêm ảnh mẫu | 04, 06, 12–14 |
| TC05 Giá | Đọc được giá gốc và giá biến thể. Chờ xác nhận giá sale | 04–05, 09–10 |
| TC06 Màu và size | Mẫu chọn M rồi Slate, giá từ 18.490.000 lên 18.990.000đ. Chờ điều khiển trên sản phẩm API | 09–10 |
| TC07 Hết hàng | Trail X1 L đỏ báo hết hàng qua URL | 05 |
| TC08 Nút mua | Bấm được trên mẫu, sản phẩm API chưa có nút | 04, 10 |
| TC09 Phản hồi thêm | Mẫu báo Added. Bộ đếm header thuộc giỏ API, không dùng để xác nhận giỏ mẫu | 11 |
| TC10 Giỏ API | Tải lại thấy hai dòng. Số món 2 → 3 → 2 → 1 sau tăng, giảm và xoá | 06–07 |
| TC11 Tóm tắt | 4.800.000đ còn 4.500.000đ. Chuyển trang được nhưng mất nội dung giỏ ở checkout | 07–08 |
| TC12 Địa chỉ | Form mẫu báo thiếu dữ liệu, nhập được các trường | 12–13 |
| TC13 Phí giao | Phí mẫu 60.000 → 120.000đ, tổng 19.050.000 → 19.110.000đ. Chưa xác nhận phí API theo địa chỉ | 14–15 |
| TC14 Hành động cuối | Nút tiếp tục thanh toán của mẫu hiển thị, cao 48px. Chờ HH07 để xác nhận đặt hàng thật | 14–15 |

**Xác minh kỹ thuật.** Mỗi thư mục ảnh có metrics.json ghi chiều rộng trang và kích thước phần tử hiển thị theo CSS pixel. Không ghi nhận trang rộng hơn viewport tại các mốc chụp. FE build và lint đạt, 51/51 unit test đạt. Đã mở kiểm tra 28 cặp ảnh trong trang đối chiếu và xác nhận hai video đọc được.

## Tra cứu ảnh trên Drive

| Bước | Desktop trước | Desktop sau | Mobile trước | Mobile sau |
|---|---|---|---|---|
| 01-home | [Xem ảnh](https://drive.google.com/file/d/1J8kr4Ge_ZUu5sQbAE1FHDAzVcFZ7Snhn/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1qQNMtQ41bDOX5-Dw6N78kK8r5zvGmFLo/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1-HER7u-MBRq6EBw-tigylza3O82aXRpi/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1ZQ9kSz30e7QZDdEzE4vv4GZjjm9I0Y2T/view?usp=drivesdk) |
| 02-filter | [Xem ảnh](https://drive.google.com/file/d/1gbI7724WCIY9fKIWF2YI7xIYR9MWXZ1u/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1aHNk9qn8t3tH0weCROwp-7EIVyCFDahb/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1kU2R1Tmx_O_SrR4J93CvrTKu0a59uKY3/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1lWUu4Xomo9r3J9nD9FsQBKBERCprxJy1/view?usp=drivesdk) |
| 03-page | [Xem ảnh](https://drive.google.com/file/d/1pvsJBdgolZuces31h-ZgmyD0oprqxURB/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1NsPFJbpWAKPXeC1dW5u_yH5lHtl_s7l8/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1k_MYzSXqual8K5OWSV1_79pwYBFMh2OW/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/16m3_wCRHYm1IprSv4AKlgcBVmWSbLr-y/view?usp=drivesdk) |
| 04-detail | [Xem ảnh](https://drive.google.com/file/d/1wpQx81vjHLhDFbOXEfP9FV6ytVmR5-_w/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1t0wj4ZrjVrduhc6RkhfjWitaMPCqva6l/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1GJsmOz73FhDzviklJb2erOfps-PQ-Qi6/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1Xh4XvuNZzRNfMu1_iQNpbt4_xyBveE2N/view?usp=drivesdk) |
| 05-no-stock | [Xem ảnh](https://drive.google.com/file/d/1aV2w-nWrc_UKKCcSb-v4NmdmVnYk2SH8/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1zr8UfKZUHb3ctEK_8M6mdX1G40At_mZv/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1Dx_4llHigBkqWj_NyniwaXM2MVdGfSH3/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1KcxGJ-fodL9qMdIygcCje5LWErIG6JdM/view?usp=drivesdk) |
| 06-cart | [Xem ảnh](https://drive.google.com/file/d/1PtMJ5mT7iTudmCH8jhlyorTN-lt9iOhW/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/11iaL4fS8PyKgFuf_wFgJr3X2oHN5tVsk/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1kcGjlO38dAajIvlW8G_LjppI5CapwOFe/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1UrEyaUlbc1cJH8AhQpgG13_6dLs-ZUI1/view?usp=drivesdk) |
| 07-summary | [Xem ảnh](https://drive.google.com/file/d/1xJK5Awk5zuR7bbuRKImBtUtmkOprtSvI/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1mt5wdzvoPCTH2C966P8YcMxCUfv4ecCZ/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/17PW6GSZ_Y7eGkkIR8WMVIiIKUFqhpzd1/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1uoVW8V8U_f8PPNP4H8PAvvtdrw8JNp-9/view?usp=drivesdk) |
| 08-disconnect | [Xem ảnh](https://drive.google.com/file/d/15LY_xEaxXBd7676mqv19sjnBgC20VdMM/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1Djr9D8tmXRax2n9WKr1FXO4-N__rkwp5/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1pzAb4CIgI7lZNp30m7npEnyVhqegckVb/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1Zsd3dO7xfpseDZRlhDlYCyreHGTykAj4/view?usp=drivesdk) |
| 09-size | [Xem ảnh](https://drive.google.com/file/d/1fqhiEvCe9dEOSWOPxV4qtoXt-r6qiOve/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1qE2sDz_Mpa7EGq_eoYF8xHqcfUyuFHQl/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1goNumT5OjI5hB0rHaEbMh03i6giR97je/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1gZzZBV7Coz60vfJ6qIs231jJzKZFNT2o/view?usp=drivesdk) |
| 10-add | [Xem ảnh](https://drive.google.com/file/d/1SD8X7PPhDlwBPptR-WbijUQjjvUvmXdP/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1oJLCxHIMvh9YzogdnffS7-vBoShBt9Uu/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/17RObH3rCu2qhDK67_4mDp-oTtuYQCUGX/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1zD22xvbZwCY1rc753FtwvkRY2hbFwA29/view?usp=drivesdk) |
| 11-added | [Xem ảnh](https://drive.google.com/file/d/1Iq0VqubmIbxpqBD3AMtEwQ-LEf38XGm1/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1bBjsoRkrA0Sh-0lWWohJUWWlHaixc_qh/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1cf-CvMmJ2eIBwx9Ro7RtlTSsTJu1LPzN/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1ZwgW3kx_hbNwsBZB8Xjav2lCwjXu6poH/view?usp=drivesdk) |
| 12-address | [Xem ảnh](https://drive.google.com/file/d/1I92HOjUA3kPqT3rImzNqYhh4NKcx-TeW/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/12IogIzXSYFd6U3ahWr03KBCu7moxHFhD/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1kvvtmsfG_zK39ncS37L7igK81H7QCIad/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1jdyPe4pZJRsCEBJn-PPYcSsyZauGWYvr/view?usp=drivesdk) |
| 13-validation | [Xem ảnh](https://drive.google.com/file/d/12t6k_yugxU0Q99EOGLh6_lhOdjYIU0cS/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1xqKpuWFQJuoZ4FuZm5MfS3fsHW1kCsus/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1OCLdhW4mPsUngwfNBPDLHcNiUuHzAnrm/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1DGUWZbgEARHGG6RrqsPZ5cB75Ppgm90f/view?usp=drivesdk) |
| 14-checkout | [Xem ảnh](https://drive.google.com/file/d/117gTVMxgGAhVzE2k9rWs97X15Z_HdHkh/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1B3ncXRjyXwop3Vg7bV1j5JX5Q8ekNa4g/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1-uHccttKUmj7M0htHiyYNA8DygEPZz0m/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1DfDsFpOLSlJ74iNAGXGjZrvHjX0JDqy4/view?usp=drivesdk) |
