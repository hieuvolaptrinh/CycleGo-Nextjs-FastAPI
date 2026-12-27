import test from "node:test";
import assert from "node:assert/strict";
import {
  canRestoreProduct,
  formatImageUrlList,
  MAX_IMAGE_FILE_BYTES,
  parseImageUrlList,
  productAction,
  productDraft,
  productFieldErrors,
  productListPath,
  productPayload,
  productStockMetrics,
  validateImageFile,
  validateProduct,
} from "./admin-product.ts";

const bike = {
  id: 1, name: "Trail", slug: "trail", product_type: "bicycle", is_active: true,
  category: { id: 2 }, brand: { id: 3 }, min_price_minor: 1500000, max_price_minor: 2000000,
  image_urls: ["/trail.webp"], bicycle_specs: { gear_count: 12, wheel_size_inches: "27.50", frame_material: "Nhôm", brake_type: "Đĩa" },
};

test("search trims and encodes the query independently of pagination", () => {
  const params = new URLSearchParams(productListPath("  Xe & phụ kiện  ", 3).split("?")[1]);
  assert.deepEqual(Object.fromEntries(params), { page: "3", page_size: "12", q: "Xe & phụ kiện" });
  assert.equal(productListPath(" ", 1), "products?page=1&page_size=12");
});

test("ordered products can only be hidden once and hidden products can be restored", () => {
  assert.equal(productAction({ has_orders: true, is_active: true }), "hide");
  assert.equal(productAction({ has_orders: true, is_active: false }), null);
  assert.equal(productAction({ has_orders: false, is_active: true }), "delete");
  assert.equal(canRestoreProduct({ is_active: false }), true);
  assert.equal(canRestoreProduct({ is_active: true }), false);
});

test("productStockMetrics normalizes optional stock counts to non-negative integers", () => {
  assert.deepEqual(productStockMetrics({ variant_count: 3, total_on_hand: 10, total_available: 8 }), {
    variants: 3, onHand: 10, available: 8,
  });
  assert.deepEqual(productStockMetrics({ variant_count: 0 }), {
    variants: 0, onHand: 0, available: 0,
  });
});

test("empty draft reports each required field, retaining the other input", () => {
  const draft = { ...productDraft(null), brake_type: "Đĩa" };
  assert.deepEqual(Object.keys(validateProduct(draft)).sort(), ["category_id", "name", "slug", "unit_price_minor"]);
  assert.equal(draft.brake_type, "Đĩa");
});

test("accessories omit bike specs and allow zero price", () => {
  const draft = { ...productDraft(bike), product_type: "accessory", unit_price_minor: "0", gear_count: "-3", brand_id: "" };
  assert.deepEqual(validateProduct(draft), {});
  const payload = productPayload(draft, null);
  assert.equal(payload.unit_price_minor, 0);
  assert.equal(payload.product_type, "accessory");
  assert.equal(payload.brand_id, null);
  assert.equal(Object.hasOwn(payload, "bicycle_specs"), false);
});

test("invalid price, bicycle measurements and image links report specific fields", () => {
  const draft = { ...productDraft(bike), unit_price_minor: "-1", wheel_size_inches: "-20", gear_count: "1.2", image_urls: "https://example.test/bad url" };
  assert.deepEqual(Object.keys(validateProduct(draft)).sort(), ["gear_count", "image_urls", "unit_price_minor", "wheel_size_inches"]);
  assert.ok(validateProduct({ ...draft, image_urls: "//example.test/missing-protocol" }).image_urls);
});

test("a rename preserves SKU-specific prices, existing specs, and pictures", () => {
  assert.deepEqual(productPayload({ ...productDraft(bike), name: "Trail Pro", unit_price_minor: "01500000" }, bike), { name: "Trail Pro" });
  assert.deepEqual(productPayload(productDraft(bike), bike), {});
  const noVariants = { ...bike, min_price_minor: null };
  assert.deepEqual(validateProduct(productDraft(noVariants), noVariants), {});
});

test("editing one spec sends all specs, clearing brand and pictures is explicit", () => {
  const draft = { ...productDraft(bike), gear_count: "21", image_urls: "", brand_id: "" };
  assert.deepEqual(productPayload(draft, bike), { bicycle_specs: { ...bike.bicycle_specs, gear_count: 21 }, image_urls: [], brand_id: null });
});

test("FastAPI 422 paths map to the corresponding form controls", () => {
  assert.deepEqual(productFieldErrors([
    { field: "bicycle_specs.gear_count", message: "Invalid gear count" },
    { field: "image_urls.0", message: "Invalid URL" },
    { field: "slug", message: "Invalid slug" },
    { field: null, message: "Invalid request" },
  ]), { gear_count: "Invalid gear count", image_urls: "Invalid URL", slug: "Invalid slug" });
});

test("validateImageFile accepts JPG/PNG/WebP up to 5 MB and rejects invalid or oversized files", () => {
  assert.equal(validateImageFile({ type: "image/png", size: 1024 }), null);
  assert.equal(validateImageFile({ type: "image/jpeg", size: MAX_IMAGE_FILE_BYTES }), null);
  assert.equal(validateImageFile({ type: "image/webp", size: 2048 }), null);
  assert.ok(validateImageFile({ type: "application/pdf", size: 1024 }));
  assert.ok(validateImageFile({ type: "image/png", size: 0 }));
  assert.ok(validateImageFile({ type: "image/png", size: MAX_IMAGE_FILE_BYTES + 1 }));
});

test("parseImageUrlList and formatImageUrlList round-trip uploaded image URLs", () => {
  assert.deepEqual(parseImageUrlList(" https://cdn.test/a.png \n\n/b.webp "), [
    "https://cdn.test/a.png",
    "/b.webp",
  ]);
  assert.equal(formatImageUrlList(["https://cdn.test/a.png", "/b.webp"]), "https://cdn.test/a.png\n/b.webp");
});
