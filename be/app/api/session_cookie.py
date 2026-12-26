from fastapi import Request, Response

from app.core.config import configs
from app.core.session_policy import REFRESH_COOKIE


def issue_session(response: Response, request: Request, result: dict) -> dict:
    result = result.copy()
    response.set_cookie(
        REFRESH_COOKIE, result.pop("refresh_token"), max_age=result.pop("cookie_max_age"),
        path="/api", httponly=True, samesite="lax", secure=secure_cookie(request),
    )
    return result


def clear_session_cookie(response: Response, request: Request) -> None:
    response.delete_cookie(REFRESH_COOKIE, path="/api", httponly=True, samesite="lax", secure=secure_cookie(request))


def secure_cookie(request: Request) -> bool:
    return configs.ENV.lower() not in {"dev", "test"} or request.url.scheme == "https"
