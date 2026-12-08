"""Idempotent database seed script for dev/test environments.

Usage (from /backend):
    python -m app.scripts.seed
"""

import re
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import SessionLocal
from app.core.security import hash_password
from app.models import (
    ActivityLevel,
    DietType,
    FitnessGoal,
    Food,
    FoodSource,
    Gender,
    MealItem,
    MealLog,
    MealType,
    Profile,
    ProgressEntry,
    UnitSystem,
    User,
    UserRole,
    WaterLog,
)
from app.scripts.seed_foods_data import SEED_FOODS
from app.services.targets import compute_nutrition_targets


def normalize_food_name(name: str) -> str:
    """Normalize a food name for deduplication and trigram search."""
    return re.sub(r"[^a-z0-9]+", " ", name.lower()).strip()


def compute_profile_targets(
    *,
    age: int,
    gender: Gender,
    height_cm: float,
    weight_kg: float,
    activity_level: ActivityLevel,
    goal: FitnessGoal,
) -> tuple[int, int, int, int]:
    """Compute (target_kcal, target_protein, target_carbs, target_fat) via shared targets logic."""
    targets = compute_nutrition_targets(
        age=age,
        gender=gender,
        height_cm=height_cm,
        weight_kg=weight_kg,
        activity_level=activity_level,
        goal=goal,
    )
    return targets.target_kcal, targets.protein, targets.carbs, targets.fat


def _scale_100g(per_100g: float, grams: float) -> float:
    return round((per_100g * grams) / 100.0, 1)


def _seed_foods(db: Session) -> tuple[dict[str, Food], int]:
    """Insert missing seed foods and return a normalized-name lookup dictionary."""
    existing_foods = db.scalars(select(Food)).all()
    foods_by_norm = {food.name_normalized: food for food in existing_foods}
    inserted = 0

    for entry in SEED_FOODS:
        norm = normalize_food_name(entry["name"])
        if norm in foods_by_norm:
            continue

        food = Food(
            name=entry["name"],
            name_normalized=norm,
            category=entry["category"],
            source=FoodSource.SEED,
            kcal_100g=entry["kcal_100g"],
            protein_100g=entry["protein_100g"],
            carbs_100g=entry["carbs_100g"],
            fat_100g=entry["fat_100g"],
            default_serving_grams=entry["default_serving_grams"],
        )
        db.add(food)
        foods_by_norm[norm] = food
        inserted += 1

    db.flush()
    return foods_by_norm, inserted


def _seed_dev_users(db: Session) -> tuple[User, int]:
    """Ensure demo@fitcoach.app and admin@fitcoach.app exist for local development."""
    inserted_users = 0

    demo_user = db.scalar(select(User).where(User.email == "demo@fitcoach.app"))
    if demo_user is None:
        demo_user = User(
            email="demo@fitcoach.app",
            password_hash=hash_password("Demo@1234"),
            name="Aarav Sharma",
            role=UserRole.USER,
        )
        db.add(demo_user)
        db.flush()
        inserted_users += 1

    if demo_user.profile is None:
        target_kcal, protein, carbs, fat = compute_profile_targets(
            age=26,
            gender=Gender.MALE,
            height_cm=175.0,
            weight_kg=74.5,
            activity_level=ActivityLevel.MODERATE,
            goal=FitnessGoal.LOSE,
        )
        db.add(
            Profile(
                user_id=demo_user.id,
                age=26,
                gender=Gender.MALE,
                height_cm=175.0,
                weight_kg=74.5,
                goal_weight_kg=70.0,
                activity_level=ActivityLevel.MODERATE,
                goal=FitnessGoal.LOSE,
                diet_type=DietType.NON_VEG,
                allergies=["Peanuts"],
                units=UnitSystem.METRIC,
                timezone="Asia/Kolkata",
                target_kcal=target_kcal,
                target_protein=protein,
                target_carbs=carbs,
                target_fat=fat,
            )
        )

    admin_user = db.scalar(select(User).where(User.email == "admin@fitcoach.app"))
    if admin_user is None:
        admin_user = User(
            email="admin@fitcoach.app",
            password_hash=hash_password("Admin@1234"),
            name="FitCoach Admin",
            role=UserRole.ADMIN,
        )
        db.add(admin_user)
        db.flush()
        inserted_users += 1

    if admin_user.profile is None:
        target_kcal, protein, carbs, fat = compute_profile_targets(
            age=30,
            gender=Gender.FEMALE,
            height_cm=165.0,
            weight_kg=62.0,
            activity_level=ActivityLevel.ACTIVE,
            goal=FitnessGoal.MAINTAIN,
        )
        db.add(
            Profile(
                user_id=admin_user.id,
                age=30,
                gender=Gender.FEMALE,
                height_cm=165.0,
                weight_kg=62.0,
                goal_weight_kg=62.0,
                activity_level=ActivityLevel.ACTIVE,
                goal=FitnessGoal.MAINTAIN,
                diet_type=DietType.BALANCED,
                allergies=[],
                units=UnitSystem.METRIC,
                timezone="Asia/Kolkata",
                target_kcal=target_kcal,
                target_protein=protein,
                target_carbs=carbs,
                target_fat=fat,
            )
        )

    db.flush()
    return demo_user, inserted_users


def _seed_demo_history(
    db: Session,
    demo_user: User,
    foods_by_norm: dict[str, Food],
) -> dict[str, int]:
    """Seed 30 days of weight entries, meal logs, and water intake for demo@fitcoach.app."""
    today = date.today()
    counts = {"weights": 0, "meals": 0, "water": 0}

    existing_weight_dates = set(
        db.scalars(select(ProgressEntry.entry_date).where(ProgressEntry.user_id == demo_user.id))
    )
    existing_meal_dates = {
        dt.date()
        for dt in db.scalars(select(MealLog.logged_at).where(MealLog.user_id == demo_user.id))
    }
    existing_water_dates = {
        dt.date()
        for dt in db.scalars(select(WaterLog.logged_at).where(WaterLog.user_id == demo_user.id))
    }

    meal_templates = [
        [
            (MealType.BREAKFAST, 8, [("kanda poha", 180.0), ("boiled egg", 100.0)]),
            (
                MealType.LUNCH,
                13,
                [("roti whole wheat", 105.0), ("dal tadka", 180.0), ("curd plain dahi", 120.0)],
            ),
            (MealType.SNACK, 17, [("banana", 115.0), ("roasted makhana fox nuts", 30.0)]),
            (
                MealType.DINNER,
                20,
                [("indian chicken curry", 200.0), ("steamed basmati rice", 150.0)],
            ),
        ],
        [
            (MealType.BREAKFAST, 8, [("idli", 150.0), ("sambar", 160.0)]),
            (
                MealType.LUNCH,
                13,
                [
                    ("rajma masala", 200.0),
                    ("steamed basmati rice", 160.0),
                    ("kachumber salad", 100.0),
                ],
            ),
            (MealType.SNACK, 17, [("greek yogurt plain", 150.0), ("apple", 140.0)]),
            (MealType.DINNER, 20, [("paneer butter masala", 150.0), ("chapati phulka", 95.0)]),
        ],
        [
            (MealType.BREAKFAST, 8, [("moong dal chilla", 150.0), ("curd plain dahi", 100.0)]),
            (MealType.LUNCH, 13, [("chole masala", 190.0), ("chapati phulka", 100.0)]),
            (MealType.SNACK, 17, [("roasted chana", 40.0), ("masala chai with milk sugar", 150.0)]),
            (
                MealType.DINNER,
                20,
                [
                    ("grilled chicken breast", 160.0),
                    ("cooked brown rice", 150.0),
                    ("steamed broccoli", 100.0),
                ],
            ),
        ],
    ]

    for day_offset in range(29, -1, -1):
        entry_day = today - timedelta(days=day_offset)

        # 1. Weight progress entry (gradual 1.5 kg downward trend over 30 days)
        if entry_day not in existing_weight_dates:
            progress_fraction = (29 - day_offset) / 29.0
            weight_kg = round(76.0 - (1.5 * progress_fraction) + ((day_offset % 3 - 1) * 0.1), 1)
            db.add(
                ProgressEntry(
                    user_id=demo_user.id,
                    weight_kg=weight_kg,
                    entry_date=entry_day,
                    note="Morning weigh-in" if day_offset % 7 == 0 else None,
                )
            )
            counts["weights"] += 1

        # 2. Meals for the day (all nutrition computed from foods table)
        if entry_day not in existing_meal_dates:
            day_plan = meal_templates[day_offset % len(meal_templates)]
            for meal_type, hour, food_specs in day_plan:
                logged_at = datetime(
                    entry_day.year, entry_day.month, entry_day.day, hour, 30, tzinfo=UTC
                )
                meal_items: list[MealItem] = []
                total_kcal = 0.0
                total_protein = 0.0
                total_carbs = 0.0
                total_fat = 0.0

                for food_key, grams in food_specs:
                    food = foods_by_norm[food_key]
                    kcal = _scale_100g(food.kcal_100g, grams)
                    protein = _scale_100g(food.protein_100g, grams)
                    carbs = _scale_100g(food.carbs_100g, grams)
                    fat = _scale_100g(food.fat_100g, grams)

                    total_kcal = round(total_kcal + kcal, 1)
                    total_protein = round(total_protein + protein, 1)
                    total_carbs = round(total_carbs + carbs, 1)
                    total_fat = round(total_fat + fat, 1)

                    meal_items.append(
                        MealItem(
                            food_id=food.id,
                            name=food.name,
                            grams=grams,
                            kcal=kcal,
                            protein=protein,
                            carbs=carbs,
                            fat=fat,
                            confidence=0.92,
                        )
                    )

                db.add(
                    MealLog(
                        user_id=demo_user.id,
                        photo_url="",
                        meal_type=meal_type,
                        logged_at=logged_at,
                        total_kcal=total_kcal,
                        total_protein=total_protein,
                        total_carbs=total_carbs,
                        total_fat=total_fat,
                        items=meal_items,
                    )
                )
                counts["meals"] += 1

        # 3. Water logs (4 entries per day)
        if entry_day not in existing_water_dates:
            water_amounts = [500, 500, 500, 500 if day_offset % 2 == 0 else 750]
            for idx, amount in enumerate(water_amounts):
                db.add(
                    WaterLog(
                        user_id=demo_user.id,
                        amount_ml=amount,
                        logged_at=datetime(
                            entry_day.year,
                            entry_day.month,
                            entry_day.day,
                            9 + idx * 3,
                            0,
                            tzinfo=UTC,
                        ),
                    )
                )
                counts["water"] += 1

    db.flush()
    return counts


def seed_database(db: Session, *, environment: str | None = None) -> dict[str, int]:
    """Seed foods, dev accounts, and 30 days of demo history idempotently."""
    active_env = (environment or settings.ENVIRONMENT).lower()
    if active_env == "prod":
        raise RuntimeError(
            "Seed script refused to run because ENVIRONMENT=prod (demo/dev data only)."
        )

    foods_by_norm, foods_added = _seed_foods(db)
    demo_user, users_added = _seed_dev_users(db)
    history_counts = _seed_demo_history(db, demo_user, foods_by_norm)
    db.commit()

    return {
        "foods_added": foods_added,
        "users_added": users_added,
        "weights_added": history_counts["weights"],
        "meals_added": history_counts["meals"],
        "water_added": history_counts["water"],
    }


def main() -> None:
    """CLI entrypoint for `python -m app.scripts.seed`."""
    with SessionLocal() as db:
        summary = seed_database(db)
    print(f"Seed complete: {summary}")


if __name__ == "__main__":
    main()
