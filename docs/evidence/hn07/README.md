# HN07 · Cao Thị Hân · Kiểm thử sale và combo

## Kiểm thử lại ngày 31/12/2026

**Checkout đạt 5/5 ca ở mỗi kích thước. HN-QA-07 còn tái hiện trên thẻ danh mục khi đổi trạng thái sale.**

- **HN-QA-06** · API quản trị local trả 200 trên cả hai lượt. Trang quản trị hiển thị được sale 10% và combo giảm cố định 200.000 đ. Chưa tái hiện lỗi 500.
- **HN-QA-07** · Cho sale Trail X1 hết hạn trong CSDL thử rồi tải lại `/products?type=bike`. API ưu đãi đã trả danh sách trống, thẻ xe vẫn hiện 4.050.000 đ và nhãn −10%. Trang chi tiết sau khi hết hạn hiện đúng 4.500.000 đ. Trên desktop, ngay sau khi bật sale cũng có một lượt thẻ hiện giá gốc.
- API nhóm `GET /api/v1/promotions` trả 200 và danh sách trống. `POST /api/v1/cart/quote` khi chưa đăng nhập trả 401. Các kết quả tính tiền bên dưới chỉ áp dụng cho local.

| Màn hình | Lần tải còn hiện sale | Lần tải đầu ghi nhận giá gốc | Thời gian kết thúc lượt kiểm tra |
| --- | --- | --- | ---: |
| 390 px | list-expired6 | list-expired7 | 83,6 giây |
| 1366 px | list-expired4 | list-expired5 | 62,0 giây |

Thời gian tính từ lúc đổi hạn sale, bao gồm tải trang và chụp ảnh, không xác định chính xác thời điểm giá đổi. [Dữ liệu biến thể trên thẻ](../../../fe/components/section/user/catalog/catalog-data.ts) dùng `readOptional` với `revalidate: 60`. [Thẻ danh mục](../../../fe/components/section/user/catalog/listing-card.tsx) đọc giá giảm từ biến thể. Đề nghị kiểm tra việc làm mới dữ liệu giá khi bắt đầu hoặc kết thúc sale.

### Đối chiếu báo giá API với Checkout

Mỗi dòng đã kiểm tra ở cả hai màn hình. Tổng gồm 60.000 đ giao thường. Tệp `checkout-*.json` trong ZIP lưu số tiền và SKU theo từng ca.

| Giỏ | Tạm tính (đ) | Giảm (đ) | Phải trả (đ) |
| --- | ---: | ---: | ---: |
| Xe đang sale | 4.500.000 | 450.000 | 4.110.000 |
| Xe hết sale | 4.500.000 | 0 | 4.560.000 |
| Xe + mũ | 4.800.000 | 200.000 | 4.660.000 |
| Xe + 2 mũ | 5.100.000 | 200.000 | 4.960.000 |
| Bỏ hết mũ | 4.500.000 | 0 | 4.560.000 |

[Ảnh và video trên Google Drive](https://drive.google.com/drive/folders/1nL1zTDAOC6Ew9g4ueYmcMNu4GiAo-fW4) · Edge 159, mobile giả lập cảm ứng 390 × 844 và desktop 1366 × 900. Chạy bản production local từ `892cb77` với FastAPI và PostgreSQL riêng.

## Lịch sử kiểm thử


**[Kiểm tra lại 30/12/2026 · c2c0e1d](../retest-2026-12-30.md)** · Admin, danh mục, chi tiết và năm ca tính tiền đạt trên máy thử. HN-QA-06 và HN-QA-07 cần đối chiếu lại trên API nhóm.

## HN07 · Kiểm thử lại ngày 27/12/2026 trên main 5bc3b42

Bản production [5bc3b42](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/tree/5bc3b429fd59a5ca87d0085d823e3768a306b4f3) chạy cùng FastAPI và PostgreSQL riêng trên máy. Edge 159.0.4402.78, cảm ứng giả lập 390 × 844 và desktop 1366 × 900. Kết quả dưới đây áp dụng cho cả hai lượt, chưa xác nhận trên môi trường nhóm.

**HN-QA-06 đã sửa và HN-QA-07 đã sửa trên nhánh `feat/promo-storefront-fe` (kiểm lại 29/12/2026).** Cần Mạnh Huy đối chiếu trên bản deploy.

- **HN-QA-06 · BS-08.** Dữ liệu seed có sale, combo giảm cố định và VIP. Với tài khoản quản trị thử, GET /api/v1/admin/promotions?page=1&page_size=100 trả 500. Trang Ưu đãi báo không thể kết nối đồng thời hiện danh sách rỗng. Log FastAPI ghi PromotionAdminInfo.discount_type chỉ nhận percent trong khi dữ liệu trả fixed. Xem ảnh admin-local.
- **HN-QA-07 · BS-09.** Khi sale 10% đang hoạt động, GET /api/v1/promotions trả giá gốc 4.500.000 ₫ và giá sau giảm 4.050.000 ₫ cho DEMO-X1-M-BLK. Thẻ danh mục vẫn ghi từ 4.500.000 ₫, chi tiết vẫn là 4.500.000 ₫. Cả hai thiếu giá giảm và giá gạch ngang. Xem ảnh active-list và active-detail.

Đối chiếu POST /api/v1/orders/quote với giao diện, phí giao 60.000 ₫. Các ca dưới đây đều khớp ở hai kích thước.

| Ảnh | Giỏ và điều kiện | Giảm | Phải trả |
|---|---|---:|---:|
| 01-sale | Xe M đen, sale còn hiệu lực | 450.000 ₫ | 4.110.000 ₫ |
| 02-expired | Cùng xe khi sale tự hết hạn | 0 ₫ | 4.560.000 ₫ |
| 03-combo | Thêm một Mũ Trail | 200.000 ₫ | 4.660.000 ₫ |
| 04-two-helmets | Một xe, hai mũ | 200.000 ₫ | 4.960.000 ₫ |
| 05-no-helmet | Xóa mũ, chỉ còn xe | 0 ₫ | 4.560.000 ₫ |

Khi có bản sửa, thử lại danh sách admin với nhiều loại ưu đãi và kiểm tra giá thẻ, chi tiết theo cùng SKU trước và sau khi hết hạn.

[Thư mục đợt kiểm thử](https://drive.google.com/drive/folders/1pPaE0OoveIpN-qhk9M4RS5ec34GMq3if) · [Ảnh HN07 (ZIP)](https://drive.google.com/file/d/1vftTGBFZ14_e1txEfRYVLGTGIf9-rMUR/view) · [Video quản trị mobile](https://drive.google.com/file/d/1bZfBeDPLMdTqVizOpuk2jyAHyCLyi_JZ/view) · [Video quản trị desktop](https://drive.google.com/file/d/1CFlbh4TU8X1PTpFRXbbrQ7YcPLFR4wF4/view) · [Video Checkout mobile](https://drive.google.com/file/d/1or7coO_Di3Lz-FnfEC84Inyy05go2ynl/view) · [Video Checkout desktop](https://drive.google.com/file/d/1IuLk-V7_2-3-VxzjvL1dJzl72fUIQTvX/view)

---

## Kiểm thử lại ngày 27/12/2026

**Giữ HN07 ở trạng thái Đang làm.** Trên [bản 5605876](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/tree/5605876), Checkout local tính đúng cả 5 ca ở 390 và 1366 px. Hai lỗi cũ vẫn tái hiện khi có dữ liệu ưu đãi. Hệ thống nhóm đã có sản phẩm nhưng chưa có đợt sale để đối chiếu và chưa có form thiết lập combo.

- [Giá sản phẩm, giỏ và trang quản trị trên API nhóm](team-2026-12-27.md)
- [Màn hình yêu cầu đăng nhập sau khi khách bấm thêm xe ở 390 px](https://drive.google.com/file/d/1yHxc7opcCaScI9-kvmThNqZfaR6-9dbj/view?usp=drivesdk)
- [Checkout local trước và sau khi sale hết hạn, combo đủ và thiếu](checkout-2026-12-27.md)
- [Thư mục mới gồm 33 ảnh và 4 video](https://drive.google.com/drive/folders/1jiVLWJtnSVcmIgZ5JSQmzebEB77rJ5II). Số 390 hoặc 1366 trong tên tệp là chiều rộng cửa sổ. Ảnh quản trị và giỏ có đăng nhập chỉ chụp vùng liên quan.

### HN-QA-06 · Danh sách admin trả 500 với combo giảm cố định

**Đã sửa · BS-08, kiểm lại 29/12/2026.** Bản sửa nằm ở commit `4e14d97` (đã có trên `main`): schema admin nhận `discount_type` `fixed`. Dùng PostgreSQL riêng, chạy migration và `seed_shop` để có sale, combo giảm cố định và VIP. Đăng nhập bằng quản trị viên thử, vào Ưu đãi. Kỳ vọng tải được danh sách sale khi đồng thời có combo.

Kết quả kiểm lại ngày 29/12/2026 trên database `cyclego_test` đã seed, bằng TestClient trên nhánh `feat/promo-storefront-fe`:
- GET /api/v1/admin/promotions?page=1&page_size=100 trả 200, gồm sale `Sale 10% Trail X1` (percent 1000) và combo `Combo xe + mũ Trail` (fixed 200000).
- `?kind=combo` và `?kind=sale` mỗi lượt trả 1 mục.
- GET /api/v1/promotions trả 200.
- Test tích hợp `test_promotion_combo_admin.py` và `test_promotion_sale.py`: 24 passed.
- Chưa kiểm lại trên giao diện trang Ưu đãi và chưa kiểm trên môi trường deploy.

Ở cả hai lượt, GET /api/v1/admin/promotions?page=1&page_size=100 trả 500. Màn hình báo không kết nối được máy chủ và bên dưới vẫn hiện danh sách rỗng. [Truy vấn admin](../../../be/app/repository/promotion_repository.py) lấy cả combo. Log FastAPI ghi lỗi xác thực `PromotionAdminInfo.discount_type` do nhận `fixed` trong khi [schema](../../../be/app/schema/promotion_schema.py) chỉ chấp nhận `percent`. Ảnh local [390](https://drive.google.com/file/d/1JjOf30Ni9d9DoxeQIBEgbfHanVpqjpQb/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/14Dvwq1cAozhHIjrn5eEQwzppCfERiZPy/view?usp=drivesdk). Trên API nhóm, cùng yêu cầu trả 200 khi chưa có bản ghi.

### HN-QA-07 · Giá sale chưa xuất hiện trên thẻ và chi tiết

**Đã sửa · BS-09, kiểm lại 29/12/2026.** Bản sửa nằm ở commit `056dbd9` (trả giá sau ưu đãi trên sản phẩm và chi tiết) và `592c73d` (hiển thị trên thẻ và chi tiết), đều trên nhánh `feat/promo-storefront-fe`, chưa vào `main` tại thời điểm kiểm lại. Bật sale 10% cho Trail X1 trong dữ liệu local, đặt thời gian bắt đầu trước và kết thúc sau giờ kiểm thử một giờ. GET /api/v1/promotions trả SKU `DEMO-X1-M-BLK` với giá gốc 4.500.000 ₫, giảm 450.000 ₫ và giá sau giảm 4.050.000 ₫. Kỳ vọng thấy giá mới kèm giá gốc gạch ngang.

Kết quả kiểm lại ngày 29/12/2026 trên database `cyclego_test` đã seed, build production frontend trỏ tới backend test:
- GET /api/v1/products trả `min_price_minor` 4.500.000 và `min_final_price_minor` 4.050.000 cho Trail X1.
- GET /api/v1/products/demo-trail-x1 trả `final_price_minor` 4.050.000 cho `DEMO-X1-M-BLK` (giảm 450.000, Sale 10% Trail X1) và 4.140.000 cho `DEMO-X1-L-RED`.
- Chromium, 390 px và 1366 px: thẻ danh mục hiện 4.050.000 ₫ với 4.500.000 ₫ gạch ngang; trang chi tiết hiện 4.050.000 ₫ với 4.500.000 ₫ gạch ngang và dòng “Đang áp dụng: Sale 10% Trail X1”.
- Chưa kiểm lại giỏ và Checkout trong bước này.

- [Danh mục](../../../fe/components/section/user/catalog/product-card.tsx) vẫn hiện “từ 4.500.000 ₫”. Ảnh [390](https://drive.google.com/file/d/1ONtQEEZOnPl-_KuClaMh5veq9JkCpaTs/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/17kPdyjgbPI54PWomyVb2hw77mYG4n58I/view?usp=drivesdk).
- Chi tiết cỡ M đen chỉ hiện 4.500.000 ₫. Ảnh [390](https://drive.google.com/file/d/10tOwgxblQSR3kTQPCLKtWPP4vGq-uevh/view?usp=drivesdk) · [1366](https://drive.google.com/file/d/1EGLn4rtx0kh4CQir_p6TYUfINFz2WI5C/view?usp=drivesdk).
- Trong ca Checkout cùng điều kiện, số phải trả là 4.110.000 ₫ gồm 60.000 ₫ phí giao. Giá trước phí tại Checkout thấp hơn giá trên chi tiết 450.000 ₫.

### Điều kiện kiểm tra lại

BS-08 và BS-09 đã kiểm lại ngày 29/12/2026 (xem mục HN-QA-06, HN-QA-07). Còn lại: đối chiếu cùng SKU ở giỏ và Checkout trước, trong và sau sale. Sau DH03, tạo combo qua admin, kiểm tra gợi ý mua kèm rồi thêm, tăng và xóa phụ kiện. Đối chiếu giảm giá, lý do và số tiền còn lại ở từng bước. Chưa kiểm tra việc lưu giảm giá trên đơn hoàn tất.

## Biên bản ngày 24/12/2026 để đối chiếu

[Minh chứng HN07 trên Google Drive](https://drive.google.com/drive/folders/1n_GCw9XFaB5GJRiclQsA5tTrFYnbgWUb)

**Chưa đủ điều kiện nghiệm thu.** Ngày 24/12/2026, [main 6cea8bd](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/tree/6cea8bdd60f05b482a1101f9075c05b2e69e1417) có [dữ liệu mẫu #10](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/pull/10), [API sale #12](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/pull/12) và [admin #43](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/pull/43). DH02 kiểm được cửa sổ sale. Tab combo ghi đang chờ API DH03. Chưa xác định được bản DH03 riêng đã bàn giao.

Mở [index.html](index.html) trong trình duyệt khi có kết nối mạng để xem từng cặp ảnh, video và mẫu giao diện gạch giá, gợi ý mua kèm. Mẫu ở cuối trang chỉ minh hoạ [quy tắc tính giá](../../promotion-rules.md).

| Môi trường Edge | Sale qua mốc hết hạn | Combo đủ, thiếu, thay đổi giỏ |
|---|---|---|
| Desktop 1366 × 900 | [Video sale](https://drive.google.com/file/d/1rpYiHLhF5FYNvN4zxvPE0iJuucoiaP4_/view?usp=drivesdk) | [Video giỏ](https://drive.google.com/file/d/1I0k81oRxhUO_KbMfc1Nv_fn1eqWDtO2W/view?usp=drivesdk) |
| Mobile mô phỏng cảm ứng 390 × 844 | [Video sale](https://drive.google.com/file/d/1hWj6sXT31tvse7WpY_bitOWWdQkil7ty/view?usp=drivesdk) | [Video giỏ](https://drive.google.com/file/d/1GSBWuYg6JI-iRMc5vacpbyI3sa76ku8R/view?usp=drivesdk) |

## Phạm vi và cách chạy lại

- [API nhóm](team-api.json) trả 200 với 0 sản phẩm và 0 sale công khai. Admin không đăng nhập trả 401 đúng yêu cầu xác thực. Chỉ đọc, không tạo dữ liệu nhóm.
- Ảnh và video dùng Next.js bản build local ở cổng 3336, FastAPI 8897, PostgreSQL riêng hn07_test, tài khoản thử. Xem [cấu hình mẫu](seed.txt) và [nhật ký HTTP local theo UTC](local-api.json). Giao diện dùng giờ Việt Nam. Nhật ký ghi các lệnh kiểm thử và lần đọc lại giỏ, không phải toàn bộ lưu lượng trình duyệt.
- Chạy seed_shop, mở /admin/promotions với đủ ba loại ưu đãi để tái hiện lỗi. Tạm tách combo và VIP khỏi DB thử để đọc được admin sale. Dùng PATCH /admin/promotions/1 cho sale 10% đã bắt đầu và còn 16 giây. Đọc /promotions, mở danh mục và /products/demo-trail-x1?variant_id=1 rồi 2, quay về 1, chờ hết hạn thật, tải lại và kiểm tra admin.
- Khôi phục combo và VIP trước khi thử giỏ. Dùng khách thường, thêm SKU qua POST /cart/items vì trang chi tiết thiếu nút mua. Xoá và tăng giảm bằng nút trên /cart, kiểm tra GET /cart và tải lại. Bật lại sale khi đủ hai món. Không tạo đơn. Không suy ra giá thanh toán từ subtotal_minor.

## Kết quả

Ảnh trên Drive có tiền tố `desktop-` hoặc `mobile-` và số bước tương ứng. TC01, 04, 05 chạy ở API chung. Các ca giao diện chạy cả hai kích thước. Số tiền tính bằng đồng.

| Ca | Kỳ vọng và quan sát | Kết luận | Ảnh |
|---|---|---|---|
| TC01 Sắp tới | API công khai trả danh sách rỗng | Đạt API | Nhật ký |
| TC02 Đang chạy | M đen 4.500.000 giảm còn 4.050.000 trên API. Cửa hàng hiện giá gốc | Lỗi hiển thị | 03–05 |
| TC03 Hết hạn | API bỏ sale, admin hết hạn, trang chi tiết 4.500.000 | Đạt trạng thái cuối | 08–09 |
| TC04 Tạm tắt | Trong thời hạn nhưng bị tắt, API không trả sale | Đạt API | Nhật ký |
| TC05 Ngày sai | Bắt đầu sau kết thúc bị từ chối 422 | Đạt API | Nhật ký |
| TC06 Đổi SKU bằng URL | L đỏ hết hàng. API 4.140.000, chi tiết 4.600.000 | Lệch giá | 06 |
| TC07 Tải lại qua mốc hết hạn | Trước và sau đều 4.500.000, chưa chứng minh được chuyển giá | Chờ sửa | 07–08 |
| TC08 Chỉ xe | 4.500.000 | Đạt tạm tính | 13 |
| TC09 Chỉ mũ | 300.000 | Đạt tạm tính | 11 |
| TC10 Đủ xe và mũ | Tạm tính 4.800.000, kỳ vọng sau giảm 4.600.000 | Chờ DH03 | 12, 14 |
| TC11 Xoá mũ | Còn xe 4.500.000 | Đạt cập nhật giỏ | 15 |
| TC12 Thêm lại | Tạm tính 4.800.000, chưa thấy khoản giảm | Chờ DH03 | 16 |
| TC13 Hai mũ rồi giảm về một | 5.100.000 rồi 4.800.000. Kỳ vọng sau giảm 4.900.000 rồi 4.600.000 | Đạt số lượng, chờ giá | 17–18 |
| TC14 Sale và combo | Kỳ vọng chỉ giảm 450.000 vì lớn hơn 200.000, còn 4.350.000. Giỏ hiện tạm tính 4.800.000 | Chưa xác minh chọn ưu đãi | 19 |

## Phát hiện cần bàn giao

- **HN-QA-06 · API admin** — Với combo fixed trong seed, GET /admin/promotions?page=1&page_size=100 bằng tài khoản admin trả 500 ở cả hai lượt. Log máy chủ báo PromotionAdminInfo.discount_type chỉ nhận percent. Xem [schema](../../../be/app/schema/promotion_schema.py), [ảnh desktop](https://drive.google.com/file/d/1-46qwf-ZfuCLhxjWQF9frIUR9TOUofjC/view?usp=drivesdk), [ảnh mobile](https://drive.google.com/file/d/1bjbUIm6z1AmrWyqd48KDJi98aK9UXTCy/view?usp=drivesdk). Cần kiểm thử lại danh sách với cả sale, combo và VIP.
- **HN-QA-07 · Giá cửa hàng** — Khi [admin đang chạy](https://drive.google.com/file/d/1AZjvGtj-d8kObeaHSJaFbXLuokVyyRVJ/view?usp=drivesdk), [chi tiết](https://drive.google.com/file/d/1FOCXwP9fcg46aF9SG5xEaMSB93iTJoGc/view?usp=drivesdk) thiếu giá giảm và giá gốc gạch ngang. Đối chiếu thêm [admin hết hạn](https://drive.google.com/file/d/1aOej7VXQbUzz9fOJllf-ErxDmcMOQmQx/view?usp=drivesdk) và [chi tiết tải lại](https://drive.google.com/file/d/1oQabJSv-nBktbiwFiVOaSoeABoT4CwZf/view?usp=drivesdk). Kiểm tra lại danh mục, SKU và thời điểm hết hạn sau khi nối API.
- **DH03 còn thiếu** — [Tab admin](https://drive.google.com/file/d/1cptxmFd--GX0CoVzgw67Njzs8KRenMki/view?usp=drivesdk) chưa cấu hình được combo. [Trang khuyến mãi](https://drive.google.com/file/d/1m16b6EOClVvOAGo3_DcsHasLVom-a_YH/view?usp=drivesdk) dùng ví dụ khác bộ xe và mũ. So sánh [đủ bộ](https://drive.google.com/file/d/1eZvyb5MsE5VzjhvUvr0j1UWZm-I-6mln/view?usp=drivesdk) với [thiếu mũ](https://drive.google.com/file/d/1vIw5X_12rXYnPu0MtKs1DtxWJ1YvCHDb/view?usp=drivesdk). Chạy lại TC08–14 trên bản tích hợp có thông tin giảm và tổng sau ưu đãi, sau đó đối chiếu trên môi trường nhóm có dữ liệu.

## Tra cứu ảnh trên Drive

| Bước | Desktop | Mobile |
|---|---|---|
| 01-admin-seed | [Xem ảnh](https://drive.google.com/file/d/1-46qwf-ZfuCLhxjWQF9frIUR9TOUofjC/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1bjbUIm6z1AmrWyqd48KDJi98aK9UXTCy/view?usp=drivesdk) |
| 02-admin-combo | [Xem ảnh](https://drive.google.com/file/d/1-hiv-eEFoc6r4vYZ0fsIwlj6x21xYwwl/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1cptxmFd--GX0CoVzgw67Njzs8KRenMki/view?usp=drivesdk) |
| 03-admin-active | [Xem ảnh](https://drive.google.com/file/d/1AZjvGtj-d8kObeaHSJaFbXLuokVyyRVJ/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1RrzvbIeSbiBibQJ8MgSObjMAoaTQpTzu/view?usp=drivesdk) |
| 04-list | [Xem ảnh](https://drive.google.com/file/d/1EBAAUMrwAFHAopWdJgBy8k1dMJvShHdN/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1Tru6ue6fxeU3AOoOxdtW8otx4QX_rqD7/view?usp=drivesdk) |
| 05-active | [Xem ảnh](https://drive.google.com/file/d/1FOCXwP9fcg46aF9SG5xEaMSB93iTJoGc/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/18NPQdgPHjG2ZpTr4HYFjqrm7KWfxf56r/view?usp=drivesdk) |
| 06-red | [Xem ảnh](https://drive.google.com/file/d/1NHT5BRRhe2nbySpMCwkeYRO3lryhBI1m/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1wyI6lhQ2Y4QnzXr1zbO9e7uNInyQR1Tu/view?usp=drivesdk) |
| 07-before | [Xem ảnh](https://drive.google.com/file/d/1D2ZetpWDT926NVaYHhAoioFwboDe8v_E/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1LQdjJtxEAEVQ6zWG40DR8sFUy7QtQwcF/view?usp=drivesdk) |
| 08-expired | [Xem ảnh](https://drive.google.com/file/d/17ppUpVew5otCPNhCAvR1hg55R5COt609/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1oQabJSv-nBktbiwFiVOaSoeABoT4CwZf/view?usp=drivesdk) |
| 09-admin-expired | [Xem ảnh](https://drive.google.com/file/d/1Q88a-JaLbQkS7BfOjmDzVS8ccQvFxAPZ/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1aOej7VXQbUzz9fOJllf-ErxDmcMOQmQx/view?usp=drivesdk) |
| 10-deals | [Xem ảnh](https://drive.google.com/file/d/1m16b6EOClVvOAGo3_DcsHasLVom-a_YH/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/16PaXyOru8gcQkt6SKC3iAgUgm_MdnZ0g/view?usp=drivesdk) |
| 11-helmet | [Xem ảnh](https://drive.google.com/file/d/1fXj07Dl4Hv46Xj6Wo85JYhpMklolEP28/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1r_KTQHF0LCS0OHctkg5XAoB0YljrJRgD/view?usp=drivesdk) |
| 12-both | [Xem ảnh](https://drive.google.com/file/d/1c25NTtUgSV4QpoZwJN6aRqrsp50PKDqa/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1d2A6IaIBZM7iy-wx8vIk_2VWWMSb_jGx/view?usp=drivesdk) |
| 13-bike | [Xem ảnh](https://drive.google.com/file/d/1AnlUub_2Awumvcu95F2Y2XVfLFXoXcsu/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1NCrU_hHtD8eBr9_E2DG9Vrg4IIMZpu4H/view?usp=drivesdk) |
| 14-both | [Xem ảnh](https://drive.google.com/file/d/1MZGMrVjplwZHUeUKSCPvFP-LX96CkPvc/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1eZvyb5MsE5VzjhvUvr0j1UWZm-I-6mln/view?usp=drivesdk) |
| 15-remove | [Xem ảnh](https://drive.google.com/file/d/1Xma_69WJtlRNYlCohmLt2BSs6-x8QwC_/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1vIw5X_12rXYnPu0MtKs1DtxWJ1YvCHDb/view?usp=drivesdk) |
| 16-readd | [Xem ảnh](https://drive.google.com/file/d/1UhFJNDd4GPTKd6OVfsCFsNwfOxXVYf8S/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1T9g6gYnXZHJtPr97LTamAaDbsL6AQEsO/view?usp=drivesdk) |
| 17-two | [Xem ảnh](https://drive.google.com/file/d/1464ee0RRM3uV9MhQBv3wEA2bgeSKO_xy/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1T-GAZWh5xFEv5SlM4gG7AydP6aRWBPSQ/view?usp=drivesdk) |
| 18-reset | [Xem ảnh](https://drive.google.com/file/d/1LPaC37K-b_4dGYOO5yl7PYJWUa9vaSKh/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1mywsuzd6hWvS_HR2OPDGE7Ztt9VR_773/view?usp=drivesdk) |
| 19-overlap | [Xem ảnh](https://drive.google.com/file/d/1O0-VjiWpxFaJa_aOR1666Hv_H5kKQkaK/view?usp=drivesdk) | [Xem ảnh](https://drive.google.com/file/d/1wf_GwOq93OWbIvzIEl3gNlzf8ztW9256/view?usp=drivesdk) |
