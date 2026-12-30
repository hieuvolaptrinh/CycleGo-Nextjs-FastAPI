from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Query

from app.core.container import Container
from app.core.dependencies import get_admin_user
from app.model.user import User
from app.schema.admin_commerce_schema import (
    BulkStock, GroupAssignment, GroupInfo, GroupInput, MovementInfo, NoteInfo,
    NoteInput, TierInfo, TierInput, TierUpdate,
)
from app.schema.admin_inventory_schema import AdminInventoryResponse
from app.services.admin_commerce_service import AdminCommerceService

router = APIRouter(prefix="/admin", tags=["Quản trị cửa hàng"], dependencies=[Depends(get_admin_user)])
Service = Annotated[AdminCommerceService, Depends(Provide[Container.admin_commerce_service])]
Admin = Annotated[User, Depends(get_admin_user)]


@router.get("/orders/{order_code}/notes", response_model=list[NoteInfo])
@inject
def list_order_code_notes(order_code: str, service: Service):
    return service.notes(order_code=order_code)


@router.post("/orders/{order_code}/notes", response_model=NoteInfo, status_code=201)
@inject
def add_order_code_note(order_code: str, payload: NoteInput, admin: Admin, service: Service):
    return service.notes(order_code=order_code, payload=payload, admin_id=admin.id)


@router.get("/customers/{customer_id}/notes", response_model=list[NoteInfo])
@inject
def list_customer_id_notes(customer_id: int, service: Service):
    return service.notes(customer_id=customer_id)


@router.post("/customers/{customer_id}/notes", response_model=NoteInfo, status_code=201)
@inject
def add_customer_id_note(customer_id: int, payload: NoteInput, admin: Admin, service: Service):
    return service.notes(customer_id=customer_id, payload=payload, admin_id=admin.id)


@router.get("/customer-groups", response_model=list[GroupInfo])
@inject
def list_groups(service: Service):
    return service.groups()


@router.post("/customer-groups", response_model=GroupInfo, status_code=201)
@inject
def create_group(payload: GroupInput, service: Service):
    return service.group(payload)


@router.patch("/customer-groups/{record_id}", response_model=GroupInfo)
@inject
def update_group(record_id: int, payload: GroupInput, service: Service):
    return service.group(payload, record_id)


@router.delete("/customer-groups/{record_id}")
@inject
def delete_group(record_id: int, service: Service):
    return service.group(None, record_id)


@router.get("/vip-tiers", response_model=list[TierInfo])
@inject
def list_tiers(service: Service):
    return service.tiers()


@router.post("/vip-tiers", response_model=TierInfo, status_code=201)
@inject
def create_tier(payload: TierInput, service: Service):
    return service.tier(payload)


@router.patch("/vip-tiers/{record_id}", response_model=TierInfo)
@inject
def update_tier(record_id: int, payload: TierUpdate, service: Service):
    return service.tier(payload, record_id)


@router.delete("/vip-tiers/{record_id}")
@inject
def delete_tier(record_id: int, service: Service):
    return service.tier(None, record_id)


@router.patch("/customers/{customer_id}/group")
@inject
def assign_group(customer_id: int, payload: GroupAssignment, service: Service):
    return service.assign_group(customer_id, payload.group_id)


@router.get("/inventory/movements", response_model=list[MovementInfo])
@inject
def movements(service: Service, sku: str | None = None, limit: Annotated[int, Query(ge=1, le=200)] = 50,
              before: Annotated[int | None, Query(gt=0)] = None):
    return service.movements(sku, limit, before)


@router.post("/inventory/bulk", response_model=list[AdminInventoryResponse])
@inject
def bulk_stock(payload: BulkStock, service: Service):
    return service.bulk_stock(payload)
