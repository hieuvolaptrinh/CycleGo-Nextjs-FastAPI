"use client"

import { useEffect, useState } from "react"
import Link from "next/link"

import { ProductCard, type StoreProductCardModel } from "@/components/storefront/product-card"
import { apiRequest } from "@/lib/api/client"
import { loadCartSuggestions, suggestionPath } from "@/lib/cart-suggestions"
import { formatVnd } from "@/lib/format"
import { ProductThumbnail } from "./product-thumbnail"

export function CartSuggestions({ onClose }: { onClose?: () => void }) {
  const [products, setProducts] = useState<StoreProductCardModel[]>([])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    void loadCartSuggestions(apiRequest, signal).then((items) => {
      if (!signal.aborted) setProducts(items)
    })
    return () => controller.abort()
  }, [])

  if (!products.length) return null
  return (
    <section aria-label="Gợi ý cho bạn" className={onClose ? "px-5 pb-6" : undefined}>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-h3 text-navy-900">Gợi ý cho bạn</h2>
        <Link href="/products" onClick={onClose} className="text-body-sm font-semibold text-brand-700 hover:underline">
          Xem tất cả
        </Link>
      </div>
      <div className={onClose ? "divide-y divide-navy-100" : "grid gap-4 sm:grid-cols-2 lg:grid-cols-4"}>
        {products.map((product) => onClose ? (
          <Link key={product.id} onClick={onClose} className="flex items-center gap-3 py-3 hover:text-brand-700"
            href={suggestionPath(product)}>
            <ProductThumbnail className="size-16" src={product.image_url ?? undefined}
              alt="" isBike={product.product_type === "bicycle"} />
            <div className="min-w-0">
              <p className="line-clamp-2 text-body-sm font-semibold">{product.name}</p>
              <p className="mt-1 text-caption text-fg-muted">
                {product.max_price_minor > product.min_price_minor && "Từ "}{formatVnd(product.min_price_minor)}
              </p>
            </div>
          </Link>
        ) : <ProductCard key={product.id} product={product} href={suggestionPath(product)} />)}
      </div>
    </section>
  )
}
