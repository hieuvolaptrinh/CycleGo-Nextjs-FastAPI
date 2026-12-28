import type { CustomerOrderDetail, CustomerOrderSummary } from "./api/orders";

export function awaitingConfirmation(order: CustomerOrderSummary) {
  return order.status === "PENDING_PAYMENT" && order.payment_status === "PENDING";
}

export function newlyPaid(previous: CustomerOrderSummary[], current: CustomerOrderSummary[]) {
  return current.some(order => order.payment_status === "PAID" &&
    previous.some(before => before.order_code === order.order_code && awaitingConfirmation(before)));
}

export const orderHref = (code: string) => `/account/orders/${encodeURIComponent(code)}`;

export function isOrderCode(code: string | null): code is string {
  return !!code && /^CG-[0-9]{8}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(code);
}

export function stripeDestination(value: string) {
  const url = new URL(value);
  if (url.origin !== "https://checkout.stripe.com" || url.username || url.password) {
    throw new Error("Invalid Stripe Checkout destination");
  }
  return url.href;
}

type PaymentOrder = Pick<CustomerOrderDetail,
  "status" | "payment_status" | "reservation_status" | "expires_at" | "payment_needs_review" | "checkout_open">;

export function paymentState(order: PaymentOrder, now: number) {
  const payment = order.payment_status;
  if (payment === "REFUNDED") return "refunded";
  if (order.payment_needs_review) return "review";
  if (payment === "PAID" || ["PAID", "PROCESSING", "SHIPPING", "COMPLETED"].includes(order.status)) return "paid";
  if (order.status === "CANCELLED") return "cancelled";
  if (order.status !== "PENDING_PAYMENT" || order.reservation_status === "captured") return "review";
  // PENDING includes an open Stripe page and a completed payment awaiting reconciliation.
  if (payment === "PENDING" && (!order.checkout_open || order.reservation_status !== "held" ||
      !order.expires_at || !(Date.parse(order.expires_at) > now))) return "pending";
  if (order.reservation_status !== "held" || !order.expires_at || !(Date.parse(order.expires_at) > now)) return "expired";
  if (payment === "FAILED" || payment === "EXPIRED") return "failed";
  if (payment === "PENDING") return "open";
  return payment === null || payment === "UNPAID" ? "unpaid" : "review";
}

export function canPay(state: ReturnType<typeof paymentState>) {
  return state === "unpaid" || state === "open" || state === "failed";
}
