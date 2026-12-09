"""Google Gemini generateContent REST client for vision and JSON generation."""

import base64
from typing import Any

import httpx

from app.services.llm.base import LLMClient, LLMProviderError, post_json_with_retry

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"


class GeminiLLMClient(LLMClient):
    """Calls Gemini's :generateContent endpoint with x-goog-api-key authentication."""

    def __init__(
        self,
        *,
        api_key: str,
        model: str = "",
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        if not api_key.strip():
            raise LLMProviderError("LLM_API_KEY is required when LLM_PROVIDER=gemini.")
        self.api_key = api_key.strip()
        self.model = model.strip() or DEFAULT_GEMINI_MODEL
        self.transport = transport

    def _endpoint(self) -> str:
        return f"{GEMINI_API_BASE}/{self.model}:generateContent"

    def _headers(self) -> dict[str, str]:
        return {
            "x-goog-api-key": self.api_key,
            "Content-Type": "application/json",
        }

    def _extract_text(self, payload: dict[str, Any]) -> str:
        candidates = payload.get("candidates")
        if not isinstance(candidates, list) or not candidates:
            raise LLMProviderError("Gemini response contained no candidates.")
        first = candidates[0]
        parts = first.get("content", {}).get("parts", []) if isinstance(first, dict) else []
        texts = [
            str(part.get("text", ""))
            for part in parts
            if isinstance(part, dict) and isinstance(part.get("text"), str)
        ]
        joined = "\n".join(text for text in texts if text.strip()).strip()
        if not joined:
            raise LLMProviderError("Gemini response returned empty text.")
        return joined

    def analyze_image(self, image_bytes: bytes, mime: str, prompt: str) -> str:
        encoded = base64.standard_b64encode(image_bytes).decode("ascii")
        body = {
            "contents": [
                {
                    "parts": [
                        {"text": prompt},
                        {
                            "inlineData": {
                                "mimeType": mime,
                                "data": encoded,
                            }
                        },
                    ]
                }
            ],
            "generationConfig": {"responseMimeType": "application/json"},
        }
        payload = post_json_with_retry(
            self._endpoint(),
            headers=self._headers(),
            json_body=body,
            transport=self.transport,
        )
        return self._extract_text(payload)

    def generate_json(self, prompt: str) -> str:
        body = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json"},
        }
        payload = post_json_with_retry(
            self._endpoint(),
            headers=self._headers(),
            json_body=body,
            transport=self.transport,
        )
        return self._extract_text(payload)
