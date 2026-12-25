"""Service 1 Whisper ASR module.

- Local GPU mode (RTX 4050): uses the checkpoint configured in
  backend/config/app_config.yaml with device='cuda' and fp16=True when
  openai-whisper, ffmpeg, and CUDA are available.
- Cloud fallback: when running without a local CUDA GPU (or without local
  whisper/ffmpeg), uses Groq's Whisper API (whisper-large-v3-turbo) via pure
  Python stdlib if GROQ_API_KEY is set — zero PyTorch/ffmpeg needed in cloud.
- Privacy rule: writes uploaded audio bytes to a temporary file only if required
  by local ffmpeg/whisper decoding and deletes it immediately in a finally block.
"""
from __future__ import annotations

import json
import logging
import mimetypes
import os
import shutil
import tempfile
import threading
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

_MODEL_LOCK = threading.Lock()
_LOADED_MODEL: Any = None
_LOADED_NAME: str | None = None
_LOADED_DEVICE: str | None = None

_GROQ_TRANSCRIBE_URL = "https://api.groq.com/openai/v1/audio/transcriptions"
_GROQ_WHISPER_MODEL = "whisper-large-v3-turbo"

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


def _local_whisper_installed() -> bool:
    try:
        import whisper  # noqa: F401

        return True
    except ImportError:
        return False


def _groq_api_key() -> str:
    key = os.getenv("GROQ_API_KEY", "").strip()
    if key:
        return key
    try:
        from dotenv import load_dotenv

        load_dotenv()
        return os.getenv("GROQ_API_KEY", "").strip()
    except ImportError:
        return ""


def whisper_status(checkpoint: str | None = None) -> dict[str, Any]:
    """Non-blocking availability report for /api/health."""
    local_ok = _local_whisper_installed()
    ffmpeg_ok = shutil.which("ffmpeg") is not None
    device = get_device()
    groq_ok = bool(_groq_api_key())
    return {
        "installed": local_ok,
        "ffmpeg_available": ffmpeg_ok,
        "groq_fallback_configured": groq_ok,
        "checkpoint": checkpoint,
        "model_name": resolve_whisper_name(checkpoint),
        "device": device,
        "loaded": _LOADED_MODEL is not None,
    }


def _load_model(checkpoint: str | None) -> tuple[Any, str]:
    """Lazy-load and cache the configured local Whisper model."""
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


def _transcribe_groq(
    audio_bytes: bytes,
    *,
    filename: str,
    lang_code: str | None,
    api_key: str,
) -> dict[str, Any]:
    """Transcribe audio bytes via Groq Whisper API using stdlib multipart upload."""
    boundary = f"----LegalEYEZ{uuid.uuid4().hex}"
    safe_name = Path(filename or "recording.webm").name or "recording.webm"
    mime = mimetypes.guess_type(safe_name)[0] or "application/octet-stream"

    parts: list[bytes] = []

    def add_field(name: str, value: str) -> None:
        parts.append(
            (
                f"--{boundary}\r\n"
                f'Content-Disposition: form-data; name="{name}"\r\n\r\n'
                f"{value}\r\n"
            ).encode("utf-8")
        )

    add_field("model", _GROQ_WHISPER_MODEL)
    add_field("response_format", "verbose_json")
    if lang_code:
        add_field("language", lang_code)

    parts.append(
        (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="{safe_name}"\r\n'
            f"Content-Type: {mime}\r\n\r\n"
        ).encode("utf-8")
    )
    parts.append(audio_bytes)
    parts.append(f"\r\n--{boundary}--\r\n".encode("utf-8"))

    body = b"".join(parts)
    req = urllib.request.Request(
        _GROQ_TRANSCRIBE_URL,
        data=body,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "User-Agent": "LegalEYEZ/2.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="ignore")[:200]
        raise RuntimeError(f"Cloud transcription HTTP {exc.code}: {detail}") from exc

    return {
        "text": str(data.get("text") or "").strip(),
        "language": str(data.get("language") or lang_code or "unknown"),
        "model": _GROQ_WHISPER_MODEL,
        "device": "groq_api",
        "fp16": False,
    }


def transcribe_audio_bytes(
    audio_bytes: bytes,
    *,
    filename: str = "recording.webm",
    language: str | None = "auto",
    checkpoint: str | None = None,
) -> dict[str, Any]:
    """Transcribe uploaded audio bytes (local CUDA Whisper first, Groq Whisper in cloud)."""
    if not audio_bytes:
        raise ValueError("Empty audio file")

    lang_code = resolve_language_code(language)
    local_ok = _local_whisper_installed() and shutil.which("ffmpeg") is not None
    device = get_device() if local_ok else "cpu"
    groq_key = _groq_api_key()

    # Prefer local Whisper when CUDA GPU is available (RTX 4050 local mode).
    if local_ok and device == "cuda":
        model, dev = _load_model(checkpoint)
        suffix = Path(filename or "recording.webm").suffix.lower() or ".webm"
        tmp_path: str | None = None
        try:
            with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
                tmp.write(audio_bytes)
                tmp_path = tmp.name

            result = model.transcribe(
                tmp_path,
                language=lang_code,
                fp16=True,
                task="transcribe",
            )
        finally:
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass

        return {
            "text": str(result.get("text") or "").strip(),
            "language": str(result.get("language") or lang_code or "unknown"),
            "model": resolve_whisper_name(checkpoint),
            "device": dev,
            "fp16": True,
        }

    # Cloud / non-GPU mode: use Groq Whisper API if configured (zero PyTorch/ffmpeg needed).
    if groq_key:
        return _transcribe_groq(
            audio_bytes,
            filename=filename,
            lang_code=lang_code,
            api_key=groq_key,
        )

    # Fallback: local CPU Whisper if installed with ffmpeg.
    if local_ok:
        model, dev = _load_model(checkpoint)
        suffix = Path(filename or "recording.webm").suffix.lower() or ".webm"
        tmp_path = None
        try:
            with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
                tmp.write(audio_bytes)
                tmp_path = tmp.name

            result = model.transcribe(
                tmp_path,
                language=lang_code,
                fp16=False,
                task="transcribe",
            )
        finally:
            if tmp_path and os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass

        return {
            "text": str(result.get("text") or "").strip(),
            "language": str(result.get("language") or lang_code or "unknown"),
            "model": resolve_whisper_name(checkpoint),
            "device": dev,
            "fp16": False,
        }

    raise RuntimeError(
        "No transcription backend available: configure GROQ_API_KEY or install local openai-whisper + ffmpeg."
    )
