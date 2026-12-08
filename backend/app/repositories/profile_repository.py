"""Thin database repository helpers for Profile records."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Profile


def get_profile_by_user_id(db: Session, user_id: str) -> Profile | None:
    """Fetch a single user's profile by user_id, or None if not onboarded yet."""
    stmt = select(Profile).where(Profile.user_id == user_id)
    return db.scalar(stmt)


def save_profile(db: Session, profile: Profile) -> Profile:
    """Add/persist a Profile record, commit, and refresh server fields."""
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile
