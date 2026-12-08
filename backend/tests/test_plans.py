"""Tests for Part 8 weekly plan generation, validation retries, fallback, swap, and workouts."""

import json

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import DietType, PlanStatus, WeeklyPlan
from app.repositories.profile_repository import get_profile_by_user_id
from app.scripts.seed import seed_database
from app.services.llm import LLMClient
from app.services.plan_generator import (
    build_fallback_weekly_plan,
    generate_weekly_plan_data,
    validate_generated_plan,
)


def _setup_user_with_profile(
    client: TestClient,
    *,
    email: str,
    diet_type: str = "vegetarian",
    allergies: list[str] | None = None,
) -> tuple[str, dict]:
    """Register user, save profile, and return (user_id, profile_json)."""
    reg = client.post(
        "/auth/register",
        json={"email": email, "password": "Password1", "name": "Plan Tester"},
    ).json()
    prof = client.put(
        "/profile",
        json={
            "age": 27,
            "gender": "male",
            "heightCm": 175,
            "weightKg": 74,
            "activityLevel": "moderate",
            "goal": "lose",
            "dietType": diet_type,
            "allergies": allergies or [],
        },
    ).json()
    return reg["user"]["id"], prof


def _build_valid_llm_plan_json(
    *,
    day_breakfast_item: tuple[str, float] = ("Idli", 300),
    day_lunch_item: tuple[str, float] = ("Chole Masala", 400),
    day_snack_item: tuple[str, float] = ("Roasted Chana", 110),
    day_dinner_item: tuple[str, float] = ("Rajma Masala", 460),
    title_override: str | None = None,
) -> str:
    """Build a valid 7-day LLM JSON response using seeded foods near ~2050 kcal/day."""
    days = []
    for day_idx in range(7):
        days.append(
            {
                "dayIndex": day_idx,
                "meals": [
                    {
                        "mealType": "breakfast",
                        "title": title_override or "Idli Plate",
                        "description": "Steamed idli",
                        "ingredients": [
                            {"name": day_breakfast_item[0], "grams": day_breakfast_item[1]}
                        ],
                    },
                    {
                        "mealType": "lunch",
                        "title": "Chole Bowl",
                        "description": "Spiced chole",
                        "ingredients": [{"name": day_lunch_item[0], "grams": day_lunch_item[1]}],
                    },
                    {
                        "mealType": "snack",
                        "title": "Roasted Chana Snack",
                        "description": "Crunchy snack",
                        "ingredients": [{"name": day_snack_item[0], "grams": day_snack_item[1]}],
                    },
                    {
                        "mealType": "dinner",
                        "title": "Rajma Bowl",
                        "description": "Protein-rich rajma",
                        "ingredients": [{"name": day_dinner_item[0], "grams": day_dinner_item[1]}],
                    },
                ],
                "workout": (
                    {
                        "title": "Rest Day",
                        "focus": "Recovery",
                        "durationMin": 0,
                        "isRestDay": True,
                        "exercises": [],
                    }
                    if day_idx in {2, 5, 6}
                    else {
                        "title": "Full Body Strength",
                        "focus": "Strength",
                        "durationMin": 40,
                        "isRestDay": False,
                        "exercises": [
                            {"name": "Squats", "sets": 3, "reps": "12", "restSeconds": 60},
                            {"name": "Push-Ups", "sets": 3, "reps": "10", "restSeconds": 60},
                        ],
                    }
                ),
            }
        )
    return json.dumps({"days": days})


class ScriptedLLMClient(LLMClient):
    """Test double that records received prompts and replays scripted responses."""

    def __init__(self, responses: list[str]) -> None:
        self.responses = list(responses)
        self.prompts: list[str] = []

    def analyze_image(self, image_bytes: bytes, mime: str, prompt: str) -> str:
        _ = (image_bytes, mime, prompt)
        return "{}"

    def generate_json(self, prompt: str) -> str:
        self.prompts.append(prompt)
        idx = min(len(self.prompts) - 1, len(self.responses) - 1)
        return self.responses[idx]


def test_plans_require_authentication_401(client: TestClient) -> None:
    """All /plans endpoints reject unauthenticated requests with 401."""
    assert client.post("/plans/generate", json={}).status_code == 401
    assert client.get("/plans/current").status_code == 401
    assert client.post("/plans/meals/abc/swap").status_code == 401
    assert (
        client.patch("/plans/workouts/abc/progress", json={"completedIndexes": [0]}).status_code
        == 401
    )
    assert client.post("/plans/workouts/abc/complete").status_code == 401


def test_generate_plan_requires_profile_400(client: TestClient) -> None:
    """Generating a plan before onboarding returns a friendly 400 error."""
    client.post(
        "/auth/register",
        json={"email": "noprof@fitcoach.app", "password": "Password1"},
    )
    res = client.post("/plans/generate", json={})
    assert res.status_code == 400


def test_valid_llm_plan_accepted_and_computes_server_nutrition(
    client: TestClient,
    db_session: Session,
) -> None:
    """Controllable valid LLM plan passes validation, sets source='llm', and fills 7 days."""
    seed_database(db_session, environment="test")
    user_id, profile_json = _setup_user_with_profile(
        client,
        email="llmvalid@fitcoach.app",
        diet_type="vegetarian",
    )
    profile = get_profile_by_user_id(db_session, user_id)
    assert profile is not None

    fake_llm = ScriptedLLMClient([_build_valid_llm_plan_json()])
    generated = generate_weekly_plan_data(
        db_session,
        profile=profile,
        diet_type=DietType.VEGETARIAN,
        allergies=[],
        cuisine="Indian",
        workout_days=4,
        equipment="home",
        llm_client=fake_llm,
    )

    assert generated.source == "llm"
    assert len(fake_llm.prompts) == 1
    assert len(generated.days) == 7
    assert "Indian" in fake_llm.prompts[0]
    assert (
        validate_generated_plan(
            generated.days,
            target_kcal=profile_json["targetKcal"],
            diet_type=DietType.VEGETARIAN,
            allergies=[],
            unknown_ingredients=0,
        )
        == []
    )


def test_kcal_drift_triggers_regeneration(
    client: TestClient,
    db_session: Session,
) -> None:
    """Calories outside +/-10% fail validation, regenerate with feedback, then succeed."""
    seed_database(db_session, environment="test")
    user_id, _ = _setup_user_with_profile(client, email="drift@fitcoach.app")
    profile = get_profile_by_user_id(db_session, user_id)
    assert profile is not None

    too_high_json = _build_valid_llm_plan_json(day_dinner_item=("Paneer Butter Masala", 900))
    fixed_json = _build_valid_llm_plan_json()

    fake_llm = ScriptedLLMClient([too_high_json, fixed_json])
    generated = generate_weekly_plan_data(
        db_session,
        profile=profile,
        diet_type=DietType.VEGETARIAN,
        allergies=[],
        llm_client=fake_llm,
    )

    assert len(fake_llm.prompts) == 2
    assert "outside +/-10%" in fake_llm.prompts[1]
    assert generated.source == "llm"


def test_allergen_triggers_regeneration_including_synonyms(
    client: TestClient,
    db_session: Session,
) -> None:
    """Allergen synonym ('groundnut' for 'peanut') triggers regeneration cleanly."""
    seed_database(db_session, environment="test")
    user_id, _ = _setup_user_with_profile(
        client,
        email="peanut@fitcoach.app",
        allergies=["peanut"],
    )
    profile = get_profile_by_user_id(db_session, user_id)
    assert profile is not None

    sneaky_peanut_plan = _build_valid_llm_plan_json(title_override="Groundnut Poha")
    safe_plan = _build_valid_llm_plan_json()

    fake_llm = ScriptedLLMClient([sneaky_peanut_plan, safe_plan])
    generated = generate_weekly_plan_data(
        db_session,
        profile=profile,
        diet_type=DietType.VEGETARIAN,
        allergies=["peanut"],
        llm_client=fake_llm,
    )

    assert len(fake_llm.prompts) == 2
    assert "Allergen 'groundnut'" in fake_llm.prompts[1]
    assert generated.source == "llm"


def test_vegetarian_diet_violation_detected_and_regenerated(
    client: TestClient,
    db_session: Session,
) -> None:
    """Meat or egg items inside a vegetarian plan fail validation and regenerate."""
    seed_database(db_session, environment="test")
    user_id, _ = _setup_user_with_profile(
        client,
        email="vegrule@fitcoach.app",
        diet_type="vegetarian",
    )
    profile = get_profile_by_user_id(db_session, user_id)
    assert profile is not None

    meat_plan = _build_valid_llm_plan_json(day_lunch_item=("Grilled Chicken Breast", 350))
    veg_plan = _build_valid_llm_plan_json()

    fake_llm = ScriptedLLMClient([meat_plan, veg_plan])
    generated = generate_weekly_plan_data(
        db_session,
        profile=profile,
        diet_type=DietType.VEGETARIAN,
        allergies=[],
        llm_client=fake_llm,
    )

    assert len(fake_llm.prompts) == 2
    assert "Diet rule (vegetarian)" in fake_llm.prompts[1]
    assert generated.source == "llm"


def test_malformed_llm_json_retries_twice_then_falls_back(
    client: TestClient,
    db_session: Session,
) -> None:
    """Malformed LLM responses retry twice (3 calls total) and fall back to DB plan."""
    seed_database(db_session, environment="test")
    user_id, _ = _setup_user_with_profile(client, email="fallback@fitcoach.app")
    profile = get_profile_by_user_id(db_session, user_id)
    assert profile is not None

    bad_llm = ScriptedLLMClient(["not valid json", "{still broken}", "[]"])
    generated = generate_weekly_plan_data(
        db_session,
        profile=profile,
        diet_type=DietType.VEGETARIAN,
        allergies=["dairy"],
        llm_client=bad_llm,
    )

    assert len(bad_llm.prompts) == 3
    assert generated.source == "fallback"
    assert len(generated.days) == 7


@pytest.mark.parametrize(
    ("diet_type", "target_kcal", "allergies"),
    [
        (DietType.VEGETARIAN, 1600, ["peanuts"]),
        (DietType.VEGAN, 2000, ["soy"]),
        (DietType.EGGETARIAN, 1850, ["dairy"]),
        (DietType.NON_VEG, 2600, []),
    ],
)
def test_fallback_plan_passes_its_own_validator(
    db_session: Session,
    diet_type: DietType,
    target_kcal: int,
    allergies: list[str],
) -> None:
    """Rule-based fallback plan always passes calorie, diet, and allergy checks."""
    seed_database(db_session, environment="test")
    fallback = build_fallback_weekly_plan(
        db_session,
        target_kcal=target_kcal,
        diet_type=diet_type,
        allergies=allergies,
        workout_days=4,
        equipment="home",
    )

    assert fallback.source == "fallback"
    assert len(fallback.days) == 7
    assert (
        validate_generated_plan(
            fallback.days,
            target_kcal=target_kcal,
            diet_type=diet_type,
            allergies=allergies,
            unknown_ingredients=0,
        )
        == []
    )


def test_generate_stores_7_days_and_archives_previous_plan(
    client: TestClient,
    db_session: Session,
) -> None:
    """POST /plans/generate stores 7 days, archives old plan, and GET /plans/current returns it."""
    seed_database(db_session, environment="test")
    user_id, _ = _setup_user_with_profile(client, email="archive@fitcoach.app")

    assert client.get("/plans/current").status_code == 404

    first_res = client.post(
        "/plans/generate",
        json={"workoutDays": 4, "equipment": "home"},
    )
    assert first_res.status_code == 200
    first_plan = first_res.json()
    assert len(first_plan["days"]) == 7
    assert all(day["withinTarget"] is True for day in first_plan["days"])
    assert "kcalDifferencePercent" in first_plan["days"][0]

    second_res = client.post(
        "/plans/generate",
        json={"workoutDays": 5, "equipment": "gym"},
    )
    assert second_res.status_code == 200
    second_plan = second_res.json()
    assert second_plan["id"] != first_plan["id"]

    current = client.get("/plans/current").json()
    assert current["id"] == second_plan["id"]

    db_plans = db_session.scalars(select(WeeklyPlan).where(WeeklyPlan.user_id == user_id)).all()
    statuses = {p.id: p.status for p in db_plans}
    assert statuses[first_plan["id"]] == PlanStatus.ARCHIVED
    assert statuses[second_plan["id"]] == PlanStatus.ACTIVE


def test_swap_plan_meal_keeps_meal_type_and_calorie_range(
    client: TestClient,
    db_session: Session,
) -> None:
    """POST /plans/meals/{id}/swap swaps to same mealType within +/-15% kcal."""
    seed_database(db_session, environment="test")
    _setup_user_with_profile(client, email="swap@fitcoach.app", diet_type="non_veg")

    plan = client.post("/plans/generate", json={"workoutDays": 4}).json()
    original_lunch = next(m for m in plan["days"][0]["meals"] if m["mealType"] == "lunch")

    swapped_res = client.post(f"/plans/meals/{original_lunch['id']}/swap")
    assert swapped_res.status_code == 200
    swapped = swapped_res.json()

    assert swapped["id"] == original_lunch["id"]
    assert swapped["mealType"] == "lunch"
    assert swapped["title"] != original_lunch["title"]
    assert 0.85 * original_lunch["kcal"] <= swapped["kcal"] <= 1.15 * original_lunch["kcal"]


def test_plan_meal_items_work_directly_in_log_meal_endpoint(
    client: TestClient,
    db_session: Session,
) -> None:
    """Items returned on a PlanMeal work directly when posted to POST /meals ('Log this meal')."""
    seed_database(db_session, environment="test")
    _setup_user_with_profile(client, email="logplan@fitcoach.app")

    plan = client.post("/plans/generate", json={}).json()
    breakfast = plan["days"][0]["meals"][0]
    assert len(breakfast["items"]) >= 1
    assert breakfast["items"][0]["foodId"] is not None

    log_res = client.post(
        "/meals",
        json={
            "mealType": breakfast["mealType"],
            "items": breakfast["items"],
        },
    )
    assert log_res.status_code == 201
    assert log_res.json()["totals"]["kcal"] == pytest.approx(breakfast["kcal"], abs=1.0)


def test_workout_progress_and_idempotent_complete(
    client: TestClient,
    db_session: Session,
) -> None:
    """PATCH progress saves checked exercises; POST complete sets completedAt idempotently."""
    seed_database(db_session, environment="test")
    _setup_user_with_profile(client, email="workout@fitcoach.app")

    plan = client.post("/plans/generate", json={"workoutDays": 4}).json()
    active_workout = next(d["workout"] for d in plan["days"] if not d["workout"]["isRestDay"])

    prog_res = client.patch(
        f"/plans/workouts/{active_workout['id']}/progress",
        json={"completedIndexes": [2, 0, 0, 99]},
    )
    assert prog_res.status_code == 200
    assert prog_res.json()["completedIndexes"] == [0, 2]
    assert prog_res.json()["completedAt"] is None

    first_complete = client.post(f"/plans/workouts/{active_workout['id']}/complete")
    assert first_complete.status_code == 200
    completed_at = first_complete.json()["completedAt"]
    assert completed_at is not None

    # Idempotent repeat call preserves original completedAt
    second_complete = client.post(f"/plans/workouts/{active_workout['id']}/complete")
    assert second_complete.status_code == 200
    assert second_complete.json()["completedAt"] == completed_at


def test_cross_user_plan_meal_and_workout_access_404(
    client: TestClient,
    db_session: Session,
) -> None:
    """Users cannot swap another user's plan meal or update/complete another's workout."""
    seed_database(db_session, environment="test")
    _setup_user_with_profile(client, email="plana@fitcoach.app")
    plan = client.post("/plans/generate", json={}).json()
    meal_id = plan["days"][0]["meals"][0]["id"]
    workout_id = plan["days"][0]["workout"]["id"]
    client.post("/auth/logout")

    _setup_user_with_profile(client, email="planb@fitcoach.app")
    assert client.get("/plans/current").status_code == 404
    assert client.post(f"/plans/meals/{meal_id}/swap").status_code == 404
    assert (
        client.patch(
            f"/plans/workouts/{workout_id}/progress",
            json={"completedIndexes": [0]},
        ).status_code
        == 404
    )
    assert client.post(f"/plans/workouts/{workout_id}/complete").status_code == 404
