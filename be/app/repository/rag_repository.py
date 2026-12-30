from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy import delete, func, literal, or_, select
from sqlalchemy.orm import Session

from app.model.bicycle_specs import BicycleSpecs
from app.model.brand import Brand
from app.model.category import Category
from app.model.inventory import Inventory
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant

from app.model.rag import Chunk, Document
from app.schema.rag_schema import CatalogDocument, ChatProduct, ChunkInfo, DocumentInfo, IngestRequest, Source


class RagRepository:
    def __init__(self, session_factory: Callable[[], AbstractContextManager[Session]]):
        self.session_factory = session_factory

    def save(self, request: IngestRequest | CatalogDocument, chunks: list[str], vectors: list[list[float]]) -> DocumentInfo:
        with self.session_factory() as session:
            session.execute(delete(Document).where(Document.title == request.title))
            document = Document(**request.model_dump())
            session.add(document)
            session.flush()
            for index, (content, vector) in enumerate(zip(chunks, vectors, strict=True)):
                session.add(Chunk(
                    document_id=document.id, chunk_index=index, content=content, embedding=vector
                ))
            result = DocumentInfo(
                id=document.id, title=document.title, source_type=document.source_type,
                chunk_count=len(chunks),
            )
            session.commit()
            return result

    def delete(self, document_id: int) -> bool:
        with self.session_factory() as session:
            result = session.execute(delete(Document).where(Document.id == document_id))
            session.commit()
            return result.rowcount > 0

    def documents(self) -> list[DocumentInfo]:
        query = (
            select(Document.id, Document.title, Document.source_type, func.count(Chunk.id).label("chunk_count"))
            .join(Chunk, Chunk.document_id == Document.id)
            .group_by(Document.id)
            .order_by(Document.id.desc())
        )
        with self.session_factory() as session:
            return [DocumentInfo(**row) for row in session.execute(query).mappings()]

    def chunks(self, document_id: int) -> list[ChunkInfo]:
        query = (
            select(Chunk.chunk_index, Chunk.content)
            .where(Chunk.document_id == document_id)
            .order_by(Chunk.chunk_index)
        )
        with self.session_factory() as session:
            return [ChunkInfo(**row) for row in session.execute(query).mappings()]

    def search(self, vector: list[float]) -> list[Source]:
        distance = Chunk.embedding.cosine_distance(vector)
        query = (
            select(Chunk.document_id, Document.title, Chunk.chunk_index, Chunk.content,
                   (1 - distance).label("similarity"))
            .join(Document, Document.id == Chunk.document_id)
            .order_by(distance, Chunk.id)
            .limit(5)
        )
        with self.session_factory() as session:
            return [Source(**row) for row in session.execute(query).mappings()]

    def synced_contents(self) -> dict[str, str]:
        query = select(Document.title, Document.content).where(Document.source_type == "catalog")
        with self.session_factory() as session:
            return dict(session.execute(query).tuples().all())

    def remove_synced_except(self, titles: list[str]) -> int:
        query = delete(Document).where(
            Document.source_type == "catalog", Document.title.not_in(titles)
        )
        with self.session_factory() as session:
            result = session.execute(query)
            session.commit()
            return result.rowcount

    def catalog_documents(self) -> list[CatalogDocument]:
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
                    document = documents[product.id] = CatalogDocument(
                        title=f"Sản phẩm: {product.name} ({product.slug})",
                        content="\n".join(f"{label}: {value}" for label, value in facts if value is not None),
                    )
                options = [f"size {variant.size}" if variant.size else None, variant.color]
                document.content += f"\nPhiên bản {variant.sku}: " + (", ".join(filter(None, options)) or "tiêu chuẩn")
        return list(documents.values())

    def mentioned_variants(self, text: str) -> list[ChatProduct]:
        """Active variants whose product name or SKU appears in the text, in stock first."""
        haystack = func.lower(literal(text))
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
        query = (
            select(
                ProductVariant.id.label("variant_id"), Product.name, Product.slug,
                ProductVariant.sku, ProductVariant.size, ProductVariant.color,
                ProductVariant.unit_price_minor, available.label("available_quantity"),
                image.label("image_url"),
            )
            .join(Product, Product.id == ProductVariant.product_id)
            .outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
            .where(
                Product.is_active.is_(True),
                ProductVariant.is_active.is_(True),
                or_(
                    func.strpos(haystack, func.lower(Product.name)) > 0,
                    func.strpos(haystack, func.lower(ProductVariant.sku)) > 0,
                ),
            )
            .order_by((available > 0).desc(), ProductVariant.unit_price_minor, ProductVariant.id)
            .limit(50)
        )
        with self.session_factory() as session:
            return [ChatProduct(**row) for row in session.execute(query).mappings()]
