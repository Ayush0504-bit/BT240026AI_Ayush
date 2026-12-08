"""HTTP routes for reading and upserting the signed-in user's profile."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.models import User
from app.schemas.profile import ProfileResponse, ProfileUpsertRequest
from app.services.profile_service import get_user_profile, upsert_user_profile

router = APIRouter(prefix="/profile", tags=["Profile"])


@router.get(
    "",
    response_model=ProfileResponse,
    summary="Get signed-in user's profile and nutrition targets",
)
def read_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProfileResponse:
    """Return the authenticated user's profile or 404 if none exists yet."""
    return get_user_profile(db, current_user)


@router.put(
    "",
    response_model=ProfileResponse,
    summary="Create or update profile and recompute nutrition targets",
)
def upsert_profile(
    payload: ProfileUpsertRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProfileResponse:
    """Create or update the authenticated user's profile and daily calorie/macro targets."""
    return upsert_user_profile(db, current_user, payload)
