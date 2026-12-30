from dataclasses import dataclass
from datetime import datetime

from app.core.exceptions_handler import ConflictError, NotFoundError, ValidationError
from app.model.promotion import Promotion
from app.model.product_variant import ProductVariant
from app.repository.promotion_repository import PromotionRepository, SaleVariant
from app.schema.promotion_schema import (
    MIN_COMBO_PRODUCTS,
    PromotionAdminInfo,
    PromotionAdminPage,
    PromotionCreate,
    PromotionPatch,
    PromotionStatus,
    PublicPromotion,
    VariantPrice,
    discount_error,
    window_error,
)

BASIS_POINTS_DIVISOR = 10_000


@dataclass(frozen=True)
class PriceQuote:
    original_price_minor: int
    discount_minor: int
    final_price_minor: int
    promotion_id: int | None
    promotion_name: str | None


def discount_minor(unit_price_minor: int, discount_value: int) -> int:
    return unit_price_minor * discount_value // BASIS_POINTS_DIVISOR


def pick_best_sale(
    unit_price_minor: int, promotions: list[Promotion]
) -> tuple[Promotion, int] | None:
    """Largest discount wins; on a tie the lower promotion id wins."""
    best: tuple[Promotion, int] | None = None
    for promotion in sorted(promotions, key=lambda p: p.id):
        amount = discount_minor(unit_price_minor, promotion.discount_value)
        if amount > 0 and (best is None or amount > best[1]):
            best = (promotion, amount)
    return best


def promotion_status(promotion: Promotion, now: datetime) -> PromotionStatus:
    if not promotion.is_active:
        return "inactive"
    if now < promotion.starts_at:
        return "upcoming"
    if promotion.ends_at is not None and now > promotion.ends_at:
        return "expired"
    return "active"


def to_admin_info(
    promotion: Promotion, links: list[tuple[int, int]], now: datetime, variant_ids=()
) -> PromotionAdminInfo:
    # One min_quantity is shared by all products of a promotion (set on create/patch).
    return PromotionAdminInfo(
        id=promotion.id,
        name=promotion.name,
        kind=promotion.kind,
        discount_type=promotion.discount_type,
        discount_value=promotion.discount_value,
        starts_at=promotion.starts_at,
        ends_at=promotion.ends_at,
        is_active=promotion.is_active,
        product_ids=[product_id for product_id, _ in links],
        variant_ids=sorted(variant_ids), vip_tier_id=promotion.vip_tier_id,
        min_quantity=links[0][1] if links else 1,
        status=promotion_status(promotion, now),
    )


class PromotionService:
    def __init__(self, repository: PromotionRepository) -> None:
        self.repository = repository

    def preview(self, payload):
        from app.services.checkout_pricing import price_checkout
        from app.schema.promotion_schema import PromotionPreviewResponse
        with self.repository.session_factory() as session, session.begin():
            if not self.repository.customer_exists(session, payload.customer_id):
                raise NotFoundError("Không tìm thấy khách hàng")
            quantities = {item.variant_id: item.quantity for item in payload.items}
            sources = self.repository.preview_sources(session, list(quantities))
            if sources.keys() != quantities.keys():
                raise NotFoundError("Không tìm thấy SKU đang bán")
            price = price_checkout(session, payload.customer_id, sources, quantities)
            return PromotionPreviewResponse(
                subtotal_minor=price.subtotal_minor, discount_minor=price.discount_minor,
                total_minor=price.subtotal_minor - price.discount_minor,
                discounts=price.discounts, not_applied=[item.__dict__ for item in price.not_applied],
            )

    # Shared pricing entry point.
    def sale_quote(self, variant: ProductVariant, now: datetime) -> PriceQuote:
        price = variant.unit_price_minor
        promotions = self.repository.active_sales_for_product(variant.product_id, now)
        targets = self.repository.targets([p.id for p in promotions])
        best = pick_best_sale(price, [p for p in promotions if not targets[p.id] or variant.id in targets[p.id]])
        if best is None:
            return PriceQuote(price, 0, price, None, None)
        promotion, amount = best
        return PriceQuote(price, amount, price - amount, promotion.id, promotion.name)

    def list_public_sales(self, now: datetime) -> list[PublicPromotion]:
        promotions_by_variant: dict[int, tuple[SaleVariant, list[Promotion]]] = {}
        promotion_by_id: dict[int, Promotion] = {}
        for row in self.repository.active_sale_variants(now):
            promotion_by_id[row.promotion.id] = row.promotion
            _, promotions = promotions_by_variant.setdefault(row.variant.id, (row, []))
            promotions.append(row.promotion)

        grouped: dict[int, list[VariantPrice]] = {}
        for row, promotions in promotions_by_variant.values():
            variant = row.variant
            best = pick_best_sale(variant.unit_price_minor, promotions)
            if best is None:
                continue
            promotion, amount = best
            grouped.setdefault(promotion.id, []).append(
                VariantPrice(
                    product_id=variant.product_id,
                    product_slug=row.product.slug,
                    product_name=row.product.name,
                    product_type=row.product.product_type,
                    image_url=row.image_url,
                    in_stock=row.in_stock,
                    variant_id=variant.id,
                    sku=variant.sku,
                    original_price_minor=variant.unit_price_minor,
                    discount_minor=amount,
                    final_price_minor=variant.unit_price_minor - amount,
                )
            )

        result = []
        for promotion_id in sorted(grouped):
            promotion = promotion_by_id[promotion_id]
            result.append(
                PublicPromotion(
                    id=promotion.id,
                    name=promotion.name,
                    starts_at=promotion.starts_at,
                    ends_at=promotion.ends_at,
                    variants=grouped[promotion_id],
                )
            )
        return result

    def list_admin(
        self, page: int, page_size: int, now: datetime, kind: str | None = None
    ) -> PromotionAdminPage:
        promotions, links, total = self.repository.list_admin(page, page_size, kind)
        targets = self.repository.targets([p.id for p in promotions])
        items = [to_admin_info(p, links.get(p.id, []), now, targets[p.id]) for p in promotions]
        return PromotionAdminPage(items=items, page=page, page_size=page_size, total=total)

    def get_admin(self, promotion_id: int, now: datetime) -> PromotionAdminInfo:
        found = self.repository.get(promotion_id)
        if found is None:
            raise NotFoundError(detail=f"Promotion {promotion_id} not found")
        promotion, links = found
        return to_admin_info(promotion, links, now, self.repository.targets([promotion_id])[promotion_id])

    def create(self, payload: PromotionCreate, now: datetime) -> PromotionAdminInfo:
        self._ensure_products_exist(payload.product_ids)
        self._ensure_targets(payload.variant_ids, payload.product_ids, payload.vip_tier_id)
        values = payload.model_dump(exclude={"product_ids", "min_quantity"})
        promotion_id = self.repository.create(values, payload.product_ids, payload.min_quantity)
        return self.get_admin(promotion_id, now)

    def update(self, promotion_id: int, patch: PromotionPatch, now: datetime) -> PromotionAdminInfo:
        found = self.repository.get(promotion_id)
        if found is None:
            raise NotFoundError(detail=f"Promotion {promotion_id} not found")
        current, links = found
        changes = patch.model_dump(exclude_unset=True, exclude_none=True)
        product_ids = changes.pop("product_ids", None)
        min_quantity = changes.pop("min_quantity", None)

        effective_products = product_ids if product_ids is not None else [pid for pid, _ in links]
        if current.kind != "vip" and not effective_products:
            raise ValidationError("Cần chọn sản phẩm áp dụng")
        if current.kind != "vip" and changes.get("vip_tier_id") is not None:
            raise ValidationError("Chỉ ưu đãi VIP được gán hạng")
        effective_variants = changes.get("variant_ids", self.repository.targets([promotion_id])[promotion_id])
        self._ensure_targets(effective_variants, effective_products, changes.get("vip_tier_id", current.vip_tier_id))
        starts_at = changes.get("starts_at", current.starts_at)
        ends_at = changes.get("ends_at", current.ends_at)
        message = window_error(starts_at, ends_at) if ends_at is not None else None
        if message:
            raise ValidationError(
                detail="Invalid request data",
                errors=[{"field": "ends_at", "message": message}],
            )
        message = discount_error(
            current.kind,
            current.discount_type,
            changes.get("discount_value", current.discount_value),
        )
        if message:
            raise ValidationError(
                detail="Invalid request data",
                errors=[{"field": "discount_value", "message": message}],
            )
        if min_quantity is not None and product_ids is None:
            raise ValidationError(
                detail="Invalid request data",
                errors=[{"field": "min_quantity", "message": "min_quantity requires product_ids"}],
            )
        if product_ids is not None:
            self._ensure_products_exist(product_ids)
            if current.kind == "combo" and len(product_ids) < MIN_COMBO_PRODUCTS:
                raise ValidationError(
                    detail="Invalid request data",
                    errors=[{"field": "product_ids", "message": "combo needs at least 2 products"}],
                )

        current_min = links[0][1] if links else 1
        self.repository.update(
            promotion_id, changes, product_ids, min_quantity or current_min
        )
        return self.get_admin(promotion_id, now)

    def delete(self, promotion_id: int) -> None:
        if self.repository.get(promotion_id) is None:
            raise NotFoundError(detail=f"Promotion {promotion_id} not found")
        used = self.repository.count_order_discounts(promotion_id)
        if used:
            raise ConflictError(detail=f"Ưu đãi đã áp dụng cho {used} đơn, không thể xóa")
        self.repository.delete(promotion_id)

    def _ensure_targets(self, variant_ids, product_ids, tier_id):
        if not self.repository.validate_targets(variant_ids, product_ids, tier_id):
            raise ValidationError("SKU phải thuộc sản phẩm áp dụng và hạng VIP phải tồn tại")

    def _ensure_products_exist(self, product_ids: list[int]) -> None:
        missing = sorted(set(product_ids) - self.repository.existing_product_ids(product_ids))
        if missing:
            raise ValidationError(
                detail="Invalid request data",
                errors=[{"field": "product_ids", "message": f"Product not found: {missing}"}],
            )
