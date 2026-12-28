"""Config loading: secrets from .env, non-secret settings from backend/config/*.yaml.

Rule (.agents/rules/secrets-and-config.md): never hardcode keys or model IDs,
fail gracefully when a staged asset or key is missing.
"""
from __future__ import annotations

import os
from pathlib import Path
from typing import Any

import yaml

BACKEND_DIR = Path(__file__).resolve().parent.parent
CONFIG_DIR = BACKEND_DIR / "config"


def _load_env() -> None:
    """Load .env from repo root or backend/ if present (never committed)."""
    try:
        from dotenv import load_dotenv

        for candidate in (BACKEND_DIR.parent / ".env", BACKEND_DIR / ".env"):
            if candidate.exists():
                load_dotenv(candidate)
    except ImportError:
        # python-dotenv missing: fall back to process env only
        pass


class Settings:
    """Typed view over app_config.yaml + .env. Missing keys stay None — callers
    must degrade gracefully (stub / clear message), never crash or fake results."""

    def __init__(self, raw: dict[str, Any]) -> None:
        _load_env()
        self.raw = raw
        self.app = raw.get("app", {})
        self.auth = raw.get("auth", {})
        self.models = raw.get("models", {})
        self.maps = raw.get("maps", {})
        self.emergency = raw.get("emergency_numbers", {})

    @property
    def jwt_secret(self) -> str | None:
        return os.getenv("AUTH_JWT_SECRET")

    @property
    def gemini_api_key(self) -> str | None:
        return os.getenv(self.models.get("gemini", {}).get("api_key_env", "GEMINI_API_KEY"))

    @property
    def gemini_model_id(self) -> str | None:
        return self.models.get("gemini", {}).get("model_id")

    @property
    def whisper_checkpoint(self) -> str | None:
        return self.models.get("whisper", {}).get("checkpoint")

    @property
    def embedding_model(self) -> str | None:
        return self.models.get("rag", {}).get("embedding_model")

    @property
    def ocr_engine(self) -> str | None:
        return self.models.get("rag", {}).get("ocr")

    @property
    def maps_api_key(self) -> str | None:
        env_name = self.maps.get("api_key_env", "GOOGLE_MAPS_API_KEY")
        return os.getenv(env_name)

    @property
    def vault_master_key(self) -> str | None:
        return os.getenv("VAULT_MASTER_KEY")

    @property
    def db_path(self) -> Path:
        return Path(os.getenv("LEGAL_EYEZ_DB", BACKEND_DIR / "app" / "database.db"))

    # Staged asset dirs — report availability, never crash when empty
    @property
    def corpus_dir(self) -> Path:
        return BACKEND_DIR / "corpus"

    @property
    def cca_certs_dir(self) -> Path:
        return BACKEND_DIR / "certs" / "cca"

    @property
    def uidai_certs_dir(self) -> Path:
        return BACKEND_DIR / "certs" / "uidai"


def load_settings() -> Settings:
    path = CONFIG_DIR / "app_config.yaml"
    if not path.exists():
        raise FileNotFoundError(f"Missing config: {path}")
    with open(path, "r", encoding="utf-8") as fh:
        raw = yaml.safe_load(fh) or {}
    return Settings(raw)
