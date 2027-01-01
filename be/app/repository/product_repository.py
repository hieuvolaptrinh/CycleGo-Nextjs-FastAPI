from collections import defaultdict
from datetime import datetime, timezone
from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy import Numeric, cast, func, or_, select, true
from sqlalchemy.orm import Session

from app.core.exceptions_handler import NotFoundError
from app.model.bicycle_specs import BicycleSpecs
from app.model.brand import Brand
from app.model.category import Category
from app.model.inventory import Inventory
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant
from app.model.promotion import Promotion
from app.model.promotion_product import PromotionProduct
from app.schema.bicycle_specs_schema import BicycleSpecsInfo
from app.schema.brand_schema import BrandInfo
from app.schema.category_schema import CategoryInfo
from app.schema.product_schema import (
    ComboOffer,
    ComboProduct,
    CatalogFilters,
    ProductCard,
    ProductDetail,
    ProductInfo,
    ProductPage,
)
from app.schema.product_variant_schema import VariantInfo
from app.model.promotion import Promotion
from app.model.promotion_product import PromotionProduct
from app.model.promotion_variant import PromotionVariant
from app.services.promotion_service import BASIS_POINTS_DIVISOR, pick_best_sale
from app.repository.promotion_repository import PromotionRepository


class ProductRepository:
    def __init__(self, session_factory: Callable[[], AbstractContextManager[Session]]):
        self.session_factory = session_factory

    @staticmethod
    def _sale_quotes(
        session: Session, variants: list[ProductVariant]
    ) -> dict[int, tuple[int, str | None]]:
        """Best active sale per variant as {variant_id: (discount_minor, promotion_name)}."""
        now = datetime.now(timezone.utc)
        product_ids = {variant.product_id for variant in variants}
        promotions_by_product: dict[int, list[Promotion]] = defaultdict(list)
        if product_ids:
            rows = session.execute(
                select(Promotion, PromotionProduct.product_id)
                .join(PromotionProduct, PromotionProduct.promotion_id == Promotion.id)
                .where(
                    PromotionProduct.product_id.in_(product_ids),
                    Promotion.kind == "sale",
                    Promotion.is_active.is_(True),
                    Promotion.starts_at <= now,
                    Promotion.ends_at >= now,
                )
            ).all()
            for promotion, product_id in rows:
                promotions_by_product[product_id].append(promotion)
        targets = PromotionRepository.variant_targets(session, [p.id for offers in promotions_by_product.values() for p in offers])
        quotes: dict[int, tuple[int, str | None]] = {}
        for variant in variants:
            best = pick_best_sale(variant.unit_price_minor, [p for p in promotions_by_product[variant.product_id]
                                   if not targets[p.id] or variant.id in targets[p.id]])
            quotes[variant.id] = (best[1], best[0].name) if best else (0, None)
        return quotes

    def list_brands(self) -> list[BrandInfo]:
        query = (
            select(Brand)
            .join(Product, Product.brand_id == Brand.id)
            .join(ProductVariant, ProductVariant.product_id == Product.id)
            .where(Product.is_active.is_(True), ProductVariant.is_active.is_(True))
            .distinct()
            .order_by(Brand.name, Brand.id)
        )
        with self.session_factory() as session:
            return [BrandInfo.model_validate(brand) for brand in session.scalars(query)]

    @staticmethod
    def _display_price(source, product_id, variant_id, price):
        # Apply the same basis-point rounding and SKU targeting as pick_best_sale.
        now = datetime.now(timezone.utc)
        targeted = select(PromotionVariant.variant_id).where(
            PromotionVariant.promotion_id == Promotion.id
        ).correlate(Promotion)
        discount = (
            select(func.max(Promotion.discount_value))
            .join(PromotionProduct, PromotionProduct.promotion_id == Promotion.id)
            .where(
                PromotionProduct.product_id == product_id,
                Promotion.kind == "sale",
                Promotion.is_active.is_(True),
                Promotion.starts_at <= now,
                Promotion.ends_at >= now,
                or_(~targeted.exists(), variant_id.in_(targeted)),
            )
            .correlate(source)
            .scalar_subquery()
        )
        return price - func.floor(cast(price, Numeric) * func.coalesce(discount, 0) / BASIS_POINTS_DIVISOR)

    def list_products(self, filters: CatalogFilters) -> ProductPage:
        available = func.coalesce(Inventory.on_hand - Inventory.reserved, 0)
        product_ids = ProductVariant.product_id
        price = ProductVariant.unit_price_minor
        ranked_matches = (
            select(
                product_ids,
                price.label("variant_price"),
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
        if filters.brand is not None:
            ranked_matches = ranked_matches.join(Brand, Brand.id == Product.brand_id).where(
                Brand.slug == filters.brand
            )
        if filters.category is not None:
            ranked_matches = ranked_matches.where(Category.slug == filters.category)
        if filters.product_type is not None:
            ranked_matches = ranked_matches.where(Product.product_type == filters.product_type)
        # Apply both bounds to the same SKU before ranking, counting and paging.
        if filters.min_price is not None or filters.max_price is not None:
            final = self._display_price(ProductVariant, product_ids, ProductVariant.id, price)
            if filters.min_price is not None:
                ranked_matches = ranked_matches.where(final >= filters.min_price)
            if filters.max_price is not None:
                ranked_matches = ranked_matches.where(final <= filters.max_price)
        if filters.in_stock:
            ranked_matches = ranked_matches.where(available > 0)

        ranked = ranked_matches.subquery()
        matches = select(ranked).where(ranked.c.variant_rank == 1).cte("catalog_matches")
        product_in_stock = (
            select(ProductVariant.id)
            .join(Inventory, Inventory.variant_id == ProductVariant.id)
            .where(
                ProductVariant.product_id == matches.c.product_id,
                ProductVariant.is_active.is_(True),
                Inventory.on_hand > Inventory.reserved,
            )
            .exists()
        ).label("product_in_stock")

        def ordering(columns):
            if filters.sort == "price_asc":
                return columns.display_price.asc(), columns.product_id.desc()
            if filters.sort == "price_desc":
                return columns.display_price.desc(), columns.product_id.desc()
            return columns.product_in_stock.desc(), columns.product_id.desc()

        candidates = select(matches, product_in_stock)
        if filters.sort:
            display = self._display_price(matches, matches.c.product_id, matches.c.variant_id, matches.c.variant_price)
            candidates = candidates.add_columns(display.label("display_price"))
        candidates = candidates.subquery()
        page = (
            select(candidates)
            .order_by(*ordering(candidates.c))
            .offset((filters.page - 1) * filters.page_size)
            .limit(filters.page_size)
            .subquery()
        )
        total = select(func.count().label("total")).select_from(matches).subquery()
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
                page.c.product_in_stock,
                image,
            )
            .select_from(total)
            .outerjoin(page, true())
            .outerjoin(Product, Product.id == page.c.product_id)
            .outerjoin(Category, Category.id == Product.category_id)
            .outerjoin(Brand, Brand.id == Product.brand_id)
            .order_by(*ordering(page.c))
        )
        with self.session_factory() as session:
            rows = session.execute(statement).all()
            page_product_ids = [row[1].id for row in rows if row[1] is not None]
            page_variants = list(session.scalars(
                select(ProductVariant).where(
                    ProductVariant.product_id.in_(page_product_ids),
                    ProductVariant.is_active.is_(True),
                )
            )) if page_product_ids else []
            quotes = self._sale_quotes(session, page_variants)
            prices = {v.id: v.unit_price_minor - quotes[v.id][0] for v in page_variants}
            finals: dict[int, int] = {}
            for variant in page_variants:
                final = prices[variant.id]
                finals[variant.product_id] = min(final, finals.get(variant.product_id, final))
            return ProductPage(
                items=[
                    ProductCard(
                        **self._product_info(product, category, brand).model_dump(),
                        image_url=image_url,
                        min_price_minor=min_price,
                        min_final_price_minor=finals.get(product.id, min_price),
                        max_price_minor=max_price,
                        in_stock=in_stock,
                        matching_in_stock=matching_in_stock,
                        matched_variant_id=variant_id,
                        matched_final_price_minor=prices[variant_id],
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

            quotes = self._sale_quotes(session, [variant for variant, _ in variants])
            images: dict[int | None, list[str]] = defaultdict(list)
            for image in session.scalars(
                select(ProductImage)
                .where(ProductImage.product_id == product.id)
                .order_by(ProductImage.sort_order, ProductImage.id)
            ):
                images[image.variant_id].append(image.url)

            return ProductDetail(
                **self._product_info(product, category, brand).model_dump(),
                description=product.description,
                short_description=product.short_description,
                bicycle_specs=BicycleSpecsInfo.model_validate(specs) if specs else None,
                image_urls=images[None],
                variants=[
                    VariantInfo(
                        id=variant.id,
                        sku=variant.sku,
                        size=variant.size,
                        color=variant.color,
                        options=variant.options,
                        color_hex=variant.color_hex,
                        unit_price_minor=variant.unit_price_minor,
                        final_price_minor=variant.unit_price_minor - quotes[variant.id][0],
                        discount_minor=quotes[variant.id][0],
                        promotion_name=quotes[variant.id][1],
                        available_quantity=quantity,
                        image_urls=images.get(variant.id) or images[None],
                    )
                    for variant, quantity in variants
                ],
                selected_variant_id=selected_variant_id,
                combo_offers=self._combo_offers(session, product.id),
            )

    @staticmethod
    def _combo_offers(session: Session, product_id: int) -> list[ComboOffer]:
        now = datetime.now(timezone.utc)
        promotion_ids = list(session.scalars(
            select(Promotion.id)
            .join(PromotionProduct, PromotionProduct.promotion_id == Promotion.id)
            .where(
                PromotionProduct.product_id == product_id,
                Promotion.kind == "combo",
                Promotion.is_active.is_(True),
                Promotion.starts_at <= now,
                Promotion.ends_at >= now,
            )
        ))
        if not promotion_ids:
            return []
        promotions = {promotion.id: promotion for promotion in session.scalars(
            select(Promotion).where(Promotion.id.in_(promotion_ids)).order_by(Promotion.id)
        )}
        members: dict[int, list[ComboProduct]] = defaultdict(list)
        rows = session.execute(
            select(PromotionProduct.promotion_id, Product.id, Product.slug, Product.name)
            .join(Product, Product.id == PromotionProduct.product_id)
            .where(PromotionProduct.promotion_id.in_(promotion_ids), Product.is_active.is_(True))
            .order_by(PromotionProduct.promotion_id, Product.id)
        ).all()
        member_ids = {row[1] for row in rows}
        min_prices = dict(session.execute(
            select(ProductVariant.product_id, func.min(ProductVariant.unit_price_minor))
            .where(ProductVariant.product_id.in_(member_ids), ProductVariant.is_active.is_(True))
            .group_by(ProductVariant.product_id)
        ).all())
        for promotion_id, member_id, slug, name in rows:
            members[promotion_id].append(ComboProduct(
                product_id=member_id, slug=slug, name=name, min_price_minor=min_prices.get(member_id),
            ))
        return [
            ComboOffer(
                promotion_id=promotion_id,
                name=promotions[promotion_id].name,
                discount_minor=promotions[promotion_id].discount_value,
                products=members[promotion_id],
            )
            for promotion_id in promotion_ids
            if any(member.product_id == product_id for member in members[promotion_id])
            and len(members[promotion_id]) >= 2
        ]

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
