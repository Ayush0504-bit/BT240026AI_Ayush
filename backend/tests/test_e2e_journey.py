"""End-to-end API user journey test walking the full product flow with mock providers."""

import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy.orm import Session

from app.core.config import settings
from app.scripts.ingest_knowledge import ingest_knowledge_base
from app.scripts.seed import seed_database


def _make_sample_jpeg() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (96, 96), color=(140, 190, 95)).save(buf, format="JPEG")
    return buf.getvalue()


def test_full_user_journey_e2e_with_mock_providers(
    client: TestClient,
    db_session: Session,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Walk register -> profile -> analyze -> save -> dashboard -> plan -> progress -> coach."""
    monkeypatch.setattr(settings, "LLM_PROVIDER", "mock")
    monkeypatch.setattr(settings, "STORAGE_BACKEND", "local")
    monkeypatch.setattr(settings, "EMBEDDING_PROVIDER", "fake")

    seed_database(db_session, environment="test")
    ingest_summary = ingest_knowledge_base(db_session)
    assert ingest_summary["chunks_inserted"] > 0

    headers = {"X-Timezone": "Asia/Kolkata"}

    # 1. Register new account (cookies set, hasProfile=False)
    reg = client.post(
        "/auth/register",
        headers=headers,
        json={"name": "Journey User", "email": "journey@fitcoach.app", "password": "Password1"},
    )
    assert reg.status_code == 201
    assert reg.json()["user"]["hasProfile"] is False

    # 2. Onboarding profile & server target calculation
    prof = client.put(
        "/profile",
        headers=headers,
        json={
            "age": 28,
            "gender": "male",
            "heightCm": 178,
            "weightKg": 76.0,
            "goalWeightKg": 72.0,
            "activityLevel": "moderate",
            "goal": "lose",
            "dietType": "vegetarian",
            "allergies": ["Peanuts"],
            "timezone": "Asia/Kolkata",
        },
    )
    assert prof.status_code == 200
    assert prof.json()["targetKcal"] >= 1500

    # 3. Analyze meal photo with mock LLM vision + local upload storage
    analyze = client.post(
        "/meals/analyze",
        headers=headers,
        files={"file": ("lunch.jpg", _make_sample_jpeg(), "image/jpeg")},
    )
    assert analyze.status_code == 200
    analyzed = analyze.json()
    assert analyzed["photoUrl"].startswith("/uploads/")
    assert len(analyzed["items"]) >= 1

    # 4. Lookup food autocomplete and save confirmed meal
    roti_list = client.get("/foods", headers=headers, params={"search": "roti", "limit": 5})
    assert roti_list.status_code == 200 and len(roti_list.json()) >= 1
    roti = roti_list.json()[0]

    saved_meal = client.post(
        "/meals",
        headers=headers,
        json={
            "photoUrl": analyzed["photoUrl"],
            "mealType": "lunch",
            "items": [{"foodId": roti["id"], "name": roti["name"], "grams": 140}],
        },
    )
    assert saved_meal.status_code == 201
    meal_kcal = saved_meal.json()["totals"]["kcal"]
    assert meal_kcal > 0

    # 5. Dashboard reflects logged meal, streak, and water add/undo
    dash = client.get("/dashboard/today", headers=headers)
    assert dash.status_code == 200
    assert dash.json()["consumedKcal"] == pytest.approx(meal_kcal, rel=0.01)
    assert dash.json()["streakDays"] >= 1

    w_add = client.post("/water", headers=headers, json={"amountMl": 300})
    assert w_add.status_code == 200 and w_add.json()["totalMl"] == 300
    w_undo = client.delete(f"/water/{w_add.json()['id']}", headers=headers)
    assert w_undo.status_code == 200 and w_undo.json()["totalMl"] == 0

    # 6. Generate 7-day plan, swap one meal, tick & complete workout
    plan_resp = client.post(
        "/plans/generate",
        headers=headers,
        json={"workoutDays": 4, "equipment": "home"},
    )
    assert plan_resp.status_code == 200
    plan = plan_resp.json()
    assert len(plan["days"]) == 7

    first_meal_id = plan["days"][0]["meals"][0]["id"]
    swap = client.post(f"/plans/meals/{first_meal_id}/swap", headers=headers)
    assert swap.status_code == 200

    workout_day = next(d for d in plan["days"] if not d["workout"]["isRestDay"])
    w_id = workout_day["workout"]["id"]
    assert (
        client.patch(
            f"/plans/workouts/{w_id}/progress",
            headers=headers,
            json={"completedIndexes": [0]},
        ).status_code
        == 200
    )
    complete = client.post(f"/plans/workouts/{w_id}/complete", headers=headers)
    assert complete.status_code == 200 and complete.json()["completedAt"] is not None

    # 7. Log body weight and fetch 7-day progress analytics
    wt = client.post(
        "/progress/weight",
        headers=headers,
        json={"weightKg": 75.2, "note": "Week 1 check-in"},
    )
    assert wt.status_code == 200

    prog = client.get("/progress", headers=headers, params={"range": "7d"})
    assert prog.status_code == 200
    prog_data = prog.json()
    assert prog_data["workoutsCompleted"] >= 1
    assert len(prog_data["weightEntries"]) == 1
    assert isinstance(prog_data["summary"], str) and len(prog_data["summary"]) > 0

    # 8. Coach RAG chat + feedback + export + logout
    chat = client.post(
        "/coach/chat",
        headers=headers,
        json={"message": "Give me protein and hydration advice."},
    )
    assert chat.status_code == 200
    chat_msg = chat.json()
    assert len(chat_msg["sources"]) >= 1

    fb = client.post(
        f"/coach/messages/{chat_msg['id']}/feedback",
        headers=headers,
        json={"value": "up"},
    )
    assert fb.status_code == 200 and fb.json()["feedback"] == "up"

    export = client.get("/account/export", headers=headers)
    assert export.status_code == 200
    assert client.post("/auth/logout", headers=headers).status_code == 200
