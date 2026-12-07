"""Business logic for account password updates, JSON data export, and account deletion."""

from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.security import hash_password, verify_password
from app.models import ChatMessage, MealLog, PlanDay, ProgressEntry, User, WaterLog, WeeklyPlan
from app.schemas.admin_account import ChangePasswordRequest


def change_user_password(
    db: Session,
    user: User,
    payload: ChangePasswordRequest,
) -> None:
    """Verify currentPassword (400 if invalid) and replace the stored bcrypt hash."""
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )

    user.password_hash = hash_password(payload.new_password)
    db.commit()


def export_user_data(db: Session, user: User) -> dict[str, Any]:
    """Assemble a complete JSON export strictly scoped to `user.id` (never password_hash)."""
    profile = user.profile
    profile_data = (
        {
            "age": profile.age,
            "gender": profile.gender.value,
            "heightCm": profile.height_cm,
            "weightKg": profile.weight_kg,
            "goalWeightKg": profile.goal_weight_kg,
            "activityLevel": profile.activity_level.value,
            "goal": profile.goal.value,
            "dietType": profile.diet_type.value,
            "allergies": list(profile.allergies or []),
            "units": profile.units.value,
            "timezone": profile.timezone,
            "targetKcal": profile.target_kcal,
            "targetProtein": profile.target_protein,
            "targetCarbs": profile.target_carbs,
            "targetFat": profile.target_fat,
            "updatedAt": profile.updated_at.isoformat(),
        }
        if profile is not None
        else None
    )

    meals = list(
        db.scalars(
            select(MealLog)
            .options(selectinload(MealLog.items))
            .where(MealLog.user_id == user.id)
            .order_by(MealLog.logged_at.asc())
        ).all()
    )
    meals_data = [
        {
            "id": meal.id,
            "mealType": meal.meal_type.value,
            "photoUrl": meal.photo_url,
            "loggedAt": meal.logged_at.isoformat(),
            "totals": {
                "kcal": meal.total_kcal,
                "protein": meal.total_protein,
                "carbs": meal.total_carbs,
                "fat": meal.total_fat,
            },
            "items": [
                {
                    "id": item.id,
                    "foodId": item.food_id,
                    "name": item.name,
                    "grams": item.grams,
                    "kcal": item.kcal,
                    "protein": item.protein,
                    "carbs": item.carbs,
                    "fat": item.fat,
                    "confidence": item.confidence,
                }
                for item in meal.items
            ],
        }
        for meal in meals
    ]

    water_logs = list(
        db.scalars(
            select(WaterLog).where(WaterLog.user_id == user.id).order_by(WaterLog.logged_at.asc())
        ).all()
    )
    water_data = [
        {"id": w.id, "amountMl": w.amount_ml, "loggedAt": w.logged_at.isoformat()}
        for w in water_logs
    ]

    weights = list(
        db.scalars(
            select(ProgressEntry)
            .where(ProgressEntry.user_id == user.id)
            .order_by(ProgressEntry.entry_date.asc())
        ).all()
    )
    weights_data = [
        {
            "id": entry.id,
            "date": entry.entry_date.isoformat(),
            "weightKg": entry.weight_kg,
            "note": entry.note,
        }
        for entry in weights
    ]

    plans = list(
        db.scalars(
            select(WeeklyPlan)
            .options(
                selectinload(WeeklyPlan.days).selectinload(PlanDay.meals),
                selectinload(WeeklyPlan.days).selectinload(PlanDay.workout),
            )
            .where(WeeklyPlan.user_id == user.id)
            .order_by(WeeklyPlan.created_at.asc())
        ).all()
    )
    plans_data = [
        {
            "id": plan.id,
            "startDate": plan.start_date.isoformat(),
            "status": plan.status.value,
            "targetsSnapshot": plan.targets_snapshot,
            "createdAt": plan.created_at.isoformat(),
            "days": [
                {
                    "dayIndex": day.day_index,
                    "totalKcal": day.total_kcal,
                    "meals": [
                        {
                            "mealType": m.meal_type.value,
                            "title": m.title,
                            "kcal": m.kcal,
                            "protein": m.protein,
                            "carbs": m.carbs,
                            "fat": m.fat,
                            "items": m.items,
                        }
                        for m in day.meals
                    ],
                    "workout": (
                        {
                            "title": day.workout.title,
                            "durationMin": day.workout.duration_min,
                            "isRestDay": day.workout.is_rest_day,
                            "completedIndexes": day.workout.completed_indexes,
                            "completedAt": (
                                day.workout.completed_at.isoformat()
                                if day.workout.completed_at
                                else None
                            ),
                        }
                        if day.workout
                        else None
                    ),
                }
                for day in sorted(plan.days, key=lambda d: d.day_index)
            ],
        }
        for plan in plans
    ]

    chats = list(
        db.scalars(
            select(ChatMessage)
            .where(ChatMessage.user_id == user.id)
            .order_by(ChatMessage.created_at.asc())
        ).all()
    )
    chat_data = [
        {
            "id": msg.id,
            "role": msg.role.value,
            "content": msg.content,
            "sources": msg.sources,
            "feedback": msg.feedback.value if msg.feedback else None,
            "createdAt": msg.created_at.isoformat(),
        }
        for msg in chats
    ]

    return {
        "exportedAt": datetime.now(UTC).isoformat(),
        "user": {
            "id": user.id,
            "email": user.email,
            "name": user.name,
            "role": user.role.value,
            "createdAt": user.created_at.isoformat(),
        },
        "profile": profile_data,
        "meals": meals_data,
        "water": water_data,
        "weights": weights_data,
        "plans": plans_data,
        "chatHistory": chat_data,
    }


def delete_user_account(db: Session, user: User) -> None:
    """Permanently delete a user and rely on FK cascades to wipe all child records."""
    db.delete(user)
    db.commit()
