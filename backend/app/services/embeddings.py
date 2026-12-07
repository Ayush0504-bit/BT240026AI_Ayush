"""Embedding providers for RAG ingestion and semantic retrieval (384 dimensions)."""

import hashlib
import math
import re
from abc import ABC, abstractmethod

from app.core.config import settings

EMBEDDING_DIMENSIONS = 384
FASTEMBED_MODEL = "BAAI/bge-small-en-v1.5"

# Shared keyword groups used by FakeEmbeddingClient so tests simulate semantic matching cleanly.
_CONCEPT_CLUSTERS: tuple[tuple[str, ...], ...] = (
    ("protein", "muscle", "amino", "paneer", "tofu", "dal", "egg", "eggs", "chicken", "whey"),
    ("calorie", "calories", "kcal", "deficit", "lose", "fat", "weight", "tdee", "floor"),
    ("gain", "surplus", "bulk", "appetite", "peanut", "almond", "smoothie"),
    ("water", "hydrate", "hydration", "fluid", "ml", "chaas", "thirst"),
    ("fibre", "fiber", "digestion", "oats", "chia", "guava", "salad", "apple"),
    ("timing", "breakfast", "morning", "pre", "post", "schedule", "consistent"),
    ("indian", "swap", "roti", "paratha", "naan", "idli", "sambar", "chilla", "makhana"),
    ("vegetarian", "vegan", "eggetarian", "soya", "soy", "curd", "yogurt"),
    ("portion", "serving", "palm", "fist", "grams", "hand", "scale"),
    ("snack", "snacks", "hunger", "tonight", "eat", "dinner", "meal", "evening"),
    ("restaurant", "eating", "out", "menu", "tandoori", "grilled"),
    ("sleep", "stress", "recovery", "rest", "tired", "cravings"),
    ("workout", "workouts", "exercise", "squat", "push", "strength", "beginner", "reps"),
    ("label", "labels", "nutrition", "panel", "ingredients", "sugar"),
    ("plateau", "stall", "stalled", "scale", "steps", "average"),
)


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    """Compute cosine similarity between two equal-length vectors."""
    if not vec_a or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b, strict=True))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


def _normalize_vector(vec: list[float]) -> list[float]:
    norm = math.sqrt(sum(v * v for v in vec))
    if norm == 0.0:
        return vec
    return [v / norm for v in vec]


class EmbeddingClient(ABC):
    """Unified interface for generating 384-dimensional text embeddings."""

    @abstractmethod
    def embed_text(self, text: str) -> list[float]:
        """Embed a single text string into a normalized 384-dim vector."""

    def embed_batch(self, texts: list[str]) -> list[list[float]]:
        """Embed a sequence of texts into normalized 384-dim vectors."""
        return [self.embed_text(item) for item in texts]


class FastEmbedClient(EmbeddingClient):
    """Local fastembed BAAI/bge-small-en-v1.5 provider (384 dims, no external API)."""

    _model_instance = None

    def _get_model(self):
        if FastEmbedClient._model_instance is None:
            from fastembed import TextEmbedding

            FastEmbedClient._model_instance = TextEmbedding(model_name=FASTEMBED_MODEL)
        return FastEmbedClient._model_instance

    def embed_text(self, text: str) -> list[float]:
        return self.embed_batch([text])[0]

    def embed_batch(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        model = self._get_model()
        vectors = list(model.embed(texts))
        return [_normalize_vector([float(val) for val in vec]) for vec in vectors]


class FakeEmbeddingClient(EmbeddingClient):
    """Deterministic 384-dim test embedder preserving domain keyword similarity."""

    def embed_text(self, text: str) -> list[float]:
        vector = [0.0] * EMBEDDING_DIMENSIONS
        tokens = re.findall(r"[a-z0-9]+", text.lower())
        if not tokens:
            vector[0] = 1.0
            return vector

        # First 64 dimensions encode semantic concept clusters; remaining 320 hash tokens.
        token_set = set(tokens)
        for cluster_idx, keywords in enumerate(_CONCEPT_CLUSTERS):
            hits = sum(1 for kw in keywords if kw in token_set)
            if hits > 0:
                vector[cluster_idx * 4] += 2.0 * hits
                vector[cluster_idx * 4 + 1] += 1.2 * hits

        for token in tokens:
            digest = hashlib.blake2b(token.encode("utf-8"), digest_size=4).digest()
            bucket = 64 + (int.from_bytes(digest, "big") % (EMBEDDING_DIMENSIONS - 64))
            vector[bucket] += 0.6

        return _normalize_vector(vector)


def get_embedding_client(provider: str | None = None) -> EmbeddingClient:
    """Select FakeEmbeddingClient ('fake') or FastEmbedClient ('fastembed')."""
    selected = (provider or settings.EMBEDDING_PROVIDER).strip().lower()
    if selected == "fake":
        return FakeEmbeddingClient()
    return FastEmbedClient()
