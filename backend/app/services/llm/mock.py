"""Deterministic mock LLM client for local development and tests (no API key needed)."""

import json

from app.services.llm.base import LLMClient


class MockLLMClient(LLMClient):
    """Returns realistic deterministic JSON without making external network calls."""

    def analyze_image(self, image_bytes: bytes, mime: str, prompt: str) -> str:
        """Return a deterministic Indian meal plate detection JSON payload."""
        _ = (image_bytes, mime, prompt)
        return json.dumps(
            {
                "items": [
                    {"name": "Roti (Whole Wheat)", "grams": 105, "confidence": 0.94},
                    {"name": "Dal Tadka", "grams": 180, "confidence": 0.9},
                    {"name": "Curd (Plain Dahi)", "grams": 120, "confidence": 0.84},
                ]
            }
        )

    def generate_json(self, prompt: str) -> str:
        """Return a minimal deterministic JSON structure for text prompts."""
        _ = prompt
        return json.dumps({"ok": True, "provider": "mock"})
