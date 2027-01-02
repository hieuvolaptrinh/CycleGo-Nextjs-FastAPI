import re

from sqlalchemy import delete, func, literal, or_, select

from app.model.bicycle_specs import BicycleSpecs
from app.model.brand import Brand
from app.model.category import Category
from app.model.inventory import Inventory
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant

from app.model.rag import Document
from app.model.ai import AIEvent
from app.schema.rag_schema import CatalogDocument, ChatProduct


from app.repository.product_repository import ProductRepository
from app.services.rag_topics import normalize
from app.repository.rag_index_repository import RagIndexRepository, state, digest


def variant_options(variant):
    return getattr(variant, "options", None) or {
        key: value for key, value in (("Size", variant.size), ("Màu sắc", variant.color)) if value
    }


class RagRepository(RagIndexRepository):
    def delete(self, document_id: int) -> bool:
        with self.session_factory() as session:
            state(session, lock=True)
            result = session.execute(delete(Document).where(Document.id == document_id))
            if result.rowcount:
                session.add(AIEvent(action="delete", topic=str(document_id)))
            session.commit()
            return result.rowcount > 0

    def synced_hashes(self) -> dict[tuple[int | None, str], str]:
        query = select(Document).where(Document.source_type == "catalog")
        with self.session_factory() as session:
            return {(doc.catalog_product_id, doc.title): digest(doc) for doc in session.scalars(query)}

    def remove_inactive_catalog(self) -> int:
        # Check current rows, never delete against a stale or partial batch snapshot.
        active = (
            select(Product.id)
            .join(ProductVariant, ProductVariant.product_id == Product.id)
            .where(Product.id == Document.catalog_product_id,
                   Product.is_active.is_(True), ProductVariant.is_active.is_(True))
            .exists()
        )
        with self.session_factory() as session:
            state(session, lock=True)
            result = session.execute(delete(Document).where(Document.source_type == "catalog", ~active))
            session.commit()
            return result.rowcount

    def remove_synced_except(self, titles: list[str]) -> int:
        query = delete(Document).where(
            Document.source_type == "catalog", Document.title.not_in(titles)
        )
        with self.session_factory() as session:
            state(session, lock=True)
            result = session.execute(query)
            session.commit()
            return result.rowcount

    def linked_document(self, product_id):
        with self.session_factory() as session:
            state(session)
            row = session.scalar(select(Document).where(Document.catalog_product_id == product_id))
            return (row.id, digest(row)) if row else (None, None)

    def catalog_documents(self, product_id=None) -> list[CatalogDocument]:
        """One document per product on sale. Price and stock stay out: chat reads them live."""
        query = (
            select(Product, Category.name, Brand.name, BicycleSpecs, ProductVariant)
            .join(Category, Category.id == Product.category_id)
            .join(ProductVariant, ProductVariant.product_id == Product.id)
            .outerjoin(Brand, Brand.id == Product.brand_id)
            .outerjoin(BicycleSpecs, BicycleSpecs.product_id == Product.id)
            .where(Product.is_active.is_(True), ProductVariant.is_active.is_(True))
            .order_by(Product.id, ProductVariant.id)
        )
        if product_id is not None:
            query = query.where(Product.id == product_id)
        documents: dict[int, CatalogDocument] = {}
        with self.session_factory() as session:
            for product, category, brand, specs, variant in session.execute(query):
                document = documents.get(product.id)
                if document is None:
                    kind = "Xe đạp" if product.product_type == "bicycle" else "Phụ kiện"
                    facts = [("Tên", product.name), ("Loại", kind), ("Danh mục", category), ("Hãng", brand)]
                    if specs:
                        facts += [
                            ("Cỡ bánh (inch)", specs.wheel_size_inches), ("Khung", specs.frame_material),
                            ("Phanh", specs.brake_type), ("Số tốc độ", specs.gear_count),
                        ]
                    facts.extend([("Mô tả ngắn", product.short_description or None), ("Mô tả", product.description or None)])
                    document = documents[product.id] = CatalogDocument(
                        catalog_product_id=product.id,
                        title=f"Sản phẩm: {product.name} ({product.slug})",
                        content="\n".join(f"{label}: {value}" for label, value in facts if value is not None),
                    )
                options = [f"{key}: {value}" for key, value in variant_options(variant).items()]
                document.content += f"\nPhiên bản {variant.sku}: " + (", ".join(filter(None, options)) or "tiêu chuẩn")
        return list(documents.values())

    def bicycle_specs(self, slugs):
        """Only expose the same active bicycle facts used to build catalog documents."""
        query = (
            select(Product.slug, BicycleSpecs)
            .outerjoin(BicycleSpecs, BicycleSpecs.product_id == Product.id)
            .where(Product.is_active.is_(True), Product.product_type == "bicycle", Product.slug.in_(slugs))
        )
        with self.session_factory() as session:
            return {slug: specs for slug, specs in session.execute(query)}

    def mentioned_variants(self, text: str, limit: int, *, size: str | None = None,
                           below: int | None = None, minimum: int | None = None, color: str | None = None,
                           variant_ids=(), slugs=(), keywords=(), bike_kind: str | None = None,
                           similar_to: int | None = None) -> list[ChatProduct]:
        """Match whole SKUs, full names and accent-free catalogue slugs."""
        words = " " + " ".join(re.findall(r"\w+", normalize(text))) + " "
        skus = re.findall(r"[\w-]+", text.lower())
        sku_match = func.lower(ProductVariant.sku).in_(skus)
        slug_words = " " + func.replace(func.lower(Product.slug), "-", " ") + " "
        available = func.coalesce(Inventory.on_hand - Inventory.reserved, 0)
        image = (
            select(ProductImage.url)
            .where(
                ProductImage.product_id == Product.id,
                or_(ProductImage.variant_id == ProductVariant.id, ProductImage.variant_id.is_(None)),
            )
            .order_by(ProductImage.variant_id.is_(None), ProductImage.sort_order, ProductImage.id)
            .limit(1)
            .scalar_subquery()
        )
        if variant_ids:
            match = ProductVariant.id.in_(variant_ids)
        elif slugs:
            match = Product.slug.in_(slugs)
        elif keywords:
            match = or_(*(func.strpos(slug_words, f" {term} ") > 0 for term in keywords))
        elif similar_to:
            category = (select(Product.category_id)
                        .join(ProductVariant, ProductVariant.product_id == Product.id)
                        .where(ProductVariant.id == similar_to).correlate(None).scalar_subquery())
            match = (Product.category_id == category) & (available > 0)
        elif bike_kind:
            match = (Product.product_type == "bicycle") & (available > 0)
            if bike_kind != "any":
                match &= or_(Product.name.ilike(f"%{bike_kind}%"), Product.category_id.in_(
                    select(Category.id).where(Category.name.ilike(f"%{bike_kind}%"))))
        else:
            match = or_(
                sku_match,
                func.strpos(func.lower(literal(text)), func.lower(Product.name)) > 0,
                func.strpos(literal(words), slug_words) > 0,
            )
        query = (
            select(
                ProductVariant, Product.name, Product.slug,
                available.label("available_quantity"),
                image.label("image_url"),
            )
            .join(Product, Product.id == ProductVariant.product_id)
            .outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
            .where(
                Product.is_active.is_(True),
                ProductVariant.is_active.is_(True),
                match,
            )
            .order_by(sku_match.desc(), (available > 0).desc(), ProductVariant.unit_price_minor, ProductVariant.id)
        )
        if size:
            query = query.where(func.lower(ProductVariant.size) == size.lower())
        if color:
            query = query.where(ProductVariant.color.ilike(f"%{color}%"))
        if below is None and minimum is None:
            query = query.limit(limit)
        with self.session_factory() as session:
            rows = session.execute(query).all()
            quotes = ProductRepository.sale_quotes(session, [row[0] for row in rows])
            products = []
            for variant, name, slug, quantity, url in rows:
                discount = quotes[variant.id][0]
                price = variant.unit_price_minor - discount
                if (below is not None and price >= below) or (minimum is not None and price < minimum):
                    continue
                products.append(ChatProduct(
                    variant_id=variant.id, sku=variant.sku, size=variant.size, color=variant.color,
                    options=variant_options(variant), color_hex=getattr(variant, "color_hex", None),
                    unit_price_minor=variant.unit_price_minor, name=name, slug=slug,
                    final_price_minor=price, discount_minor=discount,
                    available_quantity=quantity, image_url=url,
                ))
                if len(products) == limit:
                    break
            return products
