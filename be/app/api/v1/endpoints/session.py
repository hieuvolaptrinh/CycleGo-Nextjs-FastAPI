from typing import Annotated, Literal

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Header, Request, Response

from app.api.session_cookie import clear_session_cookie, issue_session
from app.core.container import Container
from app.core.dependencies import get_current_user
from app.core.security import JWTBearer, decode_jwt
from app.core.session_policy import REFRESH_COOKIE
from app.model.user import User
from app.schema.auth_schema import SignInResponse
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/refresh", response_model=SignInResponse)
@inject
def refresh(
    request: Request,
    response: Response,
    attempt: Annotated[str, Header(alias="X-Refresh-Attempt", pattern=r"^[a-f0-9-]{36}$")],
    service: AuthService = Depends(Provide[Container.auth_service]),
):
    result = service.refresh(request.cookies.get(REFRESH_COOKIE, ""), attempt)
    return issue_session(response, request, result)


@router.post("/end-session")
@inject
def end_session(
    request: Request,
    response: Response,
    session_action: Annotated[Literal["logout"], Header(alias="X-Session-Action")],
    service: AuthService = Depends(Provide[Container.auth_service]),
):
    service.revoke_refresh(request.cookies.get(REFRESH_COOKIE, ""))
    clear_session_cookie(response, request)
    return {"signed_out": True}


@router.post("/activity", status_code=204)
@inject
def activity(
    user: User = Depends(get_current_user),
    token: str = Depends(JWTBearer()),
    service: AuthService = Depends(Provide[Container.auth_service]),
):
    service.user_repository.record_activity(decode_jwt(token)["sid"], user.id)
