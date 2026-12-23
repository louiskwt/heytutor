from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

BOT_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(BOT_DIR / ".env", Path(".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    tg_bot_token: str = Field(min_length=1)
    admin_ids: Annotated[list[int], NoDecode]
    database_url: str = "sqlite+aiosqlite:///./heytutor.db"
    student_cases_channel_id: str = ""
    tutor_cases_channel_id: str = ""
    bot_username: str = ""
    environment: str = "development"
    inactivity_days: int = 14
    inactivity_misses: int = 3
    inactivity_grace_days: int = 3
    inactivity_report_only: bool = True

    @field_validator("admin_ids", mode="before")
    @classmethod
    def parse_admin_ids(cls, value: object) -> list[int]:
        if isinstance(value, list):
            if not value:
                raise ValueError("ADMIN_IDS must list at least one Telegram user ID")
            return [int(item) for item in value]
        if not isinstance(value, str) or not value.strip():
            raise ValueError("ADMIN_IDS must list at least one Telegram user ID")
        cleaned = value.strip()
        if cleaned.startswith("[") and cleaned.endswith("]"):
            cleaned = cleaned[1:-1]
        parts = [part.strip() for part in cleaned.split(",")]
        if any(part == "" for part in parts):
            raise ValueError("ADMIN_IDS contains a blank entry")
        try:
            ids = [int(part) for part in parts]
        except ValueError as exc:
            raise ValueError("ADMIN_IDS must be comma-separated integers") from exc
        if any(item <= 0 for item in ids):
            raise ValueError("ADMIN_IDS must be positive integers")
        return ids

    @field_validator("tg_bot_token")
    @classmethod
    def token_not_blank(cls, value: str) -> str:
        if not value.strip() or value.strip() == "YOUR TOKEN HERE":
            raise ValueError("TG_BOT_TOKEN is required")
        return value.strip()


@lru_cache
def get_settings() -> Settings:
    return Settings()
