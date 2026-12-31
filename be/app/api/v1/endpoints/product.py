from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Path, Query

from app.core.container import Container
from app.schema.brand_schema import BrandInfo
from app.schema.product_schema import CatalogFilters, ProductDetail, ProductPage
from app.services.catalog_service import CatalogService

router = APIRouter(tags=["catalog"])


@router.get("/brands", response_model=list[BrandInfo])
@inject
def list_brands(
    service: Annotated[CatalogService, Depends(Provide[Container.catalog_service])],
) -> list[BrandInfo]:
    return service.list_brands()


@router.get("/products", response_model=ProductPage)
@inject
def list_products(
    filters: Annotated[CatalogFilters, Query()],
    service: Annotated[CatalogService, Depends(Provide[Container.catalog_service])],
) -> ProductPage:
    return service.list_products(filters)


@router.get("/products/{slug}", response_model=ProductDetail)
@inject
def get_product(
    slug: Annotated[str, Path(min_length=1, max_length=160)],
    service: Annotated[CatalogService, Depends(Provide[Container.catalog_service])],
    variant_id: Annotated[int | None, Query(gt=0, le=2_147_483_647)] = None,
) -> ProductDetail:
    return service.get_product(slug, variant_id)
