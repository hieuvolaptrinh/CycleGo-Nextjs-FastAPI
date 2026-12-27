"""VH02 admin category routes."""

from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Path, Query

from app.core.container import Container
from app.core.dependencies import get_admin_user
from app.model.user import User
from app.schema.admin_category_schema import (
    AdminCategoryCreate, AdminCategoryPage, AdminCategoryResponse, AdminCategoryUpdate,
)
from app.services.admin_category_service import AdminCategoryService

router = APIRouter(prefix="/admin/categories", tags=["admin categories"])
CategoryId = Annotated[int, Path(gt=0)]
Admin = Annotated[User, Depends(get_admin_user)]
Service = Annotated[AdminCategoryService, Depends(Provide[Container.admin_category_service])]


@router.get("", response_model=AdminCategoryPage)
@inject
def list_categories(
    admin: Admin,
    service: Service,
    q: Annotated[str | None, Query(max_length=100)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 12,
) -> AdminCategoryPage:
    return service.list_categories(page, page_size, q=q)


@router.post("", response_model=AdminCategoryResponse)
@inject
def create_category(payload: AdminCategoryCreate, admin: Admin, service: Service) -> AdminCategoryResponse:
    return service.create(payload, admin.id)


@router.patch("/{category_id}", response_model=AdminCategoryResponse)
@inject
def update_category(
    category_id: CategoryId, payload: AdminCategoryUpdate, admin: Admin, service: Service,
) -> AdminCategoryResponse:
    return service.update(category_id, payload, admin.id)


@router.delete("/{category_id}")
@inject
def delete_category(category_id: CategoryId, admin: Admin, service: Service) -> dict[str, int | bool]:
    return service.delete(category_id, admin.id)
