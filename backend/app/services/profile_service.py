"""Business logic for reading and upserting user profiles with nutrition targets."""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models import Profile, UnitSystem, User
from app.repositories.profile_repository import get_profile_by_user_id, save_profile
from app.schemas.profile import ProfileResponse, ProfileUpsertRequest
from app.services.targets import compute_nutrition_targets


def _to_profile_response(profile: Profile) -> ProfileResponse:
    """Map an ORM Profile to ProfileResponse, deriving BMR/TDEE/calorieFloorApplied."""
    targets = compute_nutrition_targets(
        age=profile.age,
        gender=profile.gender,
        height_cm=profile.height_cm,
        weight_kg=profile.weight_kg,
        activity_level=profile.activity_level,
        goal=profile.goal,
    )
    return ProfileResponse(
        user_id=profile.user_id,
        age=profile.age,
        gender=profile.gender,
        height_cm=profile.height_cm,
        weight_kg=profile.weight_kg,
        goal_weight_kg=profile.goal_weight_kg,
        activity_level=profile.activity_level,
        goal=profile.goal,
        diet_type=profile.diet_type,
        allergies=profile.allergies,
        units=profile.units,
        timezone=profile.timezone,
        target_kcal=profile.target_kcal,
        target_protein=profile.target_protein,
        target_carbs=profile.target_carbs,
        target_fat=profile.target_fat,
        bmr=targets.bmr,
        tdee=targets.tdee,
        calorie_floor_applied=targets.calorie_floor_applied,
        updated_at=profile.updated_at,
    )


def get_user_profile(db: Session, user: User) -> ProfileResponse:
    """Return the signed-in user's profile, or raise 404 if onboarding is incomplete."""
    profile = get_profile_by_user_id(db, user.id)
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found. Complete onboarding first.",
        )
    return _to_profile_response(profile)


def upsert_user_profile(
    db: Session,
    user: User,
    payload: ProfileUpsertRequest,
) -> ProfileResponse:
    """Create or update the signed-in user's profile and recompute daily targets."""
    targets = compute_nutrition_targets(
        age=payload.age,
        gender=payload.gender,
        height_cm=payload.height_cm,
        weight_kg=payload.weight_kg,
        activity_level=payload.activity_level,
        goal=payload.goal,
    )

    profile = get_profile_by_user_id(db, user.id)
    fields_set = payload.model_fields_set

    if profile is None:
        profile = Profile(
            user_id=user.id,
            age=payload.age,
            gender=payload.gender,
            height_cm=payload.height_cm,
            weight_kg=payload.weight_kg,
            goal_weight_kg=payload.goal_weight_kg,
            activity_level=payload.activity_level,
            goal=payload.goal,
            diet_type=payload.diet_type,
            allergies=payload.allergies,
            units=payload.units or UnitSystem.METRIC,
            timezone=payload.timezone or "Asia/Kolkata",
            target_kcal=targets.target_kcal,
            target_protein=targets.protein,
            target_carbs=targets.carbs,
            target_fat=targets.fat,
        )
    else:
        profile.age = payload.age
        profile.gender = payload.gender
        profile.height_cm = payload.height_cm
        profile.weight_kg = payload.weight_kg
        if "goal_weight_kg" in fields_set:
            profile.goal_weight_kg = payload.goal_weight_kg
        profile.activity_level = payload.activity_level
        profile.goal = payload.goal
        profile.diet_type = payload.diet_type
        profile.allergies = payload.allergies
        if payload.units is not None:
            profile.units = payload.units
        if payload.timezone is not None:
            profile.timezone = payload.timezone
        profile.target_kcal = targets.target_kcal
        profile.target_protein = targets.protein
        profile.target_carbs = targets.carbs
        profile.target_fat = targets.fat

    saved = save_profile(db, profile)
    return _to_profile_response(saved)
