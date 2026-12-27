"""Database reads and writes for BS-20 admin brands."""

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.model.brand import Brand
from app.model.product import Product
from app.schema.admin_brand_schema import AdminBrandResponse


class AdminBrandRepository:
    def list_brands(
        self, session: Session, q: str | None = None
    ) -> list[AdminBrandResponse]:
        counts = (
            select(Product.brand_id, func.count(Product.id).label("product_count"))
            .where(Product.brand_id.is_not(None))
            .group_by(Product.brand_id)
            .subquery()
        )
        statement = (
            select(Brand, func.coalesce(counts.c.product_count, 0))
            .outerjoin(counts, counts.c.brand_id == Brand.id)
        )
        if q and (keyword := q.strip()):
            statement = statement.where(
                or_(
                    Brand.name.icontains(keyword, autoescape=True),
                    Brand.slug.icontains(keyword, autoescape=True),
                )
            )
        statement = statement.order_by(func.lower(Brand.name), Brand.id)
        return [
            AdminBrandResponse(
                id=brand.id,
                name=brand.name,
                slug=brand.slug,
                logo_url=brand.logo_url,
                product_count=int(count),
            )
            for brand, count in session.execute(statement)
        ]

    def get_for_update(self, session: Session, brand_id: int) -> Brand | None:
        return session.scalar(
            select(Brand).where(Brand.id == brand_id).with_for_update()
        )

    def exists_duplicate(
        self,
        session: Session,
        *,
        name: str | None = None,
        slug: str | None = None,
        exclude_id: int | None = None,
    ) -> bool:
        predicates = []
        if name is not None:
            predicates.append(func.lower(func.trim(Brand.name)) == name.strip().lower())
        if slug is not None:
            predicates.append(func.lower(Brand.slug) == slug.strip().lower())
        if not predicates:
            return False

        statement = select(Brand.id).where(or_(*predicates))
        if exclude_id is not None:
            statement = statement.where(Brand.id != exclude_id)
        return session.scalar(statement.limit(1)) is not None

    def product_count(self, session: Session, brand_id: int) -> int:
        return (
            session.scalar(
                select(func.count())
                .select_from(Product)
                .where(Product.brand_id == brand_id)
            )
            or 0
        )

    def create(
        self, session: Session, name: str, slug: str, logo_url: str | None = None
    ) -> Brand:
        brand = Brand(name=name, slug=slug, logo_url=logo_url)
        session.add(brand)
        session.flush()
        return brand

    def update(
        self, session: Session, brand: Brand, changes: dict[str, str | None]
    ) -> None:
        for field, value in changes.items():
            setattr(brand, field, value)
        session.add(brand)
        session.flush()

    def delete(self, session: Session, brand: Brand) -> None:
        session.delete(brand)
        session.flush()
