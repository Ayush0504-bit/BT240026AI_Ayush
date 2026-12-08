"""Tests for Part 11 admin endpoints, account endpoints, and security hardening."""

from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    ChatMessage,
    Food,
    MealItem,
    MealLog,
    Profile,
    ProgressEntry,
    User,
    WaterLog,
    WeeklyPlan,
)
from app.scripts.ingest_knowledge import ingest_knowledge_base
from app.scripts.seed import seed_database
from app.services.embeddings import FakeEmbeddingClient


def _register_user(client: TestClient, *, email: str, name: str = "Member") -> str:
    res = client.post(
        "/auth/register",
        json={"email": email, "password": "Password1", "name": name},
    )
    assert res.status_code == 201
    return res.json()["user"]["id"]


def test_admin_routes_require_auth_401(client: TestClient) -> None:
    """All /admin/* routes return 401 when unauthenticated."""
    assert client.get("/admin/stats").status_code == 401
    assert client.get("/admin/foods").status_code == 401
    assert (
        client.post(
            "/admin/foods",
            json={
                "name": "Oats",
                "kcal100g": 389,
                "protein100g": 16,
                "carbs100g": 66,
                "fat100g": 7,
            },
        ).status_code
        == 401
    )
    assert (
        client.put(
            "/admin/foods/missing",
            json={
                "name": "Oats",
                "kcal100g": 389,
                "protein100g": 16,
                "carbs100g": 66,
                "fat100g": 7,
            },
        ).status_code
        == 401
    )
    assert client.delete("/admin/foods/missing").status_code == 401


def test_admin_routes_forbidden_403_for_normal_user(client: TestClient) -> None:
    """All /admin/* routes return 403 for standard 'user' accounts."""
    _register_user(client, email="regular@fitcoach.app")

    assert client.get("/admin/stats").status_code == 403
    assert client.get("/admin/foods").status_code == 403
    assert (
        client.post(
            "/admin/foods",
            json={
                "name": "Oats",
                "kcal100g": 389,
                "protein100g": 16,
                "carbs100g": 66,
                "fat100g": 7,
            },
        ).status_code
        == 403
    )
    assert (
        client.put(
            "/admin/foods/id1",
            json={
                "name": "Oats",
                "kcal100g": 389,
                "protein100g": 16,
                "carbs100g": 66,
                "fat100g": 7,
            },
        ).status_code
        == 403
    )
    assert client.delete("/admin/foods/id1").status_code == 403


def test_admin_stats_with_seeded_admin(client: TestClient, db_session: Session) -> None:
    """Seeded admin retrieves platform metrics and 14-day signup series."""
    seed_database(db_session, environment="test")
    login = client.post(
        "/auth/login",
        json={"email": "admin@fitcoach.app", "password": "Admin@1234"},
    )
    assert login.status_code == 200

    res = client.get("/admin/stats")
    assert res.status_code == 200
    stats = res.json()
    assert stats["totalUsers"] >= 2
    assert stats["mealsLogged"] >= 120
    assert stats["avgKcalPerMeal"] > 0
    assert stats["totalFoods"] >= 80
    assert len(stats["signupsPerDay"]) == 14
    assert sum(day["count"] for day in stats["signupsPerDay"]) >= 2


def test_admin_food_crud_pagination_and_preserves_meal_items_on_delete(
    client: TestClient,
    db_session: Session,
) -> None:
    """Admin can paginate, add, update, and delete foods (MealItems set food_id=NULL)."""
    seed_database(db_session, environment="test")
    client.post(
        "/auth/login",
        json={"email": "admin@fitcoach.app", "password": "Admin@1234"},
    )

    page1 = client.get("/admin/foods?page=1&pageSize=5&search=paneer")
    assert page1.status_code == 200
    assert page1.json()["total"] >= 3
    assert len(page1.json()["items"]) <= 5

    created = client.post(
        "/admin/foods",
        json={
            "name": "Quinoa Khichdi Mix",
            "category": "Grains",
            "kcal100g": 340,
            "protein100g": 13.5,
            "carbs100g": 60.0,
            "fat100g": 4.2,
            "defaultServingGrams": 120,
        },
    )
    assert created.status_code == 201
    food_id = created.json()["id"]

    updated = client.put(
        f"/admin/foods/{food_id}",
        json={
            "name": "Quinoa Khichdi Mix",
            "category": "Indian Grains",
            "kcal100g": 350,
            "protein100g": 14.0,
            "carbs100g": 61.0,
            "fat100g": 4.5,
        },
    )
    assert updated.status_code == 200
    assert updated.json()["kcal100g"] == 350.0
    assert updated.json()["category"] == "Indian Grains"

    # Log a meal referencing this food, then delete the food as admin
    meal = client.post(
        "/meals",
        json={
            "mealType": "lunch",
            "items": [{"foodId": food_id, "name": "Quinoa Khichdi Mix", "grams": 100}],
        },
    ).json()
    item_id = meal["items"][0]["id"]

    del_res = client.delete(f"/admin/foods/{food_id}")
    assert del_res.status_code == 200
    assert db_session.get(Food, food_id) is None

    db_session.expire_all()
    preserved_item = db_session.get(MealItem, item_id)
    assert preserved_item is not None
    assert preserved_item.food_id is None
    assert preserved_item.kcal == 350.0


def test_admin_food_validation_and_duplicate_409(
    client: TestClient,
    db_session: Session,
) -> None:
    """Admin food creation enforces 0..900 kcal bounds and 409 on duplicate normalized names."""
    seed_database(db_session, environment="test")
    client.post(
        "/auth/login",
        json={"email": "admin@fitcoach.app", "password": "Admin@1234"},
    )

    bad_kcal = client.post(
        "/admin/foods",
        json={
            "name": "Impossible Oil",
            "kcal100g": 950,
            "protein100g": 0,
            "carbs100g": 0,
            "fat100g": 100,
        },
    )
    assert bad_kcal.status_code == 422

    dup_res = client.post(
        "/admin/foods",
        json={
            "name": "Dal Tadka!!",
            "kcal100g": 118,
            "protein100g": 6.4,
            "carbs100g": 15.2,
            "fat100g": 3.6,
        },
    )
    assert dup_res.status_code == 409


def test_account_endpoints_require_auth_401(client: TestClient) -> None:
    """All /account/* routes require an authenticated user."""
    assert (
        client.put(
            "/account/password",
            json={"currentPassword": "Password1", "newPassword": "Password2"},
        ).status_code
        == 401
    )
    assert client.get("/account/export").status_code == 401
    assert client.request("DELETE", "/account", json={"confirm": "DELETE"}).status_code == 401


def test_change_password_wrong_current_400_and_success(client: TestClient) -> None:
    """Wrong currentPassword returns 400; valid password change works for subsequent logins."""
    _register_user(client, email="pwchange@fitcoach.app")

    wrong = client.put(
        "/account/password",
        json={"currentPassword": "WrongPass9", "newPassword": "NewPassword2"},
    )
    assert wrong.status_code == 400
    assert wrong.json() == {"detail": "Current password is incorrect."}

    ok = client.put(
        "/account/password",
        json={"currentPassword": "Password1", "newPassword": "NewPassword2"},
    )
    assert ok.status_code == 200

    client.post("/auth/logout")
    assert (
        client.post(
            "/auth/login",
            json={"email": "pwchange@fitcoach.app", "password": "Password1"},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/auth/login",
            json={"email": "pwchange@fitcoach.app", "password": "NewPassword2"},
        ).status_code
        == 200
    )


def test_account_export_contains_only_own_data_without_password_hash(
    client: TestClient,
    db_session: Session,
) -> None:
    """GET /account/export returns downloadable JSON scoped to current user with no secrets."""
    seed_database(db_session, environment="test")
    ingest_knowledge_base(db_session, embedding_client=FakeEmbeddingClient())

    # User A sets up profile, meal, water, weight, plan, and chat
    _register_user(client, email="exporta@fitcoach.app", name="Export A")
    client.put(
        "/profile",
        json={
            "age": 26,
            "gender": "male",
            "heightCm": 175,
            "weightKg": 74,
            "activityLevel": "moderate",
            "goal": "lose",
            "dietType": "non_veg",
            "allergies": [],
        },
    )
    client.post("/meals", json={"mealType": "breakfast", "items": [{"name": "Idli", "grams": 150}]})
    client.post("/water", json={"amountMl": 500})
    client.post("/progress/weight", json={"weightKg": 73.5})
    client.post("/plans/generate", json={})
    client.post("/coach/chat", json={"message": "Protein tips for breakfast"})

    res = client.get("/account/export")
    assert res.status_code == 200
    assert "attachment;" in res.headers["content-disposition"]
    assert "password_hash" not in res.text
    assert "passwordHash" not in res.text

    exported = res.json()
    assert exported["user"]["email"] == "exporta@fitcoach.app"
    assert exported["profile"] is not None
    assert len(exported["meals"]) == 1
    assert len(exported["water"]) == 1
    assert len(exported["weights"]) == 1
    assert len(exported["plans"]) == 1
    assert len(exported["chatHistory"]) == 2
    # Must NOT include seeded demo@fitcoach.app data
    assert "demo@fitcoach.app" not in res.text


def test_delete_account_requires_confirm_and_cascades_all_data(
    client: TestClient,
    db_session: Session,
) -> None:
    """DELETE /account requires confirm='DELETE', wipes all user data, and clears cookies."""
    seed_database(db_session, environment="test")
    ingest_knowledge_base(db_session, embedding_client=FakeEmbeddingClient())

    user_id = _register_user(client, email="wipe@fitcoach.app", name="Wipe Me")
    client.put(
        "/profile",
        json={
            "age": 26,
            "gender": "male",
            "heightCm": 175,
            "weightKg": 74,
            "activityLevel": "moderate",
            "goal": "lose",
            "dietType": "non_veg",
            "allergies": [],
        },
    )
    client.post("/meals", json={"mealType": "lunch", "items": [{"name": "Banana", "grams": 100}]})
    client.post("/water", json={"amountMl": 250})
    client.post(
        "/progress/weight",
        json={"date": (datetime.now(UTC) - timedelta(days=1)).date().isoformat(), "weightKg": 74},
    )
    client.post("/plans/generate", json={})
    client.post("/coach/chat", json={"message": "Hydration tips"})

    bad_confirm = client.request("DELETE", "/account", json={"confirm": "no"})
    assert bad_confirm.status_code == 422

    deleted = client.request("DELETE", "/account", json={"confirm": "DELETE"})
    assert deleted.status_code == 200
    assert "access_token=" in ";".join(deleted.headers.get_list("set-cookie"))
    assert client.get("/auth/me").status_code == 401

    db_session.expire_all()
    assert db_session.get(User, user_id) is None
    assert db_session.scalar(select(Profile).where(Profile.user_id == user_id)) is None
    assert db_session.scalars(select(MealLog).where(MealLog.user_id == user_id)).all() == []
    assert db_session.scalars(select(WaterLog).where(WaterLog.user_id == user_id)).all() == []
    assert (
        db_session.scalars(select(ProgressEntry).where(ProgressEntry.user_id == user_id)).all()
        == []
    )
    assert db_session.scalars(select(WeeklyPlan).where(WeeklyPlan.user_id == user_id)).all() == []
    assert db_session.scalars(select(ChatMessage).where(ChatMessage.user_id == user_id)).all() == []


def test_security_headers_and_oversize_body_guard(client: TestClient) -> None:
    """Responses include hardening headers and >6 MB Content-Length is rejected with 413."""
    health = client.get("/health")
    assert health.status_code == 200
    assert health.headers["X-Content-Type-Options"] == "nosniff"
    assert health.headers["X-Frame-Options"] == "DENY"
    assert health.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"

    oversize = client.post(
        "/auth/login",
        headers={"Content-Length": str(7 * 1024 * 1024)},
        json={"email": "a@b.com", "password": "Password1"},
    )
    assert oversize.status_code == 413
