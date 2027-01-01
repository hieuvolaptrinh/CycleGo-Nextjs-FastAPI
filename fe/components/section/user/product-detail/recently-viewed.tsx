"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Package } from "lucide-react";
import { apiRequest } from "@/lib/api/client";
import { formatMoney } from "@/lib/format";
import { recordView, viewedProduct, type ViewedDetail, type ViewedProduct } from "@/lib/recently-viewed";

const SHOWN = 4;

export function RecentlyViewed({ slug }: { slug: string }) {
  const [products, setProducts] = useState<ViewedProduct[]>([]);

  useEffect(() => {
    let storage: Storage;
    try {
      storage = window.localStorage;
    } catch {
      return;
    }
    const controller = new AbortController();
    const slugs = recordView(storage, slug).slice(0, SHOWN);
    // Prices and photos come from the API, so a hidden or repriced product never shows stale data.
    Promise.all(
      slugs.map((item) =>
        apiRequest<ViewedDetail>(`/products/${encodeURIComponent(item)}`, { signal: controller.signal })
          .then(viewedProduct)
          .catch(() => null),
      ),
    ).then((items) => {
      if (!controller.signal.aborted) setProducts(items.filter((item) => item !== null));
    });
    return () => controller.abort();
  }, [slug]);

  if (products.length === 0) return null;
  return (
    <section aria-labelledby="recently-viewed-title" className="mt-4 rounded-[12px] bg-white p-4 sm:p-5">
      <h2 id="recently-viewed-title" className="text-base font-semibold text-navy-900">Đã xem gần đây</h2>
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {products.map((product) => (
          <li key={product.slug}>
            <Link href={`/products/${encodeURIComponent(product.slug)}`}
              className="group block rounded-[8px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
              <span className="grid aspect-[3/2] place-items-center overflow-hidden rounded-[8px] bg-[#fbf8f5]">
                {product.image
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={product.image} alt="" loading="lazy" className="size-full object-contain" />
                  : <Package aria-hidden="true" className="size-6 text-neutral-400" />}
              </span>
              <span className="mt-2 line-clamp-2 text-sm font-medium text-navy-900 group-hover:text-brand-700">{product.name}</span>
              <span className="mt-0.5 block text-xs text-neutral-600 tabular-nums">
                {product.from && "Từ "}{formatMoney(product.price, "VND")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
