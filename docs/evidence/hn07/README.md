# HN07 · Cao Thị Hân · Kiểm thử sale và combo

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
