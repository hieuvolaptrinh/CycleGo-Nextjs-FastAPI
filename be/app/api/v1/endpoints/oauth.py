from typing import Literal
from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field
from app.core.config import configs
from app.api.session_cookie import issue_session
from app.core.container import Container
from app.schema.auth_schema import SignInResponse
from app.services.oauth_service import OAuthService

router = APIRouter(prefix="/auth/oauth", tags=["auth"])
Provider = Literal["google", "facebook"]


class ExchangeCode(BaseModel):
    code: str = Field(min_length=1, max_length=128)
    remember_me: bool = False


def no_store(response):
    response.headers["Cache-Control"] = "no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


@router.get("/{provider}/login")
@inject
def login(provider: Provider, service: OAuthService = Depends(Provide[Container.oauth_service])):
    url, state = service.start(provider)
    response = no_store(RedirectResponse(url, status_code=302))
    response.set_cookie(f"oauth_{provider}_state", state, max_age=300,
        httponly=True, secure=getattr(configs, provider.upper() + "_REDIRECT_URI").startswith("https://"),
        samesite="lax", path=f"/api/v1/auth/oauth/{provider}")
    return response


@router.get("/{provider}/callback")
@inject
def callback(provider: Provider, request: Request, state: str = "", code: str = "", error: str = "",
             service: OAuthService = Depends(Provide[Container.oauth_service])):
    url = service.finish(provider, state, request.cookies.get(f"oauth_{provider}_state"), code, error)
    response = no_store(RedirectResponse(url, status_code=302))
    response.delete_cookie(f"oauth_{provider}_state", path=f"/api/v1/auth/oauth/{provider}")
    return response


@router.post("/{provider}/exchange", response_model=SignInResponse)
@inject
def exchange(provider: Provider, body: ExchangeCode, request: Request, response: Response,
             service: OAuthService = Depends(Provide[Container.oauth_service])):
    no_store(response)
    return issue_session(response, request, service.exchange(provider, body.code, body.remember_me))
