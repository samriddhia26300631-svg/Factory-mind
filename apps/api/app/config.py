from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = "sqlite:///" + (Path(__file__).resolve().parents[1] / "data" / "factorymind.sqlite3").as_posix()
    runner_enabled: bool = True
    gemini_api_key: SecretStr | None = None
    gemini_model: str = ""
    ai_request_timeout: float = Field(default=45, ge=5, le=120)
    ai_max_retries: int = Field(default=1, ge=0, le=3)
    ai_max_concurrent_requests: int = Field(default=2, ge=1, le=4)
    ai_max_steps_per_run: int = Field(default=40, ge=4, le=100)
    ai_max_model_calls_per_run: int = Field(default=18, ge=2, le=40)
    ai_auto_investigate: bool = True
    ai_max_agents_per_run: int = Field(default=4, ge=1, le=4)
    ai_min_request_interval: float = Field(default=4.2, ge=0, le=60)
    ai_max_concurrent_runs: int = Field(default=2, ge=1, le=4)
    app_name: str = "FactoryMind API"
    cors_origins: list[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]




