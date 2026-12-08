"""LLM provider factory driven by LLM_PROVIDER settings."""

from app.core.config import settings
from app.services.llm.anthropic_client import AnthropicLLMClient
from app.services.llm.base import LLMClient
from app.services.llm.gemini_client import GeminiLLMClient
from app.services.llm.mock import MockLLMClient


def get_llm_client(provider: str | None = None) -> LLMClient:
    """Instantiate the configured LLMClient ('mock' | 'anthropic' | 'gemini')."""
    selected = (provider or settings.LLM_PROVIDER).strip().lower()
    if selected == "anthropic":
        return AnthropicLLMClient(api_key=settings.LLM_API_KEY, model=settings.LLM_MODEL)
    if selected == "gemini":
        return GeminiLLMClient(api_key=settings.LLM_API_KEY, model=settings.LLM_MODEL)
    return MockLLMClient()
