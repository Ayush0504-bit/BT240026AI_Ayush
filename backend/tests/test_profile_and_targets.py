"""Tests for Part 4 nutrition targets calculator and /profile endpoints."""

import pytest
from fastapi.testclient import TestClient

from app.models import ActivityLevel, FitnessGoal, Gender
from app.services.targets import (
    ACTIVITY_FACTORS,
    apply_goal,
    calculate_bmr,
    calculate_tdee,
    compute_nutrition_targets,
    enforce_calorie_floor,
    split_macros,
)


def test_bmr_male_and_female_match_frontend() -> None:
    """calculate_bmr matches the exact numbers tested in frontend/nutrition.test.ts."""
    male_bmr = calculate_bmr(weight_kg=75, height_cm=175, age=25, gender=Gender.MALE)
    female_bmr = calculate_bmr(weight_kg=60, height_cm=162, age=28, gender=Gender.FEMALE)

    assert male_bmr == 1724
    assert female_bmr == 1312


@pytest.mark.parametrize(
    ("activity_level", "expected_factor", "expected_tdee"),
    [
        (ActivityLevel.SEDENTARY, 1.2, 1920),
        (ActivityLevel.LIGHT, 1.375, 2200),
        (ActivityLevel.MODERATE, 1.55, 2480),
        (ActivityLevel.ACTIVE, 1.725, 2760),
        (ActivityLevel.VERY_ACTIVE, 1.9, 3040),
    ],
)
def test_tdee_all_activity_factors(
    activity_level: ActivityLevel,
    expected_factor: float,
    expected_tdee: int,
) -> None:
    """calculate_tdee applies all 5 PAL multipliers identically to the frontend."""
    assert ACTIVITY_FACTORS[activity_level] == expected_factor
    assert calculate_tdee(1600, activity_level) == expected_tdee


@pytest.mark.parametrize(
    ("goal", "expected_calories"),
    [
        (FitnessGoal.LOSE, 1750),
        (FitnessGoal.MAINTAIN, 2200),
        (FitnessGoal.GAIN, 2500),
    ],
)
def test_apply_goal_all_goals(goal: FitnessGoal, expected_calories: int) -> None:
    """apply_goal subtracts 450 for lose, keeps 0 for maintain, adds 300 for gain."""
    assert apply_goal(2200, goal) == expected_calories


def test_calorie_floor_applied_flag() -> None:
    """enforce_calorie_floor enforces 1200 (female) and 1500 (male) and reports flag."""
    assert enforce_calorie_floor(980, Gender.FEMALE) == (1200, True)
    assert enforce_calorie_floor(1350, Gender.FEMALE) == (1350, False)
    assert enforce_calorie_floor(1150, Gender.MALE) == (1500, True)
    assert enforce_calorie_floor(1850, Gender.MALE) == (1850, False)


def test_compute_nutrition_targets_full_pipeline_with_floor() -> None:
    """Full target pipeline matches frontend calculation including calorieFloorApplied."""
    result = compute_nutrition_targets(
        age=30,
        gender=Gender.FEMALE,
        height_cm=160,
        weight_kg=55,
        activity_level=ActivityLevel.SEDENTARY,
        goal=FitnessGoal.LOSE,
    )

    assert result.bmr == 1239
    assert result.tdee == 1487
    assert result.target_kcal == 1200
    assert result.protein == 99
    assert result.calorie_floor_applied is True


@pytest.mark.parametrize(
    ("target_kcal", "weight_kg"),
    [
        (1500, 62),
        (2000, 74),
        (2200, 70),
        (2800, 82),
    ],
)
def test_macro_calories_sum_within_tolerance(target_kcal: int, weight_kg: float) -> None:
    """Protein*4 + Carbs*4 + Fat*9 equals target_kcal within 4 kcal rounding tolerance."""
    macros = split_macros(target_kcal, weight_kg)
    macro_kcal = (macros.protein * 4) + (macros.carbs * 4) + (macros.fat * 9)
    assert abs(macro_kcal - target_kcal) <= 4


def test_get_profile_404_before_onboarding(client: TestClient) -> None:
    """GET /profile returns 404 before a user creates their profile."""
    client.post(
        "/auth/register",
        json={"email": "new@fitcoach.app", "password": "Password1", "name": "New"},
    )
    assert client.get("/auth/me").json()["hasProfile"] is False

    res = client.get("/profile")
    assert res.status_code == 404
    assert "detail" in res.json()


def test_put_profile_creates_then_updates_and_updates_auth_me(client: TestClient) -> None:
    """PUT /profile creates profile, normalizes allergies, updates targets, flips hasProfile."""
    client.post(
        "/auth/register",
        json={"email": "priya@fitcoach.app", "password": "Password1", "name": "Priya"},
    )

    # First save: female cutting -> triggers 1200 kcal floor
    create_res = client.put(
        "/profile",
        json={
            "age": 30,
            "gender": "female",
            "heightCm": 160,
            "weightKg": 55,
            "goalWeightKg": 52,
            "activityLevel": "sedentary",
            "goal": "lose",
            "dietType": "vegetarian",
            "allergies": [" Peanuts ", "DAIRY", "peanuts", "  "],
            "units": "metric",
        },
    )
    assert create_res.status_code == 200
    created = create_res.json()
    assert created["targetKcal"] == 1200
    assert created["calorieFloorApplied"] is True
    assert created["allergies"] == ["peanuts", "dairy"]
    assert created["goalWeightKg"] == 52.0
    assert client.get("/auth/me").json()["hasProfile"] is True

    # Second save: update goal to gain muscle & higher activity -> floor no longer needed
    update_res = client.put(
        "/profile",
        json={
            "age": 30,
            "gender": "female",
            "heightCm": 160,
            "weightKg": 58,
            "activityLevel": "active",
            "goal": "gain",
            "dietType": "high_protein",
            "allergies": ["Soy"],
        },
    )
    assert update_res.status_code == 200
    updated = update_res.json()
    assert updated["targetKcal"] > 1200
    assert updated["calorieFloorApplied"] is False
    assert updated["allergies"] == ["soy"]
    assert updated["dietType"] == "high_protein"
    assert updated["goalWeightKg"] == 52.0


def test_profile_invalid_measurements_return_422(client: TestClient) -> None:
    """Invalid age/height/weight measurements fail with structured 422 errors."""
    client.post(
        "/auth/register",
        json={"email": "invalid@fitcoach.app", "password": "Password1"},
    )

    res = client.put(
        "/profile",
        json={
            "age": 10,
            "gender": "male",
            "heightCm": 175,
            "weightKg": 72,
            "activityLevel": "moderate",
            "goal": "maintain",
            "dietType": "balanced",
            "allergies": [],
        },
    )
    assert res.status_code == 422
    assert "age" in res.json()["errors"]


def test_profile_requires_authentication_401(client: TestClient) -> None:
    """GET /profile and PUT /profile return 401 when unauthenticated."""
    assert client.get("/profile").status_code == 401
    assert (
        client.put(
            "/profile",
            json={
                "age": 25,
                "gender": "male",
                "heightCm": 175,
                "weightKg": 72,
                "activityLevel": "moderate",
                "goal": "maintain",
                "dietType": "non_veg",
                "allergies": [],
            },
        ).status_code
        == 401
    )


def test_profile_is_isolated_per_user(client: TestClient) -> None:
    """A signed-in user can never see another user's saved profile."""
    client.post(
        "/auth/register",
        json={"email": "usera@fitcoach.app", "password": "Password1", "name": "User A"},
    )
    client.put(
        "/profile",
        json={
            "age": 25,
            "gender": "male",
            "heightCm": 175,
            "weightKg": 75,
            "activityLevel": "moderate",
            "goal": "maintain",
            "dietType": "non_veg",
            "allergies": [],
        },
    )
    client.post("/auth/logout")

    # Log in as User B who has no profile yet
    client.post(
        "/auth/register",
        json={"email": "userb@fitcoach.app", "password": "Password1", "name": "User B"},
    )
    assert client.get("/profile").status_code == 404
