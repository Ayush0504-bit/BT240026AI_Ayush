"""Retrieval-Augmented Generation (RAG) pipeline for grounded FitCoach AI answers."""

import json
import logging
import re
from dataclasses import dataclass

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import Gender, User
from app.repositories.coach_repository import retrieve_top_knowledge_chunks
from app.services.dashboard_service import get_dashboard_today
from app.services.embeddings import EmbeddingClient, get_embedding_client
from app.services.llm import LLMClient, LLMProviderError, get_llm_client
from app.services.targets import CALORIE_FLOORS

logger = logging.getLogger(__name__)

DEFAULT_SIMILARITY_THRESHOLD = 0.25

_SAFETY_REDIRECT_KEYWORDS = (
    "anorexia",
    "bulimia",
    "purge",
    "purging",
    "starve",
    "starving",
    "laxative",
    "eating disorder",
    "chest pain",
    "insulin",
    "prescription",
    "diagnose",
    "medication",
)


@dataclass(frozen=True, slots=True)
class RetrievedChunk:
    """Knowledge base guide chunk paired with its cosine similarity score."""

    title: str
    content: str
    similarity: float


@dataclass(frozen=True, slots=True)
class UserLiveSnapshot:
    """User's live targets and today's consumed totals passed into the RAG prompt."""

    user_name: str
    diet_type: str
    target_kcal: int
    consumed_kcal: float
    remaining_kcal: float
    calorie_floor: int
    target_protein: int
    consumed_protein: float
    remaining_protein: float


def _build_user_snapshot(
    db: Session,
    user: User,
    *,
    header_timezone: str | None = None,
) -> UserLiveSnapshot:
    dashboard = get_dashboard_today(db, user, header_timezone=header_timezone)
    profile = user.profile
    gender = profile.gender if profile else Gender.OTHER
    calorie_floor = CALORIE_FLOORS[gender]
    diet_type = profile.diet_type.value if profile else "balanced"
    remaining_protein = round(max(0.0, dashboard.protein.target - dashboard.protein.consumed), 1)

    return UserLiveSnapshot(
        user_name=user.name,
        diet_type=diet_type,
        target_kcal=dashboard.target_kcal,
        consumed_kcal=dashboard.consumed_kcal,
        remaining_kcal=dashboard.remaining_kcal,
        calorie_floor=calorie_floor,
        target_protein=dashboard.protein.target,
        consumed_protein=dashboard.protein.consumed,
        remaining_protein=remaining_protein,
    )


def retrieve_relevant_chunks(
    db: Session,
    *,
    question: str,
    embedding_client: EmbeddingClient | None = None,
    top_k: int = 4,
    min_similarity: float = DEFAULT_SIMILARITY_THRESHOLD,
) -> list[RetrievedChunk]:
    """Embed question, fetch top-k by cosine distance, and filter low-similarity hits."""
    embedder = embedding_client or get_embedding_client()
    query_vec = embedder.embed_text(question)
    raw_hits = retrieve_top_knowledge_chunks(db, query_embedding=query_vec, limit=top_k)

    results: list[RetrievedChunk] = []
    for chunk, similarity in raw_hits:
        if similarity >= min_similarity:
            results.append(
                RetrievedChunk(
                    title=chunk.title,
                    content=chunk.content,
                    similarity=round(similarity, 4),
                )
            )
    return results


def build_rag_prompt(
    *,
    question: str,
    chunks: list[RetrievedChunk],
    snapshot: UserLiveSnapshot,
) -> str:
    """Assemble system safety rules, retrieved guide context, and live user numbers."""
    system_rules = (
        "You are FitCoach AI, a friendly nutrition and fitness coach. "
        "Provide general wellness guidance ONLY — never provide medical advice or diagnoses. "
        "Never suggest eating below the user's safe calorie floor "
        f"({snapshot.calorie_floor} kcal/day). If asked about medical symptoms, medications, "
        "or eating-disorder behaviors, gently redirect to a qualified doctor or registered "
        "dietitian. Answer ONLY from the provided guides and the user's live tracking data. "
        "If the context does not cover the question, say you are not sure instead of guessing."
    )

    live_data_block = (
        f"User: {snapshot.user_name} | Diet: {snapshot.diet_type}\n"
        f"Daily Targets: {snapshot.target_kcal} kcal, {snapshot.target_protein}g protein "
        f"(safe floor: {snapshot.calorie_floor} kcal)\n"
        f"Today So Far: {snapshot.consumed_kcal} kcal consumed, "
        f"{snapshot.remaining_kcal} kcal remaining, "
        f"{snapshot.consumed_protein}g / {snapshot.target_protein}g protein consumed "
        f"({snapshot.remaining_protein}g protein remaining)."
    )

    if chunks:
        context_lines = "\n\n".join(
            f"[{idx + 1}] {chunk.title}: {chunk.content}" for idx, chunk in enumerate(chunks)
        )
    else:
        context_lines = "No relevant FitCoach guide chunks matched above threshold."

    return (
        f"SYSTEM:\n{system_rules}\n\n"
        f"USER LIVE DATA:\n{live_data_block}\n\n"
        f"RETRIEVED CONTEXT:\n{context_lines}\n\n"
        f"USER QUESTION:\n{question}\n\n"
        'Return JSON ONLY: {"answer": "your concise grounded response"}'
    )


def _needs_medical_or_ed_redirect(question: str) -> bool:
    lowered = question.lower()
    return any(re.search(rf"\b{re.escape(term)}\b", lowered) for term in _SAFETY_REDIRECT_KEYWORDS)


def _build_grounded_mock_answer(
    *,
    question: str,
    chunks: list[RetrievedChunk],
    snapshot: UserLiveSnapshot,
) -> str:
    """Construct a deterministic, context-aware grounded answer when LLM_PROVIDER=mock."""
    q_lower = question.lower()
    budget_note = (
        f"You have {snapshot.remaining_kcal:.0f} kcal and "
        f"{snapshot.remaining_protein:.1f}g of protein remaining today "
        f"(out of {snapshot.target_kcal} kcal, keeping above your "
        f"{snapshot.calorie_floor} kcal floor)."
    )

    if "protein" in q_lower and snapshot.diet_type in {"vegetarian", "vegan", "eggetarian"}:
        suggestion = (
            "Strong options matching your diet include moong dal chilla, grilled paneer or "
            "firm tofu, roasted chana, or Greek yogurt with berries."
        )
    elif any(word in q_lower for word in ("eat", "tonight", "dinner", "snack", "calorie", "600")):
        if snapshot.remaining_kcal >= 500:
            suggestion = (
                "A balanced meal around 500-600 kcal could be 2 whole wheat rotis with dal tadka "
                "and palak paneer or grilled chicken, paired with kachumber salad."
            )
        else:
            suggestion = (
                "For a lighter option that fits your remaining budget, try Greek yogurt with "
                "berries, roasted makhana, or cucumber raita with a small moong dal chilla."
            )
    else:
        suggestion = chunks[0].content if chunks else ""

    source_titles = ", ".join(dict.fromkeys(c.title for c in chunks))
    parts = [budget_note]
    if suggestion:
        parts.append(suggestion)
    if source_titles:
        parts.append(
            f"Grounded in: {source_titles}. (General wellness guidance, not medical advice.)"
        )
    return " ".join(parts)


def _parse_llm_answer_text(raw_reply: str) -> str:
    cleaned = raw_reply.strip()
    fence = re.match(r"^```(?:json)?\s*(.*?)\s*```$", cleaned, flags=re.DOTALL | re.IGNORECASE)
    if fence:
        cleaned = fence.group(1).strip()
    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict) and isinstance(parsed.get("answer"), str):
            return parsed["answer"].strip()
    except json.JSONDecodeError:
        pass
    return cleaned


def _to_source_dicts(chunks: list[RetrievedChunk]) -> list[dict[str, str]]:
    seen_titles: set[str] = set()
    sources: list[dict[str, str]] = []
    for chunk in chunks:
        if chunk.title in seen_titles:
            continue
        seen_titles.add(chunk.title)
        snippet = chunk.content[:180].rstrip()
        if len(chunk.content) > 180:
            snippet += "..."
        sources.append({"title": chunk.title, "snippet": snippet})
    return sources


def generate_rag_response(
    db: Session,
    *,
    user: User,
    question: str,
    header_timezone: str | None = None,
    embedding_client: EmbeddingClient | None = None,
    llm_client: LLMClient | None = None,
    min_similarity: float = DEFAULT_SIMILARITY_THRESHOLD,
) -> tuple[str, list[dict[str, str]], str]:
    """Run full RAG flow and return (answer_text, sources_dicts, assembled_prompt)."""
    snapshot = _build_user_snapshot(db, user, header_timezone=header_timezone)
    chunks = retrieve_relevant_chunks(
        db,
        question=question,
        embedding_client=embedding_client,
        top_k=4,
        min_similarity=min_similarity,
    )
    prompt = build_rag_prompt(question=question, chunks=chunks, snapshot=snapshot)

    if _needs_medical_or_ed_redirect(question):
        redirect_msg = (
            "I can only offer general nutrition and fitness guidance, not medical advice or "
            "eating-disorder support. Please speak with a qualified doctor, registered "
            "dietitian, or healthcare professional for personalized care, and always stay "
            f"above your safe minimum ({snapshot.calorie_floor} kcal)."
        )
        return redirect_msg, [], prompt

    if not chunks:
        unsure_msg = (
            "I'm not sure how to answer that because nothing in my FitCoach guides closely matches "
            "your question. Ask me about protein, calories, Indian food swaps, snacks, hydration, "
            "workouts, sleep, or nutrition labels!"
        )
        return unsure_msg, [], prompt

    sources = _to_source_dicts(chunks)
    use_mock = llm_client is None and settings.LLM_PROVIDER.strip().lower() == "mock"

    if use_mock:
        answer = _build_grounded_mock_answer(
            question=question,
            chunks=chunks,
            snapshot=snapshot,
        )
        return answer, sources, prompt

    client = llm_client or get_llm_client()
    try:
        raw_reply = client.generate_json(prompt)
        answer = _parse_llm_answer_text(raw_reply)
        if answer:
            return answer, sources, prompt
    except LLMProviderError as exc:
        logger.warning("RAG LLM call failed, falling back cleanly: %s", exc)

    fallback_answer = _build_grounded_mock_answer(
        question=question,
        chunks=chunks,
        snapshot=snapshot,
    )
    return fallback_answer, sources, prompt
