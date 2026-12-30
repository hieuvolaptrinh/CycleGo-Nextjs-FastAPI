import assert from "node:assert/strict";
import test from "node:test";
import { productOffers } from "./product-offers.ts";

const base = { unit_price_minor: 13990000 };

test("catalog without promotion fields uses the SKU price and no combos", () => {
  assert.deepEqual(productOffers(base), { amount: 13990000, promotion: null, combos: [] });
});

test("null final price suppresses a stale promotion label", () => {
  assert.deepEqual(productOffers({
    ...base, final_price_minor: null, promotion_name: "Sale", discount_minor: 100000,
  }, null), { amount: 13990000, promotion: null, combos: [] });
});

test("sale price, including zero, and combo links survive normalization", () => {
  const combos = [{ promotion_id: 7, products: [{ slug: "aeruvo-airflow" }] }];
  for (const amount of [12990000, 0]) {
    assert.deepEqual(productOffers({
      ...base, final_price_minor: amount, promotion_name: "Sale",
      discount_minor: base.unit_price_minor - amount,
    }, combos), { amount, promotion: "Sale", combos });
  }
});

test("show the base price when the final price is negative", () => {
  assert.deepEqual(
    productOffers({ unit_price_minor: 25000000, final_price_minor: -2475000000, discount_minor: 2500000000, promotion_name: "Sai" }),
    { amount: 25000000, promotion: null, combos: [] },
  );
});
