# Bàn giao HN01–HN04 · Cao Thị Hân

## HN04 · Kiểm thử lại ngày 27/12/2026 trên main 5bc3b42

Bản production [5bc3b42](https://github.com/hieuvolaptrinh/CycleGo-Nextjs-FastAPI/tree/5bc3b429fd59a5ca87d0085d823e3768a306b4f3) chạy cùng FastAPI và PostgreSQL riêng trên máy. Edge 159.0.4402.78, cảm ứng giả lập 390 × 844 và desktop 1366 × 900. Kết quả dưới đây áp dụng cho cả hai lượt, chưa xác nhận trên môi trường nhóm.

| Mã | Thao tác và kết quả | Đánh giá |
|---|---|---|
| HN-QA-01 | Bấm Mũ Trail từ trang chủ. Đường dẫn /products/demo-trail-helmet?variant_id=3 mở đúng DEMO-HELMET. Mở thêm /products/demo-invalid-reg15, giao diện báo Không tìm thấy sản phẩm. | Đạt |
| HN-QA-02 | Mở danh mục với bốn sản phẩm thử. CSS thực tế có một cột 358 px ở 390 px và bốn cột 223,5 px ở 1366 px. | Đạt |

Ảnh home, detail, 404 và grid ghi lại bốn bước trên.

[Thư mục đợt kiểm thử](https://drive.google.com/drive/folders/1pPaE0OoveIpN-qhk9M4RS5ec34GMq3if) · [Ảnh HN04 (ZIP)](https://drive.google.com/file/d/1ivbVwIpBwBPK7V_hfVXmntbUQq-qh9RB/view) · [Video danh mục mobile](https://drive.google.com/file/d/1Y9weP-JgOgGM6_LQ93wtir4eOrKpnjRU/view) · [Video danh mục desktop](https://drive.google.com/file/d/1iR9x2Lvi974e9by6D7zSwkg1ZZuzplNo/view)

---

Bốn dòng trên tab của Hân đang ở trạng thái **Hoàn tất**. Khi rà soát, cột hồ sơ hiển thị **Thiếu hồ sơ**. Các mục dưới đây là minh chứng để nhóm duyệt. [Tab phân công](https://docs.google.com/spreadsheets/d/10JQLNPoqo7M8GFLemMO2iW3Emdh7SjEia1h3Z7O6CgY/edit?gid=1578011523#gid=1578011523) · [File Figma Hân cung cấp](https://www.figma.com/design/Ciq91eTuCyaTRGcrWZGBGS/CycleGo?node-id=0-1)

## HN01

[Minh chứng HN01 trên Google Drive](https://drive.google.com/drive/folders/1mAZN_DK2CSksy4F-95bB0_rm23hGTW4B)

Ở mẫu nút mua, màu cam chính là `#F97316`, hover là `#EA580C`. Theo bảng chữ, tiêu đề trang dùng 32/40 px, nội dung dùng 16/26 px, nhãn ô nhập dùng 14/22 px. Trong hàng mẫu cuối, nút đang gửi có chỉ báo tiến trình, nút vô hiệu mờ đi. Giá khuyến mãi nổi bật cạnh giá gốc gạch ngang và phần trăm giảm. Xem toàn bộ mã màu, font, cỡ chữ và quy tắc giá trong [design system](../../design-system.md). [Mẫu 390 px](https://drive.google.com/file/d/1sCpmK_039ICduVOQgEgy_B5ZWDLZL3wZ/view?usp=drivesdk) · [Mẫu 1366 px](https://drive.google.com/file/d/1rMrRsrxf2B7c3EWBSqz9qpMjBXKSDGP-/view?usp=drivesdk)

## HN02

[Minh chứng HN02 trên Google Drive](https://drive.google.com/drive/folders/1jX5akpQ_K1GvPcyl5SxsnVvqIKy-2nv5)

Mở `/ui-kit#danh-muc`, chọn **Aero 7 Carbon Road** để tới khung chi tiết. Bài thử đã bấm liên kết và xác nhận URL kết thúc bằng `#chi-tiet` ở cả hai kích thước. Lưới thẻ dùng khoảng cách 16 px trên mobile và 24 px trên desktop. Khung chi tiết xếp một cột ở 390 px và hai cột ở 1366 px. [Chi tiết 390 px](https://drive.google.com/file/d/1rTFg8K9xmnCooZLo-b206oGMge0nKp2D/view?usp=drivesdk) · [Chi tiết 1366 px](https://drive.google.com/file/d/1tV5K_oU4QneOKzRkRnFZaHV6-WRLq5Fv/view?usp=drivesdk)

Link Figma ở đầu trang trỏ tới node `0-1`. Luồng prototype đã được kiểm tra trên UI kit. Việc xác nhận tương tác trực tiếp trong Figma và deep link đến từng frame còn chờ người có quyền mở file thiết kế.

## HN03

[Minh chứng HN03 trên Google Drive](https://drive.google.com/drive/folders/1yZrDgK4gPBkcgsHHnnsJP-o8YeYqjsgR)

Từ trang chủ, bấm **Mũ Trail**, đối chiếu mã **DEMO-HELMET** trên trang chi tiết, tải lại, quay về trang chủ rồi mở một slug sai để kiểm tra trang báo lỗi. Hai lần chạy đều thấy các liên kết Xe đạp, Phụ kiện, Tài khoản và Giỏ hàng trên header. [Video 390 px](https://drive.google.com/file/d/1PP68LBdiuxKIyFcivdIqLdZF1LecTQco/view?usp=drivesdk) · [Video 1366 px](https://drive.google.com/file/d/1EZSZ17cUBoeC4FOx6NmEye2kzdtoyfJH/view?usp=drivesdk)

## HN04

[Minh chứng HN04 trên Google Drive](https://drive.google.com/drive/folders/1KpbIGfa1n3h86zj_0bTrpDXAhaNQQCQI)

Hân bàn giao mẫu và kết quả kiểm thử danh mục cho HH03. Bản xuất tiếng Việt của frame 07 được lấy từ thư mục Figma tại commit `afe2595` rồi thu nhỏ. Frame thể hiện sidebar bên trái và bốn thẻ trên một hàng ở desktop. Các ảnh bên dưới ghi giao diện chạy với phạm vi bộ lọc theo Sheet và giá VNĐ từ FastAPI. [Frame 07 — Danh sách xe đạp](https://drive.google.com/file/d/1AlOjgi43vOxPAbxtWj8s6hITszzl-dJN/view?usp=drivesdk)

| Tình huống | Kết quả quan sát | 390 px | 1366 px |
| --- | --- | --- | --- |
| Từ trang chủ chọn Xe đạp, tìm “Trail”, giá 4.400.000–4.700.000 ₫ | 13 mẫu khớp, trang đầu hiện 12 mẫu. Lưới một cột trên mobile, bốn cột trên desktop, không tràn ngang. | [Bộ lọc](https://drive.google.com/file/d/1n4pPBXQXlOVwlqBfX88hwJ0t1tp3dzzu/view?usp=drivesdk) | [Bộ lọc](https://drive.google.com/file/d/1rhxxCCnKmTVcmXw_NRsWTjJDneY9o6QO/view?usp=drivesdk) |
| Bấm Trang sau, rồi dùng Back của trình duyệt | Trang 2 còn một mẫu khác trang 1. Back trả về 12 thẻ và giữ từ khóa. | [Phân trang](https://drive.google.com/file/d/1MykUQ5kExgAx30rwDsKBONY_TjfjuJS_/view?usp=drivesdk) | [Phân trang](https://drive.google.com/file/d/17FwV8QB1hF3mWX23wNOG8sycQSAu58mH/view?usp=drivesdk) |
| Tìm tên không tồn tại, rồi bấm Xóa bộ lọc | Hiện thông báo rỗng. Xóa lọc khôi phục đủ 14 sản phẩm trong database kiểm thử và xóa giá đã nhập. | [Trạng thái rỗng](https://drive.google.com/file/d/1OgVfTvDcoQH25tHfJPg-RTuDKABoDNLz/view?usp=drivesdk) | [Trạng thái rỗng](https://drive.google.com/file/d/1973kYO88wkt_SGXgfeXGoi8j2x1hibcW/view?usp=drivesdk) |

**Mã lỗi trong biên bản để HH03 đối chiếu**

| Mã | Hiện tượng | Sửa và kiểm lại |
| --- | --- | --- |
| HN-QA-01 | Thẻ trên trang chủ lấy slug demo, còn route chi tiết chỉ tra danh sách tĩnh. Sản phẩm do API cấp có thể dẫn tới trang báo lỗi. | Dùng thẻ từ API trên trang chủ và đọc chi tiết theo slug cùng variant_id. Video HN03 ghi lại thao tác với seed Mũ Trail và đường dẫn sai ở cả hai kích thước. |
| HN-QA-02 | Lưới danh mục ở 1366 px dùng ba cột trong khi frame 07 và design system quy định bốn cột. | Sửa breakpoint desktop. Kiểm lại số cột bằng CSS thực tế trong trình duyệt ở 390 và 1366 px. |

Bài thử chạy bằng Edge, bản production build của Next.js, FastAPI và PostgreSQL riêng. Dữ liệu gồm hai sản phẩm seed của dự án và 12 xe bổ sung để phân trang. Có thể dùng đường dẫn tới mục HN04 của biên bản này tại cột P sau khi commit được chia sẻ với nhóm.
