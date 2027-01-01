import test from "node:test";
import assert from "node:assert/strict";
import {
  applyBulkVariantUpdate,
  applyColorImagesToVariants,
  buildAtomicProductPayload,
  createEmptyProductDraft,
  estimateCombinationCount,
  filterCategoriesForProductType,
  generateVariantCombinations,
  hydrateDraftFromEditorData,
  inferCategoryProductType,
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

function variant(overrides = {}) {
  return {
    localKey: "id-1", id: 1, sku: "RED-M", options: { "Màu sắc": "Đỏ", Size: "M" },
    color_hex: "#FF0000", image_urls: ["/red.webp"], unit_price_minor: "1000",
    on_hand: "2", is_active: true, ...overrides,
  };
}

function validDraft(variants = [variant()]) {
  return { ...createEmptyProductDraft(), name: "Xe thử", slug: "xe-thu", category_id: "1", variants };
}

test("bulk apply with no filtered matches never changes other stock or prices", () => {
  const rows = [variant()];
  assert.deepEqual(applyBulkVariantUpdate(rows, new Set(), { on_hand: "0" }), rows);
  assert.equal(applyBulkVariantUpdate(rows, null, { on_hand: "0" })[0].on_hand, "0");
});

test("automatic color sync preserves SKU-only photos, order and other colors", () => {
  const rows = [variant({ image_urls: ["/private.webp", "/red.webp"] }),
    variant({ localKey: "white", options: { "Màu sắc": "Trắng" }, image_urls: ["/white.webp"] })];
  const added = applyColorImagesToVariants(rows, "Đỏ", ["/red.webp", "/new.webp"], "#FF0000", ["/red.webp"]);
  assert.deepEqual(added[0].image_urls, ["/private.webp", "/red.webp", "/new.webp"]);
  assert.equal(added[1], rows[1]);
  const removed = applyColorImagesToVariants(added, "Đỏ", ["/new.webp"], "#FF0000", ["/red.webp", "/new.webp"]);
  assert.deepEqual(removed[0].image_urls, ["/private.webp", "/new.webp"]);
  assert.deepEqual(applyColorImagesToVariants(rows, "Đỏ", ["/new.webp"])[0].image_urls, ["/new.webp"]);
});

test("reloading derives color gallery from shared photos without copying another SKU's photos", () => {
  const draft = validDraft([
    variant({ image_urls: ["/private-m.webp", "/red.webp"] }),
    variant({ id: 2, sku: "RED-L", options: { "Màu sắc": "Đỏ", Size: "L" }, image_urls: ["/red.webp", "/private-l.webp"] }),
  ]);
  const hydrated = hydrateDraftFromEditorData({ ...buildAtomicProductPayload(draft, false), id: 1, version: 1 });
  assert.deepEqual(hydrated.colorMeta["Đỏ"].image_urls, ["/red.webp"]);
  assert.deepEqual(hydrated.variants[0].image_urls, ["/private-m.webp", "/red.webp"]);
  const withEmpty = hydrateDraftFromEditorData({ ...buildAtomicProductPayload(draft, false), id: 1,
    variants: [variant(), variant({ image_urls: [] })] });
  assert.deepEqual(withEmpty.colorMeta["Đỏ"].image_urls, []);
});

test("color and size aliases round-trip to backend names while preserving SKU identity", () => {
  const row = variant({ options: { colour: "Đỏ", " kích cỡ ": "M", Pin: "36V" } });
  const draft = validDraft([row]);
  const payload = buildAtomicProductPayload(draft, true);
  assert.deepEqual(payload.variants[0].options, { "Màu sắc": "Đỏ", Size: "M", Pin: "36V" });
  const merged = mergeCategoryAttributesIntoDraft(createEmptyProductDraft(), { color: ["Đỏ"], size: ["M"] });
  assert.equal(merged.axes.length, 2);
  const result = generateVariantCombinations({ axes: [...merged.axes, { id: "pin", name: "Pin", values: ["36V"] }],
    existingVariants: [row], existingDeletedIds: [], productSlug: "xe", defaultPriceMinor: "0", defaultOnHand: "0", colorMeta: {} });
  assert.equal(result.ok, true);
  assert.equal(result.variants[0].id, row.id);
  assert.equal(result.variants[0].sku, row.sku);
  assert.deepEqual(result.deleted_variant_ids, []);
});

test("duplicate axis aliases are rejected before generation can discard an axis", () => {
  const result = generateVariantCombinations({ axes: [
    { id: "a", name: "Màu sắc", values: ["Đỏ"] }, { id: "b", name: "color", values: ["Trắng"] },
  ], existingVariants: [], existingDeletedIds: [], productSlug: "xe", defaultPriceMinor: "0", defaultOnHand: "0", colorMeta: {} });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "invalid-axes");
  const validation = validateAtomicProductDraft(validDraft([variant({ options: { color: "Đỏ", "Màu sắc": "Trắng" } })]));
  assert.ok(validation.variantErrors["id-1"].options);
});

test("duplicate combinations and more than 20 SKU images are caught before save", () => {
  const result = validateAtomicProductDraft(validDraft([
    variant(), variant({ localKey: "new", sku: "OTHER", options: { color: "Đỏ", size: "M" },
      image_urls: Array.from({ length: 21 }, (_, i) => `/image-${i}.webp`) }),
  ]));
  assert.match(result.variantErrors.new.options, /trùng/);
  assert.match(result.variantErrors.new.image_urls, /20/);
  const defaultRows = validateAtomicProductDraft(validDraft([
    variant({ options: {} }), variant({ localKey: "new", sku: "OTHER", options: {} }),
  ]));
  assert.match(defaultRows.variantErrors.new.options, /trùng/);
});

test("save errors distinguish version conflicts from business conflicts and preserve 404 messages", async () => {
  const { productEditorSaveError } = await import("./admin-product-editor.ts");
  for (const message of ["Trùng đường dẫn, SKU hoặc tổ hợp thuộc tính", "Biến thể đang được sử dụng, hãy tắt biến thể", "Tồn kho thấp hơn số lượng đang giữ"]) {
    const result = productEditorSaveError({ status: 409, message }, []);
    assert.equal(result.versionConflict, false);
    assert.equal(result.message, message);
  }
  assert.equal(productEditorSaveError({ status: 409, message: "Sản phẩm đã thay đổi, hãy tải lại" }, []).versionConflict, true);
  assert.equal(productEditorSaveError({ status: 404, message: "Không tìm thấy danh mục" }, []).message, "Không tìm thấy danh mục");
});

test("API validation maps submitted variant indexes and nested fields to form errors", async () => {
  const { productEditorSaveError } = await import("./admin-product-editor.ts");
  const result = productEditorSaveError({ status: 422, message: "Invalid request data", errors: [
    { field: "variants.1.on_hand", message: "Invalid stock" },
    { field: "variants.1.image_urls.0", message: "Invalid URL" },
    { field: "bicycle_specs.gear_count", message: "Invalid gears" },
    { field: "slug", message: "Invalid slug" },
  ] }, [variant(), variant({ localKey: "row-27", sku: "RED-L" })]);
  assert.equal(result.variantErrors["row-27"].on_hand, "Invalid stock");
  assert.equal(result.variantErrors["row-27"].image_urls, "Invalid URL");
  assert.equal(result.fields.gear_count, "Invalid gears");
  assert.equal(result.fields.slug, "Invalid slug");
  assert.match(result.message, /RED-L/);
});

test("NFD Unicode color and size axis names are recognized immediately", async () => {
  const { isColorAxisName, isSizeAxisName } = await import("./variant-options.ts");
  assert.equal(isColorAxisName("Màu sắc".normalize("NFD")), true);
  assert.equal(isColorAxisName("màu".normalize("NFD")), true);
  assert.equal(isSizeAxisName("Kích cỡ".normalize("NFD")), true);
  assert.equal(isSizeAxisName("kích thước".normalize("NFD")), true);
});

test("pickNextUnusedOptions selects first unused combination and flags exhausted state", async () => {
  const { pickNextUnusedOptions } = await import("./admin-product-editor.ts");
  const axes = [
    { id: "c", name: "Màu sắc", values: ["Đỏ", "Đen"] },
    { id: "s", name: "Size", values: ["M", "L"] },
  ];
  const first = pickNextUnusedOptions(axes, [variant({ options: { "Màu sắc": "Đỏ", Size: "M" } })]);
  assert.equal(first.exhausted, false);
  assert.deepEqual(first.options, { "Màu sắc": "Đỏ", Size: "L" });

  const all = [
    { options: { "Màu sắc": "Đỏ", Size: "M" } },
    { options: { "Màu sắc": "Đỏ", Size: "L" } },
    { options: { "Màu sắc": "Đen", Size: "M" } },
    { options: { "Màu sắc": "Đen", Size: "L" } },
  ];
  const exhausted = pickNextUnusedOptions(axes, all);
  assert.equal(exhausted.exhausted, true);
  assert.deepEqual(exhausted.options, { "Màu sắc": "Đỏ", Size: "M" });
});

test("inferCategoryProductType classifies CycleGo bicycle, accessory, and custom categories", () => {
  assert.equal(inferCategoryProductType({ name: "Xe địa hình", slug: "xe-dia-hinh" }), "bicycle");
  assert.equal(inferCategoryProductType({ name: "Xe đạp đường trường", slug: "xe-dap-duong-truong" }), "bicycle");
  assert.equal(inferCategoryProductType({ name: "Xe đạp Gravel", slug: "xe-dap-gravel" }), "bicycle");
  assert.equal(inferCategoryProductType({ name: "Xe đạp thành phố", slug: "xe-dap-thanh-pho" }), "bicycle");
  assert.equal(inferCategoryProductType({ name: "Phụ kiện", slug: "phu-kien" }), "accessory");
  assert.equal(inferCategoryProductType({ name: "Linh kiện", slug: "linh-kien" }), "accessory");
  assert.equal(inferCategoryProductType({ name: "Phụ kiện xe đạp", slug: "phu-kien-xe-dap" }), "accessory");
  assert.equal(inferCategoryProductType({ name: "Hàng mới về", slug: "hang-moi-ve" }), null);
});

test("filterCategoriesForProductType hides incompatible categories unless currently selected on legacy product", () => {
  const categories = [
    { id: 1, name: "Xe địa hình", slug: "xe-dia-hinh" },
    { id: 2, name: "Xe đạp Gravel", slug: "xe-dap-gravel" },
    { id: 6, name: "Phụ kiện", slug: "phu-kien" },
    { id: 7, name: "Linh kiện", slug: "linh-kien" },
    { id: 9, name: "Khuyến mãi", slug: "khuyen-mai" },
  ];

  const bikeChoices = filterCategoriesForProductType(categories, "bicycle");
  assert.deepEqual(bikeChoices.map((c) => [c.id, c.mismatched]), [
    [1, false],
    [2, false],
    [9, false],
  ]);

  const legacyMismatchedBike = filterCategoriesForProductType(categories, "bicycle", "6");
  assert.deepEqual(legacyMismatchedBike.map((c) => [c.id, c.mismatched]), [
    [1, false],
    [2, false],
    [6, true],
    [9, false],
  ]);

  const accessoryChoices = filterCategoriesForProductType(categories, "accessory");
  assert.deepEqual(accessoryChoices.map((c) => [c.id, c.mismatched]), [
    [6, false],
    [7, false],
    [9, false],
  ]);
});

test("validateAtomicProductDraft rejects category mismatched with product_type", () => {
  const categories = [
    { id: 1, name: "Xe địa hình", slug: "xe-dia-hinh" },
    { id: 6, name: "Phụ kiện", slug: "phu-kien" },
    { id: 9, name: "Khuyến mãi", slug: "khuyen-mai" },
  ];

  const base = {
    ...createEmptyProductDraft(),
    name: "Test Bike",
    slug: "test-bike",
    variants: [variant()],
  };

  const bikeInAccessory = validateAtomicProductDraft({ ...base, product_type: "bicycle", category_id: "6" }, categories);
  assert.match(bikeInAccessory.fields.category_id ?? "", /Phụ kiện/);
  assert.ok(bikeInAccessory.summaryErrors.length > 0);

  const accessoryInBike = validateAtomicProductDraft({ ...base, product_type: "accessory", category_id: "1" }, categories);
  assert.match(accessoryInBike.fields.category_id ?? "", /Xe địa hình/);

  const validBike = validateAtomicProductDraft({ ...base, product_type: "bicycle", category_id: "1" }, categories);
  assert.equal(validBike.fields.category_id, undefined);
  assert.equal(validBike.summaryErrors.length, 0);

  const customCategory = validateAtomicProductDraft({ ...base, product_type: "bicycle", category_id: "9" }, categories);
  assert.equal(customCategory.fields.category_id, undefined);
  assert.equal(customCategory.summaryErrors.length, 0);
});

test("BUG-007: empty default price stays blank and active SKUs require price > 0", () => {
  const generated = generateVariantCombinations({
    axes: [{ id: "c", name: "Màu sắc", values: ["Đỏ"] }],
    existingVariants: [],
    existingDeletedIds: [],
    productSlug: "xe-moi",
    defaultPriceMinor: "",
    defaultOnHand: "3",
    colorMeta: {},
  });
  assert.equal(generated.ok, true);
  if (!generated.ok) return;
  assert.equal(generated.variants[0].unit_price_minor, "");

  const blankPrice = validateAtomicProductDraft(validDraft([variant({ unit_price_minor: "" })]));
  assert.match(blankPrice.variantErrors["id-1"].unit_price_minor ?? "", /Nhập giá bán/);
  assert.ok(blankPrice.summaryErrors.length > 0);

  const activeZero = validateAtomicProductDraft(validDraft([variant({ unit_price_minor: "0", is_active: true })]));
  assert.match(activeZero.variantErrors["id-1"].unit_price_minor ?? "", /lớn hơn 0/);
  assert.ok(activeZero.summaryErrors.length > 0);

  const hiddenDraftZero = validateAtomicProductDraft({
    ...validDraft([variant({ unit_price_minor: "0", is_active: true })]),
    is_active: false,
  });
  assert.equal(hiddenDraftZero.variantErrors["id-1"], undefined);
  assert.equal(hiddenDraftZero.summaryErrors.length, 0);

  const inactiveVariantZero = validateAtomicProductDraft(
    validDraft([variant({ unit_price_minor: "0", is_active: false })]),
  );
  assert.equal(inactiveVariantZero.variantErrors["id-1"], undefined);
  assert.equal(inactiveVariantZero.summaryErrors.length, 0);
});
