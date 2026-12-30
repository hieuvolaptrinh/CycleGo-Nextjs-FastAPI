"""Database reads, writes, and row locks for VH04 admin variants and inventory."""

import re

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.model.promotion_variant import PromotionVariant
from app.model.cart_item import CartItem
from app.model.inventory import Inventory
from app.model.inventory_reservation import InventoryReservation
from app.model.order_item import OrderItem
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant
from app.schema.admin_inventory_schema import AdminVariantResponse


def _sku_token(value: str | None) -> str:
    if not value:
        return ""
    return re.sub(r"[^A-Z0-9]+", "-", value.strip().upper()).strip("-")


class AdminInventoryRepository:
    def get_product(self, session: Session, product_id: int) -> Product | None:
        return session.get(Product, product_id)

    def lock_product(self, session: Session, product_id: int) -> Product | None:
        return session.scalar(
            select(Product).where(Product.id == product_id).with_for_update()
        )

    def list_variants(self, session: Session, product_id: int) -> list[AdminVariantResponse]:
        rows = session.execute(
            select(
                ProductVariant,
                func.coalesce(Inventory.on_hand, 0),
                func.coalesce(Inventory.reserved, 0),
            )
            .outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
            .where(ProductVariant.product_id == product_id)
            .order_by(ProductVariant.id)
        ).all()
        if not rows:
            return []

        variant_ids = [variant.id for variant, _, _ in rows if variant.id is not None]
        ordered_ids = self._ordered_variant_ids(session, variant_ids)
        return [
            self._to_response(variant, int(on_hand), int(reserved), variant.id in ordered_ids)
            for variant, on_hand, reserved in rows
        ]

    def get_variant_response(
        self, session: Session, product_id: int, variant_id: int
    ) -> AdminVariantResponse | None:
        row = session.execute(
            select(
                ProductVariant,
                func.coalesce(Inventory.on_hand, 0),
                func.coalesce(Inventory.reserved, 0),
            )
            .outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
            .where(
                ProductVariant.product_id == product_id,
                ProductVariant.id == variant_id,
            )
        ).one_or_none()
        if row is None:
            return None
        variant, on_hand, reserved = row
        ordered_ids = self._ordered_variant_ids(session, [variant_id])
        return self._to_response(
            variant, int(on_hand), int(reserved), variant_id in ordered_ids
        )

    def lock_variant(
        self, session: Session, product_id: int, variant_id: int
    ) -> ProductVariant | None:
        return session.scalar(
            select(ProductVariant)
            .where(
                ProductVariant.product_id == product_id,
                ProductVariant.id == variant_id,
            )
            .with_for_update()
        )

    def find_variant_by_sku(self, session: Session, sku: str) -> ProductVariant | None:
        return session.scalar(
            select(ProductVariant).where(ProductVariant.sku == sku)
        )

    def lock_inventory(self, session: Session, variant_id: int) -> Inventory | None:
        return session.scalar(
            select(Inventory)
            .where(Inventory.variant_id == variant_id)
            .with_for_update()
        )

    def generate_sku(
        self, session: Session, product: Product, size: str | None, color: str | None
    ) -> str:
        parts = [
            _sku_token(product.slug) or f"SKU-{product.id}",
            _sku_token(size),
            _sku_token(color),
        ]
        base = "-".join(part for part in parts if part)[:56] or f"SKU-{product.id}"
        candidate = base
        suffix = 2
        while session.scalar(
            select(ProductVariant.id).where(ProductVariant.sku == candidate).limit(1)
        ) is not None:
            suffix_text = f"-{suffix}"
            candidate = f"{base[:64 - len(suffix_text)]}{suffix_text}"
            suffix += 1
        return candidate

    def create_variant(
        self,
        session: Session,
        *,
        product_id: int,
        sku: str,
        size: str | None,
        color: str | None,
        unit_price_minor: int,
        on_hand: int,
        is_active: bool,
    ) -> ProductVariant:
        variant = ProductVariant(
            product_id=product_id,
            sku=sku,
            size=size,
            color=color,
            unit_price_minor=unit_price_minor,
            is_active=is_active,
        )
        session.add(variant)
        session.flush()

        session.add(Inventory(variant_id=variant.id, on_hand=on_hand, reserved=0))
        session.flush()
        return variant

    def has_blocking_references(self, session: Session, variant_id: int) -> bool:
        for model in (OrderItem, InventoryReservation, CartItem, PromotionVariant):
            found = session.scalar(
                select(model.variant_id).where(model.variant_id == variant_id).limit(1)
            )
            if found is not None:
                return True
        return False

    def soft_delete_variant(self, session: Session, variant: ProductVariant) -> None:
        variant.is_active = False
        session.add(variant)
        session.flush()

    def hard_delete_variant(self, session: Session, variant: ProductVariant) -> None:
        session.execute(
            delete(ProductImage).where(ProductImage.variant_id == variant.id)
        )
        session.execute(
            delete(Inventory).where(Inventory.variant_id == variant.id)
        )
        session.delete(variant)
        session.flush()

    @staticmethod
    def _ordered_variant_ids(session: Session, variant_ids: list[int]) -> set[int]:
        if not variant_ids:
            return set()
        return set(
            session.scalars(
                select(OrderItem.variant_id)
                .where(OrderItem.variant_id.in_(variant_ids))
                .distinct()
            )
        )

    @staticmethod
    def _to_response(
        variant: ProductVariant, on_hand: int, reserved: int, has_orders: bool
    ) -> AdminVariantResponse:
        if variant.id is None:
            raise RuntimeError("Variant must be persisted before mapping")
        return AdminVariantResponse(
            id=variant.id,
            product_id=variant.product_id,
            sku=variant.sku,
            size=variant.size,
            color=variant.color,
            options=variant.options,
            color_hex=variant.color_hex,
            unit_price_minor=variant.unit_price_minor,
            is_active=variant.is_active,
            on_hand=on_hand,
            reserved=reserved,
            available_quantity=max(on_hand - reserved, 0),
            has_orders=has_orders,
        )
