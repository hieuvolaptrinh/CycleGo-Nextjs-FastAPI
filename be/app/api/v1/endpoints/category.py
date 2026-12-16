from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends

from app.core.container import Container
from app.schema.category_schema import CategoryInfo
from app.services.catalog_service import CatalogService

router = APIRouter(tags=["catalog"])


@router.get("/categories", response_model=list[CategoryInfo])
@inject
def list_categories(
    service: Annotated[CatalogService, Depends(Provide[Container.catalog_service])],
) -> list[CategoryInfo]:
    return service.list_categories()
