"use client";

import Link from "next/link";
import { Package, Plus } from "lucide-react";
import { formatMoney } from "@/lib/format";
import type { StoreProductCardModel } from "@/components/storefront/product-card";
import { useAddToCart } from "./use-add-to-cart";

function AddOn({ product }: { product: StoreProductCardModel }) {
  const { add, pending, error } = useAddToCart();
  const href = `/products/${product.slug}?variant_id=${product.matched_variant_id}`;
  return (
    <li className="py-3 last:pb-0">
      <div className="flex items-center gap-3">
        <Link href={href} tabIndex={-1} aria-hidden="true" className="grid h-11 w-16 shrink-0 place-items-center overflow-hidden rounded-[6px] bg-[#fbf8f5]">
          {product.image_url
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={product.image_url} alt="" loading="lazy" className="size-full object-contain" />
            : <Package className="size-5 text-neutral-400" />}
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={href} className="line-clamp-2 text-sm font-medium text-navy-900 hover:text-brand-700">{product.name}</Link>
          <p className="mt-0.5 text-xs text-neutral-600 tabular-nums">
            {product.max_price_minor > product.min_price_minor && "Từ "}{formatMoney(product.min_price_minor, "VND")}
          </p>
        </div>
        <button type="button" disabled={pending} aria-label={`Thêm ${product.name} vào giỏ`} onClick={() => add(product.matched_variant_id, 1)}
          className="flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-[8px] border border-brand-600 px-3 text-[13px] font-semibold text-brand-700 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:opacity-60">
          <Plus aria-hidden="true" className="size-4" /> Thêm
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-danger-600">{error}</p>}
    </li>
  );
}

export function AddOns({ products }: { products: StoreProductCardModel[] }) {
  return (
    <section aria-labelledby="add-ons-title" className="rounded-[12px] bg-white p-4 sm:p-5">
      <h2 id="add-ons-title" className="text-base font-semibold text-navy-900">Phụ kiện mua kèm</h2>
      <ul className="mt-2 grid divide-y divide-neutral-200">{products.map((product) => <AddOn key={product.id} product={product} />)}</ul>
    </section>
  );
}
