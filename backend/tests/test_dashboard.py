"""Tests for Part 7 dashboard summary, timezone boundaries, water tracking, and N+1 check."""

from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.orm import Session

from app.core.timezone import get_local_today, resolve_timezone
from app.scripts.seed import seed_database


def _register_and_onboard(
    client: TestClient,
    *,
    email: str,
    name: str = "Asha",
    timezone: str = "Asia/Kolkata",
    weight_kg: float = 60.0,
) -> dict:
    """Create a user, save a profile, and return the saved profile JSON."""
    client.post(
        "/auth/register",
        json={"email": email, "password": "Password1", "name": name},
    )
    res = client.put(
        "/profile",
        json={
            "age": 28,
            "gender": "female",
            "heightCm": 162,
            "weightKg": weight_kg,
            "activityLevel": "sedentary",
            "goal": "lose",
            "dietType": "vegetarian",
            "allergies": [],
            "timezone": timezone,
        },
    )
    assert res.status_code == 200
    return res.json()


def test_dashboard_and_water_require_auth_401(client: TestClient) -> None:
    """Dashboard and water routes return 401 when unauthenticated."""
    assert client.get("/dashboard/today").status_code == 401
    assert client.post("/water", json={"amountMl": 250}).status_code == 401
    assert client.delete("/water/nonexistent").status_code == 401


def test_dashboard_empty_day(client: TestClient) -> None:
    """Empty day returns 0 consumed, 0 water, 0 streak, overTarget=False, and 35 ml/kg goal."""
    profile = _register_and_onboard(client, email="empty@fitcoach.app", name="Asha", weight_kg=60.0)

    res = client.get("/dashboard/today")
    assert res.status_code == 200
    body = res.json()

    assert body["userName"] == "Asha"
    assert body["targetKcal"] == profile["targetKcal"]
    assert body["consumedKcal"] == 0.0
    assert body["remainingKcal"] == float(profile["targetKcal"])
    assert body["overTarget"] is False
    assert body["waterMl"] == 0
    assert body["waterTargetMl"] == 2100  # 60 kg * 35 ml/kg
    assert body["mealsToday"] == []
    assert body["streakDays"] == 0
    assert set(body["mealsGrouped"].keys()) == {"breakfast", "lunch", "snack", "dinner"}


def test_dashboard_totals_sum_and_over_target_flag(
    client: TestClient,
    db_session: Session,
) -> None:
    """Dashboard sums multiple meals accurately and flips overTarget when kcal exceeds target."""
    seed_database(db_session, environment="test")
    profile = _register_and_onboard(client, email="totals@fitcoach.app", weight_kg=55.0)
    target_kcal = profile["targetKcal"]  # 1200 kcal floor

    # Breakfast: 200g Idli -> 292 kcal
    client.post(
        "/meals",
        json={"mealType": "breakfast", "items": [{"name": "Idli", "grams": 200}]},
    )
    under = client.get("/dashboard/today").json()
    assert under["consumedKcal"] == 292.0
    assert under["remainingKcal"] == round(target_kcal - 292.0, 1)
    assert under["overTarget"] is False
    assert len(under["mealsGrouped"]["breakfast"]) == 1

    # Big dinner: 400g Paneer Butter Masala (860) + 100g Roti (297) -> total 1449 kcal > 1200
    client.post(
        "/meals",
        json={
            "mealType": "dinner",
            "items": [
                {"name": "Paneer Butter Masala", "grams": 400},
                {"name": "Roti (Whole Wheat)", "grams": 100},
            ],
        },
    )
    over = client.get("/dashboard/today").json()
    assert over["consumedKcal"] == 1449.0
    assert over["remainingKcal"] == round(target_kcal - 1449.0, 1)
    assert over["remainingKcal"] < 0
    assert over["overTarget"] is True
    assert over["protein"]["consumed"] > 0
    assert over["carbs"]["consumed"] > 0
    assert over["fat"]["consumed"] > 0


def test_water_add_and_undo_and_cross_user_isolation(client: TestClient) -> None:
    """POST /water adds ml cleanly, DELETE /water/{id} undoes it, other users get 404."""
    _register_and_onboard(client, email="hydro@fitcoach.app")

    first = client.post("/water", json={"amountMl": 500})
    assert first.status_code == 200
    assert first.json()["amountMl"] == 500
    assert first.json()["totalMl"] == 500
    first_id = first.json()["id"]

    second = client.post("/water", json={"amountMl": 250})
    assert second.status_code == 200
    assert second.json()["totalMl"] == 750
    second_id = second.json()["id"]

    assert client.get("/dashboard/today").json()["waterMl"] == 750

    # Other user cannot delete hydro's water entry
    client.post("/auth/logout")
    _register_and_onboard(client, email="intruder-hydro@fitcoach.app")
    assert client.delete(f"/water/{first_id}").status_code == 404
    client.post("/auth/logout")

    # Log back in as hydro and undo second (+250 ml) entry
    client.post("/auth/login", json={"email": "hydro@fitcoach.app", "password": "Password1"})
    undo = client.delete(f"/water/{second_id}")
    assert undo.status_code == 200
    assert undo.json()["totalMl"] == 500
    assert client.get("/dashboard/today").json()["waterMl"] == 500

    # Validation bounds (1..2000)
    assert client.post("/water", json={"amountMl": 0}).status_code == 422
    assert client.post("/water", json={"amountMl": 2500}).status_code == 422


def test_streak_across_consecutive_days(
    client: TestClient,
    db_session: Session,
) -> None:
    """Streak counts consecutive local days up to today with at least one meal."""
    seed_database(db_session, environment="test")
    _register_and_onboard(client, email="streak3@fitcoach.app", timezone="Asia/Kolkata")
    tz = resolve_timezone(None, "Asia/Kolkata")
    today_local = get_local_today(tz)

    for offset in (0, 1, 2):
        local_dt = datetime(
            today_local.year, today_local.month, today_local.day, 12, 0, tzinfo=tz
        ) - timedelta(days=offset)
        client.post(
            "/meals",
            json={
                "mealType": "lunch",
                "loggedAt": local_dt.astimezone(UTC).isoformat(),
                "items": [{"name": "Banana", "grams": 100}],
            },
        )

    assert client.get("/dashboard/today").json()["streakDays"] == 3


def test_streak_broken_by_missing_day(
    client: TestClient,
    db_session: Session,
) -> None:
    """Missing yesterday breaks the streak so today + 2-days-ago yields streakDays=1."""
    seed_database(db_session, environment="test")
    _register_and_onboard(client, email="broken@fitcoach.app", timezone="Asia/Kolkata")
    tz = resolve_timezone(None, "Asia/Kolkata")
    today_local = get_local_today(tz)

    for offset in (0, 2):  # day - 1 intentionally missing
        local_dt = datetime(
            today_local.year, today_local.month, today_local.day, 12, 0, tzinfo=tz
        ) - timedelta(days=offset)
        client.post(
            "/meals",
            json={
                "mealType": "lunch",
                "loggedAt": local_dt.astimezone(UTC).isoformat(),
                "items": [{"name": "Apple", "grams": 120}],
            },
        )

    assert client.get("/dashboard/today").json()["streakDays"] == 1


def test_timezone_boundary_2330_local_belongs_to_local_day(
    client: TestClient,
    db_session: Session,
    monkeypatch,
) -> None:
    """A meal at 23:30 local time belongs to that local day (tested with fixed 'now')."""
    seed_database(db_session, environment="test")
    _register_and_onboard(client, email="tz2330@fitcoach.app", timezone="Asia/Kolkata")

    ist = ZoneInfo("Asia/Kolkata")
    # 2026-12-08 23:30 IST == 2026-12-08 18:00 UTC (whereas in UTC it's same day, let's test
    # America/New_York where 2026-12-08 23:30 EST == 2026-12-09 04:30 UTC!)
    est = ZoneInfo("America/New_York")
    late_est_dt = datetime(2026, 12, 8, 23, 30, tzinfo=est)
    late_utc_dt = late_est_dt.astimezone(UTC)  # 2026-12-09T04:30:00Z!

    client.post(
        "/meals",
        json={
            "mealType": "snack",
            "loggedAt": late_utc_dt.isoformat(),
            "items": [{"name": "Banana", "grams": 100}],
        },
    )

    # Pin dashboard's get_local_today to 2026-12-08 in America/New_York via X-Timezone
    monkeypatch.setattr(
        "app.services.dashboard_service.get_local_today",
        lambda _tz: late_est_dt.date(),
    )
    ny_dash = client.get("/dashboard/today", headers={"X-Timezone": "America/New_York"})
    assert ny_dash.status_code == 200
    assert ny_dash.json()["date"] == "2026-12-08"
    assert len(ny_dash.json()["mealsToday"]) == 1

    # Also verify Asia/Kolkata sees 2026-12-09 10:00 IST as Dec 9, not Dec 8!
    _ = ist
    assert (
        len(client.get("/meals?date=2026-12-08", headers={"X-Timezone": "America/New_York"}).json())
        == 1
    )
    assert (
        len(client.get("/meals?date=2026-12-09", headers={"X-Timezone": "Asia/Kolkata"}).json())
        == 1
    )


def test_dashboard_query_count_is_bounded_no_n_plus_1(
    client: TestClient,
    db_session: Session,
) -> None:
    """Adding more meals today does not increase SQL query count (no N+1)."""
    seed_database(db_session, environment="test")
    _register_and_onboard(client, email="perf@fitcoach.app")

    client.post(
        "/meals",
        json={"mealType": "breakfast", "items": [{"name": "Idli", "grams": 120}]},
    )

    query_counts: list[int] = []
    engine = db_session.get_bind()

    def _measure_dashboard() -> int:
        count = 0

        def _before_exec(*_args) -> None:
            nonlocal count
            count += 1

        event.listen(engine, "before_cursor_execute", _before_exec)
        try:
            res = client.get("/dashboard/today")
            assert res.status_code == 200
        finally:
            event.remove(engine, "before_cursor_execute", _before_exec)
        return count

    query_counts.append(_measure_dashboard())

    # Add 8 more meals with items on today
    for _ in range(8):
        client.post(
            "/meals",
            json={
                "mealType": "snack",
                "items": [{"name": "Banana", "grams": 100}, {"name": "Apple", "grams": 100}],
            },
        )

    query_counts.append(_measure_dashboard())
    assert query_counts[0] <= 6
    assert query_counts[1] == query_counts[0]
