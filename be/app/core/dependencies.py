from dependency_injector.wiring import Provide, inject
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from pydantic import ValidationError

from app.core.config import configs
from app.core.container import Container
from app.core.exceptions_handler import AuthError, NotFoundError, UnauthorizedError
from app.core.security import ALGORITHM, JWTBearer, decode_jwt
from app.model.user import User
from app.schema.auth_schema import Payload
from app.services.user_service import UserService


@inject
def get_current_user(
    token: str = Depends(JWTBearer()),
    service: UserService = Depends(Provide[Container.user_service]),
) -> User:
    try:
        payload = jwt.decode(token, configs.SECRET_KEY, algorithms=ALGORITHM)
        token_data = Payload(**payload)
    except (JWTError, ValidationError):
        raise AuthError(detail="Could not validate credentials")
    current_user: User = service.get_by_id(token_data.id)
    if not current_user:
        raise AuthError(detail="User not found")
    return current_user


def get_current_active_user(current_user: User = Depends(get_current_user)) -> User:
    return current_user


def get_current_user_with_no_exception(
    token: str = Depends(JWTBearer()),
    service: UserService = Depends(Provide[Container.user_service]),
) -> User:
    try:
        payload = jwt.decode(token, configs.SECRET_KEY, algorithms=ALGORITHM)
        token_data = Payload(**payload)
    except (JWTError, ValidationError):
        return None
    current_user: User = service.get_by_id(token_data.id)
    if not current_user:
        return None
    return current_user


def get_current_super_user(current_user: User = Depends(get_current_user)) -> User:
    raise AuthError("Super user role is not configured")


_optional_bearer = HTTPBearer(auto_error=False)


@inject
def get_admin_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_optional_bearer),
    service: UserService = Depends(Provide[Container.user_service]),
) -> User:
    if credentials is None or credentials.scheme != "Bearer":
        raise UnauthorizedError(detail="Authentication required")
    payload = decode_jwt(credentials.credentials)
    if not payload or "id" not in payload:
        raise UnauthorizedError(detail="Invalid or expired token")
    try:
        user: User = service.get_by_id(payload["id"])
    except NotFoundError:
        raise UnauthorizedError(detail="User not found")
    if user.role != "admin":
        raise AuthError(detail="Admin role required")
    return user
