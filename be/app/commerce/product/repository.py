from collections import defaultdict
from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy import func, or_, select, true
from sqlalchemy.orm import Session

from app.commerce.bicycle_specs.model import BicycleSpecs
from app.commerce.bicycle_specs.schemas import BicycleSpecsInfo
from app.commerce.brand.model import Brand
from app.commerce.brand.schemas import BrandInfo
from app.commerce.category.model import Category
from app.commerce.category.schemas import CategoryInfo
from app.commerce.inventory.model import Inventory
from app.commerce.product_image.model import ProductImage
from app.commerce.product_variant.model import ProductVariant
from app.commerce.product_variant.schemas import VariantInfo
from app.core.exceptions_handler import NotFoundError

from .model import Product
from .schemas import (
    CatalogFilters,
    ProductCard,
    ProductDetail,
    ProductInfo,
    ProductPage,
)


class ProductRepository:
    def __init__(self, session_factory: Callable[[], AbstractContextManager[Session]]):
        self.session_factory = session_factory

    def list_products(self, filters: CatalogFilters) -> ProductPage:
        available = func.coalesce(Inventory.on_hand - Inventory.reserved, 0)
        product_ids = ProductVariant.product_id
        price = ProductVariant.unit_price_minor
        ranked_matches = (
            select(
                product_ids,
                ProductVariant.id.label("variant_id"),
                func.min(price).over(partition_by=product_ids).label("min_price"),
                func.max(price).over(partition_by=product_ids).label("max_price"),
                func.bool_or(available > 0).over(partition_by=product_ids).label("in_stock"),
                func.row_number()
                .over(
                    partition_by=product_ids,
                    order_by=((available > 0).desc(), price, ProductVariant.id),
                )
                .label("variant_rank"),
            )
            .select_from(ProductVariant)
            .join(Product, Product.id == product_ids)
            .join(Category, Category.id == Product.category_id)
            .outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
            .where(Product.is_active.is_(True), ProductVariant.is_active.is_(True))
        )
        if filters.q and (keyword := filters.q.strip()):
            ranked_matches = ranked_matches.where(Product.name.icontains(keyword, autoescape=True))
        if filters.category is not None:
            ranked_matches = ranked_matches.where(Category.slug == filters.category)
        if filters.product_type is not None:
            ranked_matches = ranked_matches.where(Product.product_type == filters.product_type)
        if filters.min_price is not None:
            ranked_matches = ranked_matches.where(price >= filters.min_price)
        if filters.max_price is not None:
            ranked_matches = ranked_matches.where(price <= filters.max_price)
        if filters.in_stock:
            ranked_matches = ranked_matches.where(available > 0)

        ranked = ranked_matches.subquery()
        matches = select(ranked).where(ranked.c.variant_rank == 1).cte("catalog_matches")
        page = (
            select(matches)
            .order_by(matches.c.product_id.desc())
            .offset((filters.page - 1) * filters.page_size)
            .limit(filters.page_size)
            .subquery()
        )
        total = select(func.count().label("total")).select_from(matches).subquery()
        product_in_stock = (
            select(ProductVariant.id)
            .join(Inventory, Inventory.variant_id == ProductVariant.id)
            .where(
                ProductVariant.product_id == Product.id,
                ProductVariant.is_active.is_(True),
                Inventory.on_hand > Inventory.reserved,
            )
            .exists()
        )
        image = (
            select(ProductImage.url)
            .where(
                ProductImage.product_id == Product.id,
                or_(
                    ProductImage.variant_id == page.c.variant_id, ProductImage.variant_id.is_(None)
                ),
            )
            .order_by(
                ProductImage.variant_id.is_not(None).desc(),
                ProductImage.sort_order,
                ProductImage.id,
            )
            .limit(1)
            .scalar_subquery()
        )
        # Keep the total for an empty page and compute it from the same snapshot as the items.
        statement = (
            select(
                total.c.total,
                Product,
                Category,
                Brand,
                page.c.variant_id,
                page.c.min_price,
                page.c.max_price,
                page.c.in_stock,
                product_in_stock,
                image,
            )
            .select_from(total)
            .outerjoin(page, true())
            .outerjoin(Product, Product.id == page.c.product_id)
            .outerjoin(Category, Category.id == Product.category_id)
            .outerjoin(Brand, Brand.id == Product.brand_id)
            .order_by(page.c.product_id.desc())
        )
        with self.session_factory() as session:
            rows = session.execute(statement).all()
            return ProductPage(
                items=[
                    ProductCard(
                        **self._product_info(product, category, brand).model_dump(),
                        image_url=image_url,
                        min_price_minor=min_price,
                        max_price_minor=max_price,
                        in_stock=in_stock,
                        matching_in_stock=matching_in_stock,
                        matched_variant_id=variant_id,
                    )
                    for _, product, category, brand, variant_id, min_price, max_price, matching_in_stock, in_stock, image_url in rows
                    if product is not None
                ],
                page=filters.page,
                page_size=filters.page_size,
                total=rows[0][0],
            )

    def get_product(self, slug: str, variant_id: int | None = None) -> ProductDetail:
        product_query = (
            select(Product, Category, Brand, BicycleSpecs)
            .join(Category, Category.id == Product.category_id)
            .outerjoin(Brand, Brand.id == Product.brand_id)
            .outerjoin(BicycleSpecs, BicycleSpecs.product_id == Product.id)
            .where(Product.slug == slug, Product.is_active.is_(True))
        )
        with self.session_factory() as session:
            row = session.execute(product_query).one_or_none()
            if row is None:
                raise NotFoundError("Product not found")
            product, category, brand, specs = row

            available = func.coalesce(Inventory.on_hand - Inventory.reserved, 0)
            variants = session.execute(
                select(ProductVariant, available)
                .outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
                .where(ProductVariant.product_id == product.id, ProductVariant.is_active.is_(True))
                .order_by(
                    (available > 0).desc(), ProductVariant.unit_price_minor, ProductVariant.id
                )
            ).all()
            if not variants:
                raise NotFoundError("Product not found")
            selected_variant_id = variant_id if variant_id is not None else variants[0][0].id
            if all(variant.id != selected_variant_id for variant, _ in variants):
                raise NotFoundError("Variant not found for this product")

            images: dict[int | None, list[str]] = defaultdict(list)
            for image in session.scalars(
                select(ProductImage)
                .where(ProductImage.product_id == product.id)
                .order_by(ProductImage.sort_order, ProductImage.id)
            ):
                images[image.variant_id].append(image.url)

            return ProductDetail(
                **self._product_info(product, category, brand).model_dump(),
                bicycle_specs=BicycleSpecsInfo.model_validate(specs) if specs else None,
                image_urls=images[None],
                variants=[
                    VariantInfo(
                        id=variant.id,
                        sku=variant.sku,
                        size=variant.size,
                        color=variant.color,
                        unit_price_minor=variant.unit_price_minor,
                        available_quantity=quantity,
                        image_urls=images.get(variant.id) or images[None],
                    )
                    for variant, quantity in variants
                ],
                selected_variant_id=selected_variant_id,
            )

    @staticmethod
    def _product_info(product: Product, category: Category, brand: Brand | None) -> ProductInfo:
        return ProductInfo(
            id=product.id,
            name=product.name,
            slug=product.slug,
            product_type=product.product_type,
            category=CategoryInfo.model_validate(category),
            brand=BrandInfo.model_validate(brand) if brand else None,
        )
