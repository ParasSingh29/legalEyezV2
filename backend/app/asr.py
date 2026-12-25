"""Service 1 Whisper ASR module.

- Loads the checkpoint configured in backend/config/app_config.yaml (never hardcoded).
- Initializes on CUDA with fp16 when torch.cuda.is_available() (RTX 4050, <5 GB VRAM),
  falling back cleanly to CPU (fp32) if CUDA is unavailable.
- Privacy rule: writes uploaded audio bytes to a temporary file only if required by
  ffmpeg/whisper decoding and deletes it immediately in a finally block.
"""
from __future__ import annotations

import logging
import os
import shutil
import tempfile
import threading
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

_MODEL_LOCK = threading.Lock()
_LOADED_MODEL: Any = None
_LOADED_NAME: str | None = None
_LOADED_DEVICE: str | None = None

_LANG_MAP: dict[str, str | None] = {
    "auto": None,
    "hinglish": None,
    "english": "en",
    "en": "en",
    "hindi": "hi",
    "hi": "hi",
    "bengali": "bn",
    "bn": "bn",
    "marathi": "mr",
    "mr": "mr",
    "tamil": "ta",
    "ta": "ta",
    "telugu": "te",
    "te": "te",
    "gujarati": "gu",
    "gu": "gu",
    "kannada": "kn",
    "kn": "kn",
    "malayalam": "ml",
    "ml": "ml",
    "punjabi": "pa",
    "pa": "pa",
}


def resolve_whisper_name(checkpoint: str | None) -> str:
    """Convert HuggingFace-style checkpoint ID (e.g. 'openai/whisper-small') to
    the openai-whisper short name ('small')."""
    raw = (checkpoint or "").strip()
    if not raw:
        return "small"
    if "/" in raw:
        raw = raw.rsplit("/", 1)[-1]
    if raw.lower().startswith("whisper-"):
        raw = raw[len("whisper-"):]
    return raw.strip() or "small"


def resolve_language_code(language: str | None) -> str | None:
    """Map UI language labels (e.g. 'Hindi (हिन्दी)') to Whisper ISO-639-1 codes."""
    if not language:
        return None
    cleaned = language.strip().lower()
    if not cleaned:
        return None
    # Strip parenthetical script label: "hindi (हिन्दी)" -> "hindi"
    base = cleaned.split("(", 1)[0].strip()
    return _LANG_MAP.get(base, _LANG_MAP.get(cleaned))


def get_device() -> str:
    """Return 'cuda' when available (target RTX 4050), else 'cpu'."""
    try:
        import torch

        if torch.cuda.is_available():
            return "cuda"
    except ImportError:
        pass
    return "cpu"


def whisper_status(checkpoint: str | None = None) -> dict[str, Any]:
    """Non-blocking availability report for /api/health."""
    try:
        import whisper  # noqa: F401

        whisper_installed = True
    except ImportError:
        whisper_installed = False

    return {
        "installed": whisper_installed,
        "ffmpeg_available": shutil.which("ffmpeg") is not None,
        "checkpoint": checkpoint,
        "model_name": resolve_whisper_name(checkpoint),
        "device": get_device(),
        "loaded": _LOADED_MODEL is not None,
    }


def _load_model(checkpoint: str | None) -> tuple[Any, str]:
    """Lazy-load and cache the configured Whisper model."""
    global _LOADED_MODEL, _LOADED_NAME, _LOADED_DEVICE

    model_name = resolve_whisper_name(checkpoint)
    device = get_device()

    with _MODEL_LOCK:
        if _LOADED_MODEL is not None and _LOADED_NAME == model_name and _LOADED_DEVICE == device:
            return _LOADED_MODEL, device

        import whisper

        logger.info("Loading Whisper model '%s' on device='%s'", model_name, device)
        model = whisper.load_model(model_name, device=device)
        _LOADED_MODEL = model
        _LOADED_NAME = model_name
        _LOADED_DEVICE = device
        return model, device


def transcribe_audio_bytes(
    audio_bytes: bytes,
    *,
    filename: str = "recording.webm",
    language: str | None = "auto",
    checkpoint: str | None = None,
) -> dict[str, Any]:
    """Transcribe uploaded audio bytes with Whisper and delete temp file immediately."""
    if not audio_bytes:
        raise ValueError("Empty audio file")

    if shutil.which("ffmpeg") is None:
        raise RuntimeError(
            "ffmpeg is not installed or not on PATH; Whisper needs ffmpeg to decode browser audio."
        )

    model, device = _load_model(checkpoint)
    lang_code = resolve_language_code(language)

    suffix = Path(filename or "recording.webm").suffix.lower() or ".webm"
    tmp_path: str | None = None
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
            tmp.write(audio_bytes)
            tmp_path = tmp.name

        result = model.transcribe(
            tmp_path,
            language=lang_code,
            fp16=(device == "cuda"),
            task="transcribe",
        )
    finally:
        # Privacy rule: delete temporary audio immediately after processing.
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass

    text = str(result.get("text") or "").strip()
    detected_lang = str(result.get("language") or lang_code or "unknown")
    return {
        "text": text,
        "language": detected_lang,
        "model": resolve_whisper_name(checkpoint),
        "device": device,
        "fp16": device == "cuda",
    }
