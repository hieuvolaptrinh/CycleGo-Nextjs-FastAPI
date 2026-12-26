import { apiRequest } from "./client"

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
  variant_id: number
  sku_at_purchase: string
  product_name_at_purchase: string
  size_at_purchase: string | null
  color_at_purchase: string | null
  unit_price_minor: number
  quantity: number
  line_subtotal_minor: number
}

export type CustomerOrderDetail = CustomerOrderSummary & {
  reservation_status: "held" | "captured" | "released" | "expired" | null
  expires_at: string | null
  payment_needs_review: boolean
  recipient_name: string
  recipient_phone: string
  shipping_address_text: string
  subtotal_minor: number
  discount_minor: number
  shipping_fee_minor: number
  items: CustomerOrderItem[]
}

export function cancelOrder(accessToken: string, orderCode: string) {
  return apiRequest<{ order_code: string; status: string; completed_at: string | null }>(
    `/orders/${encodeURIComponent(orderCode)}/cancel`,
    { method: "POST" },
    accessToken,
  )
}

export function getOrders(accessToken: string, page = 1, pageSize = 20) {
  return apiRequest<CustomerOrderPage>(
    `/orders?page=${page}&page_size=${pageSize}`,
    {},
    accessToken,
  )
}

export type CheckoutOrder = {
  order_code: string
  status: string
  subtotal_minor: number
  discount_minor: number
  shipping_fee_minor: number
  total_minor: number
  expires_at: string
}

export function createCheckoutOrder(accessToken: string, checkoutKey: string, addressId: number) {
  return apiRequest<CheckoutOrder>(
    "/orders",
    { method: "POST", body: JSON.stringify({ checkout_key: checkoutKey, address_id: addressId }) },
    accessToken,
  )
}

export function getOrder(accessToken: string, orderCode: string) {
  return apiRequest<CustomerOrderDetail>(
    `/orders/${encodeURIComponent(orderCode)}`,
    {},
    accessToken,
  )
}
