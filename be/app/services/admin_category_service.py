"""VH02 category operations with service-owned transactions."""

from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions_handler import ConflictError, NotFoundError
from app.repository.admin_category_repository import AdminCategoryRepository
from app.schema.admin_category_schema import (
    AdminCategoryCreate, AdminCategoryPage, AdminCategoryResponse, AdminCategoryUpdate,
)
from app.util.admin_audit import log_admin_change


class AdminCategoryService:
    def __init__(
        self,
        repository: AdminCategoryRepository,
        session_factory: Callable[[], AbstractContextManager[Session]],
    ) -> None:
        self.repository = repository
        self.session_factory = session_factory

    def list_categories(
        self, page: int, page_size: int, q: str | None = None,
    ) -> AdminCategoryPage:
        with self.session_factory() as session:
            return self.repository.list_categories(session, page, page_size, q=q)

    def create(self, payload: AdminCategoryCreate, admin_id: int) -> AdminCategoryResponse:
        try:
            with self.session_factory() as session, session.begin():
                category = self.repository.create(session, payload.name, payload.slug)
                category.attributes = payload.attributes
                result = AdminCategoryResponse(
                    id=category.id, name=category.name, slug=category.slug, attributes=category.attributes, product_count=0,
                )
        except IntegrityError as error:
            self._raise_conflict(error)
        log_admin_change(admin_id, "create", "category", result.id)
        return result

    def update(
        self, category_id: int, payload: AdminCategoryUpdate, admin_id: int,
    ) -> AdminCategoryResponse:
        try:
            with self.session_factory() as session, session.begin():
                category = self.repository.get_for_update(session, category_id)
                if category is None:
                    raise NotFoundError("category_not_found")
                self.repository.update(session, category, payload.model_dump(exclude_unset=True))
                result = AdminCategoryResponse(
                    id=category.id, name=category.name, slug=category.slug,
                    attributes=category.attributes, product_count=self.repository.product_count(session, category_id),
                )
        except IntegrityError as error:
            self._raise_conflict(error)
        log_admin_change(admin_id, "update", "category", category_id)
        return result

    def delete(self, category_id: int, admin_id: int) -> dict[str, int | bool]:
        with self.session_factory() as session, session.begin():
            category = self.repository.get_for_update(session, category_id)
            if category is None:
                raise NotFoundError("category_not_found")
            count = self.repository.product_count(session, category_id)
            if count:
                error = ConflictError(f"Danh mục còn {count} sản phẩm.")
                error.errors = [{"field": "category_id", "message": "category_has_products"}]
                raise error
            self.repository.delete(session, category)
        log_admin_change(admin_id, "delete", "category", category_id)
        return {"id": category_id, "deleted": True}

    @staticmethod
    def _raise_conflict(error: IntegrityError) -> None:
        if getattr(error.orig, "pgcode", None) == "23505":
            raise ConflictError("category_name_or_slug_exists") from None
        raise error
