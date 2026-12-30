"""Database reads and writes for VH03 admin products."""

from collections import defaultdict

from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from app.model.bicycle_specs import BicycleSpecs
from app.model.brand import Brand
from app.model.promotion_variant import PromotionVariant
from app.model.cart_item import CartItem
from app.model.category import Category
from app.model.inventory import Inventory
from app.model.inventory_reservation import InventoryReservation
from app.model.order_item import OrderItem
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant
from app.model.promotion_product import PromotionProduct
from app.schema.admin_product_schema import (
    AdminBicycleSpecsInput,
    AdminProductFilters,
    EditorVariant,
    ProductEditorResponse,
    AdminProductPage,
    AdminProductResponse,
)
from app.schema.bicycle_specs_schema import BicycleSpecsInfo
from app.schema.brand_schema import BrandInfo
from app.schema.category_schema import CategoryInfo


class AdminProductRepository:
    def list_brands(self, session: Session) -> list[BrandInfo]:
        statement = select(Brand).order_by(func.lower(Brand.name), Brand.id)
        return [BrandInfo.model_validate(brand) for brand in session.scalars(statement)]

    def category_exists(self, session: Session, category_id: int) -> bool:
        return session.get(Category, category_id) is not None

    def brand_exists(self, session: Session, brand_id: int) -> bool:
        return session.get(Brand, brand_id) is not None

    def get_for_update(self, session: Session, product_id: int) -> Product | None:
        return session.scalar(
            select(Product).where(Product.id == product_id).with_for_update()
        )

    def lock_variants(self, session: Session, product_id: int) -> list[ProductVariant]:
        statement = (
            select(ProductVariant)
            .where(ProductVariant.product_id == product_id)
            .order_by(ProductVariant.id)
            .with_for_update()
        )
        return list(session.scalars(statement))

    def editor_version(self, session, product):
        captures = session.scalar(
            select(func.count(InventoryReservation.id))
            .join(ProductVariant, ProductVariant.id == InventoryReservation.variant_id)
            .where(ProductVariant.product_id == product.id, InventoryReservation.status == "captured")
        )
        return product.version + captures

    def editor_response(self, session: Session, product: Product) -> ProductEditorResponse:
        summary = self.get_product(session, product.id)
        images = defaultdict(list)
        for variant_id, url in session.execute(
            select(ProductImage.variant_id, ProductImage.url)
            .where(ProductImage.product_id == product.id, ProductImage.variant_id.is_not(None))
            .order_by(ProductImage.sort_order, ProductImage.id)
        ):
            images[variant_id].append(url)
        rows = session.execute(
            select(ProductVariant, func.coalesce(Inventory.on_hand, 0))
            .outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
            .where(ProductVariant.product_id == product.id).order_by(ProductVariant.id)
        )
        return ProductEditorResponse(
            **summary.model_dump(), category_id=product.category_id, brand_id=product.brand_id,
            version=self.editor_version(session, product), description=product.description,
            short_description=product.short_description,
            variants=[EditorVariant(
                id=v.id, sku=v.sku, options=v.options, color_hex=v.color_hex,
                image_urls=images[v.id], unit_price_minor=v.unit_price_minor,
                on_hand=quantity, is_active=v.is_active,
            ) for v, quantity in rows],
        )

    def lock_stock(self, session, variant_ids):
        rows = session.scalars(select(Inventory).where(Inventory.variant_id.in_(variant_ids))
                               .order_by(Inventory.variant_id).with_for_update())
        return {row.variant_id: row for row in rows}

    def list_products(self, session: Session, filters: AdminProductFilters) -> AdminProductPage:
        base = select(Product.id)
        if filters.q and (keyword := filters.q.strip()):
            base = base.where(
                or_(
                    Product.name.icontains(keyword, autoescape=True),
                    Product.slug.icontains(keyword, autoescape=True),
                )
            )
        if filters.category_id is not None:
            base = base.where(Product.category_id == filters.category_id)
        if filters.brand_id is not None:
            base = base.where(Product.brand_id == filters.brand_id)
        if filters.product_type is not None:
            base = base.where(Product.product_type == filters.product_type)
        if filters.is_active is not None:
            base = base.where(Product.is_active.is_(filters.is_active))

        filtered = base.subquery()
        total = session.scalar(select(func.count()).select_from(filtered)) or 0
        if total == 0:
            return AdminProductPage(
                items=[], page=filters.page, page_size=filters.page_size, total=0
            )

        page_ids = list(
            session.scalars(
                select(filtered.c.id)
                .order_by(filtered.c.id.desc())
                .offset((filters.page - 1) * filters.page_size)
                .limit(filters.page_size)
            )
        )
        items = self._hydrate_products(session, page_ids)
        return AdminProductPage(
            items=items, page=filters.page, page_size=filters.page_size, total=total
        )

    def get_product(self, session: Session, product_id: int) -> AdminProductResponse | None:
        hydrated = self._hydrate_products(session, [product_id])
        return hydrated[0] if hydrated else None

    def create_product(
        self,
        session: Session,
        *,
        name: str,
        slug: str,
        category_id: int,
        brand_id: int | None,
        product_type: str,
        is_active: bool,
        unit_price_minor: int,
        sku: str | None,
        initial_stock: int,
        bicycle_specs: AdminBicycleSpecsInput | None,
        image_urls: list[str],
    ) -> Product:
        product = Product(
            name=name,
            slug=slug,
            category_id=category_id,
            brand_id=brand_id,
            product_type=product_type,
            is_active=is_active,
        )
        session.add(product)
        session.flush()

        if product_type == "bicycle" and bicycle_specs is not None:
            self.upsert_bicycle_specs(session, product.id, bicycle_specs)

        variant = ProductVariant(
            product_id=product.id,
            sku=sku if sku else f"SKU-{product.id}",
            unit_price_minor=unit_price_minor,
            is_active=is_active,
        )
        session.add(variant)
        session.flush()

        session.add(Inventory(variant_id=variant.id, on_hand=initial_stock, reserved=0))

        if image_urls:
            self.replace_shared_images(session, product.id, image_urls)

        session.flush()
        return product

    def upsert_bicycle_specs(
        self,
        session: Session,
        product_id: int,
        specs_input: AdminBicycleSpecsInput | None,
    ) -> None:
        existing = session.get(BicycleSpecs, product_id)
        if specs_input is None:
            if existing is not None:
                session.delete(existing)
                session.flush()
            return

        if existing is None:
            session.add(
                BicycleSpecs(
                    product_id=product_id,
                    product_type="bicycle",
                    wheel_size_inches=specs_input.wheel_size_inches,
                    frame_material=specs_input.frame_material,
                    brake_type=specs_input.brake_type,
                    gear_count=specs_input.gear_count,
                )
            )
        else:
            existing.wheel_size_inches = specs_input.wheel_size_inches
            existing.frame_material = specs_input.frame_material
            existing.brake_type = specs_input.brake_type
            existing.gear_count = specs_input.gear_count
            session.add(existing)
        session.flush()

    def replace_shared_images(
        self, session: Session, product_id: int, image_urls: list[str], variant_id: int | None = None
    ) -> None:
        session.execute(
            delete(ProductImage).where(
                ProductImage.product_id == product_id,
                ProductImage.variant_id == variant_id,
            )
        )
        for index, url in enumerate(image_urls):
            session.add(
                ProductImage(
                    product_id=product_id,
                    variant_id=variant_id,
                    url=url,
                    sort_order=index,
                )
            )
        session.flush()

    def has_blocking_references(
        self, session: Session, product_id: int, variant_ids: list[int]
    ) -> bool:
        if variant_ids:
            for model in (OrderItem, InventoryReservation, CartItem, PromotionVariant):
                found = session.scalar(
                    select(model.variant_id).where(model.variant_id.in_(variant_ids)).limit(1)
                )
                if found is not None:
                    return True
        promo_link = session.scalar(
            select(PromotionProduct.id)
            .where(PromotionProduct.product_id == product_id)
            .limit(1)
        )
        return promo_link is not None

    def soft_delete_product(
        self, session: Session, product: Product, variants: list[ProductVariant]
    ) -> None:
        product.is_active = False
        session.add(product)
        for variant in variants:
            variant.is_active = False
            session.add(variant)
        session.flush()

    def hard_delete_product(
        self, session: Session, product: Product, variant_ids: list[int]
    ) -> None:
        session.execute(delete(ProductImage).where(ProductImage.product_id == product.id))
        if variant_ids:
            session.execute(delete(Inventory).where(Inventory.variant_id.in_(variant_ids)))
            session.execute(delete(ProductVariant).where(ProductVariant.product_id == product.id))
        session.execute(delete(BicycleSpecs).where(BicycleSpecs.product_id == product.id))
        session.delete(product)
        session.flush()

    def _hydrate_products(
        self, session: Session, product_ids: list[int]
    ) -> list[AdminProductResponse]:
        if not product_ids:
            return []

        rows = session.execute(
            select(Product, Category, Brand, BicycleSpecs)
            .join(Category, Category.id == Product.category_id)
            .outerjoin(Brand, Brand.id == Product.brand_id)
            .outerjoin(BicycleSpecs, BicycleSpecs.product_id == Product.id)
            .where(Product.id.in_(product_ids))
        ).all()
        if not rows:
            return []

        images_by_product: dict[int, list[str]] = defaultdict(list)
        image_rows = session.execute(
            select(ProductImage.product_id, ProductImage.url)
            .where(
                ProductImage.product_id.in_(product_ids),
                ProductImage.variant_id.is_(None),
            )
            .order_by(ProductImage.sort_order, ProductImage.id)
        ).all()
        for pid, url in image_rows:
            images_by_product[pid].append(url)

        variants_by_product: dict[int, list[tuple[ProductVariant, int, int]]] = defaultdict(list)
        variant_rows = session.execute(
            select(
                ProductVariant,
                func.coalesce(Inventory.on_hand, 0),
                func.coalesce(Inventory.reserved, 0),
            )
            .outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
            .where(ProductVariant.product_id.in_(product_ids))
            .order_by(ProductVariant.id)
        ).all()
        for variant, on_hand, reserved in variant_rows:
            variants_by_product[variant.product_id].append((variant, int(on_hand), int(reserved)))

        ordered_product_ids = set(
            session.scalars(
                select(ProductVariant.product_id)
                .join(OrderItem, OrderItem.variant_id == ProductVariant.id)
                .where(ProductVariant.product_id.in_(product_ids))
                .distinct()
            )
        )

        by_id: dict[int, AdminProductResponse] = {}
        for product, category, brand, specs in rows:
            variant_entries = variants_by_product.get(product.id, [])
            active_prices = [v.unit_price_minor for v, _, _ in variant_entries if v.is_active]
            prices = active_prices or [v.unit_price_minor for v, _, _ in variant_entries]
            total_on_hand = sum(on_hand for _, on_hand, _ in variant_entries)
            total_available = sum(max(on_hand - reserved, 0) for _, on_hand, reserved in variant_entries)
            by_id[product.id] = AdminProductResponse(
                id=product.id,
                name=product.name,
                slug=product.slug,
                product_type=product.product_type,
                is_active=product.is_active,
                category=CategoryInfo.model_validate(category),
                brand=BrandInfo.model_validate(brand) if brand is not None else None,
                bicycle_specs=BicycleSpecsInfo.model_validate(specs) if specs is not None else None,
                image_urls=images_by_product.get(product.id, []),
                min_price_minor=min(prices) if prices else None,
                max_price_minor=max(prices) if prices else None,
                variant_count=len(variant_entries),
                total_on_hand=total_on_hand,
                total_available=total_available,
                has_orders=product.id in ordered_product_ids,
            )

        return [by_id[pid] for pid in product_ids if pid in by_id]
