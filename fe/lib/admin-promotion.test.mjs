import test from "node:test";
import assert from "node:assert/strict";
import {
  basisPointsToPercent,
  calculateSalePreview,
  computePromotionStatus,
  filterPromotions,
  percentToBasisPoints,
  promotionFieldErrors,
  saleCreatePayload,
  saleUpdatePayload,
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
