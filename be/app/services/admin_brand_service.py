"""BS-20 brand operations with service-owned transactions."""

from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions_handler import ConflictError, NotFoundError
from app.repository.admin_brand_repository import AdminBrandRepository
from app.schema.admin_brand_schema import (
    AdminBrandCreate,
    AdminBrandResponse,
    AdminBrandUpdate,
)
from app.util.admin_audit import log_admin_change


class AdminBrandService:
    def __init__(
        self,
        repository: AdminBrandRepository,
        session_factory: Callable[[], AbstractContextManager[Session]],
    ) -> None:
        self.repository = repository
        self.session_factory = session_factory

    def list_brands(self, q: str | None = None) -> list[AdminBrandResponse]:
        with self.session_factory() as session:
            return self.repository.list_brands(session, q=q)

    def create(self, payload: AdminBrandCreate, admin_id: int) -> AdminBrandResponse:
        try:
            with self.session_factory() as session, session.begin():
                if self.repository.exists_duplicate(
                    session, name=payload.name, slug=payload.slug
                ):
                    raise ConflictError("Tên hoặc slug thương hiệu đã tồn tại.")
                brand = self.repository.create(
                    session, payload.name, payload.slug, payload.logo_url
                )
                result = AdminBrandResponse(
                    id=brand.id,
                    name=brand.name,
                    slug=brand.slug,
                    logo_url=brand.logo_url,
                    product_count=0,
                )
        except IntegrityError as error:
            self._raise_conflict(error)
        log_admin_change(admin_id, "create", "brand", result.id)
        return result

    def update(
        self, brand_id: int, payload: AdminBrandUpdate, admin_id: int
    ) -> AdminBrandResponse:
        changes = payload.model_dump(exclude_unset=True)
        try:
            with self.session_factory() as session, session.begin():
                brand = self.repository.get_for_update(session, brand_id)
                if brand is None:
                    raise NotFoundError("brand_not_found")
                if self.repository.exists_duplicate(
                    session,
                    name=changes.get("name"),
                    slug=changes.get("slug"),
                    exclude_id=brand_id,
                ):
                    raise ConflictError("Tên hoặc slug thương hiệu đã tồn tại.")
                self.repository.update(session, brand, changes)
                result = AdminBrandResponse(
                    id=brand.id,
                    name=brand.name,
                    slug=brand.slug,
                    logo_url=brand.logo_url,
                    product_count=self.repository.product_count(session, brand_id),
                )
        except IntegrityError as error:
            self._raise_conflict(error)
        log_admin_change(admin_id, "update", "brand", brand_id)
        return result

    def delete(self, brand_id: int, admin_id: int) -> dict[str, int | bool]:
        with self.session_factory() as session, session.begin():
            brand = self.repository.get_for_update(session, brand_id)
            if brand is None:
                raise NotFoundError("brand_not_found")
            count = self.repository.product_count(session, brand_id)
            if count:
                error = ConflictError(f"Thương hiệu còn {count} sản phẩm.")
                error.errors = [{"field": "brand_id", "message": "brand_has_products"}]
                raise error
            self.repository.delete(session, brand)
        log_admin_change(admin_id, "delete", "brand", brand_id)
        return {"id": brand_id, "deleted": True}

    @staticmethod
    def _raise_conflict(error: IntegrityError) -> None:
        if getattr(error.orig, "pgcode", None) == "23505":
            raise ConflictError("Tên hoặc slug thương hiệu đã tồn tại.") from None
        raise error
