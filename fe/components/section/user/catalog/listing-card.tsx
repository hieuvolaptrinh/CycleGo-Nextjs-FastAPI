"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Bike } from "lucide-react";
import { cn } from "cn";
import { formatMoney } from "@/lib/format";
import { listingPrice } from "@/lib/catalog-page";
import type { StoreProductCardModel } from "@/components/storefront/product-card";
import type { ListingDetail } from "./catalog-data";
import { getColorSwatchHex } from "./types";


export function ListingCard({ product, detail }: { product: StoreProductCardModel; detail?: ListingDetail }) {
  const variants = detail?.variants ?? [];
  const colors = [...new Set(variants.flatMap(({ color }) => color ?? []))];
  const matched = variants.find(({ id }) => id === product.matched_variant_id);
  const [picked, setPicked] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<ReadonlySet<string>>(() => new Set());
  const color = picked ?? matched?.color ?? colors[0] ?? null;
  const inColor = variants.filter((variant) => variant.color === color);
  const image = (picked && inColor.find(({ image_urls }) => image_urls.length)?.image_urls[0]) || product.image_url;
  const imageBroken = !image || failedImages.has(image);
  // Open the picked color, in stock when possible.
  const target = picked ? inColor.find(({ available_quantity }) => available_quantity > 0) ?? inColor[0] : undefined;
  const href = `/products/${product.slug}?variant_id=${target?.id ?? product.matched_variant_id}`;

  const selected = target ?? matched;
  const price = selected?.unit_price_minor ?? product.min_price_minor;
  const lowest = target?.final_price_minor ?? product.matched_final_price_minor
    ?? matched?.final_price_minor ?? listingPrice(product);
  const sale = lowest < price ? lowest : undefined;

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[8px] border border-neutral-200 bg-white transition-colors focus-within:border-navy-900 hover:border-navy-900">
      {/* Photos always fill the width and sit in the middle. Only tall photos lose their top and bottom. */}
      <div className="relative aspect-square overflow-hidden bg-[#fbf8f5]">
        {!imageBroken ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            loading="lazy"
            onError={() =>
              setFailedImages((prev) => {
                if (prev.has(image)) return prev;
                const next = new Set(prev);
                next.add(image);
                return next;
              })
            }
            className={cn("absolute inset-x-0 top-1/2 h-auto w-full -translate-y-1/2", !product.in_stock && "opacity-35")}
          />
        ) : (
          <Bike aria-hidden="true" className="absolute inset-0 m-auto size-14 text-neutral-400" />
        )}
        {sale !== undefined && (
          <span className="absolute top-3 left-3 rounded-[4px] bg-white px-2.5 py-1 text-xs leading-[18px] text-brand-700 sm:top-4 sm:left-4">
            -{Math.round((1 - sale / price) * 100)}%
          </span>
        )}
        {!product.in_stock && (
          <span className="absolute inset-0 grid place-items-center text-lg font-semibold text-neutral-600 sm:text-xl">Hết hàng</span>
        )}
        <span aria-hidden="true"
          className="absolute inset-x-0 bottom-0 flex h-12 translate-y-full items-center justify-center gap-2 bg-navy-900 text-sm font-semibold text-white transition-transform duration-200 group-focus-within:translate-y-0 group-hover:translate-y-0 motion-reduce:transition-none">
          Xem chi tiết <ArrowRight className="size-4" />
        </span>
      </div>

      <div className="flex flex-1 flex-col px-3 pt-3 pb-4 sm:px-4 sm:pt-4">
        <div className="flex min-h-5 items-center justify-between gap-3">
          <div className="relative z-10 flex items-center gap-2">
            {colors.slice(0, 3).map((name) => {
              const swatchHex = variants.find((v) => v.color === name && v.color_hex)?.color_hex || getColorSwatchHex(name);
              return (
              <button key={name} type="button" title={name} aria-label={`Màu ${name}`} aria-pressed={name === color}
                onClick={() => setPicked(name)}
                className={cn(
                  "size-5 shrink-0 cursor-pointer rounded-full border p-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600",
                  name === color ? "border-navy-900" : "border-transparent hover:border-neutral-400",
                )}>
                <span className="block size-full rounded-full ring-1 ring-black/10" style={{ background: swatchHex }} />
              </button>
              );
            })}
            {colors.length > 3 && <span className="text-xs text-neutral-600">+{colors.length - 3}</span>}
          </div>
          {product.brand && <span className="truncate text-xs text-neutral-600 uppercase">{product.brand.name}</span>}
        </div>
        <h2 className="mt-2.5 line-clamp-2 text-base leading-6 font-semibold text-navy-900 sm:text-lg">
          <Link href={href} className="outline-none after:absolute after:inset-0">{product.name}</Link>
        </h2>
        <p className="mt-1.5 flex flex-wrap gap-x-2 text-sm tabular-nums sm:text-base">
          <span className={sale !== undefined ? "text-brand-700" : "text-navy-900"}>
            {product.max_price_minor > price && "Từ "}{formatMoney(sale ?? price, "VND")}
          </span>
          {sale !== undefined && <del className="text-neutral-600">{formatMoney(price, "VND")}</del>}
        </p>
      </div>
    </article>
  );
}
