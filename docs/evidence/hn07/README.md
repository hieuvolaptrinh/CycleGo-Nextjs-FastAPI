# HN07 · Cao Thị Hân · Kiểm thử sale và combo

**Chưa đủ điều kiện nghiệm thu.** Ngày 24/12/2026, [main 6cea8bd](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/tree/6cea8bdd60f05b482a1101f9075c05b2e69e1417) có [dữ liệu mẫu #10](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/pull/10), [API sale #12](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/pull/12) và [admin #43](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/pull/43). DH02 kiểm được cửa sổ sale. Tab combo ghi đang chờ API DH03. Chưa xác định được bản DH03 riêng đã bàn giao.

Mở [index.html](index.html) trong trình duyệt từ thư mục đã tải về để xem từng cặp ảnh, video và mẫu giao diện gạch giá, gợi ý mua kèm. Mẫu ở cuối trang chỉ minh hoạ [quy tắc tính giá](../../promotion-rules.md).

| Môi trường Edge | Sale qua mốc hết hạn | Combo đủ, thiếu, thay đổi giỏ |
|---|---|---|
| Desktop 1366 × 900 | [Video sale](desktop/sale.webm) | [Video giỏ](desktop/combo.webm) |
| Mobile mô phỏng cảm ứng 390 × 844 | [Video sale](mobile/sale.webm) | [Video giỏ](mobile/combo.webm) |

## Phạm vi và cách chạy lại

- [API nhóm](team-api.json) trả 200 với 0 sản phẩm và 0 sale công khai. Admin không đăng nhập trả 401 đúng yêu cầu xác thực. Chỉ đọc, không tạo dữ liệu nhóm.
- Ảnh và video dùng Next.js bản build local ở cổng 3336, FastAPI 8897, PostgreSQL riêng hn07_test, tài khoản thử. Xem [cấu hình mẫu](seed.txt) và [nhật ký HTTP local theo UTC](local-api.json). Giao diện dùng giờ Việt Nam. Nhật ký ghi các lệnh kiểm thử và lần đọc lại giỏ, không phải toàn bộ lưu lượng trình duyệt.
- Chạy seed_shop, mở /admin/promotions với đủ ba loại ưu đãi để tái hiện lỗi. Tạm tách combo và VIP khỏi DB thử để đọc được admin sale. Dùng PATCH /admin/promotions/1 cho sale 10% đã bắt đầu và còn 16 giây. Đọc /promotions, mở danh mục và /products/demo-trail-x1?variant_id=1 rồi 2, quay về 1, chờ hết hạn thật, tải lại và kiểm tra admin.
- Khôi phục combo và VIP trước khi thử giỏ. Dùng khách thường, thêm SKU qua POST /cart/items vì trang chi tiết thiếu nút mua. Xoá và tăng giảm bằng nút trên /cart, kiểm tra GET /cart và tải lại. Bật lại sale khi đủ hai món. Không tạo đơn. Không suy ra giá thanh toán từ subtotal_minor.

## Kết quả

Ảnh cùng số trong [desktop](desktop/) và [mobile](mobile/). TC01, 04, 05 chạy ở API chung. Các ca giao diện chạy cả hai kích thước. Số tiền tính bằng đồng.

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

- **HN-QA-06 · API admin** — Với combo fixed trong seed, GET /admin/promotions?page=1&page_size=100 bằng tài khoản admin trả 500 ở cả hai lượt. Log máy chủ báo PromotionAdminInfo.discount_type chỉ nhận percent. Xem [schema](../../../be/app/schema/promotion_schema.py), [ảnh desktop](desktop/01-admin-seed.png), [ảnh mobile](mobile/01-admin-seed.png). Cần kiểm thử lại danh sách với cả sale, combo và VIP.
- **HN-QA-07 · Giá cửa hàng** — Khi [admin đang chạy](desktop/03-admin-active.png), [chi tiết](desktop/05-active.png) thiếu giá giảm và giá gốc gạch ngang. Đối chiếu thêm [admin hết hạn](mobile/09-admin-expired.png) và [chi tiết tải lại](mobile/08-expired.png). Kiểm tra lại danh mục, SKU và thời điểm hết hạn sau khi nối API.
- **DH03 còn thiếu** — [Tab admin](mobile/02-admin-combo.png) chưa cấu hình được combo. [Trang khuyến mãi](desktop/10-deals.png) dùng ví dụ khác bộ xe và mũ. So sánh [đủ bộ](mobile/14-both.png) với [thiếu mũ](mobile/15-remove.png). Chạy lại TC08–14 trên bản tích hợp có thông tin giảm và tổng sau ưu đãi, sau đó đối chiếu trên môi trường nhóm có dữ liệu.
