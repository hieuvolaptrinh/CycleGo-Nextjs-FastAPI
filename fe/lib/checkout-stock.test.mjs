import assert from "node:assert/strict";
import test from "node:test";
import { readStockConflicts } from "./checkout-stock.ts";

test("stock conflicts preserve SKU, requested quantity and zero availability", () => {
  assert.deepEqual(readStockConflicts([
    { variant_id: 2, requested: 3, available: 1 },
    { variant_id: 5, requested: 1, available: 0 },
    { variant_id: 7, message: "variant_unavailable" },
  ]), [
    { variantId: 2, requested: 3, available: 1 },
    { variantId: 5, requested: 1, available: 0 },
    { variantId: 7, requested: null, available: null },
  ]);
});

test("other errors and malformed quantities do not become stock conflicts", () => {
  for (const errors of [null, undefined, {}, "unavailable", [
    null, { field: "address_id", message: "not found" },
    { variant_id: "2", requested: 1, available: 0 },
    { variant_id: 2, requested: 0, available: 1 },
    { variant_id: 2, requested: 1, available: -1 },
    { variant_id: 2, requested: 1, available: 0.5 },
  ]]) assert.deepEqual(readStockConflicts(errors), []);
});
