"""VH04 admin variant CRUD and SKU inventory update operations."""

from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions_handler import ConflictError, NotFoundError
from app.model.inventory import Inventory
from app.repository.admin_inventory_repository import AdminInventoryRepository
from app.schema.admin_inventory_schema import (
    AdminInventoryResponse,
    AdminInventoryUpdate,
    AdminVariantCreate,
    AdminVariantDeleteResponse,
    AdminVariantResponse,
    AdminVariantUpdate,
)
from app.util.admin_audit import log_admin_change


class AdminInventoryService:
    def __init__(
        self,
        repository: AdminInventoryRepository,
        session_factory: Callable[[], AbstractContextManager[Session]],
    ) -> None:
        self.repository = repository
        self.session_factory = session_factory

    def list_variants(self, product_id: int) -> list[AdminVariantResponse]:
        with self.session_factory() as session:
            if self.repository.get_product(session, product_id) is None:
                raise NotFoundError("product_not_found")
            return self.repository.list_variants(session, product_id)

    def create_variant(
        self, product_id: int, payload: AdminVariantCreate, admin_id: int
    ) -> AdminVariantResponse:
        try:
            with self.session_factory() as session, session.begin():
                product = self.repository.lock_product(session, product_id)
                if product is None:
                    raise NotFoundError("product_not_found")

                product.version += 1
                sku = payload.sku or self.repository.generate_sku(
                    session, product, payload.size, payload.color
                )
                created = self.repository.create_variant(
                    session,
                    product_id=product_id,
                    sku=sku,
                    size=payload.size,
                    color=payload.color,
                    unit_price_minor=payload.unit_price_minor,
                    on_hand=payload.on_hand,
                    is_active=payload.is_active,
                )
                assert created.id is not None
                result = self.repository.get_variant_response(
                    session, product_id, created.id
                )
        except IntegrityError as error:
            self._raise_conflict(error)

        assert result is not None
        log_admin_change(admin_id, "create", "variant", result.id)
        return result

    def update_variant(
        self,
        product_id: int,
        variant_id: int,
        payload: AdminVariantUpdate,
        admin_id: int,
    ) -> AdminVariantResponse:
        fields = payload.model_fields_set
        try:
            with self.session_factory() as session, session.begin():
                product = self.repository.lock_product(session, product_id)
                if product is None:
                    raise NotFoundError("product_not_found")
                product.version += 1

                variant = self.repository.lock_variant(session, product_id, variant_id)
                if variant is None:
                    raise NotFoundError("variant_not_found")

                if "sku" in fields and payload.sku is not None:
                    variant.sku = payload.sku
                if "size" in fields:
                    variant.size = payload.size
                if "color" in fields:
                    variant.color = payload.color
                if "unit_price_minor" in fields and payload.unit_price_minor is not None:
                    variant.unit_price_minor = payload.unit_price_minor
                if "is_active" in fields and payload.is_active is not None:
                    variant.is_active = payload.is_active

                session.add(variant)
                session.flush()
                result = self.repository.get_variant_response(
                    session, product_id, variant_id
                )
        except IntegrityError as error:
            self._raise_conflict(error)

        assert result is not None
        log_admin_change(admin_id, "update", "variant", variant_id)
        return result

    def delete_variant(
        self, product_id: int, variant_id: int, admin_id: int
    ) -> AdminVariantDeleteResponse:
        with self.session_factory() as session, session.begin():
            product = self.repository.lock_product(session, product_id)
            if product is None:
                raise NotFoundError("product_not_found")
            product.version += 1

            variant = self.repository.lock_variant(session, product_id, variant_id)
            if variant is None:
                raise NotFoundError("variant_not_found")

            if self.repository.has_blocking_references(session, variant_id):
                self.repository.soft_delete_variant(session, variant)
                result = AdminVariantDeleteResponse(
                    id=variant_id,
                    product_id=product_id,
                    deleted=False,
                    soft_deleted=True,
                    is_active=False,
                )
            else:
                self.repository.hard_delete_variant(session, variant)
                result = AdminVariantDeleteResponse(
                    id=variant_id,
                    product_id=product_id,
                    deleted=True,
                    soft_deleted=False,
                    is_active=False,
                )

        log_admin_change(admin_id, "delete", "variant", variant_id)
        return result

    def update_inventory(
        self, sku: str, payload: AdminInventoryUpdate, admin_id: int
    ) -> AdminInventoryResponse:
        with self.session_factory() as session, session.begin():
            variant = self.repository.find_variant_by_sku(session, sku)
            if variant is None or variant.id is None:
                raise NotFoundError("sku_not_found")

            product = self.repository.lock_product(session, variant.product_id)
            variant = self.repository.lock_variant(session, variant.product_id, variant.id)
            if product is None or variant is None or variant.sku != sku:
                raise ConflictError("SKU đã thay đổi, hãy tải lại")
            product.version += 1
            inventory = self.repository.lock_inventory(session, variant.id)
            if inventory is None:
                inventory = Inventory(
                    variant_id=variant.id, on_hand=payload.on_hand, reserved=0
                )
                session.add(inventory)
            else:
                if payload.on_hand < inventory.reserved:
                    raise ConflictError(
                        detail=(
                            f"on_hand ({payload.on_hand}) cannot be less than "
                            f"reserved ({inventory.reserved})"
                        )
                    )
                # Never touch reserved so active holds and webhook captures stay intact.
                inventory.on_hand = payload.on_hand
                session.add(inventory)

            session.flush()
            result = AdminInventoryResponse(
                variant_id=variant.id,
                product_id=variant.product_id,
                sku=variant.sku,
                on_hand=inventory.on_hand,
                reserved=inventory.reserved,
                available_quantity=inventory.on_hand - inventory.reserved,
            )

        log_admin_change(admin_id, "update", "inventory", result.variant_id)
        return result

    @staticmethod
    def _raise_conflict(error: IntegrityError) -> None:
        if getattr(error.orig, "pgcode", None) == "23505":
            raise ConflictError("variant_sku_or_options_exists") from None
        raise error
