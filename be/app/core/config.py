import os
from pathlib import Path
from typing import ClassVar
from pydantic import Field, model_validator
from pydantic_settings import BaseSettings
from dotenv import load_dotenv


PROJECT_ROOT = Path(__file__).resolve().parents[2]
# be/.env.local is a tracked template. Keep developer secrets outside be/.
LOCAL_ENV = PROJECT_ROOT.parent / ".env.local"
ENV_FILE = LOCAL_ENV if LOCAL_ENV.is_file() else PROJECT_ROOT / ".env"

load_dotenv(ENV_FILE)


class Configs(BaseSettings):
    # base
    ENV: str = os.getenv("ENV", "dev")
    API: str = "/api"
    API_V1_STR: str = "/api/v1"
    API_V2_STR: str = "/api/v2"
    PROJECT_NAME: str = "AI Invoice API"

    PROJECT_ROOT: ClassVar[Path] = PROJECT_ROOT

    # date
    DATETIME_FORMAT: str = "%Y-%m-%dT%H:%M:%S"
    DATE_FORMAT: str = "%Y-%m-%d"

    # auth
    SECRET_KEY: str = os.getenv("SECRET_KEY", "")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=10, ge=1, le=10)

    # Mailtrap SMTP: STARTTLS by default, implicit TLS on port 465.
    MAILTRAP_HOST: str = os.getenv("MAIL_HOST", "sandbox.smtp.mailtrap.io")
    MAILTRAP_PORT: int = int(os.getenv("MAIL_PORT", "2525"))
    MAILTRAP_USER: str = os.getenv("MAIL_USERNAME", "")
    MAILTRAP_PASS: str = os.getenv("MAIL_PASSWORD", "")
    MAILTRAP_SENDER: str = "CycleGo <no-reply@cyclego.example>"

    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = ""
    FACEBOOK_CLIENT_ID: str = ""
    FACEBOOK_CLIENT_SECRET: str = ""
    FACEBOOK_REDIRECT_URI: str = ""
    FACEBOOK_GRAPH_VERSION: str = ""
    OAUTH_FRONTEND_CALLBACK_URL: str = ""

    # Stripe Checkout (test mode)
    STRIPE_SECRET_KEY: str = os.getenv("STRIPE_SECRET_KEY", "")
    STRIPE_WEBHOOK_SECRET: str = os.getenv("STRIPE_WEBHOOK_SECRET", "")
    STRIPE_SUCCESS_URL: str = os.getenv("STRIPE_SUCCESS_URL", "")
    STRIPE_CANCEL_URL: str = os.getenv("STRIPE_CANCEL_URL", "")
    SHIPPING_STANDARD_FEE_MINOR: int = Field(default=60_000, ge=0, le=9_223_372_036_854_775_807)
    SHIPPING_EXPRESS_FEE_MINOR: int = Field(default=120_000, ge=0, le=9_223_372_036_854_775_807)
    # database
    DB: str = os.getenv("DB", "postgresql")
    DB_HOST: str = os.getenv("DB_HOST", "localhost")
    DB_PORT: int = int(os.getenv("DB_PORT", "15432"))
    DB_NAME: str = os.getenv("DB_NAME", "ai-invoice")
    DB_USER: str = os.getenv("DB_USER", "root")
    DB_PASSWORD: str = os.getenv("DB_PASSWORD", "")

    # Sẽ được tính trong model_validator sau khi load đủ các field
    DATABASE_URI: str = ""

    # MinIO / S3-compatible storage
    MINIO_ENDPOINT: str = os.getenv("MINIO_ENDPOINT", "localhost:9100")
    MINIO_ACCESS_KEY: str = os.getenv("MINIO_ACCESS_KEY", "minioadmin")
    MINIO_SECRET_KEY: str = os.getenv("MINIO_SECRET_KEY", "minioadmin")
    MINIO_BUCKET: str = os.getenv("MINIO_BUCKET", "ai-invoice")
    MINIO_PUBLIC_URL: str = os.getenv("MINIO_PUBLIC_URL", "http://localhost:9100")
    MINIO_SECURE: bool = os.getenv("MINIO_SECURE", "false").lower() == "true"
    CATALOG_MINIO_ENDPOINT: str = os.getenv("CATALOG_MINIO_ENDPOINT") or MINIO_ENDPOINT
    CATALOG_MINIO_BUCKET: str = "cyclego-catalog"
    CATALOG_PUBLIC_URL: str = ""

    # find query
    PAGE: ClassVar[int] = 1
    PAGE_SIZE: ClassVar[int] = 20
    ORDERING: ClassVar[str] = "-id"

    # Gemini
    RAG_EMBEDDING_MODEL: str = "gemini-embedding-2"
    RAG_CHAT_MODEL: str = "gemini-3.5-flash"
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY") or os.getenv("GEMINI-KEY", "")
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL") or os.getenv(
        "GEMINI-MODEL", "gemini-1.5-flash"
    )

    model_config = {"case_sensitive": True}

    @model_validator(mode="after")
    def build_database_uri(self) -> "Configs":
        if self.DB != "postgresql":
            raise ValueError("DB must be 'postgresql'")

        self.DATABASE_URI = (
            "postgresql+psycopg2://"
            f"{self.DB_USER}:{self.DB_PASSWORD}"
            f"@{self.DB_HOST}:{self.DB_PORT}"
            f"/{self.DB_NAME}"
        )

        return self


configs = Configs()
