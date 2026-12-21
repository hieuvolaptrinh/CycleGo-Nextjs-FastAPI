from dependency_injector.wiring import Provide
from fastapi import APIRouter, Depends

from app.core.container import Container
from app.core.middleware import inject
from app.schema.auth_schema import (
    EmailCodeRequest, EmailCodeResponse, VerifyEmailRequest,
    ResetPasswordRequest, PasswordResetResponse, SignInResponse,
)
from app.services.auth_service import AuthService
from app.services.email_code_service import EmailCodeService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/resend-verification", response_model=EmailCodeResponse)
@inject
def resend_verification(body: EmailCodeRequest,
                        service: EmailCodeService = Depends(Provide[Container.email_code_service])):
    return service.send(str(body.email), "verify_email")


@router.post("/verify-email", response_model=SignInResponse)
@inject
def verify_email(body: VerifyEmailRequest,
                 service: EmailCodeService = Depends(Provide[Container.email_code_service]),
                 auth: AuthService = Depends(Provide[Container.auth_service])):
    user = service.consume(str(body.email), body.code, "verify_email")
    return auth._create_auth_response(user)


@router.post("/forgot-password", response_model=EmailCodeResponse)
@inject
def forgot_password(body: EmailCodeRequest,
                    service: EmailCodeService = Depends(Provide[Container.email_code_service])):
    return service.send(str(body.email), "reset_password")


@router.post("/reset-password", response_model=PasswordResetResponse)
@inject
def reset_password(body: ResetPasswordRequest,
                   service: EmailCodeService = Depends(Provide[Container.email_code_service])):
    service.consume(str(body.email), body.code, "reset_password", body.new_password)
    return {"password_reset": True}
