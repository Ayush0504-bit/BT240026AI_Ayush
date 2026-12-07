"""Password hashing, JWT token creation/verification, and HTTP-only cookie helpers."""

from datetime import UTC, datetime, timedelta
from typing import Any, Literal

import bcrypt
import jwt
from fastapi import Response
from jwt import InvalidTokenError

from app.core.config import settings

ACCESS_COOKIE_NAME = "access_token"
REFRESH_COOKIE_NAME = "refresh_token"
JWT_ALGORITHM = "HS256"


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using bcrypt with an automatic salt."""
    return bcrypt.hashpw(plain_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash safely."""
    if not password_hash:
        return False
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            password_hash.encode("utf-8"),
        )
    except ValueError:
        return False


def create_access_token(
    subject: str,
    *,
    role: str,
    expires_delta: timedelta | None = None,
) -> str:
    """Create a signed short-lived JWT access token with type='access'."""
    now = datetime.now(UTC)
    expire_at = now + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_MINUTES))
    payload: dict[str, Any] = {
        "sub": subject,
        "role": role,
        "type": "access",
        "iat": now,
        "exp": expire_at,
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=JWT_ALGORITHM)


def create_refresh_token(
    subject: str,
    *,
    role: str,
    expires_delta: timedelta | None = None,
) -> str:
    """Create a signed long-lived JWT refresh token with type='refresh'."""
    now = datetime.now(UTC)
    expire_at = now + (expires_delta or timedelta(days=settings.REFRESH_TOKEN_DAYS))
    payload: dict[str, Any] = {
        "sub": subject,
        "role": role,
        "type": "refresh",
        "iat": now,
        "exp": expire_at,
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=JWT_ALGORITHM)


def decode_token(
    token: str,
    *,
    expected_type: Literal["access", "refresh"],
) -> dict[str, Any]:
    """Decode and validate a JWT token's signature, expiration, and 'type' claim."""
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[JWT_ALGORITHM],
        )
    except InvalidTokenError as exc:
        raise ValueError("Invalid or expired token.") from exc

    token_type = payload.get("type")
    subject = payload.get("sub")
    if token_type != expected_type or not isinstance(subject, str) or not subject:
        raise ValueError("Invalid token claims.")

    return payload


def set_access_cookie(response: Response, access_token: str) -> None:
    """Attach the HTTP-only access_token cookie onto an HTTP response."""
    response.set_cookie(
        key=ACCESS_COOKIE_NAME,
        value=access_token,
        httponly=True,
        path="/",
        max_age=settings.ACCESS_TOKEN_MINUTES * 60,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
    )


def set_auth_cookies(
    response: Response,
    *,
    access_token: str,
    refresh_token: str,
) -> None:
    """Attach both access_token and refresh_token HTTP-only cookies."""
    set_access_cookie(response, access_token)
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        path="/",
        max_age=settings.REFRESH_TOKEN_DAYS * 24 * 60 * 60,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
    )


def clear_auth_cookies(response: Response) -> None:
    """Clear both authentication cookies from the client browser."""
    for cookie_name in (ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME):
        response.delete_cookie(
            key=cookie_name,
            path="/",
            httponly=True,
            secure=settings.COOKIE_SECURE,
            samesite=settings.COOKIE_SAMESITE,
        )
