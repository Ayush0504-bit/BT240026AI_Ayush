"""Pydantic request and response schemas for authentication endpoints."""

from datetime import datetime

from pydantic import EmailStr, Field, field_validator

from app.models import User, UserRole
from app.schemas.base import CamelModel


def _validate_password_strength(value: str) -> str:
    """Enforce minimum 8 characters and at least one numeric digit (matches frontend)."""
    if len(value) < 8:
        raise ValueError("Password must be at least 8 characters")
    if not any(ch.isdigit() for ch in value):
        raise ValueError("Password must contain at least one number")
    return value


class RegisterRequest(CamelModel):
    """Payload accepted by POST /auth/register."""

    email: EmailStr
    password: str
    name: str | None = Field(default=None, max_length=120)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @field_validator("password")
    @classmethod
    def check_password_rules(cls, value: str) -> str:
        return _validate_password_strength(value)

    @field_validator("name", mode="before")
    @classmethod
    def normalize_name(cls, value: object) -> object:
        if isinstance(value, str):
            trimmed = value.strip()
            return trimmed if trimmed else None
        return value


class LoginRequest(CamelModel):
    """Payload accepted by POST /auth/login."""

    email: EmailStr
    password: str = Field(min_length=1, description="Account password")

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip().lower()
        return value


class UserResponse(CamelModel):
    """Public User shape matching /frontend/types/user.ts."""

    id: str
    name: str
    email: EmailStr
    role: UserRole
    has_profile: bool
    created_at: datetime

    @classmethod
    def from_user(cls, user: User) -> "UserResponse":
        """Build a UserResponse from an ORM User model."""
        return cls(
            id=user.id,
            name=user.name,
            email=user.email,
            role=user.role,
            has_profile=user.profile is not None,
            created_at=user.created_at,
        )


class AuthResponse(CamelModel):
    """Login/Register/Refresh response containing both User and token for frontend clients."""

    user: UserResponse
    token: str


class MessageResponse(CamelModel):
    """Simple confirmation payload for logout and similar actions."""

    detail: str
