"""Tests for Part 5 nutrition lookup service, USDA caching, and GET /foods."""

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import Food, FoodSource
from app.scripts.seed import seed_database
from app.services.nutrition_lookup import calculate_item, match_food, normalize


def test_normalize_food_name() -> None:
    """normalize() lowercases, removes punctuation, and strips filler portion words."""
    assert normalize("  Roti (Whole Wheat)!! ") == "roti whole wheat"
    assert normalize("2 bowls of Dal Tadka") == "dal tadka"
    assert normalize("1 plate Paneer Butter Masala") == "paneer butter masala"
    assert normalize("   ") == ""


def test_match_food_exact_seeded_food(db_session: Session) -> None:
    """Exact normalized lookup resolves seeded Indian staples."""
    seed_database(db_session, environment="test")

    roti = match_food(db_session, "Roti (Whole Wheat)")
    dal = match_food(db_session, "1 bowl of Dal Tadka")

    assert roti is not None and roti.name == "Roti (Whole Wheat)"
    assert dal is not None and dal.name == "Dal Tadka"


def test_match_food_fuzzy_trigram(db_session: Session) -> None:
    """Minor typos like 'paneer butter masalaa' match via trigram similarity."""
    seed_database(db_session, environment="test")

    matched = match_food(db_session, "paneer butter masalaa")
    assert matched is not None
    assert matched.name == "Paneer Butter Masala"


def test_match_food_unknown_returns_none_without_usda_key(
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Unknown foods return None when USDA_API_KEY is unset."""
    seed_database(db_session, environment="test")
    monkeypatch.setattr(settings, "USDA_API_KEY", "")

    assert match_food(db_session, "unicorn galaxy smoothie") is None


def test_match_food_usda_fallback_and_db_caching(
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """USDA hit is saved to foods(source='usda') so subsequent lookups skip network."""
    monkeypatch.setattr(settings, "USDA_API_KEY", "test-usda-key")
    call_count = 0

    def handler(request: httpx.Request) -> httpx.Response:
        nonlocal call_count
        call_count += 1
        assert request.url.params["query"] == "buckwheat groats"
        assert request.url.params["api_key"] == "test-usda-key"
        return httpx.Response(
            200,
            json={
                "foods": [
                    {
                        "description": "Buckwheat groats, roasted, dry",
                        "foodCategory": "Cereal Grains",
                        "foodNutrients": [
                            {"nutrientNumber": "208", "unitName": "KCAL", "value": 346},
                            {"nutrientNumber": "203", "value": 11.7},
                            {"nutrientNumber": "205", "value": 75.0},
                            {"nutrientNumber": "204", "value": 2.7},
                        ],
                    }
                ]
            },
        )

    transport = httpx.MockTransport(handler)
    first = match_food(db_session, "buckwheat groats", usda_transport=transport)
    assert first is not None
    assert first.source == FoodSource.USDA
    assert first.kcal_100g == 346.0
    assert first.protein_100g == 11.7
    assert call_count == 1

    # Second lookup must hit the PostgreSQL/SQLite foods cache without hitting USDA again
    second = match_food(db_session, "buckwheat groats", usda_transport=transport)
    assert second is not None
    assert second.id == first.id
    assert call_count == 1
    assert db_session.scalar(select(Food).where(Food.id == first.id)) is not None


def test_match_food_usda_failure_returns_none(
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Network timeouts or 5xx errors from USDA return None safely without crashing."""
    monkeypatch.setattr(settings, "USDA_API_KEY", "test-usda-key")

    def failing_handler(_request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectTimeout("USDA timed out")

    transport = httpx.MockTransport(failing_handler)
    result = match_food(db_session, "mystery dragonfruit bar", usda_transport=transport)
    assert result is None


def test_calculate_item_math(db_session: Session) -> None:
    """calculate_item scales per-100g values to grams rounded to 1 decimal place."""
    food = Food(
        name="Test Roti",
        name_normalized="test roti",
        kcal_100g=297.0,
        protein_100g=9.8,
        carbs_100g=56.0,
        fat_100g=3.7,
    )
    db_session.add(food)
    db_session.flush()

    scaled = calculate_item(food, 75.0)
    assert scaled.kcal == 222.8
    assert scaled.protein == 7.4
    assert scaled.carbs == 42.0
    assert scaled.fat == 2.8


def test_foods_endpoint_requires_auth(client: TestClient) -> None:
    """GET /foods requires an authenticated session."""
    assert client.get("/foods?search=roti").status_code == 401


def test_foods_endpoint_searches_seeded_items_and_enforces_limit(
    client: TestClient,
    db_session: Session,
) -> None:
    """GET /foods returns seeded roti/dal with per-100g fields and enforces limit <= 25."""
    seed_database(db_session, environment="test")
    client.post(
        "/auth/register",
        json={"email": "foodie@fitcoach.app", "password": "Password1"},
    )

    roti_res = client.get("/foods?search=roti")
    assert roti_res.status_code == 200
    roti_items = roti_res.json()
    assert len(roti_items) >= 1
    first = roti_items[0]
    assert "roti" in first["name"].lower()
    assert {"id", "name", "kcal100g", "protein100g", "carbs100g", "fat100g"}.issubset(first)

    dal_res = client.get("/foods?search=dal")
    assert dal_res.status_code == 200
    assert any("dal" in item["name"].lower() for item in dal_res.json())

    limited_res = client.get("/foods?limit=3")
    assert limited_res.status_code == 200
    assert len(limited_res.json()) == 3

    too_many = client.get("/foods?limit=50")
    assert too_many.status_code == 422
    assert "limit" in too_many.json()["errors"]
