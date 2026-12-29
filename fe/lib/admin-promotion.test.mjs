import test from "node:test";
import assert from "node:assert/strict";
import {
  basisPointsToPercent,
  calculateComboPreview,
  calculateSalePreview,
  comboCreatePayload,
  comboDraft,
  comboFieldErrors,
  comboUpdatePayload,
  computePromotionStatus,
  filterPromotions,
  parseFixedDiscountMinor,
  percentToBasisPoints,
  promotionFieldErrors,
  saleCreatePayload,
  saleUpdatePayload,
  splitComboProducts,
  validateComboDraft,
  validateSaleDraft,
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

test("computePromotionStatus resolves upcoming, active, expired, and inactive states", () => {
  assert.equal(computePromotionStatus(basePromo, new Date("2026-12-19T23:59:59Z")), "upcoming");
  assert.equal(computePromotionStatus(basePromo, new Date("2026-12-24T12:00:00Z")), "active");
  assert.equal(computePromotionStatus(basePromo, new Date("2026-12-30T00:00:01Z")), "expired");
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
  });
  assert.deepEqual(Object.keys(errors).sort(), [
    "discount_percent",
    "ends_at",
    "name",
    "product_ids",
  ]);
});

test("saleCreatePayload, saleUpdatePayload, and preview match backend basis points math", () => {
  const draft = {
    name: "  Sale Trail X1  ",
    discount_percent: "15",
    starts_at: "2026-12-24T08:00:00Z",
    ends_at: "2026-12-28T08:00:00Z",
    is_active: true,
    product_ids: [1, 1, 2],
  };
  assert.deepEqual(validateSaleDraft(draft), {});
  assert.deepEqual(saleCreatePayload(draft), {
    name: "Sale Trail X1",
    discount_type: "percent",
    discount_value: 1500,
    starts_at: "2026-12-24T08:00:00.000Z",
    ends_at: "2026-12-28T08:00:00.000Z",
    is_active: true,
    product_ids: [1, 2],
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
      },
      basePromo,
    ),
    { discount_value: 2000 },
  );
  assert.deepEqual(calculateSalePreview(4_500_000, 1000), {
    originalMinor: 4_500_000,
    discountMinor: 450_000,
    finalMinor: 4_050_000,
  });
});

test("filterPromotions filters by computed status and name/product query", () => {
  const expiredPromo = {
    ...basePromo,
    id: 8,
    name: "Sale cũ",
    starts_at: "2026-12-01T00:00:00Z",
    ends_at: "2026-12-05T00:00:00Z",
    product_ids: [3],
  };
  const names = new Map([
    [1, "Demo X1"],
    [2, "Demo Helmet"],
    [3, "Road Pro"],
  ]);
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
    promotionFieldErrors([
      { field: "discount_value", message: "Invalid value" },
      { field: "ends_at", message: "ends_at must be after starts_at" },
    ]),
    { discount_percent: "Invalid value", ends_at: "ends_at must be after starts_at" },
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
  });
  assert.deepEqual(Object.keys(missingBike), ["bicycle_id"]);
});

test("comboDraft, splitComboProducts, comboCreatePayload, and comboUpdatePayload match DH03 API", () => {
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
  assert.equal(existingDraft.discount_minor, "200000");

  const newDraft = {
    name: "  Combo Trail X1 + Mũ  ",
    discount_minor: "250000",
    starts_at: "2026-12-24T08:00:00Z",
    ends_at: "2026-12-28T08:00:00Z",
    is_active: true,
    bicycle_id: 1,
    accessory_ids: [2, 2, 3],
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
      },
      baseCombo,
    ),
    {
      discount_value: 300_000,
      product_ids: [1, 2, 3],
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
    ]),
    {
      discount_minor: "combo must use fixed discount",
      accessory_ids: "combo needs at least 2 products",
    },
  );
});
