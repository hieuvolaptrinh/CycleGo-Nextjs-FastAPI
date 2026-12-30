import test from "node:test";
import assert from "node:assert/strict";
import {
  applyBulkVariantUpdate,
  applyColorImagesToVariants,
  buildAtomicProductPayload,
  createEmptyProductDraft,
  estimateCombinationCount,
  generateVariantCombinations,
  hydrateDraftFromEditorData,
  MAX_VARIANT_COMBINATIONS,
  mergeCategoryAttributesIntoDraft,
  validateAtomicProductDraft,
} from "./admin-product-editor.ts";

test("generateVariantCombinations generates Cartesian product across arbitrary axes and preserves existing SKU IDs", () => {
  const existing = [
    {
      localKey: "id-101",
      id: 101,
      sku: "EBIKE-DEN-M-36V",
      options: { "Màu sắc": "Đen", Size: "M", Pin: "36V" },
      color_hex: "#111111",
      image_urls: ["/img/den.webp"],
      unit_price_minor: "15000000",
      on_hand: "8",
      is_active: true,
    },
    {
      localKey: "id-102",
      id: 102,
      sku: "EBIKE-DO-S-36V",
      options: { "Màu sắc": "Đỏ", Size: "S", Pin: "36V" },
      color_hex: "#DC2626",
      image_urls: [],
      unit_price_minor: "14500000",
      on_hand: "2",
      is_active: false,
    },
  ];

  const result = generateVariantCombinations({
    axes: [
      { id: "a1", name: "Màu sắc", values: ["Đen", "Trắng"] },
      { id: "a2", name: "Size", values: ["M", "L"] },
      { id: "a3", name: "Pin", values: ["36V", "48V"] },
    ],
    existingVariants: existing,
    existingDeletedIds: [],
    productSlug: "ebike-x1",
    defaultPriceMinor: "16000000",
    defaultOnHand: "5",
    colorMeta: {
      "Đen": { hex: "#111111", image_urls: ["/img/den-new.webp"] },
      "Trắng": { hex: "#F8FAFC", image_urls: ["/img/trang.webp"] },
    },
  });

  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.variants.length, 8);
  assert.equal(result.preservedCount, 1);
  assert.equal(result.createdCount, 7);

  // Preserved existing SKU #101 with its exact id, sku, price, stock, and image
  const preserved = result.variants.find((v) => v.id === 101);
  assert.ok(preserved);
  assert.equal(preserved.sku, "EBIKE-DEN-M-36V");
  assert.equal(preserved.unit_price_minor, "15000000");
  assert.equal(preserved.on_hand, "8");
  assert.deepEqual(preserved.image_urls, ["/img/den.webp"]);

  // Removed existing SKU #102 is tracked in deleted_variant_ids
  assert.deepEqual(result.deleted_variant_ids, [102]);

  // Newly created white variants inherit per-color images & hex
  const whiteVariant = result.variants.find((v) => v.options["Màu sắc"] === "Trắng");
  assert.ok(whiteVariant);
  assert.equal(whiteVariant.id, undefined);
  assert.equal(whiteVariant.color_hex, "#F8FAFC");
  assert.deepEqual(whiteVariant.image_urls, ["/img/trang.webp"]);
});

test("generateVariantCombinations blocks combinations exceeding 500", () => {
  const axes = [
    { id: "a1", name: "Màu sắc", values: Array.from({ length: 10 }, (_, i) => `Màu ${i + 1}`) },
    { id: "a2", name: "Size", values: Array.from({ length: 10 }, (_, i) => `Size ${i + 1}`) },
    { id: "a3", name: "Pin", values: Array.from({ length: 6 }, (_, i) => `Pin ${i + 1}`) },
  ];
  assert.equal(estimateCombinationCount(axes), 600);

  const res = generateVariantCombinations({
    axes,
    existingVariants: [],
    existingDeletedIds: [],
    productSlug: "xe-test",
    defaultPriceMinor: "1000000",
    defaultOnHand: "1",
    colorMeta: {},
  });
  assert.equal(res.ok, false);
  if (res.ok) return;
  assert.equal(res.reason, "exceeds-limit");
  assert.equal(res.totalCount, 600);
  assert.match(res.message, new RegExp(String(MAX_VARIANT_COMBINATIONS)));
});

test("applyBulkVariantUpdate and applyColorImagesToVariants update targeted subsets cleanly", () => {
  const rows = [
    {
      localKey: "r1",
      sku: "A-1",
      options: { "Màu sắc": "Đỏ", Size: "S" },
      color_hex: "#DC2626",
      image_urls: [],
      unit_price_minor: "1000",
      on_hand: "2",
      is_active: true,
    },
    {
      localKey: "r2",
      sku: "A-2",
      options: { "Màu sắc": "Xanh", Size: "M" },
      color_hex: "#2563EB",
      image_urls: [],
      unit_price_minor: "2000",
      on_hand: "4",
      is_active: true,
    },
  ];

  const bulk = applyBulkVariantUpdate(rows, new Set(["r1"]), {
    unit_price_minor: "5500000",
    on_hand: "10",
    is_active: false,
  });
  assert.equal(bulk[0].unit_price_minor, "5500000");
  assert.equal(bulk[0].on_hand, "10");
  assert.equal(bulk[0].is_active, false);
  assert.equal(bulk[1].unit_price_minor, "2000");

  const withColorImg = applyColorImagesToVariants(bulk, "Đỏ", ["/red-1.webp", "/red-2.webp"], "#ef4444");
  assert.deepEqual(withColorImg[0].image_urls, ["/red-1.webp", "/red-2.webp"]);
  assert.equal(withColorImg[0].color_hex, "#EF4444");
  assert.deepEqual(withColorImg[1].image_urls, []);
});

test("hydrateDraftFromEditorData, validateAtomicProductDraft, and buildAtomicProductPayload match shared v1 contract", () => {
  const hydrated = hydrateDraftFromEditorData({
    id: 42,
    name: "CycleGo E-Trail",
    slug: "cyclego-e-trail",
    product_type: "bicycle",
    is_active: true,
    short_description: "Xe trợ lực đường mòn",
    description: "Mô tả đầy đủ của sản phẩm.",
    version: 3,
    category_id: 7,
    brand_id: 2,
    bicycle_specs: {
      frame_material: "Nhôm 6061",
      brake_type: "Đĩa thủy lực",
      gear_count: 11,
      wheel_size_inches: "29",
    },
    image_urls: ["/hero.webp"],
    variants: [
      {
        id: 501,
        sku: "ETRAIL-DEN-M-48V",
        options: { "Màu sắc": "Đen", Size: "M", Pin: "48V 15Ah" },
        color_hex: "#1E293B",
        image_urls: ["/den.webp"],
        unit_price_minor: 28900000,
        on_hand: 6,
        is_active: true,
      },
    ],
  });

  assert.equal(hydrated.version, 3);
  assert.equal(hydrated.axes.length, 3);
  assert.equal(hydrated.variants.length, 1);

  const validation = validateAtomicProductDraft(hydrated);
  assert.equal(validation.summaryErrors.length, 0);

  const payload = buildAtomicProductPayload({ ...hydrated, deleted_variant_ids: [499] }, true);
  assert.equal(payload.version, 3);
  assert.equal(payload.short_description, "Xe trợ lực đường mòn");
  assert.equal(payload.description, "Mô tả đầy đủ của sản phẩm.");
  assert.deepEqual(payload.deleted_variant_ids, [499]);
  assert.equal(payload.variants[0].id, 501);
  assert.deepEqual(payload.variants[0].options, { "Màu sắc": "Đen", Size: "M", Pin: "48V 15Ah" });
  assert.equal(payload.variants[0].color_hex, "#1E293B");
  assert.deepEqual(payload.variants[0].image_urls, ["/den.webp"]);

  // Empty descriptions serialize as empty strings (matching ProductEditorCreate/Update str = "")
  const emptyDescPayload = buildAtomicProductPayload(
    { ...hydrated, short_description: "   ", description: "" },
    false,
  );
  assert.equal(emptyDescPayload.short_description, "");
  assert.equal(emptyDescPayload.description, "");

  // Empty draft fails validation cleanly
  const emptyValidation = validateAtomicProductDraft(createEmptyProductDraft());
  assert.ok(emptyValidation.fields.name);
  assert.ok(emptyValidation.fields.slug);
  assert.ok(emptyValidation.fields.category_id);
  assert.ok(emptyValidation.fields.variants);
});

test("mergeCategoryAttributesIntoDraft merges default category axes and color swatches without duplicates", () => {
  const base = createEmptyProductDraft();
  base.axes[0].values = ["Đen"];
  const merged = mergeCategoryAttributesIntoDraft(base, {
    "Màu sắc": ["Đen", "Đỏ"],
    Size: ["S", "M", "L"],
    Pin: ["36V 10Ah", "48V 15Ah"],
  });
  assert.deepEqual(merged.axes[0].values, ["Đen", "Đỏ"]);
  assert.deepEqual(merged.axes[1].values, ["S", "M", "L"]);
  assert.equal(merged.axes[2].name, "Pin");
  assert.deepEqual(merged.axes[2].values, ["36V 10Ah", "48V 15Ah"]);
  assert.equal(merged.colorMeta["Đỏ"].hex, "#DC2626");
});
