from dependency_injector.wiring import Provide
from fastapi import APIRouter, Depends, Response

from app.core.container import Container
from app.core.dependencies import (
    get_current_super_user,
    get_current_user as get_authenticated_user,
)
from app.core.middleware import inject
from app.core.exceptions_handler import UnauthorizedError
from app.core.security import JWTBearer, decode_jwt
from app.schema.auth_schema import UserResponse, EmailCodeRequest, EmailCodeResponse, VerifyEmailRequest
from app.schema.profile_schema import PasswordChange, ProfileUpdateResponse, PendingEmailChangeResponse
from app.services.email_code_service import EmailCodeService
from app.services.auth_service import to_user_response
from app.schema.base_schema import Blank
from app.schema.user_schema import FindUser, FindUserResult, UpsertUser, User
from app.services.user_service import UserService
from app.services.profile_service import ProfileService
from app.schema.profile_schema import AddressCreate, AddressUpdate, AddressResponse, ProfileUpdate

router = APIRouter(prefix="/user", tags=["user"], dependencies=[Depends(JWTBearer())])


@router.get("/me", response_model=UserResponse)
@inject
def get_current_user(
    current_user: User = Depends(get_authenticated_user),
    service: UserService = Depends(Provide[Container.user_service]),
):
    return service.get_by_id(current_user.id)


@router.patch("/me", response_model=ProfileUpdateResponse, response_model_exclude_unset=True)
@inject
def update_my_profile(
    payload: ProfileUpdate,
    current_user: User = Depends(get_authenticated_user),
    service: ProfileService = Depends(Provide[Container.profile_service]),
):
    return service.update_profile(current_user.id, payload)


@router.post("/me/password", status_code=204)
@inject
def change_my_password(
    payload: PasswordChange,
    current_user: User = Depends(get_authenticated_user),
    token: str = Depends(JWTBearer()),
    service: ProfileService = Depends(Provide[Container.profile_service]),
) -> Response:
    session_id = decode_jwt(token).get("sid")
    if not session_id:
        raise UnauthorizedError()
    service.change_password(current_user, session_id, payload)
    return Response(status_code=204)


@router.get("/me/email-change", response_model=PendingEmailChangeResponse)
@inject
def pending_email_change(
    current_user: User = Depends(get_authenticated_user),
    service: EmailCodeService = Depends(Provide[Container.email_code_service]),
):
    return service.pending_email_change(current_user.id)


@router.post("/me/email-change", response_model=EmailCodeResponse)
@inject
def resend_email_change(
    payload: EmailCodeRequest,
    current_user: User = Depends(get_authenticated_user),
    service: EmailCodeService = Depends(Provide[Container.email_code_service]),
):
    _, delivery = service.request_email_change(current_user.id, str(payload.email))
    return delivery


@router.post("/me/email-change/verify", response_model=UserResponse)
@inject
def verify_email_change(
    payload: VerifyEmailRequest,
    current_user: User = Depends(get_authenticated_user),
    service: EmailCodeService = Depends(Provide[Container.email_code_service]),
):
    user = service.consume(str(payload.email), payload.code, "change_email", user_id=current_user.id)
    return to_user_response(user)


@router.get("/me/addresses", response_model=list[AddressResponse])
@inject
def list_my_addresses(
    current_user: User = Depends(get_authenticated_user),
    service: ProfileService = Depends(Provide[Container.profile_service]),
):
    return service.list_addresses(current_user.id)


@router.post("/me/addresses", response_model=AddressResponse, status_code=201)
@inject
def create_my_address(
    payload: AddressCreate,
    current_user: User = Depends(get_authenticated_user),
    service: ProfileService = Depends(Provide[Container.profile_service]),
):
    return service.create_address(current_user.id, payload)


@router.patch("/me/addresses/{address_id}", response_model=AddressResponse)
@inject
def update_my_address(
    address_id: int,
    payload: AddressUpdate,
    current_user: User = Depends(get_authenticated_user),
    service: ProfileService = Depends(Provide[Container.profile_service]),
):
    return service.update_address(current_user.id, address_id, payload)


@router.delete("/me/addresses/{address_id}", status_code=204)
@inject
def delete_my_address(
    address_id: int,
    current_user: User = Depends(get_authenticated_user),
    service: ProfileService = Depends(Provide[Container.profile_service]),
):
    service.delete_address(current_user.id, address_id)
    return Response(status_code=204)


@router.get("/{user_id}", response_model=User)
@inject
def get_user(
    user_id: int,
    service: UserService = Depends(Provide[Container.user_service]),
    current_user: User = Depends(get_current_super_user),
):
    return service.get_by_id(user_id)


@router.post("", response_model=User)
@inject
def create_user(
    user: UpsertUser,
    service: UserService = Depends(Provide[Container.user_service]),
    current_user: User = Depends(get_current_super_user),
):
    return service.add(user)


@router.patch("/{user_id}", response_model=User)
@inject
def update_user(
    user_id: int,
    user: UpsertUser,
    service: UserService = Depends(Provide[Container.user_service]),
    current_user: User = Depends(get_current_super_user),
):
    return service.patch(user_id, user)


@router.delete("/{user_id}", response_model=Blank)
@inject
def delete_user(
    user_id: int,
    service: UserService = Depends(Provide[Container.user_service]),
    current_user: User = Depends(get_current_super_user),
):
    return service.remove_by_id(user_id)
