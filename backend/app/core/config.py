"""Application settings loaded from environment variables via pydantic-settings."""

from functools import lru_cache
from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Known insecure placeholder values that must never be used in production.
_PLACEHOLDER_SECRETS = {
    "",
    "change-me",
    "change-me-in-production",
    "change-me-in-production-dev-secret-key",
    "placeholder",
    "secret",
    "your-secret-key",
}


class Settings(BaseSettings):
    """Typed runtime configuration for the FitCoach FastAPI backend."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    APP_NAME: str = "FitCoach API"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: Literal["dev", "test", "prod"] = "dev"
    LOG_LEVEL: str = "INFO"

    # Database
    DATABASE_URL: str = "postgresql+psycopg://fitcoach:fitcoach@localhost:5432/fitcoach"

    # Authentication & Cookies
    SECRET_KEY: str = "change-me-in-production-dev-secret-key"
    ACCESS_TOKEN_MINUTES: int = 30
    REFRESH_TOKEN_DAYS: int = 7
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"

    # CORS (comma-separated list in environment variables)
    CORS_ORIGINS: str = "http://localhost:3000"

    # AI / LLM & Nutrition Services
    LLM_PROVIDER: Literal["mock", "anthropic", "gemini"] = "mock"
    LLM_API_KEY: str = ""
    LLM_MODEL: str = ""
    USDA_API_KEY: str = ""

    # Storage & Embeddings
    STORAGE_BACKEND: Literal["local", "cloudinary"] = "local"
    CLOUDINARY_URL: str = ""
    EMBEDDING_PROVIDER: str = "fastembed"
    SERVICE_API_KEY: str = ""

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse comma-separated CORS_ORIGINS into a clean list of origin URLs."""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @model_validator(mode="after")
    def validate_production_settings(self) -> "Settings":
        """Fail fast when running in production with an insecure placeholder secret."""
        if self.ENVIRONMENT == "prod":
            normalized = self.SECRET_KEY.strip()
            lowered = normalized.lower()
            if (
                normalized in _PLACEHOLDER_SECRETS
                or len(normalized) < 16
                or "change-me" in lowered
                or "placeholder" in lowered
            ):
                raise ValueError(
                    "Invalid SECRET_KEY for ENVIRONMENT=prod: replace the placeholder "
                    "with a strong secret key (at least 16 characters)."
                )
        return self


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance so configuration is parsed once."""
    return Settings()


settings = get_settings()
