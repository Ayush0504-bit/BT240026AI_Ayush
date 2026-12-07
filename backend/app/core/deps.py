"""FastAPI authentication and role authorization dependencies."""

import secrets

from fastapi import Depends, Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.security import ACCESS_COOKIE_NAME, decode_token
from app.models import User, UserRole
from app.repositories.user_repository import get_user_by_id

_AUTH_ERROR = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Please log in again",
)


def _extract_access_token(request: Request) -> str | None:
    """Read the access JWT from HTTP-only cookie first, then optional Bearer header."""
    cookie_token = request.cookies.get(ACCESS_COOKIE_NAME)
    if cookie_token:
        return cookie_token

    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        bearer_token = auth_header.removeprefix("Bearer ").strip()
        if bearer_token:
            return bearer_token

    return None


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    """Resolve and validate the signed-in User from the access_token cookie."""
    token = _extract_access_token(request)
    if not token:
        raise _AUTH_ERROR

    try:
        payload = decode_token(token, expected_type="access")
    except ValueError as exc:
        raise _AUTH_ERROR from exc

    user = get_user_by_id(db, str(payload["sub"]))
    if user is None:
        raise _AUTH_ERROR

    return user


def require_admin(
    current_user: User = Depends(get_current_user),
) -> User:
    """Ensure the authenticated user holds the 'admin' role (403 otherwise)."""
    if current_user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )
    return current_user


def require_service_key(
    x_service_key: str | None = Header(default=None, alias="X-Service-Key"),
) -> str:
    """Validate the internal X-Service-Key header using constant-time comparison."""
    expected = settings.SERVICE_API_KEY.strip()
    if not expected or not x_service_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing service API key.",
        )

    if not secrets.compare_digest(x_service_key.strip(), expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing service API key.",
        )
    return expected
