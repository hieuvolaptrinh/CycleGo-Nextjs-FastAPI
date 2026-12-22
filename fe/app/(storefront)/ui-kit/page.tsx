"use client";

import { useState } from "react";
import { Bike, SearchX } from "lucide-react";

import {
  EmptyState,
  Price,
  ProductCard,
  QuantityStepper,
  StoreBadge,
  StoreButton,
  StoreField,
  StoreSkeleton,
  VariantPicker,
  type StoreProductCardModel,
  type VariantChoice,
} from "@/components/storefront";

/**
 * Demo /ui-kit — trang kiểm chứng bộ component HN02 (#137), chỉ dùng cho dev:
 * chụp screenshot 390/1366px đối chiếu Figma + bằng chứng AC-1 (dựng khối màn
 * hoàn chỉnh chỉ bằng component + token). Không đưa vào điều hướng.
 */

const demoProducts: (StoreProductCardModel & {
  rating?: { score: number; count: number };
  salePriceMinor?: number;
  discountPercent?: number;
})[] = [
  {
    id: 1,
    name: "Aero 7 Carbon Road",
    slug: "aero-7-carbon-road",
    product_type: "bicycle",
    category: { id: 1, name: "Đường trường", slug: "duong-truong" },
    brand: { id: 1, name: "CycleGo", slug: "cyclego" },
    image_url: null,
    min_price_minor: 48990000,
    max_price_minor: 48990000,
    in_stock: true,
    matching_in_stock: true,
    matched_variant_id: 11,
    rating: { score: 4.9, count: 86 },
    salePriceMinor: 42990000,
    discountPercent: 12,
  },
  {
    id: 2,
    name: "Summit Pro 29er",
    slug: "summit-pro-29er",
    product_type: "bicycle",
    category: { id: 2, name: "Địa hình", slug: "dia-hinh" },
    brand: { id: 1, name: "CycleGo", slug: "cyclego" },
    image_url: null,
    min_price_minor: 37990000,
    max_price_minor: 37990000,
    in_stock: true,
    matching_in_stock: true,
    matched_variant_id: 21,
    rating: { score: 4.8, count: 64 },
  },
  {
    id: 3,
    name: "Allroad Gravel Tire 700c",
    slug: "allroad-gravel-tire",
    product_type: "accessory",
    category: { id: 3, name: "Lốp xe", slug: "lop-xe" },
    brand: null,
    image_url: null,
    min_price_minor: 760000,
    max_price_minor: 790000,
    in_stock: false,
    matching_in_stock: false,
    matched_variant_id: 31,
  },
];

const frameChoices: VariantChoice[] = [
  { id: "48", label: "48", group: "Cỡ khung" },
  { id: "51", label: "51", group: "Cỡ khung" },
  { id: "54", label: "54", group: "Cỡ khung" },
  { id: "56", label: "56", group: "Cỡ khung" },
  { id: "58", label: "58", group: "Cỡ khung" },
  { id: "61", label: "61", group: "Cỡ khung", available: false },
];

export default function UiKitPage() {
  const [frame, setFrame] = useState("54");
  const [qty, setQty] = useState(1);
  const maxStock = 3;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-10 md:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-fg">UI kit — HN02 (#137)</h1>
        <p className="text-body text-fg-muted">
          Toàn khối dưới đây dựng chỉ bằng component + token (AC-1). Đối chiếu Figma
          Velohaus: danh mục (frame 07), chi tiết xe (frame 10).
        </p>
      </header>

      {/* ── Mẫu danh mục ─────────────────────────────────────────── */}
      <section id="danh-muc" className="flex flex-col gap-4">
        <h2 className="text-h2 text-fg">Mẫu danh mục — ProductCard</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-3">
          {demoProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              href={product.id === 1 ? "#chi-tiet" : null}
              rating={product.rating}
              salePriceMinor={product.salePriceMinor}
              discountPercent={product.discountPercent}
            />
          ))}
        </div>
      </section>

      {/* ── Mẫu chi tiết xe ──────────────────────────────────────── */}
      <section id="chi-tiet" className="scroll-mt-32 flex flex-col gap-4">
        <h2 className="text-h2 text-fg">Mẫu chi tiết xe — chọn biến thể + mua</h2>
        <div className="grid grid-cols-1 gap-6 rounded-lg border border-border bg-bg p-4 md:grid-cols-2 md:p-6">
          <div className="grid aspect-[4/3] place-items-center rounded-lg bg-neutral-100 text-fg-muted">
            <Bike aria-hidden="true" className="size-16" />
          </div>
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-caption uppercase tracking-wide text-fg-muted">
                Đường trường · CycleGo
              </p>
              <h3 className="text-h3 text-fg">Aero 7 Carbon Road</h3>
              <div className="mt-1 flex items-center gap-2">
                <StoreBadge status="in-stock">Còn hàng</StoreBadge>
                <StoreBadge status="low-stock">Còn {maxStock} chiếc</StoreBadge>
                <StoreBadge status="out-of-stock">Hết hàng</StoreBadge>
              </div>
            </div>
            <Price
              amount={42990000}
              originalAmount={48990000}
              savingsAmount={6000000}
              discountPercent={12}
            />
            <VariantPicker choices={frameChoices} selectedId={frame} onSelect={setFrame} />
            <div className="flex flex-wrap items-end gap-4">
              <QuantityStepper value={qty} onChange={setQty} max={maxStock} />
              <StoreButton size="lg">Thêm vào giỏ</StoreButton>
              <StoreButton variant="secondary" ariaDisabled title="Chọn size khác">
                Hết hàng
              </StoreButton>
            </div>
          </div>
        </div>
      </section>

      {/* ── Nút: biến thể + trạng thái ───────────────────────────── */}
      <section id="nut" className="flex flex-col gap-4">
        <h2 className="text-h2 text-fg">Nút — 4 biến thể × 3 cỡ + trạng thái</h2>
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-bg p-4 md:p-6">
          {(["md", "sm", "lg"] as const).map((size) => (
            <div key={size} className="flex flex-wrap items-center gap-3">
              <StoreButton variant="primary" size={size}>Thêm vào giỏ</StoreButton>
              <StoreButton variant="secondary" size={size}>Tiếp tục mua</StoreButton>
              <StoreButton variant="ghost" size={size}>Xóa bộ lọc</StoreButton>
              <StoreButton variant="danger" size={size}>Hủy đơn</StoreButton>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
            <StoreButton>Thêm vào giỏ</StoreButton>
            <StoreButton loading>Đang thêm…</StoreButton>
            <StoreButton disabled>Vô hiệu</StoreButton>
            <Price amount={42990000} originalAmount={48990000} discountPercent={12} />
            <StoreButton variant="secondary" ariaDisabled title="Chọn size khác">
              Hết hàng
            </StoreButton>
            <StoreButton variant="secondary">Đã thêm — Xem giỏ</StoreButton>
          </div>
        </div>
      </section>

      {/* ── Form field ───────────────────────────────────────────── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-h2 text-fg">Ô nhập liệu — StoreField</h2>
        <div className="grid max-w-xl grid-cols-1 gap-4 rounded-lg border border-border bg-bg p-4 md:grid-cols-2 md:p-6">
          <StoreField label="Tìm sản phẩm" htmlFor="demo-q" hint="VD: gravel, lốp 700c" />
          <StoreField
            label="Số điện thoại"
            htmlFor="demo-phone"
            required
            error="Số điện thoại không hợp lệ"
            errorId="demo-phone-error"
          />
        </div>
      </section>

      {/* ── Trạng thái: skeleton, empty, giá ─────────────────────── */}
      <section className="flex flex-col gap-4">
        <h2 className="text-h2 text-fg">Trạng thái đang tải / rỗng</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-bg p-4">
            <StoreSkeleton className="aspect-[3/2] w-full rounded-lg" />
            <StoreSkeleton className="h-4 w-3/4" />
            <StoreSkeleton className="h-4 w-1/3" />
          </div>
          <EmptyState
            icon={<SearchX aria-hidden="true" className="size-8" />}
            title="Không tìm thấy xe nào"
            description="Thử bỏ bớt bộ lọc hoặc tìm bằng từ khóa khác."
            actionLabel="Xóa bộ lọc"
            actionHref="/products"
          />
        </div>
        <div className="flex flex-wrap items-center gap-6 rounded-lg border border-border bg-bg p-4 md:p-6">
          <Price amount={4500000} size="md" />
          <Price amount={42990000} originalAmount={48990000} discountPercent={12} size="md" />
          <Price minAmount={4500000} size="sm" />
          <Price amount={4299} originalAmount={4899} currency="USD" size="md" />
        </div>
      </section>
    </div>
  );
}
