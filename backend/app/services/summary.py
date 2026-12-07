"""Pure template-based weekly/range summary generator (reusable by progress & automations)."""


def build_weekly_summary(
    *,
    avg_kcal: int,
    target_kcal: int,
    protein_goal_days: int,
    days_on_target: int,
    total_days: int,
    logged_days: int,
    current_streak: int,
    workouts_completed: int,
    weight_change_kg: float,
) -> str:
    """Build a human-friendly progress summary string strictly from numeric stats (no LLM)."""
    if logged_days == 0 and workouts_completed == 0 and weight_change_kg == 0:
        return (
            f"No meals or workouts logged in the last {total_days} days yet. "
            "Log your first meal to start building your streak!"
        )

    parts: list[str] = [
        f"You averaged {avg_kcal:,} kcal/day (target {target_kcal:,} kcal)",
        f"hit your protein goal on {protein_goal_days} of {total_days} days",
        f"stayed within target calories on {days_on_target} of {total_days} days",
    ]

    if workouts_completed > 0:
        workout_word = "workout" if workouts_completed == 1 else "workouts"
        parts.append(f"completed {workouts_completed} {workout_word}")

    if current_streak > 0:
        parts.append(f"and hold a {current_streak}-day streak")

    sentence = ", ".join(parts) + "."

    if weight_change_kg < 0:
        sentence += f" Weight changed by {weight_change_kg:.1f} kg over this period."
    elif weight_change_kg > 0:
        sentence += f" Weight changed by +{weight_change_kg:.1f} kg over this period."

    return sentence
