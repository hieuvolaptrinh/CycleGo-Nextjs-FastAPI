"""VH03 product CRUD operations with service-owned transactions."""

from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions_handler import ConflictError, NotFoundError, ValidationError
from app.repository.admin_product_repository import AdminProductRepository
from app.schema.admin_product_schema import (
    AdminProductCreate,
    AdminProductDeleteResponse,
    AdminProductFilters,
    AdminProductPage,
    AdminProductResponse,
    AdminProductUpdate,
)
from app.model.product import Product
from app.model.product_variant import ProductVariant
from app.model.inventory import Inventory
from app.repository.admin_inventory_repository import AdminInventoryRepository
from app.schema.admin_product_schema import ProductEditorCreate, ProductEditorUpdate
from app.schema.brand_schema import BrandInfo
from app.util.admin_audit import log_admin_change


class AdminProductService:
    def __init__(
        self,
        repository: AdminProductRepository,
        session_factory: Callable[[], AbstractContextManager[Session]],
    ) -> None:
        self.repository = repository
        self.session_factory = session_factory

    def list_brands(self) -> list[BrandInfo]:
        with self.session_factory() as session:
            return self.repository.list_brands(session)

    def list_products(self, filters: AdminProductFilters) -> AdminProductPage:
        with self.session_factory() as session:
            return self.repository.list_products(session, filters)

    def get_product(self, product_id: int) -> AdminProductResponse:
        with self.session_factory() as session:
            product = self.repository.get_product(session, product_id)
            if product is None:
                raise NotFoundError("product_not_found")
            return product

    def create(self, payload: AdminProductCreate, admin_id: int) -> AdminProductResponse:
        try:
            with self.session_factory() as session, session.begin():
                if not self.repository.category_exists(session, payload.category_id):
                    raise NotFoundError("category_not_found")
                if payload.brand_id is not None and not self.repository.brand_exists(
                    session, payload.brand_id
                ):
                    raise NotFoundError("brand_not_found")

                created = self.repository.create_product(
                    session,
                    name=payload.name,
                    slug=payload.slug,
                    category_id=payload.category_id,
                    brand_id=payload.brand_id,
                    product_type=payload.product_type,
                    is_active=payload.is_active,
                    unit_price_minor=payload.unit_price_minor,
                    sku=payload.sku,
                    initial_stock=payload.initial_stock,
                    bicycle_specs=payload.bicycle_specs,
                    image_urls=payload.image_urls,
                )
                result = self.repository.get_product(session, created.id)
        except IntegrityError as error:
            self._raise_conflict(error)

        assert result is not None
        log_admin_change(admin_id, "create", "product", result.id)
        return result

    def update(
        self, product_id: int, payload: AdminProductUpdate, admin_id: int
    ) -> AdminProductResponse:
        fields = payload.model_fields_set
        try:
            with self.session_factory() as session, session.begin():
                product = self.repository.get_for_update(session, product_id)
                if product is None:
                    raise NotFoundError("product_not_found")

                if "category_id" in fields and payload.category_id is not None:
                    if not self.repository.category_exists(session, payload.category_id):
                        raise NotFoundError("category_not_found")
                    product.category_id = payload.category_id

                if "brand_id" in fields:
                    if payload.brand_id is not None and not self.repository.brand_exists(
                        session, payload.brand_id
                    ):
                        raise NotFoundError("brand_not_found")
                    product.brand_id = payload.brand_id

                if "name" in fields and payload.name is not None:
                    product.name = payload.name

                if "slug" in fields and payload.slug is not None:
                    product.slug = payload.slug

                if "bicycle_specs" in fields:
                    if product.product_type != "bicycle":
                        if payload.bicycle_specs is not None:
                            raise ValidationError(
                                "bicycle_specs is only allowed for bicycle products",
                                errors=[
                                    {
                                        "field": "bicycle_specs",
                                        "message": "bicycle_specs is only allowed for bicycle products",
                                    }
                                ],
                            )
                    else:
                        self.repository.upsert_bicycle_specs(
                            session, product.id, payload.bicycle_specs
                        )

                variants = self.repository.lock_variants(session, product.id)

                if "is_active" in fields and payload.is_active is not None:
                    was_active = product.is_active
                    product.is_active = payload.is_active
                    if payload.is_active and not was_active and variants and all(
                        not variant.is_active for variant in variants
                    ):
                        for variant in variants:
                            variant.is_active = True
                            session.add(variant)

                if "unit_price_minor" in fields and payload.unit_price_minor is not None:
                    if len(variants) > 1:
                        raise ConflictError("Hãy cập nhật giá riêng cho từng SKU")
                    targets = variants
                    for variant in targets:
                        variant.unit_price_minor = payload.unit_price_minor
                        session.add(variant)

                if "image_urls" in fields and payload.image_urls is not None:
                    self.repository.replace_shared_images(session, product.id, payload.image_urls)

                product.version += 1
                session.add(product)
                session.flush()
                result = self.repository.get_product(session, product.id)
        except IntegrityError as error:
            self._raise_conflict(error)

        assert result is not None
        log_admin_change(admin_id, "update", "product", product_id)
        return result

    def delete(self, product_id: int, admin_id: int) -> AdminProductDeleteResponse:
        with self.session_factory() as session, session.begin():
            product = self.repository.get_for_update(session, product_id)
            if product is None:
                raise NotFoundError("product_not_found")

            variants = self.repository.lock_variants(session, product.id)
            variant_ids = [variant.id for variant in variants if variant.id is not None]

            if self.repository.has_blocking_references(session, product.id, variant_ids):
                product.version += 1
                self.repository.soft_delete_product(session, product, variants)
                result = AdminProductDeleteResponse(
                    id=product_id, deleted=False, soft_deleted=True, is_active=False
                )
            else:
                self.repository.hard_delete_product(session, product, variant_ids)
                result = AdminProductDeleteResponse(
                    id=product_id, deleted=True, soft_deleted=False, is_active=False
                )

        log_admin_change(admin_id, "delete", "product", product_id)
        return result

    def editor(self, product_id: int):
        with self.session_factory() as session, session.begin():
            product = self.repository.get_for_update(session, product_id)
            if product is None:
                raise NotFoundError("Không tìm thấy sản phẩm")
            variants = self.repository.lock_variants(session, product_id)
            self.repository.lock_stock(session, [v.id for v in variants])
            return self.repository.editor_response(session, product)

    def save_editor(self, product_id: int | None, payload: ProductEditorCreate | ProductEditorUpdate, admin_id: int):
        try:
            with self.session_factory() as session, session.begin():
                if product_id is None:
                    product = Product(product_type=payload.product_type)
                    session.add(product)
                else:
                    product = self.repository.get_for_update(session, product_id)
                    if product is None:
                        raise NotFoundError("Không tìm thấy sản phẩm")
                    variants = self.repository.lock_variants(session, product_id)
                    self.repository.lock_stock(session, [v.id for v in variants])
                    if payload.version != self.repository.editor_version(session, product):
                        raise ConflictError("Sản phẩm đã thay đổi, hãy tải lại")
                    if "product_type" in payload.model_fields_set and payload.product_type != product.product_type:
                        raise ValidationError("Không thể đổi loại sản phẩm")
                    product.version += 1

                fields = payload.model_fields_set
                for key in ("name", "slug", "category_id", "brand_id", "is_active", "description", "short_description"):
                    if key in fields:
                        setattr(product, key, getattr(payload, key))
                with session.no_autoflush:
                    if not self.repository.category_exists(session, product.category_id):
                        raise NotFoundError("Không tìm thấy danh mục")
                    if product.brand_id is not None and not self.repository.brand_exists(session, product.brand_id):
                        raise NotFoundError("Không tìm thấy thương hiệu")
                session.flush()
                if "bicycle_specs" in fields:
                    if payload.bicycle_specs and product.product_type != "bicycle":
                        raise ValidationError("Thông số xe chỉ dành cho xe đạp")
                    self.repository.upsert_bicycle_specs(session, product.id, payload.bicycle_specs)
                if "image_urls" in fields:
                    self.repository.replace_shared_images(session, product.id, payload.image_urls)
                self._save_variants(session, product, payload)
                result = self.repository.editor_response(session, product)
        except IntegrityError as error:
            if getattr(error.orig, "pgcode", None) == "23505":
                raise ConflictError("Trùng đường dẫn, SKU hoặc tổ hợp thuộc tính") from None
            raise
        log_admin_change(admin_id, "update" if product_id else "create", "product", result.id)
        return result

    def _save_variants(self, session, product, payload):
        variants = {v.id: v for v in self.repository.lock_variants(session, product.id)}
        stock = self.repository.lock_stock(session, list(variants))
        ids = list(payload.deleted_variant_ids) + [v.id for v in payload.variants if v.id is not None]
        if len(ids) != len(set(ids)) or set(ids) - variants.keys():
            raise ValidationError("Mã biến thể trùng hoặc không thuộc sản phẩm")
        inventory_repo = AdminInventoryRepository()
        for variant_id in payload.deleted_variant_ids:
            if inventory_repo.has_blocking_references(session, variant_id):
                raise ConflictError("Biến thể đang được sử dụng, hãy tắt biến thể")
            inventory_repo.hard_delete_variant(session, variants[variant_id])
        if len(variants) - len(payload.deleted_variant_ids) + sum(v.id is None for v in payload.variants) == 0:
            raise ValidationError("Sản phẩm cần ít nhất một biến thể")

        # Release old unique values inside this transaction to allow SKU/option swaps.
        from uuid import uuid4
        for row in payload.variants:
            if row.id is not None:
                variant = variants[row.id]
                variant.sku = f"tmp-{uuid4().hex}"
                variant.options = {"__temporary__": uuid4().hex}
        session.flush()
        for row in payload.variants:
            variant = variants[row.id] if row.id is not None else ProductVariant(product_id=product.id)
            variant.sku = row.sku
            variant.options = row.options
            variant.size = row.options.get("Size")
            variant.color = row.options.get("Màu sắc")
            variant.color_hex = row.color_hex
            variant.unit_price_minor = row.unit_price_minor
            variant.is_active = row.is_active
            session.add(variant)
            session.flush()
            inventory = stock.get(variant.id) or Inventory(variant_id=variant.id)
            if inventory.reserved > row.on_hand:
                raise ConflictError("Tồn kho thấp hơn số lượng đang giữ")
            inventory.on_hand = row.on_hand
            session.add(inventory)
            self.repository.replace_shared_images(session, product.id, row.image_urls, variant.id)
        session.flush()

    @staticmethod
    def _raise_conflict(error: IntegrityError) -> None:
        if getattr(error.orig, "pgcode", None) == "23505":
            raise ConflictError("product_slug_or_sku_exists") from None
        raise error
