from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = Field(default="development", alias="PRAE_ENV")
    database_path: str = Field(default="prae_api.sqlite3", alias="PRAE_DATABASE_PATH")
    api_key_hash_secret: str = Field(default="dev-only-change-me", alias="PRAE_API_KEY_HASH_SECRET")
    cors_origins_raw: str = Field(default="http://localhost:4185", alias="PRAE_CORS_ORIGINS")
    public_base_url: str = Field(default="http://localhost:8000", alias="PRAE_PUBLIC_BASE_URL")

    flutterwave_secret_key: str | None = Field(default=None, alias="FLUTTERWAVE_SECRET_KEY")
    flutterwave_public_key: str | None = Field(default=None, alias="FLUTTERWAVE_PUBLIC_KEY")
    flutterwave_webhook_secret: str | None = Field(default=None, alias="FLUTTERWAVE_WEBHOOK_SECRET")

    firebase_web_api_key: str | None = Field(default=None, alias="PRAE_FIREBASE_WEB_API_KEY")

    openai_api_key: str | None = Field(default=None, alias="OPENAI_API_KEY")
    openai_base_url: str = Field(default="https://api.openai.com/v1", alias="OPENAI_BASE_URL")
    openai_model: str = Field(default="gpt-4o-mini", alias="OPENAI_MODEL")

    openweathermap_api_key: str | None = Field(default=None, alias="OPENWEATHERMAP_API_KEY")
    mapbox_api_key: str | None = Field(default=None, alias="MAPBOX_API_KEY")
    brave_search_api_key: str | None = Field(default=None, alias="BRAVE_SEARCH_API_KEY")

    provider_timeout_seconds: float = Field(default=12.0, alias="PRAE_PROVIDER_TIMEOUT_SECONDS")
    provider_retries: int = Field(default=1, alias="PRAE_PROVIDER_RETRIES")

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins_raw.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
