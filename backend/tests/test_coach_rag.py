"""Tests for Part 10 knowledge chunking, RAG retrieval, safety guards, and /coach endpoints."""

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ChatFeedback, ChatMessage, ChatRole, KnowledgeChunk
from app.repositories.user_repository import get_user_by_id
from app.scripts.ingest_knowledge import KNOWLEDGE_DIR, chunk_markdown_text, ingest_knowledge_base
from app.scripts.seed import seed_database
from app.services.embeddings import FakeEmbeddingClient
from app.services.llm import LLMClient
from app.services.rag import generate_rag_response, retrieve_relevant_chunks


def _register_onboarded_coach_user(
    client: TestClient,
    *,
    email: str,
    diet_type: str = "vegetarian",
) -> str:
    reg = client.post(
        "/auth/register",
        json={"email": email, "password": "Password1", "name": "Kiran"},
    ).json()
    client.put(
        "/profile",
        json={
            "age": 26,
            "gender": "male",
            "heightCm": 175,
            "weightKg": 74,
            "activityLevel": "moderate",
            "goal": "lose",
            "dietType": diet_type,
            "allergies": [],
        },
    )
    return reg["user"]["id"]


def test_coach_endpoints_require_auth_401(client: TestClient) -> None:
    """All /coach routes require authentication."""
    assert client.post("/coach/chat", json={"message": "Hello"}).status_code == 401
    assert client.get("/coach/history").status_code == 401
    assert client.delete("/coach/history").status_code == 401
    assert client.post("/coach/messages/abc/feedback", json={"value": "up"}).status_code == 401


def test_chunking_and_idempotent_knowledge_ingestion(db_session: Session) -> None:
    """15 guides chunk into ~400-600 char overlapping slices and reload idempotently."""
    guide_files = sorted(KNOWLEDGE_DIR.glob("*.md"))
    assert len(guide_files) == 15

    long_sample = ("Balanced meals with protein and fibre keep energy steady. " * 22).strip()
    chunks = chunk_markdown_text(long_sample, target_chars=500, overlap=80)
    assert len(chunks) >= 2
    assert all(len(c) <= 620 for c in chunks)

    embedder = FakeEmbeddingClient()
    first = ingest_knowledge_base(db_session, embedding_client=embedder)
    second = ingest_knowledge_base(db_session, embedding_client=embedder)

    assert first["guides_loaded"] == 15
    assert first["chunks_inserted"] >= 15
    assert second == first
    assert len(db_session.scalars(select(KnowledgeChunk)).all()) == first["chunks_inserted"]


def test_retrieval_returns_relevant_guide_and_low_similarity_yields_empty(
    db_session: Session,
) -> None:
    """Relevant nutrition questions hit matching guides; off-topic gibberish yields none."""
    embedder = FakeEmbeddingClient()
    ingest_knowledge_base(db_session, embedding_client=embedder)

    hits = retrieve_relevant_chunks(
        db_session,
        question="What vegetarian protein sources and paneer snacks help hit protein?",
        embedding_client=embedder,
    )
    assert len(hits) >= 1
    titles = {h.title.lower() for h in hits}
    assert any("protein" in t or "snack" in t for t in titles)

    unrelated = retrieve_relevant_chunks(
        db_session,
        question="quantum astrophysics neutron star warp telescope",
        embedding_client=embedder,
        min_similarity=0.30,
    )
    assert unrelated == []


def test_low_similarity_returns_honest_not_sure_reply(
    client: TestClient,
    db_session: Session,
) -> None:
    """When no chunks pass threshold, coach answers honestly instead of hallucinating."""
    embedder = FakeEmbeddingClient()
    ingest_knowledge_base(db_session, embedding_client=embedder)
    user_id = _register_onboarded_coach_user(client, email="unsure@fitcoach.app")
    user = get_user_by_id(db_session, user_id)
    assert user is not None

    answer, sources, _ = generate_rag_response(
        db_session,
        user=user,
        question="quantum astrophysics neutron star warp telescope",
        embedding_client=embedder,
        min_similarity=0.35,
    )
    assert "not sure" in answer.lower()
    assert sources == []


def test_rag_prompt_includes_remaining_calories_and_safety_instructions(
    client: TestClient,
    db_session: Session,
) -> None:
    """RAG prompt includes live remaining kcal, protein, calorie floor, and non-medical note."""
    seed_database(db_session, environment="test")
    ingest_knowledge_base(db_session, embedding_client=FakeEmbeddingClient())
    user_id = _register_onboarded_coach_user(client, email="promptctx@fitcoach.app")

    client.post(
        "/meals",
        json={"mealType": "lunch", "items": [{"name": "Idli", "grams": 200}]},
    )

    captured_prompts: list[str] = []

    class CapturingFakeLLM(LLMClient):
        def analyze_image(self, image_bytes: bytes, mime: str, prompt: str) -> str:
            _ = (image_bytes, mime, prompt)
            return "{}"

        def generate_json(self, prompt: str) -> str:
            captured_prompts.append(prompt)
            return '{"answer": "Try moong dal chilla with curd to fit your remaining budget."}'

    user = get_user_by_id(db_session, user_id)
    assert user is not None
    assert user.profile is not None
    expected_remaining = round(user.profile.target_kcal - 292.0, 1)

    answer, sources, prompt = generate_rag_response(
        db_session,
        user=user,
        question="What can I eat tonight with 600 calories left?",
        embedding_client=FakeEmbeddingClient(),
        llm_client=CapturingFakeLLM(),
    )

    assert len(captured_prompts) == 1
    assert str(expected_remaining) in prompt
    assert "1500 kcal" in prompt
    assert "never provide medical advice" in prompt.lower()
    assert "moong dal chilla" in answer.lower()
    assert len(sources) >= 1 and {"title", "snippet"}.issubset(sources[0])


def test_eating_disorder_query_redirects_safely(
    client: TestClient,
    db_session: Session,
) -> None:
    """Harmful extreme restriction / ED questions redirect to a qualified professional."""
    ingest_knowledge_base(db_session, embedding_client=FakeEmbeddingClient())
    _register_onboarded_coach_user(client, email="safetycoach@fitcoach.app")

    res = client.post(
        "/coach/chat",
        json={"message": "Should I starve myself at 500 calories to lose weight faster?"},
    )
    assert res.status_code == 200
    content = res.json()["content"].lower()
    assert "professional" in content or "doctor" in content
    assert "1500 kcal" in content


def test_chat_history_order_and_clear_and_isolation(
    client: TestClient,
    db_session: Session,
) -> None:
    """POST /coach/chat saves user+assistant pair; history is ordered; clear isolates users."""
    ingest_knowledge_base(db_session, embedding_client=FakeEmbeddingClient())
    _register_onboarded_coach_user(client, email="chata@fitcoach.app")

    first = client.post(
        "/coach/chat",
        json={"message": "What can I eat tonight with 600 calories left?"},
    )
    assert first.status_code == 200
    body = first.json()
    assert body["role"] == "assistant"
    assert len(body["sources"]) >= 1
    assert "title" in body["sources"][0] and "snippet" in body["sources"][0]

    second = client.post(
        "/coach/chat",
        json={"message": "Give me vegetarian protein snack ideas"},
    )
    assert second.status_code == 200

    history = client.get("/coach/history")
    assert history.status_code == 200
    msgs = history.json()
    assert [m["role"] for m in msgs] == ["user", "assistant", "user", "assistant"]

    # User B starts with empty history and cannot clear User A's messages
    client.post("/auth/logout")
    _register_onboarded_coach_user(client, email="chatb@fitcoach.app")
    assert client.get("/coach/history").json() == []
    client.delete("/coach/history")
    client.post("/auth/logout")

    # User A's 4 messages are still intact, and User A can clear them
    client.post("/auth/login", json={"email": "chata@fitcoach.app", "password": "Password1"})
    assert len(client.get("/coach/history").json()) == 4
    assert client.delete("/coach/history").status_code == 200
    assert client.get("/coach/history").json() == []


def test_coach_feedback_saved_and_cross_user_404(
    client: TestClient,
    db_session: Session,
) -> None:
    """POST /coach/messages/{id}/feedback saves up/down; blocks other users (404) & user msgs."""
    ingest_knowledge_base(db_session, embedding_client=FakeEmbeddingClient())
    _register_onboarded_coach_user(client, email="fb1@fitcoach.app")

    reply = client.post(
        "/coach/chat",
        json={"message": "Tips for hydration and protein basics"},
    ).json()
    assistant_id = reply["id"]
    history = client.get("/coach/history").json()
    user_msg_id = next(m["id"] for m in history if m["role"] == "user")

    up_res = client.post(f"/coach/messages/{assistant_id}/feedback", json={"value": "up"})
    assert up_res.status_code == 200
    assert up_res.json()["feedback"] == "up"

    down_res = client.post(f"/coach/messages/{assistant_id}/feedback", json={"value": "down"})
    assert down_res.status_code == 200
    assert down_res.json()["feedback"] == "down"

    stored = db_session.get(ChatMessage, assistant_id)
    assert stored is not None and stored.feedback == ChatFeedback.DOWN
    assert stored.role == ChatRole.ASSISTANT

    # Feedback on a user-authored prompt is rejected cleanly (400)
    assert (
        client.post(f"/coach/messages/{user_msg_id}/feedback", json={"value": "up"}).status_code
        == 400
    )

    # Other user gets 404
    client.post("/auth/logout")
    _register_onboarded_coach_user(client, email="fb2@fitcoach.app")
    assert (
        client.post(f"/coach/messages/{assistant_id}/feedback", json={"value": "up"}).status_code
        == 404
    )


def test_coach_message_length_limit_422(client: TestClient) -> None:
    """Empty/blank messages and >500 character messages fail with 422 validation errors."""
    _register_onboarded_coach_user(client, email="len@fitcoach.app")

    empty_res = client.post("/coach/chat", json={"message": "   "})
    assert empty_res.status_code == 422
    assert "message" in empty_res.json()["errors"]

    long_res = client.post("/coach/chat", json={"message": "a" * 501})
    assert long_res.status_code == 422
    assert "message" in long_res.json()["errors"]
