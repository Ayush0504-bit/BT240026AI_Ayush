"""Tests for Part 12 X-Service-Key internal automation and MCP API routes."""

from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core import deps as deps_module
from app.models import Food, FoodSource, MealItem, MealLog, MealType, User

TEST_SERVICE_KEY = "test-internal-service-secret-key"


def _seed_sample_food(db_session: Session, name: str = "Paneer Tikka") -> Food:
    food = Food(
        name=name,
        name_normalized=name.lower(),
        category="dairy",
        kcal_100g=260.0,
        protein_100g=18.0,
        carbs_100g=4.0,
        fat_100g=19.0,
        source=FoodSource.SEED,
    )
    db_session.add(food)
    db_session.flush()
    return food


def _create_onboarded_user(client: TestClient, *, email: str, name: str) -> dict:
    register_resp = client.post(
        "/auth/register",
        json={"email": email, "password": "Password1", "name": name},
    )
    assert register_resp.status_code == 201
    profile_resp = client.put(
        "/profile",
        json={
            "age": 27,
            "gender": "male",
            "heightCm": 176,
            "weightKg": 74.0,
            "goalWeightKg": 70.0,
            "activityLevel": "moderate",
            "goal": "lose",
            "dietType": "vegetarian",
            "allergies": [],
            "timezone": "Asia/Kolkata",
        },
    )
    assert profile_resp.status_code == 200
    return register_resp.json()["user"]


def test_internal_endpoints_require_service_key_and_reject_wrong_or_cookie_auth(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Missing, wrong, blank-server, or cookie-only auth all return 401 on /internal/*."""
    user = _create_onboarded_user(client, email="cookieonly@fitcoach.app", name="Cookie Only")
    monkeypatch.setattr(deps_module.settings, "SERVICE_API_KEY", TEST_SERVICE_KEY)

    # Even with active user session cookies, missing X-Service-Key is rejected with 401.
    assert client.get("/internal/users").status_code == 401
    assert client.get(f"/internal/users/{user['id']}/weekly-summary").status_code == 401
    assert client.get(f"/internal/users/{user['id']}/daily-summary").status_code == 401
    assert (
        client.post(
            f"/internal/users/{user['id']}/meals",
            json={"food": "Paneer", "grams": 100},
        ).status_code
        == 401
    )
    assert client.get("/internal/nutrition", params={"food": "Paneer"}).status_code == 401

    # Wrong key fails closed with 401.
    wrong_headers = {"X-Service-Key": "definitely-wrong-key"}
    assert client.get("/internal/users", headers=wrong_headers).status_code == 401

    # Empty configured server key fails closed with 401 even if a header is sent.
    monkeypatch.setattr(deps_module.settings, "SERVICE_API_KEY", "")
    assert (
        client.get("/internal/users", headers={"X-Service-Key": TEST_SERVICE_KEY}).status_code
        == 401
    )


def test_internal_users_filters_to_meals_logged_in_last_7_days(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """GET /internal/users includes only users with a meal logged within the last 7 days."""
    monkeypatch.setattr(deps_module.settings, "SERVICE_API_KEY", TEST_SERVICE_KEY)
    food = _seed_sample_food(db_session, "Oats Porridge")

    recent_user = _create_onboarded_user(client, email="recent@fitcoach.app", name="Recent User")
    stale_user = _create_onboarded_user(client, email="stale@fitcoach.app", name="Stale User")
    _inactive_user = _create_onboarded_user(
        client,
        email="inactive@fitcoach.app",
        name="Inactive User",
    )

    now = datetime.now(UTC)
    db_session.add_all(
        [
            MealLog(
                user_id=recent_user["id"],
                meal_type=MealType.BREAKFAST,
                logged_at=now - timedelta(days=2),
                total_kcal=300.0,
                total_protein=12.0,
                total_carbs=50.0,
                total_fat=5.0,
                items=[
                    MealItem(
                        food_id=food.id,
                        name=food.name,
                        grams=100.0,
                        kcal=300.0,
                        protein=12.0,
                        carbs=50.0,
                        fat=5.0,
                    )
                ],
            ),
            MealLog(
                user_id=stale_user["id"],
                meal_type=MealType.DINNER,
                logged_at=now - timedelta(days=10),
                total_kcal=450.0,
                total_protein=18.0,
                total_carbs=60.0,
                total_fat=12.0,
            ),
        ]
    )
    db_session.flush()

    resp = client.get("/internal/users", headers={"X-Service-Key": TEST_SERVICE_KEY})
    assert resp.status_code == 200
    payload = resp.json()
    returned_emails = {entry["email"] for entry in payload}
    assert returned_emails == {"recent@fitcoach.app"}
    assert payload[0]["id"] == recent_user["id"]
    assert payload[0]["name"] == "Recent User"


def test_internal_weekly_summary_matches_part9_progress_stats_and_summary(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """GET /internal/users/{id}/weekly-summary reuses Part 9 progress stats and summary text."""
    monkeypatch.setattr(deps_module.settings, "SERVICE_API_KEY", TEST_SERVICE_KEY)
    food = _seed_sample_food(db_session, "Moong Dal")
    user = _create_onboarded_user(client, email="weekly@fitcoach.app", name="Weekly User")

    meal_resp = client.post(
        "/meals",
        json={
            "mealType": "lunch",
            "items": [{"foodId": food.id, "name": food.name, "grams": 250}],
        },
    )
    assert meal_resp.status_code == 201

    progress_resp = client.get("/progress", params={"range": "7d"})
    assert progress_resp.status_code == 200
    progress_body = progress_resp.json()

    internal_resp = client.get(
        f"/internal/users/{user['id']}/weekly-summary",
        headers={"X-Service-Key": TEST_SERVICE_KEY},
    )
    assert internal_resp.status_code == 200
    internal_body = internal_resp.json()

    assert internal_body["userId"] == user["id"]
    assert internal_body["email"] == "weekly@fitcoach.app"
    assert internal_body["range"] == "7d"
    assert internal_body["stats"] == progress_body["stats"]
    assert internal_body["summary"] == progress_body["summary"]


def test_internal_log_meal_and_daily_summary_update_user_logs(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """POST /internal/users/{id}/meals uses match_food and updates daily summary."""
    monkeypatch.setattr(deps_module.settings, "SERVICE_API_KEY", TEST_SERVICE_KEY)
    _seed_sample_food(db_session, "Roasted Chana")
    user = _create_onboarded_user(client, email="mcp@fitcoach.app", name="MCP User")

    # Log a meal for the user via internal endpoint (without user cookies).
    client.cookies.clear()
    log_resp = client.post(
        f"/internal/users/{user['id']}/meals",
        headers={"X-Service-Key": TEST_SERVICE_KEY},
        json={"food": "roasted chana", "grams": 150, "mealType": "snack"},
    )
    assert log_resp.status_code == 201
    meal_body = log_resp.json()
    assert meal_body["mealType"] == "snack"
    assert meal_body["totals"]["kcal"] == 390.0
    assert meal_body["totals"]["protein"] == 27.0
    assert meal_body["items"][0]["name"] == "Roasted Chana"

    # Daily summary reflects the logged meal.
    daily_resp = client.get(
        f"/internal/users/{user['id']}/daily-summary",
        headers={"X-Service-Key": TEST_SERVICE_KEY},
    )
    assert daily_resp.status_code == 200
    daily_body = daily_resp.json()
    assert daily_body["userName"] == "MCP User"
    assert daily_body["consumedKcal"] == 390.0
    assert daily_body["streakDays"] >= 1

    # Persisted under the target user in DB.
    target_user_row = db_session.scalar(select(User).where(User.id == user["id"]))
    assert target_user_row is not None
    meals_in_db = list(
        db_session.scalars(select(MealLog).where(MealLog.user_id == target_user_row.id)).all()
    )
    assert len(meals_in_db) == 1

    # Unknown food returns 422; unknown user returns 404.
    unknown_food = client.post(
        f"/internal/users/{user['id']}/meals",
        headers={"X-Service-Key": TEST_SERVICE_KEY},
        json={"food": "alien moon rock", "grams": 100},
    )
    assert unknown_food.status_code == 422

    missing_user = client.get(
        "/internal/users/00000000-0000-0000-0000-000000000000/daily-summary",
        headers={"X-Service-Key": TEST_SERVICE_KEY},
    )
    assert missing_user.status_code == 404


def test_internal_nutrition_lookup_computes_portion_macros(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """GET /internal/nutrition matches food and computes portion and per-100g nutrition."""
    monkeypatch.setattr(deps_module.settings, "SERVICE_API_KEY", TEST_SERVICE_KEY)
    _seed_sample_food(db_session, "Greek Yogurt")

    resp = client.get(
        "/internal/nutrition",
        headers={"X-Service-Key": TEST_SERVICE_KEY},
        params={"food": "greek yogurt", "grams": 200},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["name"] == "Greek Yogurt"
    assert data["grams"] == 200.0
    assert data["kcal"] == 520.0
    assert data["protein"] == 36.0
    assert data["kcal100g"] == 260.0

    not_found = client.get(
        "/internal/nutrition",
        headers={"X-Service-Key": TEST_SERVICE_KEY},
        params={"food": "nonexistent fantasy dish", "grams": 100},
    )
    assert not_found.status_code == 404
