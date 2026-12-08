"""Tests for Part 6 meals CRUD, AI vision pipeline, image safety, and LLM clients."""

import json
from io import BytesIO
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import MealLog
from app.scripts.seed import seed_database
from app.services.llm import AnthropicLLMClient, GeminiLLMClient, LLMClient
from app.services.storage import LocalStorageBackend
from app.services.vision import MAX_IMAGE_BYTES, analyze_meal_photo


def _make_jpeg_bytes(
    *,
    width: int = 400,
    height: int = 300,
    with_exif: bool = False,
) -> bytes:
    """Generate real valid JPEG bytes in memory (optionally with EXIF tags)."""
    img = Image.new("RGB", (width, height), color=(120, 180, 90))
    buf = BytesIO()
    if with_exif:
        exif = Image.Exif()
        exif[0x010E] = "GPS Secret Camera Note"
        img.save(buf, format="JPEG", exif=exif)
    else:
        img.save(buf, format="JPEG")
    return buf.getvalue()


def test_meals_endpoints_require_authentication_401(client: TestClient) -> None:
    """All meal endpoints require a valid signed-in session cookie."""
    jpeg_bytes = _make_jpeg_bytes()
    assert (
        client.post(
            "/meals/analyze",
            files={"file": ("plate.jpg", jpeg_bytes, "image/jpeg")},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/meals",
            json={"mealType": "lunch", "items": [{"name": "Dal Tadka", "grams": 150}]},
        ).status_code
        == 401
    )
    assert client.get("/meals").status_code == 401
    assert client.put("/meals/nonexistent", json={"mealType": "dinner"}).status_code == 401
    assert client.delete("/meals/nonexistent").status_code == 401


def test_analyze_meal_returns_draft_strips_exif_and_caps_size(
    client: TestClient,
    db_session: Session,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """POST /meals/analyze sanitizes photos, stores locally, and returns unsaved draft."""
    seed_database(db_session, environment="test")
    monkeypatch.setattr(
        "app.services.vision.get_storage_backend",
        lambda: LocalStorageBackend(base_dir=tmp_path, public_prefix="/uploads"),
    )

    client.post(
        "/auth/register",
        json={"email": "chef@fitcoach.app", "password": "Password1"},
    )
    big_jpeg = _make_jpeg_bytes(width=1800, height=1200, with_exif=True)

    res = client.post(
        "/meals/analyze",
        files={"file": ("plate.jpg", big_jpeg, "image/jpeg")},
        data={"mealType": "lunch"},
    )

    assert res.status_code == 200
    body = res.json()
    assert body["photoUrl"].startswith("/uploads/")
    assert len(body["items"]) == 3
    first = body["items"][0]
    assert first["unmatched"] is False
    assert first["foodId"] is not None
    assert first["kcal100g"] > 0
    assert body["totals"]["kcal"] > 0

    # Draft must NOT have created any MealLog row for the signed-in user
    chef_id = client.get("/auth/me").json()["id"]
    assert db_session.scalars(select(MealLog).where(MealLog.user_id == chef_id)).all() == []

    # Stored image must be <= 1280px and have no EXIF tags
    saved_files = list(tmp_path.iterdir())
    assert len(saved_files) == 1
    with Image.open(saved_files[0]) as stored_img:
        assert max(stored_img.size) <= 1280
        assert len(stored_img.getexif()) == 0


def test_analyze_unmatched_food_lowers_confidence_and_flags(
    db_session: Session,
    tmp_path: Path,
) -> None:
    """Unmatched detections stay in the draft with unmatched=True and lowered confidence."""

    class UnmatchedMockLLM(LLMClient):
        def analyze_image(self, image_bytes: bytes, mime: str, prompt: str) -> str:
            _ = (image_bytes, mime, prompt)
            payload = '{"items":[{"name":"Galactic Mystery Dish","grams":140,"confidence":0.92}]}'
            return f"```json\n{payload}\n```"

        def generate_json(self, prompt: str) -> str:
            _ = prompt
            return "{}"

    draft = analyze_meal_photo(
        db_session,
        raw_bytes=_make_jpeg_bytes(),
        llm_client=UnmatchedMockLLM(),
        storage_backend=LocalStorageBackend(base_dir=tmp_path),
    )

    assert len(draft.items) == 1
    item = draft.items[0]
    assert item.unmatched is True
    assert item.food_id is None
    assert item.confidence <= 0.45
    assert item.kcal == 0.0


def test_analyze_rejects_invalid_and_fake_extension_and_oversize_files(
    client: TestClient,
) -> None:
    """Invalid bytes, fake .jpg extensions, and >5 MB uploads are rejected cleanly."""
    client.post(
        "/auth/register",
        json={"email": "safety@fitcoach.app", "password": "Password1"},
    )

    bad_type = client.post(
        "/meals/analyze",
        files={"file": ("notes.txt", b"hello plain text", "text/plain")},
    )
    assert bad_type.status_code == 400
    assert "detail" in bad_type.json()

    fake_jpg = client.post(
        "/meals/analyze",
        files={"file": ("spoofed.jpg", b"not actually a jpeg", "image/jpeg")},
    )
    assert fake_jpg.status_code == 400
    assert "detail" in fake_jpg.json()

    oversize = client.post(
        "/meals/analyze",
        files={"file": ("huge.jpg", b"\xff\xd8\xff" + (b"0" * MAX_IMAGE_BYTES), "image/jpeg")},
    )
    assert oversize.status_code == 413
    assert "detail" in oversize.json()


def test_analyze_malformed_llm_json_retries_once_then_returns_502(
    db_session: Session,
    tmp_path: Path,
) -> None:
    """Invalid LLM JSON retries once, returning 502 if still malformed (or succeeding on retry)."""

    class AlwaysBadLLM(LLMClient):
        def __init__(self) -> None:
            self.calls = 0

        def analyze_image(self, image_bytes: bytes, mime: str, prompt: str) -> str:
            _ = (image_bytes, mime, prompt)
            self.calls += 1
            return "Sorry, I cannot parse this plate."

        def generate_json(self, prompt: str) -> str:
            _ = prompt
            return "{}"

    bad_llm = AlwaysBadLLM()
    from fastapi import HTTPException

    with pytest.raises(HTTPException) as exc_info:
        analyze_meal_photo(
            db_session,
            raw_bytes=_make_jpeg_bytes(),
            llm_client=bad_llm,
            storage_backend=LocalStorageBackend(base_dir=tmp_path),
        )
    assert exc_info.value.status_code == 502
    assert exc_info.value.detail == "We couldn't analyze this photo, please try again"
    assert bad_llm.calls == 2


def test_analyze_succeeds_when_retry_returns_valid_fenced_json(
    db_session: Session,
    tmp_path: Path,
) -> None:
    """If attempt 1 returns malformed JSON and attempt 2 returns valid fenced JSON, it succeeds."""
    seed_database(db_session, environment="test")

    class FlakyThenGoodLLM(LLMClient):
        def __init__(self) -> None:
            self.calls = 0

        def analyze_image(self, image_bytes: bytes, mime: str, prompt: str) -> str:
            _ = (image_bytes, mime, prompt)
            self.calls += 1
            if self.calls == 1:
                return "{not json"
            return '```json\n{"items":[{"name":"Dal Tadka","grams":200,"confidence":0.88}]}\n```'

        def generate_json(self, prompt: str) -> str:
            _ = prompt
            return "{}"

    llm = FlakyThenGoodLLM()
    draft = analyze_meal_photo(
        db_session,
        raw_bytes=_make_jpeg_bytes(),
        llm_client=llm,
        storage_backend=LocalStorageBackend(base_dir=tmp_path),
    )
    assert llm.calls == 2
    assert len(draft.items) == 1
    assert draft.totals.kcal == 236.0


def test_save_meal_recomputes_totals_ignoring_tampered_client_numbers(
    client: TestClient,
    db_session: Session,
) -> None:
    """POST /meals always recomputes kcal/macros from foods table, ignoring tampered inputs."""
    seed_database(db_session, environment="test")
    client.post(
        "/auth/register",
        json={"email": "tamper@fitcoach.app", "password": "Password1"},
    )

    roti = client.get("/foods?search=Roti (Whole Wheat)").json()[0]
    res = client.post(
        "/meals",
        json={
            "mealType": "dinner",
            "photoUrl": "/uploads/test.jpg",
            "items": [
                {
                    "foodId": roti["id"],
                    "name": roti["name"],
                    "grams": 100,
                    "kcal": 1,
                    "protein": 999,
                    "carbs": 0,
                    "fat": 0,
                    "confidence": 0.91,
                }
            ],
        },
    )

    assert res.status_code == 201
    saved = res.json()
    assert saved["totals"]["kcal"] == 297.0
    assert saved["totals"]["protein"] == 9.8
    assert saved["items"][0]["kcal"] == 297.0
    assert saved["items"][0]["protein"] == 9.8


def test_save_meal_unknown_food_returns_422(client: TestClient) -> None:
    """POST /meals returns 422 when an item without foodId cannot be matched."""
    client.post(
        "/auth/register",
        json={"email": "unknown@fitcoach.app", "password": "Password1"},
    )

    res = client.post(
        "/meals",
        json={
            "mealType": "snack",
            "items": [{"name": "Alien Space Burger", "grams": 120}],
        },
    )

    assert res.status_code == 422
    assert res.json()["detail"] == "Unknown food: Alien Space Burger, please pick one from the list"


def test_get_meals_respects_user_timezone(
    client: TestClient,
    db_session: Session,
) -> None:
    """GET /meals?date= filters using the user's profile timezone boundaries."""
    seed_database(db_session, environment="test")
    client.post(
        "/auth/register",
        json={"email": "tz@fitcoach.app", "password": "Password1"},
    )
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
            "timezone": "Asia/Kolkata",
        },
    )

    # 2026-12-07 20:00 UTC is 2026-12-08 01:30 IST (+05:30)
    client.post(
        "/meals",
        json={
            "mealType": "snack",
            "loggedAt": "2026-12-07T20:00:00Z",
            "items": [{"name": "Banana", "grams": 100}],
        },
    )

    assert client.get("/meals?date=2026-12-07").json() == []
    dec8 = client.get("/meals?date=2026-12-08").json()
    assert len(dec8) == 1
    assert dec8[0]["totals"]["kcal"] == 89.0


def test_update_and_delete_and_restore_meal(
    client: TestClient,
    db_session: Session,
) -> None:
    """PUT /meals/{id} recalculates totals; DELETE removes it; loggedAt enables Undo."""
    seed_database(db_session, environment="test")
    client.post(
        "/auth/register",
        json={"email": "editor@fitcoach.app", "password": "Password1"},
    )

    created = client.post(
        "/meals",
        json={
            "mealType": "breakfast",
            "loggedAt": "2026-12-07T08:00:00Z",
            "items": [{"name": "Idli", "grams": 100}],
        },
    ).json()
    meal_id = created["id"]
    assert created["totals"]["kcal"] == 146.0

    updated = client.put(
        f"/meals/{meal_id}",
        json={
            "mealType": "lunch",
            "items": [{"name": "Dal Tadka", "grams": 200}],
        },
    )
    assert updated.status_code == 200
    assert updated.json()["mealType"] == "lunch"
    assert updated.json()["totals"]["kcal"] == 236.0

    deleted = client.delete(f"/meals/{meal_id}")
    assert deleted.status_code == 200
    assert client.get("/meals?date=2026-12-07").json() == []

    # Undo restore using the original loggedAt timestamp
    restored = client.post(
        "/meals",
        json={
            "mealType": "lunch",
            "loggedAt": created["loggedAt"],
            "items": [{"name": "Dal Tadka", "grams": 200}],
        },
    )
    assert restored.status_code == 201
    assert len(client.get("/meals?date=2026-12-07").json()) == 1


def test_cross_user_meal_access_returns_404(
    client: TestClient,
    db_session: Session,
) -> None:
    """Users cannot read, update, or delete another user's logged meals."""
    seed_database(db_session, environment="test")
    client.post(
        "/auth/register",
        json={"email": "owner@fitcoach.app", "password": "Password1"},
    )
    created = client.post(
        "/meals",
        json={
            "mealType": "breakfast",
            "loggedAt": "2026-12-07T08:00:00Z",
            "items": [{"name": "Apple", "grams": 150}],
        },
    ).json()
    client.post("/auth/logout")

    client.post(
        "/auth/register",
        json={"email": "intruder@fitcoach.app", "password": "Password1"},
    )
    assert client.get("/meals?date=2026-12-07").json() == []
    assert client.put(f"/meals/{created['id']}", json={"mealType": "dinner"}).status_code == 404
    assert client.delete(f"/meals/{created['id']}").status_code == 404


def test_anthropic_and_gemini_clients_format_and_transient_retry() -> None:
    """Anthropic & Gemini clients send documented headers/bodies and retry once on 503."""
    anthropic_calls = 0

    def anthropic_handler(request: httpx.Request) -> httpx.Response:
        nonlocal anthropic_calls
        anthropic_calls += 1
        assert request.headers["x-api-key"] == "anth-secret"
        assert request.headers["anthropic-version"] == "2023-06-01"
        payload = json.loads(request.content)
        content_blocks = payload["messages"][0]["content"]
        assert content_blocks[0]["type"] == "image"
        assert content_blocks[0]["source"]["type"] == "base64"
        if anthropic_calls == 1:
            return httpx.Response(503, json={"error": "overloaded"})
        return httpx.Response(
            200,
            json={"content": [{"type": "text", "text": '{"items":[]}'}]},
        )

    anth = AnthropicLLMClient(
        api_key="anth-secret",
        transport=httpx.MockTransport(anthropic_handler),
    )
    assert anth.analyze_image(b"img", "image/jpeg", "prompt") == '{"items":[]}'
    assert anthropic_calls == 2

    def gemini_handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["x-goog-api-key"] == "gem-secret"
        assert ":generateContent" in str(request.url)
        payload = json.loads(request.content)
        parts = payload["contents"][0]["parts"]
        assert parts[1]["inlineData"]["mimeType"] == "image/png"
        return httpx.Response(
            200,
            json={"candidates": [{"content": {"parts": [{"text": '{"items":[]}'}]}}]},
        )

    gem = GeminiLLMClient(
        api_key="gem-secret",
        transport=httpx.MockTransport(gemini_handler),
    )
    assert gem.analyze_image(b"img", "image/png", "prompt") == '{"items":[]}'
