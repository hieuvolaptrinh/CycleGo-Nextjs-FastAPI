from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.model.category import Category
from app.schema.category_schema import CategoryInfo


class CategoryRepository:
    def __init__(self, session_factory: Callable[[], AbstractContextManager[Session]]):
        self.session_factory = session_factory

    def list_categories(self) -> list[CategoryInfo]:
        statement = select(Category).order_by(func.lower(Category.name), Category.id)
        with self.session_factory() as session:
            return [
                CategoryInfo.model_validate(category) for category in session.scalars(statement)
            ]
