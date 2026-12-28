import assert from "node:assert/strict";
import test from "node:test";
import { awaitingConfirmation, canPay, isOrderCode, newlyPaid, orderHref, paymentState, stripeDestination } from "./payment.ts";

const now = Date.parse("2026-12-26T00:00:00Z");
const order = {
  status: "PENDING_PAYMENT", payment_status: null, payment_needs_review: false,
  reservation_status: "held", expires_at: "2026-12-26T00:15:00Z",
};

test("account polling follows pending transactions and recognizes settlement by order code", () => {
  const pending = { ...order, order_code: "CG-26122026-K7M3QX", payment_status: "PENDING" };
  const paid = { ...pending, status: "PAID", payment_status: "PAID" };
  assert.ok(awaitingConfirmation(pending));
  for (const payment_status of [null, "UNPAID", "FAILED", "EXPIRED", "REFUNDED", "PAID"]) {
    assert.equal(awaitingConfirmation({ ...pending, payment_status }), false);
  }
  assert.equal(awaitingConfirmation({ ...pending, status: "CANCELLED" }), false);
  assert.equal(newlyPaid([pending], [{ ...paid, order_code: "other" }]), false);
  assert.equal(newlyPaid([pending], [paid]), true);
  assert.equal(newlyPaid([paid], [paid]), false);
});

test("Order detail links use the server order code", () => {
  const code = "CG-26122026-K7M3QX";
  assert.ok(isOrderCode(code));
  for (const invalid of [null, "CG-FAKE", code + "/../", "CG-26122026-000000"]) {
    assert.equal(isOrderCode(invalid), false);
  }
  assert.equal(orderHref(code), "/account/orders/" + code);
});

test("allow only Stripe-hosted HTTPS checkout", () => {
  const url = "https://checkout.stripe.com/c/pay/cs_test_example#redirect";
  assert.equal(stripeDestination(url), url);
  for (const input of ["javascript:void(0)", "https://checkout.stripe.com.example.org/",
    "https://checkout.stripe.com@evil.example/", "http://checkout.stripe.com/", ""]) {
    assert.throws(() => stripeDestination(input));
  }
});

test("payment retry requires an unpaid order with a live hold", () => {
  for (const status of [null, "UNPAID", "FAILED", "EXPIRED"]) {
    assert.ok(canPay(paymentState({ ...order, payment_status: status }, now)));
  }
  for (const change of [{ status: "CANCELLED" }, { payment_needs_review: true },
    { payment_status: "REFUNDED" }, { payment_status: "PAID" }, { status: "PROCESSING" },
    { reservation_status: "released" }, { reservation_status: "expired" }, { reservation_status: null },
    { expires_at: null }, { expires_at: "invalid" }, { payment_status: "UNKNOWN" }]) {
    assert.equal(canPay(paymentState({ ...order, ...change }, now)), false);
  }
  assert.equal(paymentState(order, Date.parse(order.expires_at)), "expired");
});

test("settled payments stay paid after the hold deadline", () => {
  const captured = { ...order, payment_status: "PAID", reservation_status: "captured" };
  assert.equal(paymentState(captured, Date.parse(order.expires_at) + 1), "paid");
  assert.equal(paymentState({ ...order, payment_status: "PENDING" }, now), "pending");
  assert.equal(paymentState({ ...order, payment_status: "FAILED" }, now), "failed");
});

test("only an explicitly open Checkout can be resumed, including after a browser back", () => {
  const pending = { ...order, payment_status: "PENDING", checkout_open: false };
  assert.equal(canPay(paymentState(pending, now)), false);
  assert.equal(paymentState({ ...pending, reservation_status: "expired" }, Date.parse(order.expires_at)), "pending");
  assert.equal(paymentState({ ...pending, checkout_open: true }, now), "open");
  assert.equal(canPay(paymentState({ ...pending, checkout_open: true }, now)), true);
});
