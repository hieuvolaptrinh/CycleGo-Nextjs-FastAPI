"""Authenticated VIP tier endpoint for the signed-in customer (DH04)."""

from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends

from app.core.container import Container
from app.core.dependencies import get_current_user
from app.model.user import User
from app.schema.vip_schema import VipTierResponse
from app.services.vip_service import VipService


router = APIRouter(prefix="/me", tags=["vip"])


@router.get("/vip-tier", response_model=VipTierResponse)
@inject
def get_my_vip_tier(
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[VipService, Depends(Provide[Container.vip_service])],
) -> VipTierResponse:
    # The user id comes only from the access token: no id parameter is accepted (AC-3).
    return service.get_my_tier(current_user.id)
