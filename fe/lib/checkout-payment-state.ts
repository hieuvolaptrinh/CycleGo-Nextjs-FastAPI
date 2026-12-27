import type { CustomerOrderDetail } from "./api/orders";

export function checkoutPaymentState(order: CustomerOrderDetail) {
  if (order.payment_needs_review) return "review";
  if (order.payment_status === "PAID" || ["PAID", "PROCESSING", "SHIPPING", "COMPLETED"].includes(order.status)) return "paid";
  if (order.status === "CANCELLED") return "cancelled";
  if (["expired", "released"].includes(order.reservation_status ?? "")) return "expired";
  if (order.status === "PENDING_PAYMENT" && order.reservation_status === "held") return "pending";
  return "unavailable";
}
