"""FastAPI app — LegalEYEZ v2 Milestone 1 skeleton.

Endpoints (auth + preferences + doc-type classification + health).
Milestone 2-7 routes are NOT implemented yet.
"""
from __future__ import annotations

import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

import jwt
from fastapi import Body, Depends, FastAPI, File, HTTPException, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from . import classifier, db, vault
from .config import load_settings

SETTINGS = load_settings()
DB = db.Users(SETTINGS.db_path)
VAULT = vault.EncryptedVault(SETTINGS.db_path)


def _require_jwt_secret() -> str:
    secret = SETTINGS.jwt_secret
    if not secret or "please-change-me" in secret:
        # Fail gracefully, not silently: refuse to sign weak dev secrets.
        raise HTTPException(
            status_code=status.HTTP_503_UNAVAILABLE,
            detail="AUTH_JWT_SECRET is not configured in .env (see .env.example)",
        )
    return secret


def create_token(user_id: int) -> str:
    secret = _require_jwt_secret()
    minutes = int(SETTINGS.auth.get("access_token_minutes", 480))
    payload = {"sub": str(user_id), "exp": int(time.time()) + minutes * 60, "iss": "legaleyez-v2"}
    return jwt.encode(payload, secret, algorithm=str(SETTINGS.auth.get("jwt_algorithm", "HS256")))


def decode_token(token: str) -> dict:
    secret = _require_jwt_secret()
    try:
        return jwt.decode(
            token,
            secret,
            algorithms=[str(SETTINGS.auth.get("jwt_algorithm", "HS256"))],
            issuer="legaleyez-v2",
        )
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=401, detail=f"Invalid token: {exc.__class__.__name__}") from exc


def current_user(
    credentials: HTTPAuthorizationCredentials = Depends(HTTPBearer(auto_error=False)),
) -> dict:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Missing Authorization: Bearer <token>")
    payload = decode_token(credentials.credentials)
    user = DB.get_public(int(payload["sub"]))
    if user is None:
        raise HTTPException(status_code=401, detail="Unknown user")
    return user


@asynccontextmanager
async def _lifespan(app: FastAPI):
    # Staged asset availability — reported, never blocking
    app.state.asset_report = {
        "corpus": sorted(p.name for p in SETTINGS.corpus_dir.glob("*.pdf")) if SETTINGS.corpus_dir.exists() else [],
        "cca_certs": (
            sorted(p.name for p in SETTINGS.cca_certs_dir.iterdir() if p.is_file())
            if SETTINGS.cca_certs_dir.exists()
            else []
        ),
        "uidai_certs": (
            sorted(p.name for p in SETTINGS.uidai_certs_dir.iterdir() if p.is_file())
            if SETTINGS.uidai_certs_dir.exists()
            else []
        ),
    }
    yield


import os

_extra_origins = [
    o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()
]

app = FastAPI(title="LegalEYEZ v2", version="0.1.0", lifespan=_lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_extra_origins,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?$|^https://[a-z0-9-]+\.vercel\.app$",
    allow_methods=["*"],
    allow_headers=["*"],
)

_PLUGINS = classifier.load_plugins()


# ---------------------------------------------------------------- auth
@app.post("/api/auth/register", status_code=201)
def register(body: dict):
    email = db.normalize_email(str(body.get("email") or "")) or None
    phone = db.normalize_phone(str(body.get("phone") or "")) or None
    password = str(body.get("password") or "")
    if not email and not phone:
        raise HTTPException(400, "Provide a valid email or phone")
    if len(password) < 8:
        raise HTTPException(400, "Password must be at least 8 characters")
    dpdp_consent = bool(body.get("dpdp_consent", False))
    if not dpdp_consent:
        raise HTTPException(400, "DPDP consent is required to create an account")
    try:
        user_id = DB.register(email, phone, password)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    token = create_token(user_id)
    return {"access_token": token, "token_type": "bearer", "user": DB.get_public(user_id)}


@app.post("/api/auth/login")
def login(body: dict):
    email = db.normalize_email(str(body.get("email") or "")) or None
    phone = db.normalize_phone(str(body.get("phone") or "")) or None
    password = str(body.get("password") or "")
    status_code, user_id = DB.verify_credentials_detailed(email, phone, password)
    if status_code == "missing_identifier":
        raise HTTPException(400, "Provide a valid email or phone number.")
    if status_code == "not_found_email":
        raise HTTPException(401, "Email is not registered. Try to create an account.")
    if status_code == "not_found_phone":
        raise HTTPException(401, "Phone number is not registered. Try to create an account.")
    if status_code == "wrong_password" or user_id is None:
        raise HTTPException(401, "Wrong password. Please try again.")
    return {"access_token": create_token(user_id), "token_type": "bearer", "user": DB.get_public(user_id)}


@app.post("/api/auth/forgot-password")
def forgot_password(body: dict):
    """Dev mode: returns the reset token directly (no SMTP in M1).
    Production: token is emailed; the token itself must never be in the response."""
    email = db.normalize_email(str(body.get("email") or "")) or None
    phone = db.normalize_phone(str(body.get("phone") or "")) or None
    with db.get_conn(SETTINGS.db_path) as conn:
        row = None
        if email:
            row = conn.execute("SELECT id FROM users WHERE lower(email) = ?", (email.lower(),)).fetchone()
        elif phone:
            row = conn.execute("SELECT id FROM users WHERE phone = ?", (phone,)).fetchone()
        if row is None:
            # Do not leak which accounts exist
            return {"detail": "If that email/phone exists, a reset link was generated (dev: use /api/auth/forgot-password/dev-token)."}
        token = uuid.uuid4().hex
        ttl = int(SETTINGS.auth.get("dev_reset_token_ttl_minutes", 30))
        conn.execute("DELETE FROM reset_tokens WHERE user_id = ?", (row["id"],))
        conn.execute("INSERT INTO reset_tokens (token, user_id) VALUES (?, ?)", (token, row["id"]))
    return {"dev_reset_token": token, "ttl_minutes": ttl}


@app.post("/api/auth/reset-password")
def reset_password(body: dict, user: dict = Depends(current_user)):
    new_password = str(body.get("password") or "")
    if len(new_password) < 8:
        raise HTTPException(400, "Password must be at least 8 characters")
    # M1 dev shortcut: any signed-in user can reset their own password.
    with db.get_conn(SETTINGS.db_path) as conn:
        import argon2

        conn.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            (argon2.PasswordHasher().hash(new_password), user["id"]),
        )
    return {"detail": "Password updated"}


# -------------------------------------------------------- preferences
@app.get("/api/me")
def me(user: dict = Depends(current_user)):
    return user


@app.put("/api/me/preferences")
def set_preferences(body: dict, user: dict = Depends(current_user)):
    lang = str(body.get("preferred_language", user.get("preferred_language", "en")))
    if lang not in ("en", "hi"):
        raise HTTPException(400, "preferred_language must be 'en' or 'hi'")
    ok = DB.set_preferences(
        user["id"],
        lang,
        bool(body.get("local_only", user.get("local_only", True))),
        # AI sharing stays opt-in and unchecked by default (privacy rule)
        bool(body.get("ai_sharing_opt_in", user.get("ai_sharing_opt_in", False))),
    )
    if not ok:
        raise HTTPException(404, "User not found")
    return DB.get_public(user["id"])


# ------------------------------------------------------ classification
@app.get("/api/doc-types")
def doc_types():
    return [
        {"id": p.id, "label_en": p.label_en, "label_hi": p.label_hi, "keywords": p.scoring_terms()}
        for p in _PLUGINS
    ]


@app.post("/api/classify")
def classify_endpoint(payload: dict, user: dict = Depends(current_user)):
    return classifier.classify(payload, _PLUGINS)


# ------------------------------------------------------ verification (Milestone 3)
@app.post("/api/verify")
async def verify_endpoint(
    file: UploadFile = File(...),
    consent_forensic: str = "false",
    request: Request = None,
):
    """Upload a document (PDF, image, .eml) for Tier A/B/C verification.

    Enforces consent_forensic before running any external Groq forensic review.
    """
    form_consent = False
    if request is not None:
        try:
            form = await request.form()
            raw_c = form.get("consent_forensic")
            if raw_c is not None:
                form_consent = str(raw_c).strip().lower() in {"1", "true", "yes"}
        except Exception:
            pass
    if not form_consent:
        form_consent = str(consent_forensic).strip().lower() in {"1", "true", "yes"}

    content = await file.read()
    if not content:
        raise HTTPException(400, "Empty file")

    # Extract text in memory for PDF, .eml, and text files (zero retention)
    extracted_text = ""
    fname_lower = (file.filename or "").lower()
    ctype_lower = (file.content_type or "").lower()
    if fname_lower.endswith(".pdf") or ctype_lower == "application/pdf":
        try:
            import pymupdf
            doc = pymupdf.open(stream=content, filetype="pdf")
            extracted_text = "\n".join(
                doc[i].get_text("text") or "" for i in range(min(len(doc), 10))
            )
            doc.close()
        except Exception:
            extracted_text = ""
    elif (
        fname_lower.endswith((".eml", ".txt"))
        or ctype_lower.startswith("text/")
        or ctype_lower == "message/rfc822"
    ):
        extracted_text = content.decode("utf-8", errors="ignore")
    elif fname_lower.endswith((".png", ".jpg", ".jpeg", ".webp", ".bmp")) or ctype_lower.startswith("image/"):
        from app.router import extract_image_text
        extracted_text = extract_image_text(content)

    # Build payload for classifier.verify
    payload = {
        "filename": file.filename or "unknown",
        "mime_type": file.content_type or "application/octet-stream",
        "file_bytes": content,
        "text": extracted_text,
        "consent_forensic": form_consent,
    }

    result = classifier.verify(payload, _PLUGINS, consent_forensic=form_consent)
    return result


# ------------------------------------------------------ triage (Milestone 5-6)
@app.post("/api/triage")
async def triage_endpoint(request: Request):
    """Service 1 Emergency Legal Triage."""
    ctype = (request.headers.get("content-type") or "").lower()
    text = ""
    gemini_opt_in = False
    language = "auto"

    if "application/json" in ctype:
        data = await request.json()
        text = str((data or {}).get("text") or "")
        gemini_opt_in = bool(
            (data or {}).get("consent_summary", (data or {}).get("gemini_opt_in", False))
        )
        language = str((data or {}).get("language") or "auto").strip() or "auto"
    else:
        form = await request.form()
        text = str(form.get("text") or "")
        raw_c = form.get("consent_summary")
        if raw_c is None:
            raw_c = form.get("gemini_opt_in")
        gemini_opt_in = str(raw_c or "").lower() in {"1", "true", "yes"}
        language = str(form.get("language") or "auto").strip() or "auto"

    if not text.strip():
        raise HTTPException(400, "No text content to triage")

    return classifier.triage(text, gemini_opt_in=gemini_opt_in, settings=SETTINGS, language=language)


_WHISPER_LANG_MAP = {
    "english": "en",
    "hinglish": "en",
    "hindi": "hi",
    "bengali": "bn",
    "marathi": "mr",
    "tamil": "ta",
    "telugu": "te",
    "gujarati": "gu",
    "kannada": "kn",
    "malayalam": "ml",
    "punjabi": "pa",
}


def _call_groq_whisper(groq_key: str, audio_bytes: bytes, filename: str, content_type: str, iso_lang: str | None) -> str:
    """Blocking Groq Whisper upload helper (run inside asyncio.to_thread)."""
    import json as _json
    import urllib.request as _req
    import uuid

    clean_ctype = content_type.split(";", 1)[0].strip() or "audio/webm"
    boundary = f"----LegalEYEZ{uuid.uuid4().hex}"

    parts = [
        f"--{boundary}\r\n".encode("utf-8"),
        b'Content-Disposition: form-data; name="model"\r\n\r\n',
        b"whisper-large-v3-turbo\r\n",
    ]
    if iso_lang:
        parts.extend([
            f"--{boundary}\r\n".encode("utf-8"),
            b'Content-Disposition: form-data; name="language"\r\n\r\n',
            f"{iso_lang}\r\n".encode("utf-8"),
        ])

    parts.extend([
        f"--{boundary}\r\n".encode("utf-8"),
        f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'.encode("utf-8"),
        f"Content-Type: {clean_ctype}\r\n\r\n".encode("utf-8"),
        audio_bytes,
        b"\r\n",
        f"--{boundary}--\r\n".encode("utf-8"),
    ])
    body = b"".join(parts)

    req = _req.Request(
        "https://api.groq.com/openai/v1/audio/transcriptions",
        data=body,
        headers={
            "Authorization": f"Bearer {groq_key}",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "User-Agent": "LegalEYEZ/2.0",
        },
        method="POST",
    )
    with _req.urlopen(req, timeout=20) as resp:
        data = _json.loads(resp.read().decode("utf-8"))
        return str(data.get("text") or "").strip()


# ------------------------------------------------------------- audio transcription (Groq Whisper)
@app.post("/api/transcribe")
async def transcribe_endpoint(request: Request):
    """Transcribe uploaded/recorded audio in memory via Groq whisper-large-v3-turbo."""
    import asyncio
    import urllib.error as _urlerr
    from dotenv import load_dotenv

    load_dotenv()
    groq_key = os.environ.get("GROQ_API_KEY", "").strip()
    if not groq_key:
        raise HTTPException(503, "GROQ_API_KEY is not configured for voice transcription.")

    form = await request.form()
    consent_tx = str(form.get("consent_transcription") or "").strip().lower() in {"1", "true", "yes"}
    if not consent_tx:
        raise HTTPException(
            403,
            "Explicit transcription consent (consent_transcription=true) is required before sending audio to Groq.",
        )

    upload = form.get("file")
    if upload is None or not hasattr(upload, "read"):
        raise HTTPException(400, "No audio file provided.")

    audio_bytes = await upload.read()
    if not audio_bytes:
        raise HTTPException(400, "Empty audio file.")

    raw_lang = str(form.get("language") or "auto").strip().lower()
    iso_lang = None
    for key, code in _WHISPER_LANG_MAP.items():
        if key in raw_lang:
            iso_lang = code
            break

    filename = getattr(upload, "filename", None) or "recording.webm"
    content_type = getattr(upload, "content_type", None) or "audio/webm"

    try:
        text = await asyncio.to_thread(
            _call_groq_whisper, groq_key, audio_bytes, filename, content_type, iso_lang
        )
        return {"text": text}
    except _urlerr.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="ignore")[:200]
        raise HTTPException(502, f"Transcription failed ({exc.code}): {detail}")
    except Exception as exc:
        raise HTTPException(502, f"Transcription error: {type(exc).__name__}")


# ------------------------------------------------------------- encrypted vault (opt-in, user_id scoped)
@app.get("/api/vault")
def vault_list(user: dict = Depends(current_user)):
    return {"items": VAULT.list_records(user["id"])}


@app.post("/api/vault", status_code=201)
async def vault_save(request: Request, user: dict = Depends(current_user)):
    """Save an encrypted Service 1 or Service 2 record scoped strictly to user_id."""
    import json as _json

    ctype = (request.headers.get("content-type") or "").lower()
    blob_bytes: bytes | None = None
    content_type = "application/json"

    if "application/json" in ctype:
        body = await request.json()
        service = str((body or {}).get("service") or "service1")
        label = str((body or {}).get("label") or "Saved record")
        metadata = (body or {}).get("metadata") or {}
    else:
        form = await request.form()
        service = str(form.get("service") or "service2")
        label = str(form.get("label") or "Saved document")
        raw_meta = str(form.get("metadata") or "{}")
        try:
            metadata = _json.loads(raw_meta)
        except Exception:
            metadata = {}
        upload = form.get("file")
        if upload is not None and hasattr(upload, "read"):
            blob_bytes = await upload.read()
            content_type = getattr(upload, "content_type", None) or "application/octet-stream"

    if service not in {"service1", "service2"}:
        raise HTTPException(400, "service must be 'service1' or 'service2'")

    try:
        record_id = VAULT.save_record(
            user_id=user["id"],
            service=service,
            label=label,
            metadata=metadata if isinstance(metadata, dict) else {},
            blob_bytes=blob_bytes,
            content_type=content_type,
        )
    except RuntimeError as exc:
        raise HTTPException(503, str(exc)) from exc
    return {"id": record_id, "service": service, "label": label}


@app.get("/api/vault/{record_id}")
def vault_get(record_id: int, user: dict = Depends(current_user)):
    try:
        rec = VAULT.get_record(user["id"], record_id)
    except RuntimeError as exc:
        raise HTTPException(503, str(exc)) from exc
    if rec is None:
        raise HTTPException(404, "Record not found")
    return rec


@app.delete("/api/vault/{record_id}")
def vault_delete(record_id: int, user: dict = Depends(current_user)):
    deleted = VAULT.delete_record(user["id"], record_id)
    if not deleted:
        raise HTTPException(404, "Record not found")
    return {"deleted": True, "id": record_id}


# ------------------------------------------------------------- health
@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "milestone": 1,
        "jwt_configured": bool(SETTINGS.jwt_secret and "please-change-me" not in SETTINGS.jwt_secret),
        "vault_configured": bool(SETTINGS.vault_master_key),
        "gemini_configured": bool(SETTINGS.gemini_api_key),
        "maps_configured": bool(SETTINGS.maps_api_key),
        "emergency_numbers": SETTINGS.emergency,
        "assets": dict(getattr(app.state, "asset_report", {})),
        "plugins": [p.id for p in _PLUGINS],
        "notice": "Information and triage only — not legal advice. Never use 'Safe' as a verdict.",
    }
