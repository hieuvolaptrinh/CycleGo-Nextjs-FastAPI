import test from "node:test";
import assert from "node:assert/strict";
import {
  validateStockInput,
  validateVariantDraft,
  variantAction,
  variantCreatePayload,
  variantDraft,
  variantFieldErrors,
  variantOptionLabel,
  variantUpdatePayload,
} from "./admin-inventory.ts";

const existingVariant = {
  id: 11,
  product_id: 3,
  sku: "DEMO-X1-M-BLK",
  size: "M",
  color: "Đen",
  unit_price_minor: 4500000,
  is_active: true,
  on_hand: 5,
  reserved: 1,
  available_quantity: 4,
  has_orders: false,
};

test("validateStockInput accepts zero and positive integers and blocks negative or invalid input", () => {
  assert.deepEqual(validateStockInput("0"), { value: 0, error: null });
  assert.deepEqual(validateStockInput(" 12 "), { value: 12, error: null });
  assert.equal(validateStockInput("-1").value, null);
  assert.ok(validateStockInput("-1").error);
  assert.equal(validateStockInput("2.5").value, null);
  assert.equal(validateStockInput("").value, null);
  assert.equal(validateStockInput("abc").value, null);
});

test("validateVariantDraft requires size and non-negative price for bicycles", () => {
  const errors = validateVariantDraft(variantDraft(null), "bicycle", null);
  assert.deepEqual(Object.keys(errors).sort(), ["size", "unit_price_minor"]);

  const negative = validateVariantDraft(
    { ...variantDraft(null), size: "L", unit_price_minor: "-500", on_hand: "-2" },
    "bicycle",
    null,
  );
  assert.deepEqual(Object.keys(negative).sort(), ["on_hand", "unit_price_minor"]);
});

test("validateVariantDraft allows accessories without size and optional SKU on create", () => {
  const draft = { ...variantDraft(null), color: "Đen mờ", unit_price_minor: "350000", on_hand: "8" };
  assert.deepEqual(validateVariantDraft(draft, "accessory", null), {});
  assert.deepEqual(variantCreatePayload(draft), {
    color: "Đen mờ",
    unit_price_minor: 350000,
    on_hand: 8,
    is_active: true,
  });
});

test("variantUpdatePayload sends only changed fields and explicitly clears nullable options", () => {
  assert.deepEqual(variantUpdatePayload(variantDraft(existingVariant), existingVariant), {});
  assert.deepEqual(
    variantUpdatePayload(
      { ...variantDraft(existingVariant), color: "", unit_price_minor: "4800000" },
      existingVariant,
    ),
    { color: null, unit_price_minor: 4800000 },
  );
});

test("variantAction hides ordered variants once and hard-deletes unused variants", () => {
  assert.equal(variantAction({ has_orders: false, is_active: true }), "delete");
  assert.equal(variantAction({ has_orders: true, is_active: true }), "hide");
  assert.equal(variantAction({ has_orders: true, is_active: false }), null);
});

test("variantFieldErrors maps FastAPI 422 errors to matching fields", () => {
  assert.deepEqual(
    variantFieldErrors([
      { field: "unit_price_minor", message: "Input should be >= 0" },
      { field: "sku", message: "SKU too long" },
      { field: null, message: "General error" },
    ]),
    { unit_price_minor: "Input should be >= 0", sku: "SKU too long" },
  );
  assert.equal(variantOptionLabel({ size: "L", color: "Đỏ" }), "L · Đỏ");
  assert.equal(variantOptionLabel({ size: null, color: null }), "Mặc định");
});
