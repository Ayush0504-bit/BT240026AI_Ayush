"""Anthropic Messages API client for Claude vision and JSON generation."""

import base64
from typing import Any

import httpx

from app.services.llm.base import LLMClient, LLMProviderError, post_json_with_retry

ANTHROPIC_MESSAGES_URL = "https://api.anthropic.com/v1/messages"
ANTHROPIC_VERSION = "2023-06-01"
DEFAULT_ANTHROPIC_MODEL = "claude-3-5-sonnet-20241022"


class AnthropicLLMClient(LLMClient):
    """Calls Anthropic's /v1/messages endpoint over httpx without logging secrets."""

    def __init__(
        self,
        *,
        api_key: str,
        model: str = "",
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        if not api_key.strip():
            raise LLMProviderError("LLM_API_KEY is required when LLM_PROVIDER=anthropic.")
        self.api_key = api_key.strip()
        self.model = model.strip() or DEFAULT_ANTHROPIC_MODEL
        self.transport = transport

    def _headers(self) -> dict[str, str]:
        return {
            "x-api-key": self.api_key,
            "anthropic-version": ANTHROPIC_VERSION,
            "content-type": "application/json",
        }

    def _extract_text(self, payload: dict[str, Any]) -> str:
        blocks = payload.get("content")
        if not isinstance(blocks, list):
            raise LLMProviderError("Anthropic response missing content blocks.")
        texts = [
            str(block.get("text", ""))
            for block in blocks
            if isinstance(block, dict) and block.get("type") == "text"
        ]
        joined = "\n".join(part for part in texts if part.strip()).strip()
        if not joined:
            raise LLMProviderError("Anthropic response returned empty text content.")
        return joined

    def analyze_image(self, image_bytes: bytes, mime: str, prompt: str) -> str:
        encoded = base64.standard_b64encode(image_bytes).decode("ascii")
        body = {
            "model": self.model,
            "max_tokens": 1024,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "image",
                            "source": {
                                "type": "base64",
                                "media_type": mime,
                                "data": encoded,
                            },
                        },
                        {"type": "text", "text": prompt},
                    ],
                }
            ],
        }
        payload = post_json_with_retry(
            ANTHROPIC_MESSAGES_URL,
            headers=self._headers(),
            json_body=body,
            transport=self.transport,
        )
        return self._extract_text(payload)

    def generate_json(self, prompt: str) -> str:
        body = {
            "model": self.model,
            "max_tokens": 2048,
            "messages": [
                {"role": "user", "content": prompt},
            ],
        }
        payload = post_json_with_retry(
            ANTHROPIC_MESSAGES_URL,
            headers=self._headers(),
            json_body=body,
            transport=self.transport,
        )
        return self._extract_text(payload)
