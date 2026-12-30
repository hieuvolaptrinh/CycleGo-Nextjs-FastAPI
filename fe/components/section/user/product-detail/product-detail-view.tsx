"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CircleDot, Cog, Disc3, Layers, Ruler, Tag } from "lucide-react";
import { cn } from "cn";
import { Price } from "@/components/storefront/price";
import { formatMoney } from "@/lib/format";
import { productOffers } from "@/lib/product-offers";
import { getColorSwatchHex } from "@/components/section/user/catalog/types";
import { BuyActions } from "./buy-actions";
import { DetailGallery } from "./detail-gallery";

export type CatalogDetail = {
  id: number;
  name: string;
  slug: string;
  product_type: "bicycle" | "accessory";
  category: { name: string; slug: string };
  brand?: { name: string } | null;
  bicycle_specs?: {
    wheel_size_inches: string | null; frame_material: string | null;
    brake_type: string | null; gear_count: number | null;
  } | null;
  image_urls: string[];
  selected_variant_id: number;
  combo_offers?: {
    promotion_id: number; name: string; discount_minor: number;
    products: { product_id: number; slug: string; name: string; min_price_minor: number | null }[];
  }[] | null;
  variants: {
    id: number; sku: string; color: string | null; size: string | null;
    unit_price_minor: number; final_price_minor?: number | null; discount_minor?: number | null;
    promotion_name?: string | null; available_quantity: number; image_urls: string[];
  }[];
};
type Variant = CatalogDetail["variants"][number];

const sizeOrder = ["XS", "S", "M", "L", "XL", "XXL"];
const bySize = (a: Variant, b: Variant) => {
  const [x, y] = [a, b].map(({ size }) => sizeOrder.indexOf(size?.toUpperCase() ?? ""));
  return x >= 0 && y >= 0 ? x - y : (a.size ?? "").localeCompare(b.size ?? "", "vi", { numeric: true });
};

export function ProductDetailView({ product, children }: { product: CatalogDetail; children?: ReactNode }) {
  const params = useSearchParams();
  const { variants, bicycle_specs: specs } = product;
  // The URL holds the choice, so a shared or refreshed link opens the same variant.
  const variant = variants.find(({ id }) => String(id) === params.get("variant_id"))
    ?? variants.find(({ id }) => id === product.selected_variant_id) ?? variants[0];
  const [picked, setPicked] = useState<{ variantId: number; image: string }>();

  const images = [...new Set([...product.image_urls, ...variants.flatMap(({ image_urls }) => image_urls)])];
  const image = picked?.variantId === variant.id ? picked.image : variant.image_urls[0] ?? images[0];
  const { amount, promotion, combos } = productOffers(variant, product.combo_offers);
  const colors = [...new Set(variants.map(({ color }) => color))];
  const inColor = variants.filter(({ color }) => color === variant.color).sort(bySize);
  const available = variant.available_quantity;
  const alternative = available > 0 ? undefined : variants.find(({ available_quantity }) => available_quantity > 0);

  function choose(next: Variant) {
    window.history.replaceState(null, "", `?variant_id=${next.id}`);
  }
  function chooseColor(color: string | null) {
    const options = variants.filter((item) => item.color === color);
    choose(options.find(({ size, available_quantity }) => size === variant.size && available_quantity > 0)
      ?? options.find(({ available_quantity }) => available_quantity > 0) ?? options[0]);
  }

  const wheel = specs?.wheel_size_inches ? `${Number(specs.wheel_size_inches)} inch` : null;
  const facts = [
    { icon: Layers, label: "Khung", value: specs?.frame_material },
    { icon: CircleDot, label: "Bánh xe", value: wheel },
    { icon: Disc3, label: "Phanh", value: specs?.brake_type },
    { icon: Cog, label: "Truyền động", value: specs?.gear_count ? `${specs.gear_count} tốc độ` : null },
  ].filter(({ value }) => value);
  const type = product.product_type === "bicycle" ? { label: "Xe đạp", value: "bike" } : { label: "Phụ kiện", value: "part" };

  return (
    <main className="bg-neutral-50">
      <div className="mx-auto max-w-6xl px-4 pt-5 pb-16 sm:px-6 lg:px-8">
        <nav aria-label="Đường dẫn" className="mb-4 flex flex-wrap gap-x-2 text-xs text-neutral-600">
          <Link href="/" className="hover:text-brand-700">Trang chủ</Link><span aria-hidden="true">/</span>
          <Link href={`/products?type=${type.value}`} className="hover:text-brand-700">{type.label}</Link><span aria-hidden="true">/</span>
          <Link href={`/products?type=${type.value}&category=${product.category.slug}`} className="hover:text-brand-700">{product.category.name}</Link>
          <span aria-hidden="true">/</span><span aria-current="page" className="text-navy-900">{product.name}</span>
        </nav>

        <div className="grid items-start gap-4 lg:grid-cols-[53fr_47fr]">
          <div className="grid min-w-0 gap-4">
            <DetailGallery name={product.name} brand={product.brand?.name} images={images} current={image}
              onSelect={(next) => setPicked({ variantId: variant.id, image: next })} />
            {facts.length > 0 && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-[12px] bg-white p-4 sm:grid-cols-4">
                {facts.map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex items-start gap-2.5">
                    <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-600" />
                    <div className="min-w-0">
                      <dt className="text-xs text-neutral-600">{label}</dt>
                      <dd className="text-[13px] font-medium text-navy-900">{value}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            )}
          </div>

          <div className="grid min-w-0 gap-4">
            <section aria-label="Thông tin mua hàng" className="rounded-[12px] bg-white p-4 sm:p-5">
              <p className="text-xs text-neutral-600">
                {product.category.name} · Mã: {variant.sku}
              </p>
              <h1 className="mt-1 text-xl leading-snug font-semibold text-navy-900 sm:text-2xl">{product.name}</h1>
              <Price amount={amount} originalAmount={variant.unit_price_minor} className="mt-1.5 [&>span:first-child]:text-lg [&>span:first-child]:font-semibold" />
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span role="status" className={cn("rounded-[8px] px-2.5 py-1", available > 0 ? "bg-neutral-50 text-neutral-600" : "bg-danger-50 text-danger-600")}>
                  {available > 0 ? `Còn ${available} sản phẩm` : "Phiên bản này đã hết hàng"}
                </span>
                {promotion && (
                  <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-brand-50 px-2.5 py-1 text-brand-700"><Tag aria-hidden="true" className="size-3.5" /> {promotion}</span>
                )}
              </div>

              {(colors.some(Boolean) || inColor.some(({ size }) => size)) && (
                <div className="mt-4 grid gap-4 border-y border-neutral-200 py-4">
                  {colors.some(Boolean) && (
                    <fieldset>
                      <legend className="text-[13px] text-neutral-600"><b className="mr-2 font-semibold text-navy-900">Màu:</b>{variant.color ?? "Mặc định"}</legend>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {colors.map((color) => (
                          <button key={color ?? ""} type="button" title={color ?? "Mặc định"} aria-label={`Màu ${color ?? "mặc định"}`} aria-pressed={color === variant.color} onClick={() => chooseColor(color)}
                            className={cn(
                              "size-8 cursor-pointer rounded-full border-2 p-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
                              color === variant.color ? "border-navy-900" : "border-neutral-200 hover:border-neutral-400",
                            )}>
                            <span className="block size-full rounded-full ring-1 ring-black/10" style={{ background: color ? getColorSwatchHex(color) : "linear-gradient(135deg,#fff 45%,#94a3b8 45% 55%,#fff 55%)" }} />
                          </button>
                        ))}
                      </div>
                    </fieldset>
                  )}
                  {inColor.some(({ size }) => size) && (
                    <div role="group" aria-label="Kích cỡ">
                      <div className="flex items-center justify-between gap-3">
                      <p className="text-[13px] text-neutral-600"><b className="mr-2 font-semibold text-navy-900">Kích cỡ:</b>{variant.size ?? "Mặc định"}</p>
                      {product.product_type === "bicycle" && (
                        <Link href="/support#bike-fit" className="inline-flex shrink-0 items-center gap-1.5 border-b border-navy-900 text-xs text-navy-900 hover:border-brand-700 hover:text-brand-700">
                          <Ruler aria-hidden="true" className="size-3.5" /> Chọn cỡ khung
                        </Link>
                      )}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {inColor.map((option) => {
                          const soldOut = option.available_quantity <= 0;
                          return (
                            <button key={option.id} type="button" aria-pressed={option.id === variant.id} aria-label={`Kích cỡ ${option.size ?? "mặc định"}${soldOut ? ", hết hàng" : ""}`} onClick={() => choose(option)}
                              className={cn(
                                "h-9 min-w-14 cursor-pointer rounded-[8px] border px-3 text-[13px] text-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
                                option.id === variant.id ? "border-brand-600 bg-brand-100 font-semibold" : "border-brand-200 hover:border-brand-600",
                                soldOut && "border-neutral-200 text-neutral-600 line-through",
                                soldOut && option.id === variant.id && "border-neutral-400 bg-neutral-100",
                              )}>
                              {option.size ?? "Mặc định"}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4">
                <BuyActions key={variant.id} variantId={variant.id} availableQuantity={available} />
                {available <= 0 && (alternative ? (
                  <button type="button" onClick={() => choose(alternative)} className="mt-3 cursor-pointer text-sm font-semibold text-brand-700 underline underline-offset-4">
                    Xem phiên bản còn hàng: {[alternative.color, alternative.size].filter(Boolean).join(" · ") || alternative.sku}
                  </button>
                ) : (
                  <Link href={`/products?type=${type.value}&category=${product.category.slug}&inStock=1`} className="mt-3 inline-block text-sm font-semibold text-brand-700 underline underline-offset-4">
                    Xem {product.category.name.toLowerCase()} còn hàng
                  </Link>
                ))}
              </div>

            </section>

            {combos.length > 0 && (
              <section aria-labelledby="combo-offers-title" className="rounded-[12px] bg-white p-4 sm:p-5">
                <h2 id="combo-offers-title" className="text-base font-semibold text-navy-900">Mua kèm tiết kiệm</h2>
                <ul className="mt-3 grid gap-2">
                  {combos.map((offer) => (
                    <li key={offer.promotion_id} className="rounded-[12px] bg-neutral-50 p-3 text-[13px]">
                      <p className="flex flex-wrap items-center justify-between gap-2 font-semibold text-navy-900">
                        {offer.name}<span className="rounded-[6px] bg-brand-100 px-2 py-1 text-xs text-brand-700">Giảm {formatMoney(offer.discount_minor, "VND")}</span>
                      </p>
                      <p className="mt-1 text-neutral-600">Áp dụng khi có đủ sản phẩm trong giỏ, mua cùng:</p>
                      <ul className="mt-2 grid gap-1">
                        {offer.products.filter(({ slug }) => slug !== product.slug).map((item) => (
                          <li key={item.product_id}>
                            <Link href={`/products/${encodeURIComponent(item.slug)}`} className="font-semibold text-navy-900 underline underline-offset-4 hover:text-brand-700">{item.name}</Link>
                            {item.min_price_minor !== null && <span className="text-neutral-600"> · từ {formatMoney(item.min_price_minor, "VND")}</span>}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}
