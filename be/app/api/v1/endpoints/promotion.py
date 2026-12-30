from datetime import datetime, timezone
from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Path, Query

from app.core.container import Container
from app.core.dependencies import get_admin_user
from app.model.user import User
from app.schema.promotion_schema import (
    PromotionAdminInfo,
    PromotionKind,
    PromotionAdminPage,
    PromotionCreate,
    PromotionPatch,
    PromotionPreview,
    PromotionPreviewResponse,
    PublicPromotion,
)
from app.services.promotion_service import PromotionService

router = APIRouter(tags=["promotion"])

PromotionId = Annotated[int, Path(gt=0, le=2_147_483_647)]


def _now() -> datetime:
    return datetime.now(timezone.utc)


@router.get("/promotions", response_model=list[PublicPromotion])
@inject
def list_active_sales(
    service: Annotated[PromotionService, Depends(Provide[Container.promotion_service])],
) -> list[PublicPromotion]:
    return service.list_public_sales(_now())


@router.get("/admin/promotions", response_model=PromotionAdminPage)
@inject
def list_promotions_admin(
    service: Annotated[PromotionService, Depends(Provide[Container.promotion_service])],
    _: Annotated[User, Depends(get_admin_user)],
    page: Annotated[int, Query(ge=1, le=2_147_483_647)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    kind: Annotated[PromotionKind | None, Query()] = None,
) -> PromotionAdminPage:
    return service.list_admin(page, page_size, _now(), kind)


@router.post("/admin/promotions", response_model=PromotionAdminInfo, status_code=201)
@inject
def create_promotion(
    payload: PromotionCreate,
    service: Annotated[PromotionService, Depends(Provide[Container.promotion_service])],
    _: Annotated[User, Depends(get_admin_user)],
) -> PromotionAdminInfo:
    return service.create(payload, _now())


@router.patch("/admin/promotions/{promotion_id}", response_model=PromotionAdminInfo)
@inject
def update_promotion(
    promotion_id: PromotionId,
    payload: PromotionPatch,
    service: Annotated[PromotionService, Depends(Provide[Container.promotion_service])],
    _: Annotated[User, Depends(get_admin_user)],
) -> PromotionAdminInfo:
    return service.update(promotion_id, payload, _now())


@router.delete("/admin/promotions/{promotion_id}", response_model=None)
@inject
def delete_promotion(
    promotion_id: PromotionId,
    service: Annotated[PromotionService, Depends(Provide[Container.promotion_service])],
    _: Annotated[User, Depends(get_admin_user)],
) -> None:
    service.delete(promotion_id)


@router.post("/admin/promotions/preview", response_model=PromotionPreviewResponse)
@inject
def preview_promotion(
    payload: PromotionPreview,
    service: Annotated[PromotionService, Depends(Provide[Container.promotion_service])],
    _: Annotated[User, Depends(get_admin_user)],
):
    return service.preview(payload)


@router.get("/admin/promotions/{promotion_id}", response_model=PromotionAdminInfo)
@inject
def get_promotion_admin(
    promotion_id: PromotionId,
    service: Annotated[PromotionService, Depends(Provide[Container.promotion_service])],
    _: Annotated[User, Depends(get_admin_user)],
):
    return service.get_admin(promotion_id, _now())
