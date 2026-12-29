import test from "node:test";
import assert from "node:assert/strict";
import {
  comboCreatePayload,
  comboDraft,
  comboFieldErrors,
  comboUpdatePayload,
  parseComboAmount,
  validateComboDraft,
} from "./admin-combo.ts";

const base = {
  name: "Combo xe + mũ",
  discount_amount: "200000",
  starts_at: "2026-12-01T00:00",
  ends_at: "2026-12-31T23:59",
  is_active: true,
  product_ids: [1, 2],
};

test("parseComboAmount accepts VND with separators and rejects invalid input", () => {
  assert.equal(parseComboAmount("200.000"), 200000);
  assert.equal(parseComboAmount(" 150 000 "), 150000);
  assert.equal(parseComboAmount("0"), null);
  assert.equal(parseComboAmount("12,5"), null);
  assert.equal(parseComboAmount("abc"), null);
  assert.equal(parseComboAmount("1000000001"), null);
});

test("validateComboDraft requires at least two distinct products", () => {
  assert.deepEqual(validateComboDraft(base), {});
  assert.ok(validateComboDraft({ ...base, product_ids: [1] }).product_ids);
  assert.ok(validateComboDraft({ ...base, product_ids: [1, 1] }).product_ids);
});

test("validateComboDraft checks name, amount and window", () => {
  const errors = validateComboDraft({ ...base, name: "  ", discount_amount: "", ends_at: "2026-11-01T00:00" });
  assert.ok(errors.name);
  assert.ok(errors.discount_amount);
  assert.ok(errors.ends_at);
});

test("create payload sends fixed combo with deduplicated products", () => {
  const payload = comboCreatePayload({ ...base, product_ids: [2, 1, 2] });
  assert.equal(payload.kind, "combo");
  assert.equal(payload.discount_type, "fixed");
  assert.equal(payload.discount_value, 200000);
  assert.deepEqual(payload.product_ids, [2, 1]);
});

test("update payload only includes changed fields", () => {
  const original = {
    id: 9, name: "Combo xe + mũ", kind: "combo", discount_type: "fixed", discount_value: 200000,
    starts_at: "2026-12-01T00:00:00+07:00", ends_at: "2026-12-31T23:59:00+07:00",
    is_active: true, product_ids: [1, 2], status: "active",
  };
  const draft = comboDraft(original);
  assert.deepEqual(comboUpdatePayload(draft, original), {});
  assert.deepEqual(comboUpdatePayload({ ...draft, discount_amount: "250000" }, original), { discount_value: 250000 });
  assert.deepEqual(comboUpdatePayload({ ...draft, product_ids: [1, 3] }, original), { product_ids: [1, 3] });
});

test("BE field errors map discount_value to discount_amount", () => {
  const mapped = comboFieldErrors([
    { field: "discount_value", message: "combo must use fixed discount" },
    { field: "product_ids", message: "combo needs at least 2 products" },
  ]);
  assert.equal(mapped.discount_amount, "combo must use fixed discount");
  assert.equal(mapped.product_ids, "combo needs at least 2 products");
});
