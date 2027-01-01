"""Authenticated cart endpoints for MC02."""

from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Path, Response, status

from app.core.container import Container
from app.core.dependencies import get_current_user
from app.core.exceptions_handler import ConflictError, NotFoundError
from app.model.user import User
from app.schema.cart_schema import (
    MAX_IDENTIFIER,
    CartInfo,
    CartItemCreate,
    CartItemUpdate,
    CartQuoteResponse,
)
from app.services.cart_quote_service import (
    CartQuoteEmpty,
    CartQuoteService,
    CartQuoteVariantUnavailable,
)
from app.services.cart_service import (
    CartItemNotFound,
    CartService,
    VariantNotFound,
    VariantOutOfStock,
)


router = APIRouter(prefix="/cart", tags=["cart"])
STOCK_CONFLICT = {409: {"description": "Requested quantity exceeds available stock"}}
CartItemId = Annotated[int, Path(gt=0, le=MAX_IDENTIFIER)]


def _raise_cart_error(error: Exception) -> None:
    if isinstance(error, (CartItemNotFound, VariantNotFound)):
        raise NotFoundError(str(error))
    if isinstance(error, VariantOutOfStock):
        raise ConflictError(str(error))
    raise error


@router.get("", response_model=CartInfo)
@inject
def get_cart(
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CartService, Depends(Provide[Container.cart_service])],
) -> CartInfo:
    return service.get_cart(current_user.id)


@router.post("/quote", response_model=CartQuoteResponse)
@inject
def quote_cart(
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CartQuoteService, Depends(Provide[Container.cart_quote_service])],
) -> CartQuoteResponse:
    try:
        return service.quote(current_user.id)
    except CartQuoteEmpty as error:
        raise ConflictError(str(error))
    except CartQuoteVariantUnavailable as error:
        conflict = ConflictError("checkout_variant_unavailable")
        conflict.errors = [
            {"variant_id": variant_id, "message": "variant_unavailable"}
            for variant_id in error.variant_ids
        ]
        raise conflict


@router.post("/items", response_model=CartInfo, status_code=status.HTTP_201_CREATED, responses=STOCK_CONFLICT)
@inject
def add_item(
    payload: CartItemCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CartService, Depends(Provide[Container.cart_service])],
) -> CartInfo:
    try:
        return service.add_item(current_user.id, payload.variant_id, payload.quantity)
    except (VariantNotFound, VariantOutOfStock) as error:
        _raise_cart_error(error)


@router.patch("/items/{item_id}", response_model=CartInfo, responses=STOCK_CONFLICT)
@inject
def update_item(
    item_id: CartItemId,
    payload: CartItemUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CartService, Depends(Provide[Container.cart_service])],
) -> CartInfo:
    try:
        return service.update_item(current_user.id, item_id, payload.quantity)
    except (CartItemNotFound, VariantNotFound, VariantOutOfStock) as error:
        _raise_cart_error(error)


@router.delete("/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
@inject
def delete_item(
    item_id: CartItemId,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CartService, Depends(Provide[Container.cart_service])],
) -> Response:
    try:
        service.remove_item(current_user.id, item_id)
    except CartItemNotFound as error:
        _raise_cart_error(error)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
