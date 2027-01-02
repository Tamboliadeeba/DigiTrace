"""Settings from the environment and python-service/.env."""
import os
from dataclasses import dataclass
from pathlib import Path

try:
    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
except ImportError:  # the variables can still be set in the shell
    pass


@dataclass(frozen=True)
class Settings:
    secret: str
    host: str = "127.0.0.1"
    port: int = 8000
    max_body_bytes: int = 100 * 1024 * 1024
    model_dir: str = ""
    model_version: str | None = None


def model_dir(env=os.environ):
    return env.get("MODEL_DIR") or str(Path(__file__).resolve().parents[1] / "models")


def load_settings(env=os.environ):
    secret = env.get("INTERNAL_SERVICE_SECRET", "")
    if len(secret) < 32:
        raise RuntimeError("INTERNAL_SERVICE_SECRET is required and must be at least 32 characters")
    return Settings(
        secret=secret,
        host=env.get("HOST") or "127.0.0.1",
        port=int(env.get("PORT") or 8000),
        model_dir=model_dir(env),
        model_version=env.get("MODEL_VERSION") or None,
        max_body_bytes=int(env.get("MAX_BODY_BYTES") or 100 * 1024 * 1024),
    )
