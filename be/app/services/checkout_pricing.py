"""The minimal shared Checkout calculation defined in docs/promotion-rules.md."""

from collections import defaultdict
from dataclasses import dataclass, field
from typing import Literal

from sqlalchemy.orm import Session

from app.repository.order_repository import OrderRepository, SnapshotSource
from app.repository.promotion_repository import PromotionRepository
from app.schema.order_schema import OrderDiscountInfo
from app.services.promotion_service import discount_minor

NotAppliedReason = Literal[
    "vip_tier_not_reached",
    "combo_products_missing",
    "no_eligible_items",
    "lower_than_selected",
]


@dataclass(frozen=True)
class NotAppliedPromotion:
    promotion_id: int
    promotion_name: str
    promotion_kind: Literal["sale", "combo", "vip"]
    reason: NotAppliedReason


@dataclass(frozen=True)
class CheckoutPrice:
    subtotal_minor: int
    discounts: list[OrderDiscountInfo]
    not_applied: list[NotAppliedPromotion] = field(default_factory=list)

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
    targets = PromotionRepository.variant_targets(session, [p.id for p in promotions])
    spend = PromotionRepository.completed_spend(session, user_id)
    tiers = PromotionRepository.eligible_vip_tiers(session, spend)
    # (promotion, amount, skip reason) for every candidate; the largest positive amount wins.
    scored: list[tuple] = []
    for promotion in promotions:
        if promotion.kind == "vip" and promotion.vip_tier_id not in tiers:
            scored.append((promotion, 0, "vip_tier_not_reached"))
            continue
        eligible_quantities = product_quantities
        eligible_totals = product_totals
        if targets[promotion.id]:
            eligible_quantities = defaultdict(int)
            eligible_totals = defaultdict(int)
            for vid, quantity in quantities.items():
                if vid in targets[promotion.id]:
                    variant = sources[vid].variant
                    eligible_quantities[variant.product_id] += quantity
                    eligible_totals[variant.product_id] += quantity * variant.unit_price_minor
        requirements = links.get(promotion.id, [])
        eligible = [link.product_id for link in requirements
                    if eligible_quantities[link.product_id] >= link.min_quantity]
        if promotion.kind == "combo" and (not requirements or len(eligible) != len(requirements)):
            scored.append((promotion, 0, "combo_products_missing"))
            continue
        base = sum(eligible_totals[product_id] for product_id in eligible)
        if promotion.kind == "vip" and not requirements:
            base = sum(eligible_totals.values())
        amount = promotion.discount_value
        if promotion.discount_type == "percent":
            amount = discount_minor(base, promotion.discount_value)
        amount = min(base, amount)
        scored.append((promotion, amount, None if amount > 0 else "no_eligible_items"))

    best_index = None
    for index, (_, amount, reason) in enumerate(scored):
        # Candidates are ordered by ID, so equal reductions retain the older offer.
        if reason is None and (best_index is None or amount > scored[best_index][1]):
            best_index = index
    discounts: list[OrderDiscountInfo] = []
    not_applied: list[NotAppliedPromotion] = []
    for index, (promotion, amount, reason) in enumerate(scored):
        if index == best_index:
            discounts.append(OrderDiscountInfo(
                promotion_id=promotion.id, promotion_name=promotion.name,
                promotion_kind=promotion.kind, amount_minor=amount,
            ))
            continue
        if reason is None:
            reason = "lower_than_selected"
        not_applied.append(NotAppliedPromotion(
            promotion_id=promotion.id, promotion_name=promotion.name,
            promotion_kind=promotion.kind, reason=reason,
        ))
    return CheckoutPrice(subtotal, discounts, not_applied)
