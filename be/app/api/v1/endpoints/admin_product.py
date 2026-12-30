"""VH03 admin product routes."""

import json
from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Path, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError

from app.api.v1.endpoints.catalog_media import catalog_client
from app.core.config import configs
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
from app.services.product_media import stage_photos
from app.services.rag_service import RagService

router = APIRouter(prefix="/admin", tags=["admin products"])
ProductId = Annotated[int, Path(gt=0, le=2_147_483_647)]
Admin = Annotated[User, Depends(get_admin_user)]
RagDependency = Annotated[RagService, Depends(Provide[Container.rag_service])]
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
    tasks: BackgroundTasks,
    rag: RagDependency,
    payload: AdminProductCreate,
    admin: Admin,
    service: Service,
) -> AdminProductResponse:
    result = service.create(payload, admin.id)
    tasks.add_task(rag.sync_product, result.id, admin.id)
    return result


Photos = Annotated[list[UploadFile] | None, File()]


@router.post("/products/photos", response_model=list[str])
def upload_editor_photos(request: Request, admin: Admin, files: Annotated[list[UploadFile], File()]):
    """Upload shared or variant photos to the private catalog in selection order."""
    base = configs.CATALOG_PUBLIC_URL or f"{str(request.base_url).rstrip('/')}{configs.API_V1_STR}/media"
    with stage_photos(catalog_client(), files, base) as urls:
        return urls


@router.post("/products/with-images", response_model=AdminProductResponse)
@inject
def create_with_images(
    tasks: BackgroundTasks,
    rag: RagDependency,
    request: Request,
    admin: Admin,
    service: Service,
    payload: Annotated[str, Form()],
    files: Photos = None,
) -> AdminProductResponse:
    result = _save_images(request, admin, service, payload, files or [])
    tasks.add_task(rag.sync_product, result.id, admin.id)
    return result


@router.patch("/products/{product_id}/with-images", response_model=AdminProductResponse)
@inject
def update_with_images(
    tasks: BackgroundTasks,
    rag: RagDependency,
    product_id: ProductId,
    request: Request,
    admin: Admin,
    service: Service,
    payload: Annotated[str, Form()],
    files: Photos = None,
) -> AdminProductResponse:
    result = _save_images(request, admin, service, payload, files or [], product_id)
    tasks.add_task(rag.sync_product, result.id, admin.id)
    return result


def _save_images(
    request: Request, admin: User, service: AdminProductService, payload: str,
    files: list[UploadFile], product_id: int | None = None,
) -> AdminProductResponse:
    """An image_order entry is an existing image index or null for the next file."""
    try:
        fields = json.loads(payload)
    except ValueError as exc:
        raise HTTPException(422, "Dữ liệu sản phẩm không hợp lệ.") from exc
    if not isinstance(fields, dict) or "image_urls" in fields:
        raise HTTPException(422, "Vui lòng gửi tệp ảnh sản phẩm.")
    order = fields.pop("image_order", None)
    if not isinstance(order, list) or len(order) > 20 or order.count(None) != len(files):
        raise HTTPException(422, "Danh sách ảnh không hợp lệ hoặc vượt quá 20 ảnh.")
    previous = service.get_product(product_id).image_urls if product_id else []
    retained = [i for i in order if i is not None]
    if (any(type(i) is not int or not 0 <= i < len(previous) for i in retained)
            or len(set(retained)) != len(retained)):
        raise HTTPException(422, "Danh sách ảnh đã thay đổi. Vui lòng tải lại sản phẩm.")
    model = AdminProductUpdate if product_id else AdminProductCreate
    try:
        data = model.model_validate({**fields, "image_urls": []})
    except ValidationError as exc:
        raise RequestValidationError(exc.errors()) from exc
    base = configs.CATALOG_PUBLIC_URL or f"{str(request.base_url).rstrip('/')}{configs.API_V1_STR}/media"
    with stage_photos(catalog_client(), files, base) as uploaded:
        new = iter(uploaded)
        data.image_urls = [next(new) if index is None else previous[index] for index in order]
        if product_id:
            return service.update(product_id, data, admin.id)
        return service.create(data, admin.id)


@router.patch("/products/{product_id}", response_model=AdminProductResponse)
@inject
def update_product(
    tasks: BackgroundTasks,
    rag: RagDependency,
    product_id: ProductId,
    payload: AdminProductUpdate,
    admin: Admin,
    service: Service,
) -> AdminProductResponse:
    result = service.update(product_id, payload, admin.id)
    tasks.add_task(rag.sync_product, result.id, admin.id)
    return result


@router.delete("/products/{product_id}", response_model=AdminProductDeleteResponse)
@inject
def delete_product(
    tasks: BackgroundTasks,
    rag: RagDependency,
    product_id: ProductId,
    admin: Admin,
    service: Service,
) -> AdminProductDeleteResponse:
    result = service.delete(product_id, admin.id)
    tasks.add_task(rag.sync_product, result.id, admin.id)
    return result


@router.get("/products/{product_id}/editor", response_model=ProductEditorResponse)
@inject
def get_editor(product_id: ProductId, admin: Admin, service: Service):
    return service.editor(product_id)


@router.post("/products/with-variants", response_model=ProductEditorResponse, status_code=201)
@inject
def create_editor(tasks: BackgroundTasks, rag: RagDependency, payload: ProductEditorCreate, admin: Admin, service: Service):
    result = service.save_editor(None, payload, admin.id)
    tasks.add_task(rag.sync_product, result.id, admin.id)
    return result


@router.patch("/products/{product_id}/with-variants", response_model=ProductEditorResponse)
@inject
def update_editor(
    product_id: ProductId, payload: ProductEditorUpdate, admin: Admin, service: Service,
    tasks: BackgroundTasks, rag: RagDependency,
):
    result = service.save_editor(product_id, payload, admin.id)
    tasks.add_task(rag.sync_product, result.id, admin.id)
    return result
