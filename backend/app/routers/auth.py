"""Authentication HTTP routes (/auth/*)."""

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.rate_limit import limiter
from app.core.security import (
    REFRESH_COOKIE_NAME,
    clear_auth_cookies,
    set_access_cookie,
    set_auth_cookies,
)
from app.models import User
from app.schemas.auth import (
    AuthResponse,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    UserResponse,
)
from app.services.auth_service import (
    authenticate_user,
    refresh_user_session,
    register_user,
)

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user account",
)
@limiter.limit("10/minute")
def register(
    request: Request,
    response: Response,
    payload: RegisterRequest,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Register a user, set HTTP-only JWT cookies, and return the User + token."""
    user, access_token, refresh_token = register_user(db, payload)
    set_auth_cookies(
        response,
        access_token=access_token,
        refresh_token=refresh_token,
    )
    return AuthResponse(
        user=UserResponse.from_user(user),
        token=access_token,
    )


@router.post(
    "/login",
    response_model=AuthResponse,
    summary="Log in with email and password",
)
@limiter.limit("10/minute")
def login(
    request: Request,
    response: Response,
    payload: LoginRequest,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Verify credentials, set HTTP-only JWT cookies, and return the User + token."""
    user, access_token, refresh_token = authenticate_user(db, payload)
    set_auth_cookies(
        response,
        access_token=access_token,
        refresh_token=refresh_token,
    )
    return AuthResponse(
        user=UserResponse.from_user(user),
        token=access_token,
    )


@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Log out and clear authentication cookies",
)
def logout(response: Response) -> MessageResponse:
    """Clear both access_token and refresh_token HTTP-only cookies."""
    clear_auth_cookies(response)
    return MessageResponse(detail="Logged out successfully")


@router.post(
    "/refresh",
    response_model=AuthResponse,
    summary="Refresh access token using refresh_token cookie",
)
def refresh(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Validate the refresh_token cookie and issue a fresh access_token cookie."""
    refresh_token = request.cookies.get(REFRESH_COOKIE_NAME)
    user, new_access_token = refresh_user_session(db, refresh_token)
    set_access_cookie(response, new_access_token)
    return AuthResponse(
        user=UserResponse.from_user(user),
        token=new_access_token,
    )


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get the currently authenticated user",
)
def read_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    """Return the signed-in user profile summary."""
    return UserResponse.from_user(current_user)
