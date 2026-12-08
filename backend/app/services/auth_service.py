"""Authentication business logic (registration, login, token refresh)."""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models import User, UserRole
from app.repositories.user_repository import create_user, get_user_by_email, get_user_by_id
from app.schemas.auth import LoginRequest, RegisterRequest


def register_user(db: Session, payload: RegisterRequest) -> tuple[User, str, str]:
    """Create a new user account and issue initial access + refresh JWTs."""
    existing = get_user_by_email(db, payload.email)
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        )

    display_name = payload.name or payload.email.split("@", maxsplit=1)[0]
    password_hash = hash_password(payload.password)
    user = create_user(
        db,
        email=payload.email,
        password_hash=password_hash,
        name=display_name,
        role=UserRole.USER,
    )
    db.commit()
    db.refresh(user)

    access_token = create_access_token(user.id, role=user.role.value)
    refresh_token = create_refresh_token(user.id, role=user.role.value)
    return user, access_token, refresh_token


def authenticate_user(db: Session, payload: LoginRequest) -> tuple[User, str, str]:
    """Validate email/password credentials without leaking account existence."""
    invalid_credentials = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid email or password",
    )

    user = get_user_by_email(db, payload.email)
    if user is None or not verify_password(payload.password, user.password_hash):
        raise invalid_credentials

    access_token = create_access_token(user.id, role=user.role.value)
    refresh_token = create_refresh_token(user.id, role=user.role.value)
    return user, access_token, refresh_token


def refresh_user_session(db: Session, refresh_token: str | None) -> tuple[User, str]:
    """Validate refresh_token cookie and issue a fresh short-lived access JWT."""
    auth_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Please log in again",
    )

    if not refresh_token:
        raise auth_error

    try:
        payload = decode_token(refresh_token, expected_type="refresh")
    except ValueError as exc:
        raise auth_error from exc

    user = get_user_by_id(db, str(payload["sub"]))
    if user is None:
        raise auth_error

    new_access_token = create_access_token(user.id, role=user.role.value)
    return user, new_access_token
