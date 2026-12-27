import { apiRequest } from "./client";

export function createStripeSession(accessToken: string, orderCode: string) {
  return apiRequest<{ session_id: string; url: string }>(
    "/payments/stripe/checkout-session",
    { method: "POST", body: JSON.stringify({ order_code: orderCode }), signal: AbortSignal.timeout(30_000) },
    accessToken,
  );
}
