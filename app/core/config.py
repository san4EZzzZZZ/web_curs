from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Task Management System"
    debug: bool = False

    database_url: str = Field(
        default="postgresql+asyncpg://postgres:postgres@localhost:5432/task_db"
    )

    secret_key: str = "CHANGE_ME"
    algorithm: str = "HS256"
    reset_token_secret: str = "CHANGE_ME_RESET"
    reset_token_expire_hours: int = 12
    app_base_url: str = "http://localhost:5173"
    frontend_base_path: str = "/frontend"

    smtp_host: str = "smtp.yandex.ru"
    smtp_port: int = 465
    smtp_use_ssl: bool = True
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from_email: str = ""
    smtp_from_name: str = "Ticklt Support"

    @field_validator("debug", mode="before")
    @classmethod
    def _parse_debug(cls, value):
        if isinstance(value, bool) or value is None:
            return value
        raw = str(value).strip().lower()
        if raw in {"1", "true", "yes", "on", "debug"}:
            return True
        if raw in {"0", "false", "no", "off", "release", "prod", "production"}:
            return False
        return False


@lru_cache
def get_settings() -> Settings:
    return Settings()
