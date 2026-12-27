import type { StoreProductCardModel } from "@/components/storefront/product-card"
import type { apiRequest } from "./api/client"

export async function loadCartSuggestions(request: typeof apiRequest, signal: AbortSignal) {
  try {
    const { items } = await request<{ items: StoreProductCardModel[] }>(
      "/products?in_stock=true&page_size=4", { signal },
    )
    return items.filter((item) => item.in_stock && item.matching_in_stock &&
      item.slug && Number.isSafeInteger(item.matched_variant_id) && item.matched_variant_id > 0
    ).slice(0, 4)
  } catch {
    // Catalog suggestions are optional. The empty cart and shopping link stay usable.
    return []
  }
}

export function suggestionPath(product: Pick<StoreProductCardModel, "slug" | "matched_variant_id">) {
  return `/products/${encodeURIComponent(product.slug)}?variant_id=${product.matched_variant_id}`
}
