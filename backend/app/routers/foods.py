"""Authenticated food search HTTP routes (/foods)."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.models import User
from app.schemas.food import FoodLookupItem
from app.services.nutrition_lookup import search_foods

router = APIRouter(prefix="/foods", tags=["Foods"])


@router.get(
    "",
    response_model=list[FoodLookupItem],
    summary="Search nutrition food database",
    description="Search foods by name (trigram/ILIKE) and return per-100g nutrition values.",
)
def list_foods_lookup(
    search: str = Query(default="", max_length=120),
    limit: int = Query(default=10, ge=1, le=25),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[FoodLookupItem]:
    """Return matching foods with per-100g kcal and macro values."""
    return search_foods(db, search=search, limit=limit)
