from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent


class Settings(BaseSettings):
    APP_NAME: str = "TERRASCOPE AI"
    APP_VERSION: str = "1.0.0"
    API_PREFIX: str = "/api/v1"

    DATABASE_URL: str = f"sqlite:///{(BASE_DIR / 'terrascope.db').as_posix()}"

    JWT_SECRET_KEY: str = "terrascope-ai-hackathon-dev-secret-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000"

    NASA_FIRMS_MAP_KEY: str = ""
    COPERNICUS_CLIENT_ID: str = ""
    COPERNICUS_CLIENT_SECRET: str = ""

    REPORTS_DIR: Path = BASE_DIR / "generated_reports"
    ASSETS_CACHE_DIR: Path = BASE_DIR / "assets_cache"

    model_config = SettingsConfigDict(
        env_file=str(PROJECT_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def is_postgres(self) -> bool:
        return self.DATABASE_URL.startswith("postgresql")


@lru_cache()
def get_settings() -> Settings:
    settings = Settings()
    settings.REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    settings.ASSETS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    return settings
