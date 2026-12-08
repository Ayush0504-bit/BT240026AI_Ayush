"""HTTP routes for weight check-ins and range progress analytics."""

from fastapi import APIRouter, Depends, Header, Query
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.models import User
from app.schemas.progress import (
    AddWeightRequest,
    ProgressRange,
    ProgressResponse,
    WeightEntryResponse,
)
from app.services.progress_service import get_progress_report, upsert_weight_entry

router = APIRouter(prefix="/progress", tags=["Progress"])


@router.post(
    "/weight",
    response_model=WeightEntryResponse,
    summary="Log or update a body weight entry for a day",
)
def upsert_weight_endpoint(
    payload: AddWeightRequest,
    x_timezone: str | None = Header(default=None, alias="X-Timezone"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WeightEntryResponse:
    """Upsert one weight entry per day (syncing profile weight if latest, keeping targets)."""
    return upsert_weight_entry(db, current_user, payload, header_timezone=x_timezone)


@router.get(
    "",
    response_model=ProgressResponse,
    summary="Get weights, daily calories, streaks, and summary for 7d/30d/90d",
)
def read_progress_endpoint(
    range_param: ProgressRange = Query(default="30d", alias="range"),
    x_timezone: str | None = Header(default=None, alias="X-Timezone"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProgressResponse:
    """Return weight series, zero-filled daily nutrition, stats, and summary text."""
    return get_progress_report(
        db,
        current_user,
        range_str=range_param,
        header_timezone=x_timezone,
    )
