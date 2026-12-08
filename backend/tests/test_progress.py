"""Tests for Part 9 weight check-ins, progress analytics, streaks, and summary text."""

from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.timezone import get_local_today, resolve_timezone
from app.scripts.seed import seed_database
from app.services.summary import build_weekly_summary


def _create_onboarded_user(
    client: TestClient,
    *,
    email: str,
    weight_kg: float = 74.0,
    goal_weight_kg: float | None = 70.0,
) -> dict:
    client.post(
        "/auth/register",
        json={"email": email, "password": "Password1", "name": "Progress User"},
    )
    payload: dict = {
        "age": 26,
        "gender": "male",
        "heightCm": 175,
        "weightKg": weight_kg,
        "activityLevel": "moderate",
        "goal": "lose",
        "dietType": "non_veg",
        "allergies": [],
        "timezone": "Asia/Kolkata",
    }
    if goal_weight_kg is not None:
        payload["goalWeightKg"] = goal_weight_kg
    return client.put("/profile", json=payload).json()


def test_progress_endpoints_require_auth_401(client: TestClient) -> None:
    """Progress routes reject unauthenticated calls with 401."""
    assert client.post("/progress/weight", json={"weightKg": 72.5}).status_code == 401
    assert client.get("/progress").status_code == 401


def test_weight_upsert_syncs_latest_without_changing_targets(client: TestClient) -> None:
    """Upserting weight updates same-day row cleanly and syncs only latest profile.weightKg."""
    profile_before = _create_onboarded_user(client, email="wt@fitcoach.app", weight_kg=74.0)
    today = get_local_today(resolve_timezone(None, "Asia/Kolkata"))
    yesterday = today - timedelta(days=1)

    first = client.post(
        "/progress/weight",
        json={"date": today.isoformat(), "weightKg": 73.2, "note": "Morning"},
    )
    assert first.status_code == 200
    assert first.json()["weightKg"] == 73.2

    # Same-day second check-in overwrites in place (same ID)
    second = client.post(
        "/progress/weight",
        json={"date": today.isoformat(), "weightKg": 73.0, "note": "Updated"},
    )
    assert second.status_code == 200
    assert second.json()["id"] == first.json()["id"]
    assert second.json()["weightKg"] == 73.0

    # Profile weight synced to 73.0, while nutrition targets stayed fixed
    profile_after = client.get("/profile").json()
    assert profile_after["weightKg"] == 73.0
    assert profile_after["targetKcal"] == profile_before["targetKcal"]
    assert profile_after["targetProtein"] == profile_before["targetProtein"]

    # Older historical entry does NOT overwrite latest profile.weightKg
    older = client.post(
        "/progress/weight",
        json={"date": yesterday.isoformat(), "weightKg": 75.0},
    )
    assert older.status_code == 200
    assert client.get("/profile").json()["weightKg"] == 73.0


def test_weight_rejects_future_date_and_invalid_bounds(client: TestClient) -> None:
    """Future weight check-ins and out-of-range weights fail cleanly with 422."""
    _create_onboarded_user(client, email="future@fitcoach.app")
    tomorrow = (
        get_local_today(resolve_timezone(None, "Asia/Kolkata")) + timedelta(days=1)
    ).isoformat()

    future_res = client.post(
        "/progress/weight",
        json={"date": tomorrow, "weightKg": 72.0},
    )
    assert future_res.status_code == 422
    assert "future" in future_res.json()["detail"].lower()

    assert client.post("/progress/weight", json={"weightKg": 20.0}).status_code == 422
    assert client.post("/progress/weight", json={"weightKg": 350.0}).status_code == 422


@pytest.mark.parametrize(("range_str", "expected_len"), [("7d", 7), ("30d", 30), ("90d", 90)])
def test_progress_ranges_include_empty_days_as_zero(
    client: TestClient,
    range_str: str,
    expected_len: int,
) -> None:
    """GET /progress returns exact day counts with 0 values on days without logged meals."""
    _create_onboarded_user(client, email=f"range_{range_str}@fitcoach.app")

    res = client.get(f"/progress?range={range_str}")
    assert res.status_code == 200
    body = res.json()
    assert body["range"] == range_str
    assert len(body["daily"]) == expected_len
    assert len(body["calorieHistory"]) == expected_len
    assert body["totalDays"] == expected_len
    assert all(day["kcal"] == 0.0 and day["consumedKcal"] == 0.0 for day in body["daily"])


def test_progress_days_on_target_and_macro_calorie_split(
    client: TestClient,
    db_session: Session,
) -> None:
    """daysOnTarget counts days within +/-10% of target; macroCalorieSplit sums to 100%."""
    seed_database(db_session, environment="test")
    profile = _create_onboarded_user(client, email="ontarget@fitcoach.app", weight_kg=74.0)
    target_kcal = profile["targetKcal"]
    tz = resolve_timezone(None, "Asia/Kolkata")
    today = get_local_today(tz)

    # Day 0: ~target_kcal using Steamed Basmati Rice (130 kcal / 100g)
    target_rice_grams = round((target_kcal / 130.0) * 100.0, 1)
    day0_utc = datetime(today.year, today.month, today.day, 12, 0, tzinfo=tz).astimezone(UTC)
    client.post(
        "/meals",
        json={
            "mealType": "lunch",
            "loggedAt": day0_utc.isoformat(),
            "items": [{"name": "Steamed Basmati Rice", "grams": target_rice_grams}],
        },
    )

    # Day -1: tiny 89 kcal Banana (far below +/-10%)
    day1 = today - timedelta(days=1)
    day1_utc = datetime(day1.year, day1.month, day1.day, 12, 0, tzinfo=tz).astimezone(UTC)
    client.post(
        "/meals",
        json={
            "mealType": "snack",
            "loggedAt": day1_utc.isoformat(),
            "items": [{"name": "Banana", "grams": 100}],
        },
    )

    report = client.get("/progress?range=7d").json()
    assert report["stats"]["daysOnTarget"] == 1
    assert report["daysOnTarget"] == 1
    split = report["macroCalorieSplit"]
    assert pytest.approx(split["protein"] + split["carbs"] + split["fat"], abs=0.2) == 100.0


def test_progress_current_and_best_streak(
    client: TestClient,
    db_session: Session,
) -> None:
    """Tracks currentStreak separately from longer historical bestStreak in range."""
    seed_database(db_session, environment="test")
    _create_onboarded_user(client, email="streaks@fitcoach.app")
    tz = resolve_timezone(None, "Asia/Kolkata")
    today = get_local_today(tz)

    # Historical 3-day run (days -6, -5, -4), gap at -3 and -2, then 2-day run (-1, 0)
    for offset in (6, 5, 4, 1, 0):
        day = today - timedelta(days=offset)
        logged_utc = datetime(day.year, day.month, day.day, 12, 0, tzinfo=tz).astimezone(UTC)
        client.post(
            "/meals",
            json={
                "mealType": "snack",
                "loggedAt": logged_utc.isoformat(),
                "items": [{"name": "Apple", "grams": 100}],
            },
        )

    report = client.get("/progress?range=7d").json()
    assert report["currentStreak"] == 2
    assert report["bestStreak"] == 3
    assert report["stats"]["currentStreak"] == 2
    assert report["stats"]["bestStreak"] == 3


def test_progress_counts_completed_workouts(
    client: TestClient,
    db_session: Session,
) -> None:
    """Workouts completed in the active plan increment workoutsCompleted in range."""
    seed_database(db_session, environment="test")
    _create_onboarded_user(client, email="wkprogress@fitcoach.app")

    plan = client.post("/plans/generate", json={"workoutDays": 4}).json()
    active_workouts = [d["workout"] for d in plan["days"] if not d["workout"]["isRestDay"]]
    client.post(f"/plans/workouts/{active_workouts[0]['id']}/complete")
    client.post(f"/plans/workouts/{active_workouts[1]['id']}/complete")

    report = client.get("/progress?range=7d").json()
    assert report["workoutsCompleted"] == 2
    assert report["stats"]["workoutsCompleted"] == 2


def test_seeded_demo_user_30d_progress_stats(
    client: TestClient,
    db_session: Session,
) -> None:
    """Seeded demo@fitcoach.app user yields realistic 30-day weights, calories, and summary."""
    seed_database(db_session, environment="test")
    login_res = client.post(
        "/auth/login",
        json={"email": "demo@fitcoach.app", "password": "Demo@1234"},
    )
    assert login_res.status_code == 200

    report = client.get("/progress?range=30d").json()
    assert len(report["weights"]) == 30
    assert len(report["daily"]) == 30
    assert report["goalWeightKg"] == 70.0
    assert report["stats"]["avgKcal"] > 500
    assert report["stats"]["weightChangeKg"] < 0
    assert report["currentStreak"] == 30
    assert "averaged" in report["summary"].lower()


def test_build_weekly_summary_pure_template() -> None:
    """build_weekly_summary formats realistic text cleanly with zero LLM calls."""
    empty_msg = build_weekly_summary(
        avg_kcal=0,
        target_kcal=2000,
        protein_goal_days=0,
        days_on_target=0,
        total_days=7,
        logged_days=0,
        current_streak=0,
        workouts_completed=0,
        weight_change_kg=0.0,
    )
    assert "No meals" in empty_msg

    active_msg = build_weekly_summary(
        avg_kcal=1840,
        target_kcal=2000,
        protein_goal_days=5,
        days_on_target=5,
        total_days=7,
        logged_days=7,
        current_streak=7,
        workouts_completed=4,
        weight_change_kg=-0.8,
    )
    assert "1,840 kcal/day" in active_msg
    assert "5 of 7 days" in active_msg
    assert "-0.8 kg" in active_msg


def test_progress_isolated_per_user(
    client: TestClient,
    db_session: Session,
) -> None:
    """Another user's weights and meals never appear in the current user's progress."""
    seed_database(db_session, environment="test")
    _create_onboarded_user(client, email="pa@fitcoach.app")
    client.post("/progress/weight", json={"weightKg": 74.0})
    client.post("/meals", json={"mealType": "lunch", "items": [{"name": "Idli", "grams": 150}]})
    client.post("/auth/logout")

    _create_onboarded_user(client, email="pb@fitcoach.app")
    report = client.get("/progress?range=30d").json()
    assert report["weights"] == []
    assert report["avgDailyKcal"] == 0
    assert report["currentStreak"] == 0
