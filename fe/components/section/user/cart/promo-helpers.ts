import type { Product } from "@/lib/storefront/catalog";
import { getPromotionProgress } from "@/lib/storefront/promotions";
import type { CartLine, Totals } from "@/lib/storefront/store";

export {
  COMBO_DISCOUNT_AMOUNT,
  PARTS_DISCOUNT_PERCENT,
  PARTS_MIN_QUANTITY,
  isBikeProduct,
  isTrailGripPedals,
  isEligibleBikePart,
} from "@/lib/storefront/promotions";

export type StorefrontProduct = Product;

export function formatProductType(type: Product["type"]) {
  return type === "bike" ? "Bike" : "Component";
}

export function getProductStartingPrice(product: Product) {
  return product.variants.length ? Math.min(...product.variants.map((variant) => variant.price)) : product.price;
}

export function analyzePromoEligibility(lines: readonly CartLine[], total: Totals) {
  return {
    ...getPromotionProgress(lines),
    hasActivePromotion: Boolean(total.promotion) && total.discount > 0,
    activePromotionName: total.promotion,
    activeDiscount: total.discount,
  };
}
