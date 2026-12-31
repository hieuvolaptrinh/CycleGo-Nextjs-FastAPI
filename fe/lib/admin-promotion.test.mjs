import test from "node:test";
import assert from "node:assert/strict";
import {
  basisPointsToPercent,
  buildPromotionPreviewPayload,
  calculateComboPreview,
  calculateSalePreview,
  calculateVipPreview,
  comboCreatePayload,
  comboDraft,
  comboFieldErrors,
  comboUpdatePayload,
  computePromotionStatus,
  filterPromotions,
  missingComboSkuProducts,
  notAppliedReasonLabel,
  parseFixedDiscountMinor,
  percentToBasisPoints,
  promotionFieldErrors,
  promotionKindLabel,
  pruneVariantIdsForProducts,
  saleCreatePayload,
  saleUpdatePayload,
  splitComboProducts,
  validateComboDraft,
  validatePromotionPreviewInput,
  validateSaleDraft,
  validateVipDraft,
  vipCreatePayload,
  vipDraft,
  vipFieldErrors,
  vipUpdatePayload,
} from "./admin-promotion.ts";

const basePromo = {
  id: 7,
  name: "Sale Cuối Năm",
  kind: "sale",
  discount_type: "percent",
  discount_value: 1000,
  starts_at: "2026-12-20T00:00:00Z",
  ends_at: "2026-12-30T00:00:00Z",
  is_active: true,
  product_ids: [1, 2],
  variant_ids: [101],
  status: "active",
};

test("percentToBasisPoints converts percentages accurately within 1..10000 bps", () => {
  assert.equal(percentToBasisPoints("10"), 1000);
  assert.equal(percentToBasisPoints("12.5"), 1250);
  assert.equal(percentToBasisPoints("12,5"), 1250);
  assert.equal(percentToBasisPoints("0.01"), 1);
  assert.equal(percentToBasisPoints("100"), 10000);
  assert.equal(percentToBasisPoints("0"), null);
  assert.equal(percentToBasisPoints("-5"), null);
  assert.equal(percentToBasisPoints("100.01"), null);
  assert.equal(basisPointsToPercent(1250), "12.5");
});

test("computePromotionStatus resolves upcoming, active, expired, open-ended, and inactive states", () => {
  assert.equal(computePromotionStatus(basePromo, new Date("2026-12-19T23:59:59Z")), "upcoming");
  assert.equal(computePromotionStatus(basePromo, new Date("2026-12-24T12:00:00Z")), "active");
  assert.equal(computePromotionStatus(basePromo, new Date("2026-12-30T00:00:01Z")), "expired");
  assert.equal(
    computePromotionStatus({ ...basePromo, ends_at: null }, new Date("2030-01-01T00:00:00Z")),
    "active",
  );
  assert.equal(
    computePromotionStatus({ ...basePromo, is_active: false }, new Date("2026-12-24T12:00:00Z")),
    "inactive",
  );
});

test("validateSaleDraft blocks invalid dates, missing products, and bad discount", () => {
  const errors = validateSaleDraft({
    name: "   ",
    discount_percent: "0",
    starts_at: "2026-12-25T10:00",
    ends_at: "2026-12-25T10:00",
    is_active: true,
    product_ids: [],
    variant_ids: [],
  });
  assert.deepEqual(Object.keys(errors).sort(), [
    "discount_percent",
    "ends_at",
    "name",
    "product_ids",
  ]);
});

test("saleCreatePayload, saleUpdatePayload, and preview match backend basis points and SKU targets", () => {
  const draft = {
    name: "  Sale Trail X1  ",
    discount_percent: "15",
    starts_at: "2026-12-24T08:00:00Z",
    ends_at: "2026-12-28T08:00:00Z",
    is_active: true,
    product_ids: [1, 1, 2],
    variant_ids: [101, 101, 102],
  };
  assert.deepEqual(validateSaleDraft(draft), {});
  assert.deepEqual(saleCreatePayload(draft), {
    name: "Sale Trail X1",
    kind: "sale",
    discount_type: "percent",
    discount_value: 1500,
    starts_at: "2026-12-24T08:00:00.000Z",
    ends_at: "2026-12-28T08:00:00.000Z",
    is_active: true,
    product_ids: [1, 2],
    variant_ids: [101, 102],
  });
  assert.deepEqual(
    saleUpdatePayload(
      {
        name: "Sale Cuối Năm",
        discount_percent: "20",
        starts_at: "2026-12-20T00:00:00Z",
        ends_at: "2026-12-30T00:00:00Z",
        is_active: true,
        product_ids: [1, 2],
        variant_ids: [],
      },
      basePromo,
    ),
    { discount_value: 2000, variant_ids: [] },
  );
  assert.deepEqual(calculateSalePreview(4_500_000, 1000), {
    originalMinor: 4_500_000,
    discountMinor: 450_000,
    finalMinor: 4_050_000,
  });
});

test("pruneVariantIdsForProducts drops SKUs from deselected products while preserving remaining ones", () => {
  const ownerMap = new Map([
    [101, 1],
    [102, 1],
    [201, 2],
  ]);
  assert.deepEqual(pruneVariantIdsForProducts([101, 201, 999], [1], ownerMap), [101, 999]);
  assert.deepEqual(pruneVariantIdsForProducts([101, 201], [], ownerMap), []);
});

test("filterPromotions filters by computed status, name, product, and VIP tier code", () => {
  const expiredPromo = {
    ...basePromo,
    id: 8,
    name: "Sale cũ",
    starts_at: "2026-12-01T00:00:00Z",
    ends_at: "2026-12-05T00:00:00Z",
    product_ids: [3],
  };
  const vipPromo = {
    ...basePromo,
    id: 9,
    name: "Đặc quyền khách thân thiết",
    kind: "vip",
    vip_tier_id: 5,
    product_ids: [],
    variant_ids: [],
  };
  const names = new Map([
    [1, "Demo X1"],
    [2, "Demo Helmet"],
    [3, "Road Pro"],
  ]);
  const tierCodes = new Map([[5, "GOLD"]]);
  const now = new Date("2026-12-24T12:00:00Z");
  assert.deepEqual(
    filterPromotions([basePromo, expiredPromo], "expired", "", names, now).map((p) => p.id),
    [8],
  );
  assert.deepEqual(
    filterPromotions([basePromo, expiredPromo], "all", "demo x1", names, now).map((p) => p.id),
    [7],
  );
  assert.deepEqual(
    filterPromotions([basePromo, vipPromo], "all", "gold", names, now, tierCodes).map((p) => p.id),
    [9],
  );
  assert.deepEqual(
    promotionFieldErrors([
      { field: "discount_value", message: "Invalid value" },
      { field: "ends_at", message: "ends_at must be after starts_at" },
      { field: "variant_ids", message: "Invalid variant" },
    ]),
    {
      discount_percent: "Invalid value",
      ends_at: "ends_at must be after starts_at",
      variant_ids: "Invalid variant",
    },
  );
});

const comboCatalog = new Map([
  [1, { id: 1, name: "DEMO-X1-M-BLK", product_type: "bicycle", min_price_minor: 5_000_000 }],
  [2, { id: 2, name: "DEMO-HELMET", product_type: "accessory", min_price_minor: 500_000 }],
  [3, { id: 3, name: "DEMO-LOCK", product_type: "accessory", min_price_minor: 250_000 }],
]);

const baseCombo = {
  id: 21,
  name: "Combo X1 + Mũ",
  kind: "combo",
  discount_type: "fixed",
  discount_value: 200_000,
  starts_at: "2026-12-20T00:00:00Z",
  ends_at: "2026-12-30T00:00:00Z",
  is_active: true,
  product_ids: [1, 2],
  variant_ids: [10, 20],
  min_quantity: 1,
  status: "active",
};

test("parseFixedDiscountMinor accepts positive safe VND integers only", () => {
  assert.equal(parseFixedDiscountMinor("200000"), 200_000);
  assert.equal(parseFixedDiscountMinor(" 1 "), 1);
  assert.equal(parseFixedDiscountMinor("0"), null);
  assert.equal(parseFixedDiscountMinor("-1000"), null);
  assert.equal(parseFixedDiscountMinor("150.5"), null);
  assert.equal(parseFixedDiscountMinor(""), null);
});

test("validateComboDraft requires 1 bicycle, at least 1 accessory, valid window and fixed discount", () => {
  const missingBoth = validateComboDraft({
    name: "   ",
    discount_minor: "0",
    starts_at: "2026-12-25T10:00",
    ends_at: "2026-12-25T09:00",
    is_active: true,
    bicycle_id: null,
    accessory_ids: [],
    variant_ids: [],
  });
  assert.deepEqual(Object.keys(missingBoth).sort(), [
    "accessory_ids",
    "bicycle_id",
    "discount_minor",
    "ends_at",
    "name",
  ]);

  const missingAccessory = validateComboDraft({
    name: "Combo thiếu phụ kiện",
    discount_minor: "100000",
    starts_at: "2026-12-25T08:00",
    ends_at: "2026-12-26T08:00",
    is_active: true,
    bicycle_id: 1,
    accessory_ids: [],
    variant_ids: [],
  });
  assert.deepEqual(Object.keys(missingAccessory), ["accessory_ids"]);

  const missingBike = validateComboDraft({
    name: "Combo thiếu xe",
    discount_minor: "100000",
    starts_at: "2026-12-25T08:00",
    ends_at: "2026-12-26T08:00",
    is_active: true,
    bicycle_id: null,
    accessory_ids: [2],
    variant_ids: [],
  });
  assert.deepEqual(Object.keys(missingBike), ["bicycle_id"]);
});

test("comboDraft, splitComboProducts, comboCreatePayload, and comboUpdatePayload support variant_ids", () => {
  const split = splitComboProducts([1, 2, 3, 99], comboCatalog);
  assert.deepEqual(
    split.bicycles.map((item) => item.id),
    [1],
  );
  assert.deepEqual(
    split.accessories.map((item) => item.id),
    [2, 3],
  );
  assert.deepEqual(split.unknownIds, [99]);

  const existingDraft = comboDraft(baseCombo, comboCatalog);
  assert.equal(existingDraft.bicycle_id, 1);
  assert.deepEqual(existingDraft.accessory_ids, [2]);
  assert.deepEqual(existingDraft.variant_ids, [10, 20]);
  assert.equal(existingDraft.discount_minor, "200000");

  const newDraft = {
    name: "  Combo Trail X1 + Mũ  ",
    discount_minor: "250000",
    starts_at: "2026-12-24T08:00:00Z",
    ends_at: "2026-12-28T08:00:00Z",
    is_active: true,
    bicycle_id: 1,
    accessory_ids: [2, 2, 3],
    variant_ids: [10, 20, 20],
  };
  assert.deepEqual(validateComboDraft(newDraft), {});
  assert.deepEqual(comboCreatePayload(newDraft), {
    name: "Combo Trail X1 + Mũ",
    kind: "combo",
    discount_type: "fixed",
    discount_value: 250_000,
    starts_at: "2026-12-24T08:00:00.000Z",
    ends_at: "2026-12-28T08:00:00.000Z",
    is_active: true,
    product_ids: [1, 2, 3],
    variant_ids: [10, 20],
    min_quantity: 1,
  });

  assert.deepEqual(
    comboUpdatePayload(
      {
        name: "Combo X1 + Mũ",
        discount_minor: "300000",
        starts_at: "2026-12-20T00:00:00Z",
        ends_at: "2026-12-30T00:00:00Z",
        is_active: true,
        bicycle_id: 1,
        accessory_ids: [2, 3],
        variant_ids: [10],
      },
      baseCombo,
    ),
    {
      discount_value: 300_000,
      product_ids: [1, 2, 3],
      variant_ids: [10],
    },
  );
});

test("calculateComboPreview computes sample cart totals and caps discount at subtotal", () => {
  assert.deepEqual(calculateComboPreview(5_000_000, [500_000, 250_000], 200_000), {
    subtotalMinor: 5_750_000,
    discountMinor: 200_000,
    finalMinor: 5_550_000,
    missingPrices: 0,
    exceedsSubtotal: false,
  });

  assert.deepEqual(calculateComboPreview(300_000, [100_000], 500_000), {
    subtotalMinor: 400_000,
    discountMinor: 400_000,
    finalMinor: 0,
    missingPrices: 0,
    exceedsSubtotal: true,
  });

  assert.deepEqual(calculateComboPreview(5_000_000, [null], 100_000), {
    subtotalMinor: 5_000_000,
    discountMinor: 100_000,
    finalMinor: 4_900_000,
    missingPrices: 1,
    exceedsSubtotal: false,
  });

  assert.deepEqual(
    comboFieldErrors([
      { field: "discount_value", message: "combo must use fixed discount" },
      { field: "product_ids", message: "combo needs at least 2 products" },
      { field: "variant_ids", message: "SKU không hợp lệ" },
    ]),
    {
      discount_minor: "combo must use fixed discount",
      accessory_ids: "combo needs at least 2 products",
      variant_ids: "SKU không hợp lệ",
    },
  );
});

test("VIP promotion draft, validation, create/update payloads, and preview match 41ec9ce contract", () => {
  const existingVip = {
    id: 31,
    name: "VIP Vàng 10%",
    kind: "vip",
    discount_type: "percent",
    discount_value: 1000,
    starts_at: "2026-12-01T00:00:00Z",
    ends_at: null,
    is_active: true,
    product_ids: [],
    variant_ids: [],
    vip_tier_id: 2,
    min_quantity: 1,
    status: "active",
  };

  const loaded = vipDraft(existingVip, 1);
  assert.equal(loaded.vip_tier_id, 2);
  assert.equal(loaded.discount_type, "percent");
  assert.equal(loaded.discount_value_input, "10");
  assert.equal(loaded.scope_mode, "all");
  assert.equal(loaded.ends_at, "");

  // Editing open-ended VIP promo allows blank ends_at
  assert.deepEqual(
    validateVipDraft(loaded, { isEditing: true, originalEndsAt: null }),
    {},
  );

  // Creating new VIP promo requires tier, valid discount, and ends_at > starts_at
  const invalidNew = validateVipDraft({
    name: "",
    vip_tier_id: null,
    discount_type: "fixed",
    discount_value_input: "0",
    starts_at: "2026-12-25T10:00",
    ends_at: "",
    is_active: true,
    scope_mode: "targeted",
    product_ids: [],
    variant_ids: [],
  });
  assert.deepEqual(Object.keys(invalidNew).sort(), [
    "discount_value_input",
    "ends_at",
    "name",
    "product_ids",
    "vip_tier_id",
  ]);

  const createDraft = {
    name: "  Ưu đãi VIP Bạch Kim  ",
    vip_tier_id: 3,
    discount_type: "fixed",
    discount_value_input: "350000",
    starts_at: "2026-12-24T08:00:00Z",
    ends_at: "2027-01-24T08:00:00Z",
    is_active: true,
    scope_mode: "targeted",
    product_ids: [1, 2],
    variant_ids: [101],
  };
  assert.deepEqual(validateVipDraft(createDraft), {});
  assert.deepEqual(vipCreatePayload(createDraft), {
    name: "Ưu đãi VIP Bạch Kim",
    kind: "vip",
    vip_tier_id: 3,
    discount_type: "fixed",
    discount_value: 350_000,
    starts_at: "2026-12-24T08:00:00.000Z",
    ends_at: "2027-01-24T08:00:00.000Z",
    is_active: true,
    product_ids: [1, 2],
    variant_ids: [101],
    min_quantity: 1,
  });

  // Update payload never includes discount_type and sends only changed fields
  const patch = vipUpdatePayload(
    {
      ...loaded,
      vip_tier_id: 4,
      discount_value_input: "15",
      scope_mode: "targeted",
      product_ids: [1],
      variant_ids: [101],
    },
    existingVip,
  );
  assert.deepEqual(patch, {
    vip_tier_id: 4,
    discount_value: 1500,
    product_ids: [1],
    variant_ids: [101],
  });
  assert.equal("discount_type" in patch, false);

  assert.deepEqual(calculateVipPreview(5_000_000, "percent", 1200), {
    subtotalMinor: 5_000_000,
    discountMinor: 600_000,
    finalMinor: 4_400_000,
  });
  assert.deepEqual(calculateVipPreview(200_000, "fixed", 500_000), {
    subtotalMinor: 200_000,
    discountMinor: 200_000,
    finalMinor: 0,
  });

  assert.deepEqual(
    vipFieldErrors([
      { field: "vip_tier_id", message: "Hạng VIP không tồn tại" },
      { field: "discount_value", message: "Giá trị giảm không hợp lệ" },
      { field: "variant_ids", message: "SKU không thuộc sản phẩm" },
    ]),
    {
      vip_tier_id: "Hạng VIP không tồn tại",
      discount_value_input: "Giá trị giảm không hợp lệ",
      variant_ids: "SKU không thuộc sản phẩm",
    },
  );
});

test("promotion preview input validation, payload builder, and Vietnamese labels work accurately", () => {
  assert.ok(validatePromotionPreviewInput(null, [{ variant_id: 1, quantity: 1 }]));
  assert.ok(validatePromotionPreviewInput(2, []));
  assert.ok(
    validatePromotionPreviewInput(2, [
      { variant_id: 10, quantity: 1 },
      { variant_id: 10, quantity: 2 },
    ]),
  );
  assert.ok(validatePromotionPreviewInput(2, [{ variant_id: 10, quantity: 0 }]));
  assert.equal(
    validatePromotionPreviewInput(2, [
      { variant_id: 10, quantity: 2 },
      { variant_id: 11, quantity: 1 },
    ]),
    null,
  );
  assert.deepEqual(
    buildPromotionPreviewPayload(2, [{ variant_id: 10, quantity: 2 }]),
    { customer_id: 2, items: [{ variant_id: 10, quantity: 2 }] },
  );
  assert.equal(promotionKindLabel("vip"), "Ưu đãi VIP");
  assert.match(notAppliedReasonLabel("vip_tier_not_reached"), /VIP/);
  assert.match(notAppliedReasonLabel("combo_products_missing"), /combo/i);
  assert.match(notAppliedReasonLabel("lower_than_selected"), /thấp hơn/);
});

test("missingComboSkuProducts flags combo products lacking targeted SKUs when SKU targeting is active", () => {
  const variantOwner = new Map([
    [101, 10],
    [102, 10],
    [201, 20],
  ]);
  assert.deepEqual(missingComboSkuProducts([10, 20], [], variantOwner), []);
  assert.deepEqual(missingComboSkuProducts([10, 20], [101], variantOwner), [20]);
  assert.deepEqual(missingComboSkuProducts([10, 20], [101, 201], variantOwner), []);
});

test("pruneVariantIdsForProducts drops unknown orphan variants once all selected products loaded", () => {
  const loadedMap = new Map([[101, 1]]);
  assert.deepEqual(pruneVariantIdsForProducts([101, 999], [1], loadedMap, false), [101, 999]);
  assert.deepEqual(pruneVariantIdsForProducts([101, 999], [1], loadedMap, true), [101]);
});

test("update payload builders ignore product_ids order differences and unchanged minute-precision dates", () => {
  const comboWithSeconds = {
    id: 12,
    name: "Combo Trail",
    kind: "combo",
    discount_type: "fixed",
    discount_value: 200_000,
    starts_at: "2026-12-20T08:15:42Z",
    ends_at: "2026-12-30T17:45:19Z",
    is_active: true,
    product_ids: [3, 10],
    variant_ids: [],
    status: "active",
  };
  const productsMap = new Map([
    [10, { id: 10, product_type: "bicycle" }],
    [3, { id: 3, product_type: "accessory" }],
  ]);
  const draft = comboDraft(comboWithSeconds, productsMap);
  assert.deepEqual(comboUpdatePayload(draft, comboWithSeconds), {});
});
