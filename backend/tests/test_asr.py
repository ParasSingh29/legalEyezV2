"""Unit tests for Whisper ASR helper and /api/transcribe endpoint."""
from __future__ import annotations

from fastapi.testclient import TestClient

from app import asr, main


def test_resolve_whisper_name():
    assert asr.resolve_whisper_name("openai/whisper-small") == "small"
    assert asr.resolve_whisper_name("openai/whisper-base") == "base"
    assert asr.resolve_whisper_name("medium") == "medium"
    assert asr.resolve_whisper_name(None) == "small"


def test_resolve_language_code():
    assert asr.resolve_language_code("auto") is None
    assert asr.resolve_language_code("Hinglish") is None
    assert asr.resolve_language_code("English") == "en"
    assert asr.resolve_language_code("Hindi (हिन्दी)") == "hi"
    assert asr.resolve_language_code("Tamil (தமிழ்)") == "ta"


def test_transcribe_endpoint_empty_file_returns_400():
    client = TestClient(main.app)
    resp = client.post(
        "/api/transcribe",
        files={"file": ("empty.webm", b"", "audio/webm")},
        data={"language": "auto"},
    )
    assert resp.status_code == 400


def test_transcribe_endpoint_forwards_to_asr(monkeypatch):
    def fake_transcribe(audio_bytes: bytes, *, filename: str, language: str, checkpoint: str):
        assert audio_bytes == b"fake-audio-bytes"
        assert filename == "sample.wav"
        assert language == "Hindi (हिन्दी)"
        assert checkpoint == "openai/whisper-small"
        return {
            "text": "mera kiraya nahi diya",
            "language": "hi",
            "model": "small",
            "device": "cuda",
            "fp16": True,
        }

    monkeypatch.setattr(asr, "transcribe_audio_bytes", fake_transcribe)
    client = TestClient(main.app)
    resp = client.post(
        "/api/transcribe",
        files={"file": ("sample.wav", b"fake-audio-bytes", "audio/wav")},
        data={"language": "Hindi (हिन्दी)"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["text"] == "mera kiraya nahi diya"
    assert body["language"] == "hi"
    assert body["model"] == "small"


def test_health_includes_whisper_status():
    client = TestClient(main.app)
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert "whisper" in data
    assert data["whisper"]["checkpoint"] == "openai/whisper-small"
    assert data["whisper"]["model_name"] == "small"
    assert "groq_fallback_configured" in data["whisper"]


def test_transcribe_uses_groq_when_no_local_whisper(monkeypatch):
    monkeypatch.setattr(asr, "_local_whisper_installed", lambda: False)
    monkeypatch.setattr(asr, "_groq_api_key", lambda: "test-key")

    def fake_groq(audio_bytes: bytes, *, filename: str, lang_code, api_key: str):
        assert audio_bytes == b"cloud-audio"
        assert filename == "voice.webm"
        assert lang_code == "hi"
        assert api_key == "test-key"
        return {
            "text": "mera vetan nahi mila",
            "language": "hi",
            "model": "whisper-large-v3-turbo",
            "device": "groq_api",
            "fp16": False,
        }

    monkeypatch.setattr(asr, "_transcribe_groq", fake_groq)
    out = asr.transcribe_audio_bytes(
        b"cloud-audio",
        filename="voice.webm",
        language="Hindi (हिन्दी)",
        checkpoint="openai/whisper-small",
    )
    assert out["device"] == "groq_api"
    assert out["text"] == "mera vetan nahi mila"
