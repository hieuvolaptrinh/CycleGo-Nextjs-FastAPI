# CycleGo — Design system

| Mục | Giá trị |
| --- | --- |
| Áp dụng cho | `fe/` (Next.js 16.5.1 + Tailwind CSS 4.3.3) |
| Trạng thái | v2 — dùng cho cửa hàng, quản trị và khung chat |
| Cập nhật | 15/12/2026 |
| Bản thiết kế | Figma: https://www.figma.com/design/Ciq91eTuCyaTRGcrWZGBGS/CycleGo (`HN01`, `HN02`) |
| Liên quan | [`PRD.md`](PRD.md), [`coding-standards.md`](coding-standards.md) |

Nguyên tắc: **ảnh sản phẩm là nhân vật chính, giao diện im lặng**. Ưu tiên độ tương phản và khoảng
thở hơn hiệu ứng. Không gradient trang trí, không bóng đổ nặng, không quá một màu nhấn trên mỗi màn.

**Phạm vi áp dụng:** cửa hàng (`HN03`–`HN09`), trang quản trị (`VH01`–`VH05`), khung chat tư vấn
(`HI06`). Ba bề mặt dùng **cùng** token ở mục 1; admin chỉ khác mật độ và cách bố cục.

**Đầu ra `HN01` phải chốt được từ tài liệu này:** (a) bảng màu kèm mã màu, (b) cỡ chữ, (c) trạng thái
nút mua, (d) quy tắc hiển thị giá gốc và giá giảm. Bốn mục đó nằm ở 1.1, 1.3, 2.1 và mục 5.

---

## 1. Token

### 1.1 Màu

Bảng dưới là nguồn sự thật. Token khai báo một lần trong `fe/app/globals.css` bằng `@theme` của
Tailwind 4; component chỉ dùng tên token (`bg-brand-600`, `text-danger-600`), không viết mã hex.

**Thương hiệu (emerald — “đường mòn”, bền, ngoài trời)**

| Token | Hex | Dùng cho |
| --- | --- | --- |
| `--color-brand-50` | `#ECFDF5` | nền nhấn rất nhẹ, badge |
| `--color-brand-100` | `#D1FAE5` | nền hover của mục đang chọn |
| `--color-brand-200` | `#A7F3D0` | viền nhấn nhẹ |
| `--color-brand-400` | `#34D399` | icon minh hoạ, viền focus phụ |
| `--color-brand-600` | `#059669` | **màu hành động chính** (nút, link) |
| `--color-brand-700` | `#047857` | hover/pressed của nút chính, chữ trên nền sáng cần tương phản AA |
| `--color-brand-900` | `#064E3B` | tiêu đề lớn, nền tối |

**Trung tính (zinc — lạnh, trung tính, hợp ảnh sản phẩm)**

| Token | Hex | Dùng cho |
| --- | --- | --- |
| `--color-neutral-0` | `#FFFFFF` | nền chính |
| `--color-neutral-50` | `#FAFAFA` | nền phụ, dải xen kẽ |
| `--color-neutral-100` | `#F4F4F5` | nền ô nhập, skeleton |
| `--color-neutral-200` | `#E4E4E7` | đường viền mặc định |
| `--color-neutral-400` | `#A1A1AA` | chữ mờ, icon không hoạt động |
| `--color-neutral-600` | `#52525B` | chữ phụ (mô tả, nhãn) |
| `--color-neutral-900` | `#18181B` | chữ chính |

**Ngữ nghĩa**

| Token | Hex | Dùng cho |
| --- | --- | --- |
| `--color-success-600` | `#047857` | “Còn hàng”, đã thanh toán |
| `--color-warning-600` | `#B45309` | sắp hết hàng, chờ thanh toán |
| `--color-danger-600` | `#B91C1C` | lỗi, hết hàng, hủy đơn |
| `--color-info-600` | `#1D4ED8` | thông báo trung tính |
| `--color-accent-600` | `#EA580C` | **chỉ** cho giảm giá (badge “-10%”, giá sale) |

Quy ước: `accent` không dùng cho nút hành động — nếu không, người dùng sẽ nhầm giá sale với nút mua.

### 1.2 Nền và chữ (semantic layer)

| Token | Sáng | Tối (`prefers-color-scheme: dark`) |
| --- | --- | --- |
| `--color-bg` | `#FFFFFF` | `#09090B` |
| `--color-bg-subtle` | `#FAFAFA` | `#18181B` |
| `--color-border` | `#E4E4E7` | `#27272A` |
| `--color-fg` | `#18181B` | `#FAFAFA` |
| `--color-fg-muted` | `#52525B` | `#A1A1AA` |

Component dùng lớp semantic (`bg-bg`, `text-fg-muted`, `border-border`), **không** dùng trực tiếp
`neutral-*` cho nền/chữ, để dark mode chỉ cần sửa một chỗ.

### 1.3 Chữ

Font lấy từ `fe/app/layout.tsx`: `Geist` (biến `--font-geist-sans`) và `Geist Mono`
(`--font-geist-mono`). Không thêm font thứ ba.

| Token | Size / line-height | Weight | Dùng cho |
| --- | --- | --- | --- |
| `text-display` | 40 / 48 (mobile 32 / 40) | 600, tracking `-0.02em` | Hero trang chủ |
| `text-h1` | 32 / 40 | 600, `-0.01em` | Tiêu đề trang |
| `text-h2` | 24 / 32 | 600 | Tiêu đề khối |
| `text-h3` | 20 / 28 | 600 | Tên sản phẩm trong chi tiết |
| `text-body` | 16 / 26 | 400 | Nội dung |
| `text-body-sm` | 14 / 22 | 400 | Mô tả phụ, nhãn form |
| `text-caption` | 12 / 18 | 500 | Badge, ghi chú, trạng thái |
| `text-price` | 20 / 28 | 600, `tabular-nums` | Giá bán |
| `text-price-sm` | 16 / 24 | 600, `tabular-nums` | Giá trên thẻ sản phẩm |

- Chữ tiếng Việt: luôn kiểm tra dấu ở size nhỏ nhất (12 px) — không giảm dưới 12 px.
- Số tiền dùng `tabular-nums` + `Intl.NumberFormat("vi-VN")` để cột giá không nhảy.

### 1.4 Khoảng cách, bo góc, đổ bóng, viền

| Nhóm | Token | Giá trị | Ghi chú |
| --- | --- | --- | --- |
| Khoảng cách | `space-1…space-16` | 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 px | Bội số 4; nhịp dọc giữa các khối là 24/32/48 |
| Bo góc | `radius-sm` | 6 px | badge, input |
| | `radius-md` | 10 px | nút, thẻ |
| | `radius-lg` | 16 px | khối lớn, ảnh sản phẩm |
| | `radius-full` | 9999 px | avatar, chip |
| Viền | `border` | 1 px `--color-border` | mặc định |
| | `border-strong` | 2 px `--color-brand-600` | focus |
| Bóng | `shadow-sm` | `0 1px 2px rgb(0 0 0 / .06)` | thẻ ở trạng thái nghỉ |
| | `shadow-md` | `0 8px 24px rgb(0 0 0 / .08)` | menu, popover, thẻ hover |

Không dùng bóng nhiều lớp, không `shadow-xl` cho thẻ sản phẩm.

### 1.5 Lưới và breakpoint

| Breakpoint | Rộng | Lưới sản phẩm | Container |
| --- | --- | --- | --- |
| `sm` | 390 px | 1 cột | padding ngang 16 px |
| `md` | 768 px | 2 cột | padding 24 px |
| `lg` | 1024 px | 3 cột | tối đa 1024 px |
| `xl` | 1280 px | 4 cột | tối đa 1280 px |
| — | **1366 px** | 4 cột | Chiều rộng **bắt buộc kiểm thử** theo `HN08` (laptop phổ thông) |

Khoảng cách giữa thẻ: 16 px (mobile) → 24 px (≥ md). Không có phần tử rộng quá container gây cuộn ngang.
Hai chiều rộng nghiệm thu: **390 px** và **1366 px** — chụp ảnh cả hai cho mỗi màn (`HN08`, `HN10`).

### 1.6 Đoạn `@theme` để dán vào `globals.css`

```css
@import "tailwindcss";

@theme {
  --color-brand-50: #ecfdf5;
  --color-brand-100: #d1fae5;
  --color-brand-200: #a7f3d0;
  --color-brand-400: #34d399;
  --color-brand-600: #059669;
  --color-brand-700: #047857;
  --color-brand-900: #064e3b;

  --color-neutral-0: #ffffff;
  --color-neutral-50: #fafafa;
  --color-neutral-100: #f4f4f5;
  --color-neutral-200: #e4e4e7;
  --color-neutral-400: #a1a1aa;
  --color-neutral-600: #52525b;
  --color-neutral-900: #18181b;

  --color-success-600: #047857;
  --color-warning-600: #b45309;
  --color-danger-600: #b91c1c;
  --color-info-600: #1d4ed8;
  --color-accent-600: #ea580c;

  --color-bg: var(--color-neutral-0);
  --color-bg-subtle: var(--color-neutral-50);
  --color-border: var(--color-neutral-200);
  --color-fg: var(--color-neutral-900);
  --color-fg-muted: var(--color-neutral-600);

  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;

  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}

@media (prefers-color-scheme: dark) {
  :root {
    --color-bg: #09090b;
    --color-bg-subtle: #18181b;
    --color-border: #27272a;
    --color-fg: #fafafa;
    --color-fg-muted: #a1a1aa;
  }
}
```

## 2. Thành phần

Mỗi thành phần liệt kê: biến thể, kích thước, trạng thái, quy tắc dùng. Tất cả dựa trên token ở mục 1.

### 2.1 Button

| Biến thể | Nền | Chữ | Dùng khi |
| --- | --- | --- | --- |
| `primary` | `brand-600`, hover `brand-700` | trắng | “Thêm vào giỏ”, “Đặt hàng”, “Thanh toán” |
| `secondary` | trong suốt, viền `border` | `fg` | “Tiếp tục mua”, hành động phụ |
| `ghost` | trong suốt | `fg-muted` → `fg` khi hover | hành động trong danh sách |
| `danger` | trong suốt, viền `danger-600`, chữ `danger-600` | — | “Hủy đơn” |

- Cao 44 px (`md`), 36 px (`sm`), 52 px (`lg` — chỉ cho CTA Checkout trên mobile).
- Trạng thái: nghỉ / hover / focus (`outline 2px brand-600`, offset 2) / đang xử lý (spinner + chặn
  bấm lần hai) / vô hiệu (`opacity 50%`, `cursor-not-allowed`, **vẫn giữ trong DOM** để có `title` lý do).
- Mỗi màn chỉ một `primary` trong vùng nhìn thấy.

### 2.2 ProductCard

Khung: ảnh 4:3 (`radius-lg`, nền `bg-subtle`), tên 2 dòng tối đa (`text-body-sm`, `line-clamp-2`),
giá, `Badge` tồn kho. Toàn thẻ là một link tới `/products/{slug}?variant_id={matched_variant_id}`.

- Giá: nếu khoảng giá của SKU khớp bộ lọc hẹp hơn giá toàn mẫu, hiển thị `từ 4.500.000 ₫`.
- Có giảm giá: giá gốc gạch ngang `text-neutral-400 text-caption`, giá mới `text-accent-600`.
- Hết hàng: ảnh giảm độ tương phản (`opacity-60`), badge “Hết hàng”, **không** ẩn thẻ.
- Hover (≥ md): `shadow-md` + ảnh `scale-[1.02]` trong 150 ms; không đổi bố cục.

### 2.3 Badge / trạng thái

| Trạng thái | Nhãn | Nền / chữ |
| --- | --- | --- |
| Còn hàng | `Còn hàng` | `brand-50` / `success-600` |
| Sắp hết (≤ 2) | `Còn 2 chiếc` | nền `#FFFBEB` / `warning-600` |
| Hết hàng | `Hết hàng` | `neutral-100` / `fg-muted` |
| Giảm giá | `-10%` | `accent-600` / trắng |
| Chờ thanh toán | `Chờ thanh toán` | nền `#FFFBEB` / `warning-600` |
| Đã thanh toán | `Đã thanh toán` | `brand-50` / `success-600` |
| Đã hủy | `Đã hủy` | `neutral-100` / `fg-muted` |
| Cần đối soát | `Cần đối soát` | nền `#FEF2F2` / `danger-600` |

Badge cao 24 px, `text-caption`, `radius-sm`, padding ngang 8 px. Không dùng badge cho hành động.

### 2.4 VariantPicker (size / màu)

- Nhóm theo thuộc tính: “Khung”, “Màu”. Mỗi lựa chọn là chip 40 px, `radius-md`.
- Chọn: viền `brand-600` 2 px + nền `brand-50`. Không chọn: viền `border`.
- Hết hàng: gạch chéo nền nhẹ, `cursor-not-allowed`, vẫn bấm được để xem giá nhưng nút mua bị vô hiệu.
- Chip vô hiệu dùng `aria-disabled`, không dùng `disabled` (để còn đọc được bằng trình đọc màn hình).

### 2.5 QuantityStepper

`[ − ] [ 2 ] [ + ]` — ô giữa rộng 48 px, `tabular-nums`, đọc được bằng bàn phím.
Cận dưới 1, cận trên `available_quantity`. Khi chạm trần: nút `+` vô hiệu + chú thích
“Chỉ còn N chiếc”. Mỗi lần đổi gọi API và hiển thị trạng thái đang lưu (không tối ưu lạc quan ở v1).

### 2.6 Form field

- Nhãn phía trên, `text-body-sm`, `fg-muted`; bắt buộc có dấu `*` màu `danger-600` và `aria-required`.
- Ô nhập cao 44 px, `radius-sm`, viền `border`; focus `border-strong`.
- Lỗi: viền `danger-600`, chữ lỗi 12 px ngay dưới, `aria-describedby`, `aria-invalid`.
- Placeholder không thay thế nhãn. Không dùng placeholder cho định dạng (dùng text gợi ý dưới ô).

### 2.7 AddressCard

Hiển thị `recipient_name` + `recipient_phone` (đậm), `address_text`, nhãn “Mặc định”.
Toàn thẻ chọn được (radio ẩn), viền `brand-600` khi đang chọn. Liên kết “Sửa” ở góc phải.

### 2.8 CartLine

Bố cục: ảnh 80×80 (`radius-sm`) · tên + size/màu (`text-body-sm`, `fg-muted`) · `QuantityStepper`
· thành tiền (`text-price-sm`, `tabular-nums`) · nút xóa dạng `ghost`.
Trên mobile xếp 2 dòng: ảnh + thông tin, rồi stepper + thành tiền.

### 2.9 Tóm tắt tiền (OrderSummary)

Các dòng: Tạm tính · Giảm giá (chỉ hiện khi > 0, chữ `accent-600`) · Phí giao · **Tổng cộng**
(`text-price`, đường kẻ trên). Không bao giờ hiển thị tổng lệch với `total_minor` của API; nếu lệch,
hiển thị cảnh báo “Giá đã thay đổi, vui lòng tải lại”.

### 2.10 Thông báo và trạng thái

| Thành phần | Quy tắc |
| --- | --- |
| Inline alert | Trong luồng nội dung, có tiêu đề ngắn + câu hành động; không tự biến mất |
| Toast | Chỉ xác nhận thành công ngắn (“Đã thêm vào giỏ”), 4 giây, tối đa một cái |
| Empty state | Tiêu đề + một câu giải thích + nút `secondary` quay lại danh mục |
| Skeleton | Đúng kích thước khối thật, nền `neutral-100`, không hiệu ứng nhấp nháy mạnh |
| Lỗi tải dữ liệu | Nêu việc cần làm + nút “Thử lại”; không chỉ hiện mã lỗi |

Thông điệp lỗi nghiệp vụ phải ánh xạ từ mã lỗi API:

| Mã API | Câu hiển thị |
| --- | --- |
| `insufficient_stock` | “Một số sản phẩm không đủ hàng. Vui lòng giảm số lượng: {SKU}.” |
| `checkout_key_reused` | “Đơn hàng đã thay đổi. Vui lòng thử lại.” |
| `order_not_payable` | “Đơn này không còn ở trạng thái có thể thanh toán.” |
| `stripe_unavailable` | “Cổng thanh toán đang bận. Vui lòng thử lại sau ít phút.” |

## 3. Ảnh và nội dung

- Ảnh sản phẩm: tỉ lệ **4:3**, nền trung tính, chủ thể chiếm ≥ 70% khung; dùng `next/image` với
  kích thước khai báo rõ và `sizes` đúng breakpoint.
- Ảnh thiếu: khung `bg-subtle` + icon xe đạp + `alt` mô tả sản phẩm; không để ảnh vỡ.
- Nội dung tiếng Việt: câu ngắn, thể chủ động, xưng “bạn” với khách; nút dùng động từ
  (“Thêm vào giỏ”, “Thanh toán”), không dùng “OK”/“Submit”.
- Số lượng và tồn kho nói cụ thể (“Còn 2 chiếc”), không nói “sắp hết” khi biết con số.

## 4. Khả năng tiếp cận

- Tương phản tối thiểu 4.5:1 cho chữ thường, 3:1 cho chữ ≥ 24 px và viền thành phần.
  `brand-600` trên trắng chỉ dùng cho chữ ≥ 18 px hoặc đậm; chữ nhỏ dùng `brand-700`.
- Mọi phần tử tương tác: focus thấy rõ (`outline-2` + offset), vùng chạm ≥ 44×44 px.
- Không dùng màu làm dấu hiệu duy nhất (trạng thái luôn kèm chữ).
- Thứ tự tiêu đề đúng cấp (một `h1`/trang); biểu mẫu có `label` liên kết thật.
- Kiểm tra bàn phím: Tab qua toàn bộ luồng mua, Enter/Space kích hoạt, Esc đóng popover.

## 5. Quy tắc hiển thị giá

Đây là phần `HN01` phải chốt cùng `DH01`/`DH02`, và `HN07` phải khớp với cấu hình admin đang áp dụng.
Nguyên tắc: **khách luôn thấy giá gốc, giá phải trả và lý do chênh lệch**.

| Tình huống | Cách hiển thị | Ghi chú |
| --- | --- | --- |
| Giá thường | `4.500.000 ₫`, `text-price`, `tabular-nums` | Không hiện gạch ngang |
| Đang sale theo đợt | Giá gốc gạch ngang `text-caption text-neutral-400` + giá sale `text-accent-600` + badge `-10%` | Ngoài thời gian hiệu lực quay về giá gốc (`DH02`) |
| Combo | Giá từng món như thường; ở giỏ và tóm tắt hiện dòng “Combo xe + mũ: −300.000 ₫” | Thiếu món trong bộ thì **không** hiện dòng combo (`DH03`) |
| VIP | Giá phải trả + nhãn “Giá VIP {hạng}” cạnh giá | Hạng suy ra từ đơn đã hoàn tất (`DH04`) |
| Nhiều ưu đãi cùng hợp lệ | Chỉ một ưu đãi được áp (mức giảm lớn nhất); hiện tên ưu đãi trong tóm tắt | Quy tắc do `DH01` chốt; không cộng dồn |
| Khoảng giá nhiều SKU | `từ 4.500.000 ₫` trên thẻ danh sách | Bằng giá thấp nhất của SKU khớp bộ lọc |

Quy tắc kỹ thuật: mọi số tiền đến từ API ở đơn vị nhỏ nhất; giao diện **không tự tính lại** tổng.
Nếu tổng hiển thị lệch với `total_minor`, hiện cảnh báo “Giá đã thay đổi, vui lòng tải lại”.

## 6. Trạng thái nút mua

Nút chính trên trang chi tiết và trên thẻ sản phẩm. Trạng thái phải phân biệt được bằng **chữ**, không
chỉ bằng màu.

| Điều kiện | Nhãn nút | Kiểu | Hành vi |
| --- | --- | --- | --- |
| Chưa chọn đủ biến thể | `Chọn size và màu` | `secondary` | Cuộn tới `VariantPicker`, không gọi API |
| Đã chọn, còn hàng | `Thêm vào giỏ` | `primary` | Gọi API giỏ, hiện toast, không rời trang |
| Đang gửi | `Đang thêm…` + spinner | `primary`, vô hiệu | Chặn bấm lặp |
| Đã thêm | `Đã thêm — Xem giỏ` | `secondary` trong 3 giây | Bấm để mở giỏ |
| Biến thể hết hàng | `Hết hàng` | `secondary`, `aria-disabled` | Không gọi API, chú thích “Chọn size khác” |
| Vượt tồn còn lại | `Chỉ còn N chiếc` | `secondary` | Không gọi API; gợi ý giảm số lượng |
| Chưa đăng nhập | `Đăng nhập để mua` | `primary` | Chuyển `/sign-in`, quay lại đúng sản phẩm |
| Lỗi mạng | `Thử lại` | `secondary` | Giữ nguyên lựa chọn biến thể |

## 7. Bề mặt quản trị (`VH01`–`VH05`)

- Bố cục: sidebar trái 240 px (menu Sản phẩm, Kho, Đơn hàng, Ưu đãi, Khách), vùng nội dung tối đa
  1200 px, header có tên admin và nút đăng xuất.
- Bảng dữ liệu: hàng cao 44 px, tiêu đề dính trên khi cuộn, cột số căn phải + `tabular-nums`, mỗi
  bảng có ô tìm kiếm, phân trang và trạng thái rỗng (“Chưa có sản phẩm — Tạo sản phẩm đầu tiên”).
- Hành động nguy hiểm (xóa, ẩn bán) dùng `danger`, luôn có hộp xác nhận nêu rõ đối tượng và hậu quả.
- Danh mục còn sản phẩm: nút xóa vô hiệu và hiện lý do ngay tại chỗ (`VH02`).
- Tồn kho: ô nhập số nguyên, chặn số âm ngay ở client và hiển thị lỗi từ API nguyên văn (`VH04`).
- Trạng thái đơn: hiển thị bằng badge theo mục 2.3, chỉ cho chọn bước kế tiếp hợp lệ (`MC08`).

## 8. Khung chat tư vấn (`HI06`, `HI07`)

- Nút bong bóng cố định góc phải dưới (56 px), không che nút “Thêm vào giỏ” trên mobile.
- Bong bóng tin nhắn: khách nền `brand-600` chữ trắng; bot nền `bg-subtle` chữ `fg`, bo `radius-md`.
- Gợi ý sản phẩm trong câu trả lời là **thẻ nhỏ** có ảnh, tên, giá và nút mở trang chi tiết — không
  dán URL trần.
- Trạng thái: đang trả lời (ba chấm), thiếu dữ liệu (“Mình chưa có thông tin về…, bạn cho mình thêm
  chiều cao/ngân sách nhé”), lỗi (nút “Thử lại”).
- Không hiển thị giá/size do mô hình tự sinh: mọi con số lấy từ dữ liệu trả về của API.

## 9. Định nghĩa hoàn thành cho UI

- [ ] Chỉ dùng token ở mục 1; không mã hex rời trong component.
- [ ] Đủ 4 trạng thái: đang tải, rỗng, lỗi, có dữ liệu.
- [ ] Responsive đúng 390 / 768 / 1024 / 1280 px, không cuộn ngang.
- [ ] Tiền và số dùng `tabular-nums` + `Intl.NumberFormat("vi-VN")`.
- [ ] Bàn phím đi hết luồng chính; focus luôn thấy.
- [ ] Ảnh có `alt`; nút chỉ có icon có `aria-label`.
- [ ] Khớp Figma ở các màn đã có thiết kế; lệch thì nêu lý do trong PR.
- [ ] Giá hiển thị đúng quy tắc mục 5, không tự tính lại tổng ở client.
- [ ] Nút mua phủ đủ 8 trạng thái ở mục 6.
- [ ] Chụp ảnh 390 px và 1366 px cho màn mới.
- [ ] `npx tsc --noEmit`, `npm run lint`, `npm run build` xanh.
