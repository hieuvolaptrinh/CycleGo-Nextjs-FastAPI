"""VH04 admin variant and SKU inventory routes."""

from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, BackgroundTasks, Depends, Path

from app.core.container import Container
from app.core.dependencies import get_admin_user
from app.model.user import User
from app.schema.admin_inventory_schema import (
    AdminInventoryResponse,
    AdminInventoryUpdate,
    AdminVariantCreate,
    AdminVariantDeleteResponse,
    AdminVariantResponse,
    AdminVariantUpdate,
)
from app.services.admin_inventory_service import AdminInventoryService
from app.services.rag_service import RagService

router = APIRouter(prefix="/admin", tags=["admin inventory"])
ProductId = Annotated[int, Path(gt=0, le=2_147_483_647)]
VariantId = Annotated[int, Path(gt=0, le=2_147_483_647)]
Sku = Annotated[str, Path(min_length=1, max_length=64)]
Admin = Annotated[User, Depends(get_admin_user)]
RagDependency = Annotated[RagService, Depends(Provide[Container.rag_service])]
Service = Annotated[
    AdminInventoryService, Depends(Provide[Container.admin_inventory_service])
]


@router.get("/products/{product_id}/variants", response_model=list[AdminVariantResponse])
@inject
def list_variants(
    product_id: ProductId,
    admin: Admin,
    service: Service,
) -> list[AdminVariantResponse]:
    return service.list_variants(product_id)


@router.post("/products/{product_id}/variants", response_model=AdminVariantResponse)
@inject
def create_variant(
    tasks: BackgroundTasks,
    rag: RagDependency,
    product_id: ProductId,
    payload: AdminVariantCreate,
    admin: Admin,
    service: Service,
) -> AdminVariantResponse:
    result = service.create_variant(product_id, payload, admin.id)
    tasks.add_task(rag.sync_product, result.product_id, admin.id)
    return result


@router.patch(
    "/products/{product_id}/variants/{variant_id}",
    response_model=AdminVariantResponse,
)
@inject
def update_variant(
    tasks: BackgroundTasks,
    rag: RagDependency,
    product_id: ProductId,
    variant_id: VariantId,
    payload: AdminVariantUpdate,
    admin: Admin,
    service: Service,
) -> AdminVariantResponse:
    result = service.update_variant(product_id, variant_id, payload, admin.id)
    tasks.add_task(rag.sync_product, result.product_id, admin.id)
    return result


@router.delete(
    "/products/{product_id}/variants/{variant_id}",
    response_model=AdminVariantDeleteResponse,
)
@inject
def delete_variant(
    tasks: BackgroundTasks,
    rag: RagDependency,
    product_id: ProductId,
    variant_id: VariantId,
    admin: Admin,
    service: Service,
) -> AdminVariantDeleteResponse:
    result = service.delete_variant(product_id, variant_id, admin.id)
    tasks.add_task(rag.sync_product, result.product_id, admin.id)
    return result


@router.patch("/inventory/{sku}", response_model=AdminInventoryResponse)
@inject
def update_inventory(
    sku: Sku,
    payload: AdminInventoryUpdate,
    admin: Admin,
    service: Service,
) -> AdminInventoryResponse:
    return service.update_inventory(sku, payload, admin.id)
