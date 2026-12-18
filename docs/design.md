# UI/UX Design — CycleGo Storefront (handoff HN02)

## Nguồn thiết kế (Figma)

- **Project:** CycleGo Storefront
- **Link thiết kế:** https://www.figma.com/design/Ciq91eTuCyaTRGcrWZGBGS/CycleGo?node-id=0-1
- **Link proto (demo tương tác):** https://www.figma.com/proto/Ciq91eTuCyaTRGcrWZGBGS/CycleGo?page-id=0%3A1&node-id=47-663&scaling=min-zoom&content-scaling=fixed&starting-point-node-id=47%3A2
- **Bản ngôn ngữ:** có đủ bản tiếng Việt (frame `VI _ …`) và tiếng Anh (`01–17`).

## Chuẩn UI chốt (17/12/2026)

- **Bố cục + bảng màu**: giữ nguyên template **Velohaus** — navy (#1E3A5F / #132B4F) cho chữ
  thương hiệu, cam (#F97316) cho hành động (nút, chip đang chọn, badge giảm giá).
- **Tiền tệ**: bản tiếng Việt hiển thị **VNĐ** (`vi-VN`); bản tiếng Anh hiển thị **USD** (`en-US`,
  chỉ khi có tỷ giá cấu hình — client không tự quy đổi). Số tiền từ API ở đơn vị nhỏ nhất.
- **Đánh giá sao**: giữ nguyên ở mức UI như thiết kế (sao + điểm + số lượt). Lưu ý: BE chưa có
  trường rating — component chỉ hiển thị khi có dữ liệu.
- Toàn bộ token được cập nhật trong `docs/design-system.md` **v3** (mục 1) và đã áp vào
  `fe/app/globals.css` (`@theme`) + `fe/components/storefront/`.

## Phạm vi bàn giao HN02 (ticket #137 — WEB-2b)

- Component dùng chung dùng được desktop (1366px) và mobile (390px):
  `StoreButton`, `Price`, `StoreBadge`/`StockBadge`, `StoreSkeleton`, `EmptyState`,
  `StoreField`/`storeInputClasses`, `QuantityStepper`, `VariantPicker`, `ProductCard`
  — tại `fe/components/storefront/` (barrel: `index.ts`).
- Mẫu danh mục: `ProductCard` khớp contract BE `GET /api/v1/products` (khoảng giá SKU,
  `matched_variant_id` → `?variant_id=`).
- Mẫu chi tiết xe: tổ hợp `VariantPicker` (chip "Cỡ khung", chọn = nền cam) + `Price`
  (giá sale + "Tiết kiệm X") + `QuantityStepper` + 8 trạng thái nút mua (mục 6 design-system).

## Việc tiếp theo của nhóm

1. Các màn đã ship màu emerald (`bg-emerald-*`, `--color-trail*` trong `checkout.module.css`)
   chuyển dần sang token v3 theo ticket của từng màn — không trộn hai bảng màu trong một màn.
2. Screenshots 390px + 1366px cho mỗi màn mới (HN08, HN10).
3. Thắc mắc token/màu: tham chiếu `docs/design-system.md` v3 trước, Figma sau.
