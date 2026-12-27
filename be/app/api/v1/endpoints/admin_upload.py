"""BS-17 admin product image upload routes."""

from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, File, UploadFile

from app.core.container import Container
from app.core.dependencies import get_admin_user
from app.model.user import User
from app.schema.admin_upload_schema import AdminImageUploadResponse
from app.services.storage_service import StorageService

router = APIRouter(prefix="/admin/uploads", tags=["admin uploads"])
Admin = Annotated[User, Depends(get_admin_user)]
Storage = Annotated[StorageService, Depends(Provide[Container.storage_service])]


@router.post("/images", response_model=AdminImageUploadResponse, status_code=201)
@inject
def upload_product_image(
    admin: Admin,
    storage_service: Storage,
    file: Annotated[UploadFile, File(...)],
) -> AdminImageUploadResponse:
    uploaded = storage_service.upload_image_with_meta(file, "products")
    return AdminImageUploadResponse(
        url=uploaded.url,
        content_type=uploaded.content_type,
        size_bytes=uploaded.size_bytes,
        filename=uploaded.filename,
    )
