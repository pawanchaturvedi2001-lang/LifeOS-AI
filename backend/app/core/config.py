from functools import lru_cache
from pathlib import Path
import ssl
from typing import Any, Dict, List
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    APP_NAME: str = "LifeOS AI"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api"

    JWT_SECRET_KEY: str = "lifeos-dev-secret-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080  # 7 days

    DATABASE_URL: str = "sqlite:///./lifeos_dev.db"

    CORS_ORIGINS: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:8081,http://localhost:19006"
    )
    CORS_ORIGIN_REGEX: str = ""

    AI_PROVIDER: str = "gemini"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_MB: int = 15
    DB_SSL_ROOT_CERT: str = ""
    CLOUDINARY_URL: str = ""
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_KEY: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        origins = [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]
        return origins or ["*"]

    @property
    def normalized_database_url(self) -> str:
        url = self.DATABASE_URL
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql+pg8000://", 1)
        elif url.startswith("postgresql://") and "+" not in url.split("://", 1)[0]:
            url = url.replace("postgresql://", "postgresql+pg8000://", 1)

        if url.startswith("postgresql+pg8000://"):
            parsed = urlparse(url)
            unsupported = {"sslmode", "channel_binding", "sslrootcert", "sslcert", "sslkey"}
            filtered_qs = [
                (k, v)
                for k, v in parse_qsl(parsed.query, keep_blank_values=True)
                if k.lower() not in unsupported
            ]
            url = urlunparse(parsed._replace(query=urlencode(filtered_qs)))
        return url

    @property
    def database_connect_args(self) -> Dict[str, Any]:
        db_url = self.normalized_database_url
        if db_url.startswith("sqlite"):
            return {"check_same_thread": False}
        if db_url.startswith("postgresql+pg8000://"):
            raw_parsed = urlparse(self.DATABASE_URL)
            params = {k.lower(): v.lower() for k, v in parse_qsl(raw_parsed.query)}
            sslmode = params.get("sslmode", "")
            host = (raw_parsed.hostname or "").lower()
            is_local = host in ("localhost", "127.0.0.1", "postgres", "")
            is_render_internal = host.startswith("dpg-") and "." not in host

            if sslmode == "disable":
                return {}

            if self.DB_SSL_ROOT_CERT:
                return {
                    "ssl_context": ssl.create_default_context(
                        cafile=self.DB_SSL_ROOT_CERT
                    )
                }

            if is_render_internal and sslmode not in ("verify-ca", "verify-full"):
                # Render internal PostgreSQL (`dpg-*` without FQDN) uses TLS with a self-signed
                # certificate. Keep TLS encryption enabled while disabling hostname/CA verification
                # exclusively for this internal private-network connection.
                ssl_context = ssl.create_default_context()
                ssl_context.check_hostname = False
                ssl_context.verify_mode = ssl.CERT_NONE
                return {"ssl_context": ssl_context}

            if sslmode in ("require", "verify-ca", "verify-full") or not is_local:
                return {"ssl_context": ssl.create_default_context()}
        return {}

    @property
    def upload_path(self) -> Path:
        path = Path(self.UPLOAD_DIR)
        path.mkdir(parents=True, exist_ok=True)
        return path


@lru_cache
def get_settings() -> Settings:
    return Settings()
