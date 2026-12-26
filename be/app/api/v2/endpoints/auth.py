from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Request, Response

from app.api.session_cookie import issue_session
from app.core.container import Container
from app.core.dependencies import get_current_active_user
from app.model.user import User
from app.schema.auth_schema import SignIn, SignInResponse, EmailCodeResponse, SignUp
from app.schema.auth_schema import UserResponse
from app.services.auth_service import AuthService, to_user_response

router = APIRouter(
    prefix="/auth",
    tags=["auth"],
)


@router.post("/sign-in", response_model=SignInResponse)
@inject
def sign_in(user_info: SignIn, request: Request, response: Response,
            service: AuthService = Depends(Provide[Container.auth_service])):
    return issue_session(response, request, service.sign_in(user_info))


@router.post("/sign-up", response_model=EmailCodeResponse)
@inject
def sign_up(user_info: SignUp, service: AuthService = Depends(Provide[Container.auth_service])):
    return service.sign_up(user_info)


@router.get("/me", response_model=UserResponse)
@inject
def get_me(current_user: User = Depends(get_current_active_user)):
    return to_user_response(current_user)
