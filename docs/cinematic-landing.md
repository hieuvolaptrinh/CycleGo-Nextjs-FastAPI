# CycleGo · Hero ảnh và câu chuyện phụ kiện

Thứ tự trang: hero → Wheel Portal → dòng xe → xe đang bán → zoom bàn đạp và phụ kiện.

## Media

- Hero dùng ba ảnh phong cảnh cùng các lớp khung và bánh xe, chuyển động theo thao tác đổi slide.
- `cinematic/portal-wheel.webp`: bánh xe minh họa được tạo mới, nền trong suốt, 1080×1080, khoảng 318 KB. Xoay và phóng bằng CSS transform; không tải video hay mô hình 3D.
- `fe/public/images/cyclego/cinematic/bike-master.webp`: ảnh minh họa chuẩn dùng xuyên suốt cảnh camera.
- `cinematic/{helmet,glasses,bottle,gloves,pedal,pump}.webp`: sáu ảnh phụ kiện minh họa được tạo mới, tách nền, cùng tông đen–cam.
- Tái sử dụng ảnh xe, cảnh núi và các lớp hero đã có. Ảnh minh họa không được dùng để khẳng định đặc điểm của SKU thật. Showcase đọc tên/giá/tồn/liên kết qua API; khi thiếu ảnh thật, ghi rõ ảnh minh họa dòng xe.

## Hành vi

- Hero dùng ảnh tĩnh khi bật chế độ giảm chuyển động.
- Wheel Portal nằm ngay dưới hero: bánh xe xoay và phóng theo cuộn, ánh sáng cam chuyển sang ảnh showroom. Nút xem xe dẫn đến khu vực sản phẩm đang bán. Giữ cảnh 280svh trên desktop, 240svh trên mobile; giảm chuyển động dùng ảnh tĩnh. Studio 3D đã được gỡ bỏ.
- Showcase hỗ trợ nút trước/sau, phím mũi tên và vuốt. Một sản phẩm được trình bày một lần, không nhân bản để tạo số lượng giả.
- Desktop rộng ít nhất 1024 px và cao ít nhất 700 px: scene giữ khung 340svh, zoom vào bàn đạp rồi mở sáu ảnh phụ kiện; cuối cảnh xếp lưới mua sắm. Có đường dẫn mua sắm/hướng dẫn để đi thẳng khỏi cảnh.
- Mobile: camera cuộn ngắn, phụ kiện xếp hai cột. Giảm chuyển động: không giữ khung, không video, giữ ảnh tĩnh và liên kết.
- GSAP phóng ảnh toàn xe và chuyển sang ảnh bàn đạp tách nền theo vị trí cuộn. Danh sách ảnh phụ kiện vẫn dùng ảnh riêng cho từng món.

Wheel Portal được kiểm tra riêng bằng trình duyệt ở 1440×1000, 390×844 và 320×740: đúng vị trí ngay sau hero, không tràn ngang, showroom hiện cuối cảnh, cuộn ngược trở về cùng trạng thái. Chế độ giảm chuyển động giữ bánh xe tĩnh.
