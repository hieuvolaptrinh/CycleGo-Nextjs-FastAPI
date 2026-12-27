"""BS-20 admin brand routes."""

from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Path, Query

from app.core.container import Container
from app.core.dependencies import get_admin_user
from app.model.user import User
from app.schema.admin_brand_schema import (
    AdminBrandCreate,
    AdminBrandResponse,
    AdminBrandUpdate,
)
from app.services.admin_brand_service import AdminBrandService

router = APIRouter(prefix="/admin/brands", tags=["admin brands"])
BrandId = Annotated[int, Path(gt=0, le=2_147_483_647)]
Admin = Annotated[User, Depends(get_admin_user)]
Service = Annotated[AdminBrandService, Depends(Provide[Container.admin_brand_service])]


@router.get("", response_model=list[AdminBrandResponse])
@inject
def list_brands(
    admin: Admin,
    service: Service,
    q: Annotated[str | None, Query(max_length=100)] = None,
) -> list[AdminBrandResponse]:
    return service.list_brands(q=q)


@router.post("", response_model=AdminBrandResponse)
@inject
def create_brand(
    payload: AdminBrandCreate,
    admin: Admin,
    service: Service,
) -> AdminBrandResponse:
    return service.create(payload, admin.id)


@router.patch("/{brand_id}", response_model=AdminBrandResponse)
@inject
def update_brand(
    brand_id: BrandId,
    payload: AdminBrandUpdate,
    admin: Admin,
    service: Service,
) -> AdminBrandResponse:
    return service.update(brand_id, payload, admin.id)


@router.delete("/{brand_id}")
@inject
def delete_brand(
    brand_id: BrandId,
    admin: Admin,
    service: Service,
) -> dict[str, int | bool]:
    return service.delete(brand_id, admin.id)
