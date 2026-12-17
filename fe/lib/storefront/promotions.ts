import type { Product } from "./catalog";
import type { CartLine } from "./store";

export const COMBO_DISCOUNT_AMOUNT = 200_000;
export const PARTS_DISCOUNT_PERCENT = 10;
export const PARTS_MIN_QUANTITY = 2;

export const isBikeProduct = (product: Product) => product.type === "bike";
export const isTrailGripPedals = (product: Product) => product.slug === "trailgrip-platform-pedals";
export const isEligibleBikePart = (product: Product) => product.promotionEligible;

export function getPromotionProgress(lines: readonly CartLine[]) {
  const eligibleLines = lines.filter(({ product }) => isEligibleBikePart(product));
  const partsQuantity = eligibleLines.reduce((sum, line) => sum + line.quantity, 0);
  const hasBike = lines.some(({ product }) => isBikeProduct(product));
  const hasTrailGripPedals = lines.some(({ product }) => isTrailGripPedals(product));
  const partsDealQualified = partsQuantity >= PARTS_MIN_QUANTITY;
  const comboDealQualified = hasBike && hasTrailGripPedals;
  return {
    partsQuantity,
    partsRemaining: Math.max(0, PARTS_MIN_QUANTITY - partsQuantity),
    hasBike,
    hasTrailGripPedals,
    partsDealQualified,
    comboDealQualified,
    bothQualified: partsDealQualified && comboDealQualified,
    estimatedPartsSavings: partsDealQualified
      ? Math.round(eligibleLines.reduce((sum, line) => sum + line.lineTotal, 0) * PARTS_DISCOUNT_PERCENT / 100)
      : 0,
    estimatedComboSavings: comboDealQualified ? COMBO_DISCOUNT_AMOUNT : 0,
  };
}
