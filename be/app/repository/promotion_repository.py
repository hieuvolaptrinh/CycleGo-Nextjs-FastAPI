from collections import defaultdict
from collections.abc import Callable
from contextlib import AbstractContextManager
from datetime import datetime
from typing import Any, NamedTuple

from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from app.model.order_discount import OrderDiscount
from app.model.order import Order
from app.model.vip_tier import VipTier
from app.model.inventory import Inventory
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant
from app.model.promotion import Promotion
from app.model.promotion_product import PromotionProduct


class SaleVariant(NamedTuple):
    promotion: Promotion
    variant: ProductVariant
    product: Product
    image_url: str | None
    in_stock: bool


class PromotionRepository:
    def __init__(self, session_factory: Callable[[], AbstractContextManager[Session]]):
        self.session_factory = session_factory

    @staticmethod
    def checkout_candidates(
        session: Session, now: datetime
    ) -> tuple[list[Promotion], dict[int, list[PromotionProduct]]]:
        promotions = list(session.scalars(
            select(Promotion).where(
                Promotion.is_active.is_(True), Promotion.starts_at <= now, Promotion.ends_at >= now
            ).order_by(Promotion.id)
        ))
        links: dict[int, list[PromotionProduct]] = defaultdict(list)
        if promotions:
            for link in session.scalars(select(PromotionProduct).where(
                PromotionProduct.promotion_id.in_([promotion.id for promotion in promotions])
            )):
                links[link.promotion_id].append(link)
        return promotions, links

    @staticmethod
    def completed_spend(session: Session, user_id: int) -> int:
        return session.scalar(select(func.coalesce(func.sum(Order.total_minor), 0)).where(
            Order.user_id == user_id, Order.status == "COMPLETED"
        ))

    @staticmethod
    def eligible_vip_tiers(session: Session, spend: int) -> set[int]:
        return set(session.scalars(select(VipTier.id).where(VipTier.min_completed_spend_minor <= spend)))

    @staticmethod
    def _links(session: Session, promotion_ids: list[int]) -> dict[int, list[tuple[int, int]]]:
        """Map promotion id to (product_id, min_quantity) pairs."""
        grouped: dict[int, list[tuple[int, int]]] = defaultdict(list)
        if not promotion_ids:
            return grouped
        rows = session.execute(
            select(PromotionProduct.promotion_id, PromotionProduct.product_id, PromotionProduct.min_quantity)
            .where(PromotionProduct.promotion_id.in_(promotion_ids))
            .order_by(PromotionProduct.product_id)
        )
        for promotion_id, product_id, min_quantity in rows:
            grouped[promotion_id].append((product_id, min_quantity))
        return grouped

    def list_admin(
        self, page: int, page_size: int, kind: str | None
    ) -> tuple[list[Promotion], dict[int, list[tuple[int, int]]], int]:
        with self.session_factory() as session:
            count = select(func.count()).select_from(Promotion)
            query = select(Promotion)
            # VIP tiers are not admin-managed promotions; keep them out of the admin list.
            managed = Promotion.kind.in_(["sale", "combo"])
            if kind is not None:
                count = count.where(Promotion.kind == kind)
                query = query.where(Promotion.kind == kind)
            else:
                count = count.where(managed)
                query = query.where(managed)
            total = session.scalar(count) or 0
            promotions = list(
                session.scalars(
                    query.order_by(Promotion.id.desc())
                    .offset((page - 1) * page_size)
                    .limit(page_size)
                )
            )
            links = self._links(session, [p.id for p in promotions])
            return promotions, links, total

    def get(self, promotion_id: int) -> tuple[Promotion, list[tuple[int, int]]] | None:
        with self.session_factory() as session:
            promotion = session.get(Promotion, promotion_id)
            if promotion is None:
                return None
            return promotion, self._links(session, [promotion_id]).get(promotion_id, [])

    def existing_product_ids(self, product_ids: list[int]) -> set[int]:
        with self.session_factory() as session:
            return set(
                session.scalars(select(Product.id).where(Product.id.in_(product_ids))).all()
            )

    def create(self, values: dict[str, Any], product_ids: list[int], min_quantity: int) -> int:
        with self.session_factory() as session:
            promotion = Promotion(**values)
            session.add(promotion)
            session.flush()
            session.add_all(
                PromotionProduct(promotion_id=promotion.id, product_id=pid, min_quantity=min_quantity)
                for pid in product_ids
            )
            session.commit()
            return promotion.id

    def update(
        self,
        promotion_id: int,
        values: dict[str, Any],
        product_ids: list[int] | None,
        min_quantity: int,
    ) -> None:
        with self.session_factory() as session:
            promotion = session.get(Promotion, promotion_id)
            for key, value in values.items():
                setattr(promotion, key, value)
            if product_ids is not None:
                session.execute(
                    delete(PromotionProduct).where(PromotionProduct.promotion_id == promotion_id)
                )
                session.add_all(
                    PromotionProduct(promotion_id=promotion_id, product_id=pid, min_quantity=min_quantity)
                    for pid in product_ids
                )
            session.commit()

    def count_order_discounts(self, promotion_id: int) -> int:
        with self.session_factory() as session:
            return (
                session.scalar(
                    select(func.count())
                    .select_from(OrderDiscount)
                    .where(OrderDiscount.promotion_id == promotion_id)
                )
                or 0
            )

    def delete(self, promotion_id: int) -> None:
        with self.session_factory() as session:
            promotion = session.get(Promotion, promotion_id)
            if promotion is not None:
                session.delete(promotion)
                session.commit()

    def active_sales_for_product(self, product_id: int, now: datetime) -> list[Promotion]:
        with self.session_factory() as session:
            return list(
                session.scalars(
                    select(Promotion)
                    .join(PromotionProduct, PromotionProduct.promotion_id == Promotion.id)
                    .where(
                        PromotionProduct.product_id == product_id,
                        Promotion.kind == "sale",
                        Promotion.is_active.is_(True),
                        Promotion.starts_at <= now,
                        Promotion.ends_at >= now,
                    )
                    .order_by(Promotion.id)
                ).all()
            )

    def active_sale_variants(self, now: datetime) -> list[SaleVariant]:
        # Match the catalog thumbnail, preferring a variant photo over a shared one.
        image = (
            select(ProductImage.url)
            .where(
                ProductImage.product_id == Product.id,
                or_(ProductImage.variant_id == ProductVariant.id, ProductImage.variant_id.is_(None)),
            )
            .order_by(ProductImage.variant_id.is_not(None).desc(), ProductImage.sort_order, ProductImage.id)
            .limit(1)
            .scalar_subquery()
        )
        in_stock = func.coalesce(Inventory.on_hand > Inventory.reserved, False)
        with self.session_factory() as session:
            rows = session.execute(
                select(Promotion, ProductVariant, Product, image, in_stock)
                .select_from(Promotion)
                .join(PromotionProduct, PromotionProduct.promotion_id == Promotion.id)
                .join(Product, Product.id == PromotionProduct.product_id)
                .join(ProductVariant, ProductVariant.product_id == Product.id)
                .outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
                .where(
                    Promotion.kind == "sale",
                    Promotion.is_active.is_(True),
                    Promotion.starts_at <= now,
                    Promotion.ends_at >= now,
                    Product.is_active.is_(True),
                    ProductVariant.is_active.is_(True),
                )
                .order_by(Promotion.id, ProductVariant.id)
            ).all()
            return [SaleVariant(*row) for row in rows]
