from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Path, Query

from app.core.container import Container
from app.core.dependencies import get_admin_user
from app.schema.admin_customer_schema import AdminCustomerDetail, AdminCustomerFilters, AdminCustomerPage
from app.schema.admin_order_schema import MAX_INT32
from app.services.admin_customer_service import AdminCustomerService

router = APIRouter(prefix="/admin/customers", tags=["admin customers"], dependencies=[Depends(get_admin_user)])
Service = Annotated[AdminCustomerService, Depends(Provide[Container.admin_customer_service])]


@router.get("", response_model=AdminCustomerPage)
@inject
def list_customers(filters: Annotated[AdminCustomerFilters, Query()], service: Service) -> AdminCustomerPage:
    return service.list_customers(filters)


@router.get("/{customer_id}", response_model=AdminCustomerDetail)
@inject
def get_customer(customer_id: Annotated[int, Path(ge=1, le=MAX_INT32)], service: Service) -> AdminCustomerDetail:
    return service.get_customer(customer_id)
