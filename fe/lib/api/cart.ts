import { apiRequest } from "./client"

export type CartItem = {
  id: number
  variant_id: number
  sku: string
  product_name: string
  size: string | null
  color: string | null
  options?: Record<string, string> | null
  color_hex?: string | null
  image_url: string | null
  unit_price_minor: number
  available_quantity: number
  quantity: number
  line_subtotal_minor: number
}

export type Cart = {
  id: number | null
  items: CartItem[]
  subtotal_minor: number
}

export function getCart(accessToken: string) {
  return apiRequest<Cart>("/cart", {}, accessToken)
}

export function addCartItem(accessToken: string, variantId: number, quantity: number) {
  return apiRequest<Cart>(
    "/cart/items",
    { method: "POST", body: JSON.stringify({ variant_id: variantId, quantity }) },
    accessToken,
  )
}

export function updateCartItem(
  accessToken: string,
  itemId: number,
  quantity: number,
) {
  return apiRequest<Cart>(
    `/cart/items/${itemId}`,
    { method: "PATCH", body: JSON.stringify({ quantity }) },
    accessToken,
  )
}

export async function removeCartItem(accessToken: string, itemId: number) {
  await apiRequest<null>(
    `/cart/items/${itemId}`,
    { method: "DELETE" },
    accessToken,
  )
}

export type PromotionKind = "sale" | "combo" | "vip"

export type NotAppliedReason =
  | "vip_tier_not_reached"
  | "combo_products_missing"
  | "no_eligible_items"
  | "lower_than_selected"

export type CartQuote = {
  subtotal_minor: number
  discount_minor: number
  total_minor: number
  discounts: { promotion_id: number; promotion_name: string; promotion_kind: PromotionKind; amount_minor: number }[]
  not_applied: { promotion_id: number; promotion_name: string; promotion_kind: PromotionKind; reason: NotAppliedReason }[]
}

/** Read-only price preview of the signed-in customer's cart (no address needed). */
export function getCartQuote(accessToken: string, signal?: AbortSignal) {
  return apiRequest<CartQuote>("/cart/quote", { method: "POST", signal }, accessToken)
}
