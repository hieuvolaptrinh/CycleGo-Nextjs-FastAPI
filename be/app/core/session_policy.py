from datetime import timedelta
from hashlib import sha256
import hmac
import re
from secrets import token_hex

from app.core.config import configs

REFRESH_COOKIE = "cyclego_refresh"
REFRESH_RETRY_WINDOW = timedelta(seconds=15)
TOKEN_PATTERN = re.compile(r"([a-f0-9]{32})\.([a-f0-9]{64})")


def durations(role: str, remembered: bool) -> tuple[timedelta, timedelta]:
    if role == "admin":
        return timedelta(minutes=30), timedelta(hours=8)
    if remembered:
        return timedelta(days=7), timedelta(days=30)
    return timedelta(hours=2), timedelta(hours=24)


def digest(value: str) -> str:
    return sha256(value.encode()).hexdigest()


def new_refresh_token(session_id: str) -> str:
    return f"{session_id}.{token_hex(32)}"


def next_refresh_token(session_id: str, token: str, attempt: str) -> str:
    # An exact retry can recover its successor without storing a plaintext token.
    payload = f"cyclego:refresh:v1:{token}:{attempt}".encode()
    return f"{session_id}.{hmac.digest(configs.SECRET_KEY.encode(), payload, 'sha256').hex()}"


def refresh_session_id(token: str) -> str | None:
    match = TOKEN_PATTERN.fullmatch(token)
    return match[1] if match else None
