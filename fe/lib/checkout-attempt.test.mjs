import assert from "node:assert/strict";
import test from "node:test";
import { prepareCheckoutAttempt, rememberCheckoutOrder, clearCheckoutAttempt, readExistingOrderCode } from "./checkout-attempt.ts";
import { checkoutPaymentState } from "./checkout-payment-state.ts";

function storage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

test("reload and failed requests reuse the same checkout key and order", () => {
  const saved = storage();
  const first = prepareCheckoutAttempt(1, "cart-address-standard", "first-key", saved);
  assert.equal(prepareCheckoutAttempt(1, first.context, "new-key", saved).key, "first-key");
  rememberCheckoutOrder(first, "CG-ORDER", saved);
  assert.equal(prepareCheckoutAttempt(1, first.context, "another-key", saved).orderCode, "CG-ORDER");
});

test("account and checkout changes start distinct attempts", () => {
  const saved = storage();
  prepareCheckoutAttempt(1, "cart-a", "first-key", saved);
  assert.equal(prepareCheckoutAttempt(2, "cart-a", "second-key", saved).key, "second-key");
  assert.equal(prepareCheckoutAttempt(2, "cart-b", "third-key", saved).key, "third-key");
});

test("clearing a terminal order does not clear another pending order", () => {
  const saved = storage();
  const first = prepareCheckoutAttempt(1, "cart-a", "first-key", saved);
  rememberCheckoutOrder(first, "CG-ORDER", saved);
  clearCheckoutAttempt("OTHER-ORDER", saved);
  assert.equal(prepareCheckoutAttempt(1, first.context, "new-key", saved).key, "first-key");
  clearCheckoutAttempt("CG-ORDER", saved);
  assert.equal(prepareCheckoutAttempt(1, first.context, "new-key", saved).key, "new-key");
});

test("server order state determines payment outcome", () => {
  const order = { status: "PENDING_PAYMENT", payment_status: "UNPAID", reservation_status: "held", payment_needs_review: false };
  assert.equal(checkoutPaymentState(order), "pending");
  assert.equal(checkoutPaymentState({ ...order, payment_status: "PAID" }), "paid");
  assert.equal(checkoutPaymentState({ ...order, reservation_status: "expired" }), "expired");
  assert.equal(checkoutPaymentState({ ...order, status: "CANCELLED" }), "cancelled");
  assert.equal(checkoutPaymentState({ ...order, payment_needs_review: true }), "review");
  assert.equal(checkoutPaymentState({ ...order, reservation_status: null }), "unavailable");
});

test("a blocked browser storage prevents creating an untracked attempt", () => {
  const saved = storage();
  saved.setItem = () => { throw new Error("storage blocked"); };
  assert.throws(() => prepareCheckoutAttempt(1, "cart-a", "key", saved), /storage blocked/);
});

test("expired-order recovery only accepts the server order-code contract", () => {
  const code = "CG-17122026-K7M3QX";
  assert.equal(readExistingOrderCode([{ message: "existing_order", order_code: code }]), code);
  assert.equal(readExistingOrderCode([{ message: "invalid", order_code: code }]), null);
  assert.equal(readExistingOrderCode([{ message: "existing_order", order_code: "https://other.example" }]), null);
  assert.equal(readExistingOrderCode(null), null);
});

test("a late order response cannot overwrite a newer checkout attempt", () => {
  const saved = storage();
  const first = prepareCheckoutAttempt(1, "cart-a", "first-key", saved);
  prepareCheckoutAttempt(1, "cart-b", "second-key", saved);
  rememberCheckoutOrder(first, "CG-OLD-ORDER", saved);
  const current = prepareCheckoutAttempt(1, "cart-b", "third-key", saved);
  assert.equal(current.key, "second-key");
  assert.equal(current.orderCode, undefined);
});
