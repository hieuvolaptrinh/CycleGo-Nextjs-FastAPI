import test from "node:test";
import assert from "node:assert/strict";
import { notAppliedReasonLabel, promotionKindLabel } from "./promotion-reasons.ts";

test("every not-applied reason has a Vietnamese label", () => {
  for (const reason of ["vip_tier_not_reached", "combo_products_missing", "no_eligible_items", "lower_than_selected"]) {
    assert.ok(notAppliedReasonLabel(reason).length > 0, reason);
  }
});

test("promotion kinds map to distinct labels", () => {
  const labels = ["sale", "combo", "vip"].map(promotionKindLabel);
  assert.equal(new Set(labels).size, 3);
});
