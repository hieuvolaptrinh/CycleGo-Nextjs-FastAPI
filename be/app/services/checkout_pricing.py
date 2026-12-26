"""The minimal shared Checkout calculation defined in docs/promotion-rules.md."""

from collections import defaultdict
from dataclasses import dataclass

from sqlalchemy.orm import Session

from app.repository.order_repository import OrderRepository, SnapshotSource
from app.repository.promotion_repository import PromotionRepository
from app.schema.order_schema import OrderDiscountInfo
from app.services.promotion_service import discount_minor


@dataclass(frozen=True)
class CheckoutPrice:
    subtotal_minor: int
    discounts: list[OrderDiscountInfo]

    @property
    def discount_minor(self) -> int:
        return sum(discount.amount_minor for discount in self.discounts)


def price_checkout(
    session: Session, user_id: int,
    sources: dict[int, SnapshotSource], quantities: dict[int, int],
) -> CheckoutPrice:
    product_quantities: dict[int, int] = defaultdict(int)
    product_totals: dict[int, int] = defaultdict(int)
    for variant_id, quantity in quantities.items():
        variant = sources[variant_id].variant
        product_quantities[variant.product_id] += quantity
        product_totals[variant.product_id] += variant.unit_price_minor * quantity
    subtotal = sum(product_totals.values())
    now = OrderRepository.database_time(session)
    promotions, links = PromotionRepository.checkout_candidates(session, now)
    spend = PromotionRepository.completed_spend(session, user_id)
    tiers = PromotionRepository.eligible_vip_tiers(session, spend)
    best: OrderDiscountInfo | None = None
    # Candidates are ordered by ID, so equal reductions retain the older offer.
    for promotion in promotions:
        if promotion.kind == "vip" and promotion.vip_tier_id not in tiers:
            continue
        requirements = links.get(promotion.id, [])
        eligible = [link.product_id for link in requirements
                    if product_quantities[link.product_id] >= link.min_quantity]
        if promotion.kind == "combo" and (not requirements or len(eligible) != len(requirements)):
            continue
        base = sum(product_totals[product_id] for product_id in eligible)
        if promotion.kind == "vip" and not requirements:
            base = subtotal
        amount = promotion.discount_value
        if promotion.discount_type == "percent":
            amount = discount_minor(base, promotion.discount_value)
        amount = min(base, amount)
        if amount > 0 and (best is None or amount > best.amount_minor):
            best = OrderDiscountInfo(
                promotion_id=promotion.id, promotion_name=promotion.name,
                promotion_kind=promotion.kind, amount_minor=amount,
            )
    return CheckoutPrice(subtotal, [best] if best else [])
