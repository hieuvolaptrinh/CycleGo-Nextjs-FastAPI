from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Path, Query

from app.core.container import Container
from app.repository.catalog_repository import CatalogRepository
from app.schema.catalog_schema import (
    CatalogFilters,
    CategoryInfo,
    ProductDetail,
    ProductPage,
)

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


@router.get("/products/{slug}", response_model=ProductDetail)
@inject
def get_product(
    slug: Annotated[str, Path(min_length=1, max_length=160)],
    repository: Annotated[CatalogRepository, Depends(Provide[Container.catalog_repository])],
    variant_id: Annotated[int | None, Query(gt=0, le=2_147_483_647)] = None,
) -> ProductDetail:
    return repository.get_product(slug, variant_id)
