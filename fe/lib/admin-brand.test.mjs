import assert from "node:assert/strict";
import test from "node:test";
import {
  brandListPath,
  buildBrandCreatePayload,
  buildBrandUpdatePayload,
  extractBrandApiError,
  getBrandDeleteState,
  slugifyBrandName,
  validateBrandDraft,
} from "./admin-brand.ts";

test("brandListPath builds clean query paths for search", () => {
  assert.equal(brandListPath(""), "brands");
  assert.equal(brandListPath("   "), "brands");
  assert.equal(brandListPath("  Giant & Co "), "brands?q=Giant+%26+Co");
});

test("slugifyBrandName normalizes Vietnamese and punctuation into valid slugs", () => {
  assert.equal(slugifyBrandName("  Giant Bicycles  "), "giant-bicycles");
  assert.equal(slugifyBrandName("Đạp Việt Pro!"), "dap-viet-pro");
  assert.equal(slugifyBrandName("   "), "");
});

test("validateBrandDraft validates required fields and slug format", () => {
  assert.deepEqual(validateBrandDraft({ name: "Trek", slug: "trek" }), {});
  const empty = validateBrandDraft({ name: " ", slug: "" });
  assert.ok(empty.name && empty.slug);

  for (const bad of ["Trek", "trek--1", "-trek", "trek-", "trek_1"]) {
    const errors = validateBrandDraft({ name: "Trek", slug: bad });
    assert.equal(errors.name, undefined);
    assert.ok(errors.slug);
  }
});

test("buildBrandCreatePayload and buildBrandUpdatePayload trim and diff fields", () => {
  assert.deepEqual(buildBrandCreatePayload({ name: "  Giant ", slug: " giant " }), {
    name: "Giant",
    slug: "giant",
  });
  const original = { name: "Giant", slug: "giant" };
  assert.equal(buildBrandUpdatePayload(original, { name: " Giant ", slug: "giant" }), null);
  assert.deepEqual(buildBrandUpdatePayload(original, { name: "Giant Pro", slug: "giant" }), {
    name: "Giant Pro",
  });
});

test("getBrandDeleteState blocks delete with inline reason when brand has products", () => {
  assert.deepEqual(getBrandDeleteState({ product_count: 0 }), {
    canDelete: true,
    reason: null,
  });
  assert.deepEqual(getBrandDeleteState({ product_count: 4 }), {
    canDelete: false,
    reason: "Còn 4 sản phẩm",
  });
});

test("extractBrandApiError preserves server 409 messages and maps 422 field errors", () => {
  const conflict = extractBrandApiError({
    status: 409,
    message: "Thương hiệu còn 2 sản phẩm.",
    errors: [{ field: "brand_id", message: "brand_has_products" }],
  });
  assert.equal(conflict.message, "Thương hiệu còn 2 sản phẩm.");
  assert.deepEqual(conflict.fieldErrors, {});

  const validation = extractBrandApiError({
    status: 422,
    message: "Invalid request data",
    errors: [{ field: "slug", message: "Invalid slug" }],
  });
  assert.equal(validation.fieldErrors.slug, "Invalid slug");
});
