from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Query

from app.core.container import Container
from app.repository.catalog_repository import CatalogRepository
from app.schema.catalog_schema import CatalogFilters, CategoryInfo, ProductPage

router = APIRouter(tags=["catalog"])


@router.get("/categories", response_model=list[CategoryInfo])
@inject
def list_categories(
    repository: Annotated[CatalogRepository, Depends(Provide[Container.catalog_repository])],
) -> list[CategoryInfo]:
    return repository.list_categories()


@router.get("/products", response_model=ProductPage)
@inject
def list_products(
    filters: Annotated[CatalogFilters, Query()],
    repository: Annotated[CatalogRepository, Depends(Provide[Container.catalog_repository])],
) -> ProductPage:
    return repository.list_products(filters)
