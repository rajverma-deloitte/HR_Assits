from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(
            Path(__file__).resolve().parents[2] / "agent" / ".env",
            Path(__file__).resolve().parent / ".env",
        ),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "HR Assist"
    app_version: str = "1.0.0"
    environment: str = "development"
    debug: bool = True
    database_path: Path = Path(__file__).resolve().parent / "data" / "reviews.sqlite3"
    employee_database_url: SecretStr | None = None
    admin_name: str = "HR Administrator"
    admin_email: str | None = None
    admin_password: SecretStr | None = None
    openrouter_api_key: SecretStr | None = None
    openrouter_model: str = "openai/gpt-4o"
    gemini_api_key: SecretStr | None = None
    gemini_model: str = "gemini-2.5-flash"
    gemini_timeout_seconds: float = 30
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:8443",
        "http://127.0.0.1:8443",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ]


settings = Settings()