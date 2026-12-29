import type { NotAppliedReason, PromotionKind } from "./api/cart";

export function promotionKindLabel(kind: PromotionKind): string {
  switch (kind) {
    case "sale":
      return "Sale theo đợt";
    case "combo":
      return "Combo";
    case "vip":
      return "Ưu đãi VIP";
  }
}

export function notAppliedReasonLabel(reason: NotAppliedReason): string {
  switch (reason) {
    case "vip_tier_not_reached":
      return "Chưa đạt hạng VIP để nhận ưu đãi này.";
    case "combo_products_missing":
      return "Chưa có đủ sản phẩm trong combo.";
    case "no_eligible_items":
      return "Giỏ hàng chưa có sản phẩm thuộc ưu đãi này.";
    case "lower_than_selected":
      return "Ưu đãi khác đang giảm nhiều hơn.";
  }
}
