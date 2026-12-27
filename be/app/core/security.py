from datetime import datetime, timedelta
from typing import Tuple

import bcrypt
from fastapi import Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import jwt
from jose.exceptions import ExpiredSignatureError

from app.core.config import configs
from app.core.exceptions_handler import AppError, UnauthorizedError

ALGORITHM = "HS256"


def create_access_token(
    subject: dict, expires_delta: timedelta = None
) -> Tuple[str, str]:
    if not configs.SECRET_KEY:
        raise AppError(503, "AUTH_NOT_CONFIGURED", "Authentication is not configured")
    if expires_delta is not None:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(
            minutes=configs.ACCESS_TOKEN_EXPIRE_MINUTES
        )
    payload = {"exp": expire, **subject}
    encoded_jwt = jwt.encode(payload, configs.SECRET_KEY, algorithm=ALGORITHM)
    expiration_datetime = expire.strftime(configs.DATETIME_FORMAT)
    return encoded_jwt, expiration_datetime


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            hashed_password.encode("utf-8"),
        )
    except (ValueError, TypeError):
        return False


def get_password_hash(password: str) -> str:
    password_bytes = password.encode("utf-8")
    if len(password_bytes) > 72:
        raise ValueError("Password must not exceed 72 UTF-8 bytes")
    return bcrypt.hashpw(password_bytes, bcrypt.gensalt()).decode("utf-8")


def decode_jwt(token: str, *, raise_on_expired: bool = False) -> dict:
    if not configs.SECRET_KEY:
        return {}
    try:
        return jwt.decode(
            token, configs.SECRET_KEY, algorithms=ALGORITHM,
            options={"require_exp": True},
        )
    except ExpiredSignatureError:
        if raise_on_expired:
            raise
        return {}
    except (jwt.JWTError, ValueError, TypeError):
        return {}


class JWTBearer(HTTPBearer):
    def __init__(self):
        # Handle a missing credential ourselves so protected APIs consistently
        # return 401 instead of HTTPBearer's default 403.
        super(JWTBearer, self).__init__(auto_error=False)

    async def __call__(self, request: Request):
        credentials: HTTPAuthorizationCredentials = await super(
            JWTBearer, self
        ).__call__(request)
        if credentials:
            if not credentials.scheme == "Bearer":
                raise UnauthorizedError(detail="Invalid authentication scheme.")
            try:
                payload = decode_jwt(credentials.credentials, raise_on_expired=True)
            except ExpiredSignatureError:
                raise AppError(401, "ACCESS_EXPIRED", "Access token expired") from None
            if not payload:
                raise UnauthorizedError(detail="Invalid token or expired token.")
            return credentials.credentials
        else:
            raise UnauthorizedError(detail="Authentication required")
