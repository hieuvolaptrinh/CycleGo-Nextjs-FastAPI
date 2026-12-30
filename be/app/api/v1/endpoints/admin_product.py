"""VH03 admin product routes."""

from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Path, Query

from app.core.container import Container
from app.core.dependencies import get_admin_user
from app.model.user import User
from app.schema.admin_product_schema import (
    AdminProductCreate,
    AdminProductDeleteResponse,
    AdminProductFilters,
    ProductEditorCreate,
    ProductEditorUpdate,
    ProductEditorResponse,
    AdminProductPage,
    AdminProductResponse,
    AdminProductUpdate,
)
from app.services.admin_product_service import AdminProductService

router = APIRouter(prefix="/admin", tags=["admin products"])
ProductId = Annotated[int, Path(gt=0, le=2_147_483_647)]
Admin = Annotated[User, Depends(get_admin_user)]
Service = Annotated[AdminProductService, Depends(Provide[Container.admin_product_service])]


@router.get("/products", response_model=AdminProductPage)
@inject
def list_products(
    admin: Admin,
    service: Service,
    filters: Annotated[AdminProductFilters, Query()],
) -> AdminProductPage:
    return service.list_products(filters)


@router.get("/products/{product_id}", response_model=AdminProductResponse)
@inject
def get_product(
    product_id: ProductId,
    admin: Admin,
    service: Service,
) -> AdminProductResponse:
    return service.get_product(product_id)


@router.post("/products", response_model=AdminProductResponse)
@inject
def create_product(
    payload: AdminProductCreate,
    admin: Admin,
    service: Service,
) -> AdminProductResponse:
    return service.create(payload, admin.id)


@router.patch("/products/{product_id}", response_model=AdminProductResponse)
@inject
def update_product(
    product_id: ProductId,
    payload: AdminProductUpdate,
    admin: Admin,
    service: Service,
) -> AdminProductResponse:
    return service.update(product_id, payload, admin.id)


@router.delete("/products/{product_id}", response_model=AdminProductDeleteResponse)
@inject
def delete_product(
    product_id: ProductId,
    admin: Admin,
    service: Service,
) -> AdminProductDeleteResponse:
    return service.delete(product_id, admin.id)


@router.get("/products/{product_id}/editor", response_model=ProductEditorResponse)
@inject
def get_editor(product_id: ProductId, admin: Admin, service: Service):
    return service.editor(product_id)


@router.post("/products/with-variants", response_model=ProductEditorResponse, status_code=201)
@inject
def create_editor(payload: ProductEditorCreate, admin: Admin, service: Service):
    return service.save_editor(None, payload, admin.id)


@router.patch("/products/{product_id}/with-variants", response_model=ProductEditorResponse)
@inject
def update_editor(product_id: ProductId, payload: ProductEditorUpdate, admin: Admin, service: Service):
    return service.save_editor(product_id, payload, admin.id)
