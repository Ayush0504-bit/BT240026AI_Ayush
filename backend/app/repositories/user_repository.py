"""Thin database repository helpers for User records."""

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models import User, UserRole


def get_user_by_id(db: Session, user_id: str) -> User | None:
    """Fetch a user by UUID primary key, eagerly loading their profile if present."""
    stmt = select(User).options(joinedload(User.profile)).where(User.id == user_id)
    return db.scalar(stmt)


def get_user_by_email(db: Session, email: str) -> User | None:
    """Fetch a user by normalized lowercase email, eagerly loading their profile."""
    stmt = select(User).options(joinedload(User.profile)).where(User.email == email.lower())
    return db.scalar(stmt)


def create_user(
    db: Session,
    *,
    email: str,
    password_hash: str,
    name: str,
    role: UserRole = UserRole.USER,
) -> User:
    """Insert a new User row and flush it to obtain its generated ID and timestamps."""
    user = User(
        email=email.lower(),
        password_hash=password_hash,
        name=name,
        role=role,
    )
    db.add(user)
    db.flush()
    return user
