"""Database reads for admin categories, separate from public catalog queries."""

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.model.category import Category
from app.model.product import Product
from app.schema.admin_category_schema import AdminCategoryPage, AdminCategoryResponse


class AdminCategoryRepository:
    def list_categories(
        self, session: Session, page: int, page_size: int, q: str | None = None,
    ) -> AdminCategoryPage:
        counts = (
            select(Product.category_id, func.count(Product.id).label("product_count"))
            .group_by(Product.category_id)
            .subquery()
        )
        statement = (
            select(Category, func.coalesce(counts.c.product_count, 0))
            .outerjoin(counts, counts.c.category_id == Category.id)
        )
        count_statement = select(func.count()).select_from(Category)
        if q and (keyword := q.strip()):
            predicate = or_(
                Category.name.icontains(keyword, autoescape=True),
                Category.slug.icontains(keyword, autoescape=True),
            )
            statement = statement.where(predicate)
            count_statement = count_statement.where(predicate)

        statement = (
            statement
            .order_by(func.lower(Category.name), Category.id)
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        items = [
            AdminCategoryResponse(
                id=category.id,
                name=category.name,
                slug=category.slug,
                attributes=category.attributes,
                product_count=count,
            )
            for category, count in session.execute(statement)
        ]
        total = session.scalar(count_statement) or 0
        return AdminCategoryPage(items=items, page=page, page_size=page_size, total=total)

    def get_for_update(self, session: Session, category_id: int) -> Category | None:
        return session.scalar(
            select(Category).where(Category.id == category_id).with_for_update()
        )

    def product_count(self, session: Session, category_id: int) -> int:
        return session.scalar(
            select(func.count()).select_from(Product).where(Product.category_id == category_id)
        ) or 0

    def create(self, session: Session, name: str, slug: str) -> Category:
        category = Category(name=name, slug=slug)
        session.add(category)
        session.flush()
        return category

    def update(self, session: Session, category: Category, changes: dict[str, str]) -> None:
        for field, value in changes.items():
            setattr(category, field, value)
        session.add(category)
        session.flush()

    def delete(self, session: Session, category: Category) -> None:
        session.delete(category)
        session.flush()
