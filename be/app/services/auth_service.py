from datetime import datetime, timedelta
from uuid import uuid4

from fastapi import UploadFile

from app.core.config import configs
from app.core.exceptions_handler import AppError, AuthError, DuplicatedError
from app.core.security import create_access_token, get_password_hash, verify_password
from app.core.session_policy import digest, new_refresh_token, next_refresh_token, refresh_session_id
from app.model.user import User
from app.repository.user_repository import UserRepository
from app.schema.auth_schema import SignIn, SignUp, UpdateUser
from app.services.storage_service import StorageService


def to_user_response(user: User) -> dict:
    return {
        "role": user.role,
        "auth_provider": user.auth_provider,
        "full_name": user.full_name,
        "id": user.id,
        "created_at": user.created_at,
        "updated_at": user.updated_at,
        "address": user.address,
        "secondary_address": user.secondary_address,
        "third_address": user.third_address,
        "email": user.email,
        "business_name": user.business_name,
        "company_size": user.company_size,
        "logo_img_url": user.logo_img_url,
        "website_url": user.website_url,
        "business_owner_name": user.business_owner_name,
        "mobile_number": user.mobile_number,
        "phone_number": user.phone_number,
        "region": user.region,
        "tax_number": user.tax_number,
    }


class AuthService:
    def __init__(
        self,
        user_repository: UserRepository,
        storage_service: StorageService,
        email_code_service,
    ):
        self.user_repository = user_repository
        self.storage_service = storage_service
        self.email_code_service = email_code_service

    def sign_in(self, sign_in_info: SignIn) -> dict:
        user = self.user_repository.find_by_email(sign_in_info.email)
        if user is None or user.password is None or not verify_password(
            sign_in_info.password, user.password
        ):
            raise AuthError(detail="Incorrect email or password")

        return self._create_auth_response(user, sign_in_info.remember_me)

    def _create_auth_response(self, user: User, remember_me: bool = False) -> dict:
        if user.auth_provider == "local" and user.email_verified_at is None:
            raise AuthError(detail="Email is not verified")
        if not configs.SECRET_KEY:
            raise AppError(503, "AUTH_NOT_CONFIGURED", "Authentication is not configured")
        session_id = uuid4().hex
        refresh_token = new_refresh_token(session_id)
        user, record = self.user_repository.create_session(
            session_id, user.id, digest(refresh_token), remember_me, user.password
        )
        return self._auth_response(user, record, refresh_token)

    def refresh(self, token: str, attempt: str) -> dict:
        session_id = refresh_session_id(token)
        if session_id is not None and configs.SECRET_KEY:
            next_token = next_refresh_token(session_id, token, attempt)
            result = self.user_repository.rotate_refresh(session_id, digest(token), digest(next_token), digest(attempt))
            if result is not None:
                user, record = result
                return self._auth_response(user, record, next_token)
        raise AppError(401, "SESSION_INVALID", "Session expired or revoked")

    def revoke_refresh(self, token: str) -> None:
        session_id = refresh_session_id(token)
        if session_id is not None:
            self.user_repository.revoke_refresh_session(session_id, digest(token))

    @staticmethod
    def _auth_response(user, record, refresh_token: str) -> dict:
        remaining = min(record.expires_at, record.idle_expires_at) - datetime.utcnow()
        if remaining <= timedelta(0):
            raise AppError(401, "SESSION_INVALID", "Session expired or revoked")
        token_lifespan = min(remaining, timedelta(minutes=configs.ACCESS_TOKEN_EXPIRE_MINUTES))
        access_token, expiration = create_access_token(
            {"id": user.id, "email": user.email, "sid": record.id, "purpose": "access"},
            token_lifespan,
        )
        return {
            "access_token": access_token,
            "expiration": expiration,
            "user_info": to_user_response(user),
            "session_id": record.id,
            "refresh_token": refresh_token,
            "cookie_max_age": max(0, int((record.expires_at - datetime.utcnow()).total_seconds())) if record.remembered else None,
        }

    def sign_up(self, user_info: SignUp, logo_file: UploadFile | None = None) -> dict:
        if not configs.SECRET_KEY:
            raise AppError(503, "AUTH_NOT_CONFIGURED", "Authentication is not configured")
        self.email_code_service.mail_service.ensure_configured()
        if self.user_repository.find_by_email(user_info.email):
            raise DuplicatedError("Email is already registered")
        user_data = user_info.model_dump(exclude={"password"})
        user_data["email"] = str(user_info.email).strip().lower()
        if logo_file:
            user_data["logo_img_url"] = self.storage_service.upload_image(
                logo_file, "users/logos"
            )
        user = User(
            **user_data,
            password=get_password_hash(user_info.password),
        )
        try:
            created_user = self.user_repository.create(user)
        except DuplicatedError:
            raise DuplicatedError("Email is already registered") from None
        return self.email_code_service.send(created_user.email, "verify_email")

    def update_profile(
        self, user_id: int, user_info: UpdateUser, logo_file: UploadFile | None = None
    ) -> dict:
        # chuyển thành dict nhưng chỉ lấy những field có giá trị khác None (nhớ là =true)
        update_data = user_info.model_dump(exclude_unset=True)
        if "email" in update_data:
            user = self.user_repository.read_by_id(user_id)
            if str(update_data["email"]).strip().lower() != (user.email or "").strip().lower():
                raise AuthError(detail="Email change requires verification")
            update_data.pop("email")
        if logo_file is not None:
            logo_url = self.storage_service.upload_image(logo_file, f"users/{user_id}")
            update_data["logo_img_url"] = logo_url

        if not update_data:
            return to_user_response(self.user_repository.read_by_id(user_id))

        updated_user = self.user_repository.update_profile(user_id, data=update_data)

        return to_user_response(updated_user)

    def sign_out(self, session_id: str, user_id: int) -> None:
        self.user_repository.revoke_session(session_id, user_id)
