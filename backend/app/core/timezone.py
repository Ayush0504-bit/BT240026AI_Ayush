"""Shared timezone resolution and local-day to UTC boundary conversion helpers."""

from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

DEFAULT_TIMEZONE = "Asia/Kolkata"


def resolve_timezone(
    header_timezone: str | None = None,
    profile_timezone: str | None = None,
) -> ZoneInfo:
    """Pick X-Timezone header -> profile timezone -> Asia/Kolkata, with safe fallback."""
    for candidate in (header_timezone, profile_timezone, DEFAULT_TIMEZONE):
        if candidate and candidate.strip():
            try:
                return ZoneInfo(candidate.strip())
            except ZoneInfoNotFoundError:
                continue
    return ZoneInfo("UTC")


def get_local_today(tz: ZoneInfo, *, now_utc: datetime | None = None) -> date:
    """Return today's calendar date evaluated inside timezone `tz`."""
    current = now_utc or datetime.now(UTC)
    if current.tzinfo is None:
        current = current.replace(tzinfo=UTC)
    return current.astimezone(tz).date()


def get_day_utc_bounds(target_day: date, tz: ZoneInfo) -> tuple[datetime, datetime]:
    """Convert a local calendar date `[00:00, +1 day 00:00)` into UTC bounds."""
    local_start = datetime.combine(target_day, time.min, tzinfo=tz)
    local_end = local_start + timedelta(days=1)
    return local_start.astimezone(UTC), local_end.astimezone(UTC)


def utc_to_local_date(dt: datetime, tz: ZoneInfo) -> date:
    """Convert a UTC (or naive UTC) datetime into a calendar date in timezone `tz`."""
    aware = dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt.astimezone(UTC)
    return aware.astimezone(tz).date()
