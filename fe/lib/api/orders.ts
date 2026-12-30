import { apiRequest } from "./client"
import type { NotAppliedReason } from "./cart"

export type DeliveryMethod = "standard" | "express"
export type ShippingQuote = {
  address_id: number
  delivery_method: DeliveryMethod
  currency: "VND"
  shipping_fee_minor: number
}

export type OrderDiscount = {
  promotion_id: number
  promotion_name: string
  promotion_kind: "sale" | "combo" | "vip"
  amount_minor: number
}

export type CheckoutQuote = ShippingQuote & {
  quote_fingerprint: string
  subtotal_minor: number
  discount_minor: number
  total_minor: number
  discounts: OrderDiscount[]
  not_applied: { promotion_id: number; promotion_name: string; promotion_kind: "sale" | "combo" | "vip"; reason: NotAppliedReason }[]
  items: { variant_id: number; sku: string; product_name: string; size: string | null; color: string | null;
    options?: Record<string, string> | null; color_hex?: string | null;
    quantity: number; unit_price_minor: number; line_subtotal_minor: number }[]
}

export function getCheckoutQuote(accessToken: string, addressId: number, method: DeliveryMethod, signal?: AbortSignal) {
  return apiRequest<CheckoutQuote>("/orders/quote", {
    method: "POST", body: JSON.stringify({ address_id: addressId, delivery_method: method }), signal,
  }, accessToken)
}

export function getShippingQuote(accessToken: string, addressId: number, method: DeliveryMethod, signal?: AbortSignal) {
  return apiRequest<ShippingQuote>("/orders/shipping-quote", {
    method: "POST", body: JSON.stringify({ address_id: addressId, delivery_method: method }), signal,
  }, accessToken)
}

export type CustomerOrderSummary = {
  order_code: string
  status: string
  payment_status: string | null
  created_at: string
  completed_at: string | null
  currency: string
  total_minor: number
  item_count: number
}

export type CustomerOrderPage = {
  items: CustomerOrderSummary[]
  page: number
  page_size: number
  total: number
}

export type CustomerOrderItem = {
  product_slug?: string | null
  image_url?: string | null
  variant_id: number
  sku_at_purchase: string
  product_name_at_purchase: string
  size_at_purchase: string | null
  color_at_purchase: string | null
  options_at_purchase?: Record<string, string> | null
  color_hex?: string | null
  color_hex_at_purchase?: string | null
  unit_price_minor: number
  quantity: number
  line_subtotal_minor: number
}

export type CustomerOrderDetail = CustomerOrderSummary & {
  server_time: string
  checkout_open: boolean
  discounts: OrderDiscount[]
  delivery_method: DeliveryMethod
  reservation_status: "held" | "captured" | "released" | "expired" | null
  expires_at: string | null
  payment_needs_review: boolean
  email_status?: "PENDING" | "SENDING" | "SENT" | "FAILED" | null
  email_sent_at?: string | null
  can_resend_email?: boolean
  recipient_name: string
  recipient_phone: string
  shipping_address_text: string
  subtotal_minor: number
  discount_minor: number
  shipping_fee_minor: number
  items: CustomerOrderItem[]
}

export function resendOrderEmail(accessToken: string, orderCode: string) {
  return apiRequest<{ email_status: "PENDING" }>(
    `/orders/${encodeURIComponent(orderCode)}/resend-email`,
    { method: "POST" },
    accessToken,
  )
}

export function cancelOrder(accessToken: string, orderCode: string) {
  return apiRequest<{ order_code: string; status: string; completed_at: string | null }>(
    `/orders/${encodeURIComponent(orderCode)}/cancel`,
    { method: "POST" },
    accessToken,
  )
}

export function getOrders(accessToken: string, page = 1, pageSize = 20, signal?: AbortSignal) {
  return apiRequest<CustomerOrderPage>(
    `/orders?page=${page}&page_size=${pageSize}`,
    { signal },
    accessToken,
  )
}

export type CheckoutOrder = {
  discounts: OrderDiscount[]
  delivery_method: DeliveryMethod
  order_code: string
  status: string
  subtotal_minor: number
  discount_minor: number
  shipping_fee_minor: number
  total_minor: number
  expires_at: string
}

export function createCheckoutOrder(
  accessToken: string, checkoutKey: string, addressId: number,
  deliveryMethod: DeliveryMethod = "standard", expectedShippingFee?: number, expectedTotal?: number,
  expectedQuoteFingerprint?: string,
) {
  return apiRequest<CheckoutOrder>(
    "/orders",
    { method: "POST", body: JSON.stringify({ checkout_key: checkoutKey, address_id: addressId,
      delivery_method: deliveryMethod, expected_shipping_fee_minor: expectedShippingFee,
      expected_total_minor: expectedTotal, expected_quote_fingerprint: expectedQuoteFingerprint }) },
    accessToken,
  )
}

export function getOrder(accessToken: string, orderCode: string, signal?: AbortSignal) {
  return apiRequest<CustomerOrderDetail>(
    `/orders/${encodeURIComponent(orderCode)}`,
    { signal },
    accessToken,
  )
}
