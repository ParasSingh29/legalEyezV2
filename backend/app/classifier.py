"""Plugin-based document-type and trust-classifier (Milestone 1-2).

Milestone 1: doc-type classification against YAML plugins.
Milestone 2: Tier C trust scoring (probabilistic) + verdict precedence.

See also: backend/config/app_config.yaml for tier_c weights and thresholds.
"""
from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

try:
    from pyzbar.pyzbar import decode
except (ImportError, OSError, FileNotFoundError):
    decode = None

import cv2
import numpy as np
from pathlib import Path
from typing import Any
from dataclasses import dataclass, field

PLUGIN_DIR = Path(__file__).resolve().parent.parent / "config" / "doc_plugins"


@dataclass
class DocPlugin:
    id: str
    label_en: str
    label_hi: str
    enabled: bool
    keywords: dict[str, list[str]]
    raw: dict[str, Any] = field(repr=False)

    def scoring_terms(self) -> list[str]:
        terms: list[str] = []
        for lang in ("en", "hi"):
            for kw in self.keywords.get(lang) or []:
                terms.append(kw.lower())
        return terms


def load_plugins(directory: Path | None = None) -> list[DocPlugin]:
    """Load every enabled plugin YAML in the doc_plugins directory."""
    d = directory or PLUGIN_DIR
    if not d.exists():
        return []
    plugins: list[DocPlugin] = []
    for path in sorted(d.glob("*.yaml")) + sorted(d.glob("*.yml")):
        data = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
        if not data.get("id"):
            continue
        if not data.get("enabled", True):
            continue
        plugins.append(
            DocPlugin(
                id=str(data["id"]),
                label_en=str(data.get("label_en", data["id"])),
                label_hi=str(data.get("label_hi", data["id"])),
                enabled=True,
                keywords=data.get("keywords") or {},
                raw=data,
            )
        )
    return plugins


def _extract_text(payload: dict[str, Any]) -> str:
    """Best-effort text from a classification request.

    Accepts {filename, text} directly. PDFs/bytes are NOT parsed in M1 —
    content-based classification of binary files arrives with Tier B (M3).
    """
    text = (payload.get("text") or "").strip()
    if text:
        return text
    mime = str(payload.get("mime_type") or "")
    if mime.startswith("image/") or mime == "application/pdf":
        return ""  # pending OCR (M3) — classifier must not fake keywords
    return ""


def classify(payload: dict[str, Any], plugins: list[DocPlugin]) -> dict[str, Any]:
    """Score one document against all enabled plugins.

    Rules:
    - .eml files force the email plugin when it exists (deterministic).
    - Otherwise: keyword hits (case-insensitive substring) per plugin,
      confidence = hits / min(3, expected hits). 0 hits everywhere -> unknown.
    """
    filename = str(payload.get("filename") or "")
    stem = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    text = _extract_text(payload)
    haystack = (filename + "\n" + text).lower()

    scores: list[dict[str, Any]] = []
    for plugin in plugins:
        hits = [t for t in dict.fromkeys(plugin.scoring_terms()) if t in haystack]
        forced = (plugin.id == "email_eml" and stem == "eml") or (
            plugin.id == "govt_id_correspondence" and stem in ("png", "jpg", "jpeg") and not text
        )
        if forced:
            hits = ["<filename-extension match>"]
        if not hits:
            continue
        # Forced (extension-determined) matches are deterministic and outrank
        # keyword guesses, so give them full confidence.
        confidence = 1.0 if forced else min(1.0, len(hits) / 3.0)
        scores.append({"plugin": plugin.id, "hits": hits, "confidence": round(confidence, 3), "forced": bool(forced)})

    if not scores:
        return {
            "doc_type": "unknown",
            "label_en": "Unknown document",
            "label_hi": "अज्ञात दस्तावज़",
            "confidence": 0.0,
            "evidence": [],
            "note": "No classifier plugin matched; content checks are pending (Tier B, M3).",
        }

    scores.sort(key=lambda s: (s["confidence"], s["hits"]), reverse=True)
    best = scores[0]
    plugin = next(p for p in plugins if p.id == best["plugin"])
    return {
        "doc_type": plugin.id,
        "label_en": plugin.label_en,
        "label_hi": plugin.label_hi,
        "confidence": best["confidence"],
        "evidence": best["hits"],
        "forced": best["forced"],
        "note": None,
    }


@dataclass
class TierCWeights:
    w1: float = 0.40
    w2: float = 0.25
    w3: float = 0.20
    w4: float = 0.15


def load_tier_c_config() -> TierCWeights:
    return TierCWeights()


def compute_tier_c(cauth: float, clayout: float, cval: float, cfor: float) -> dict[str, Any]:
    weights = load_tier_c_config()
    vals = [max(0.0, min(1.0, float(x))) for x in (cauth, clayout, cval, cfor)]

    if all(v == 0.0 for v in vals):
        return {
            "score": 50.0,
            "verdict_level": "suspicious",
            "reason": "neutral_cauth_fallback",
        }

    weighted = (
        vals[0] * weights.w1
        + vals[1] * weights.w2
        + vals[2] * weights.w3
        + vals[3] * weights.w4
    )
    score = round(max(0.0, min(100.0, weighted * 100.0)), 2)

    if score >= 80.0:
        verdict_level = "verified"
    elif score >= 60.0:
        verdict_level = "likely_genuine"
    elif score >= 35.0:
        verdict_level = "suspicious"
    else:
        verdict_level = "unsafe"

    return {
        "score": score,
        "verdict_level": verdict_level,
        "reason": "weighted_tier_c",
    }


def verify(
    payload: dict[str, Any],
    plugins: Any = None,
    *,
    consent_forensic: bool = False,
) -> dict[str, Any]:
    """Verify an uploaded document and return the full /api/verify contract.

    Top-level keys: doc_type, verdict_level, verdict_en, verdict_hi, score,
    score_breakdown, tier_results, missing_checks, tampered_hard_block, reason,
    scan_warnings, format_ceiling_notice, telemetry.
    """
    import time as _time

    _t0 = _time.perf_counter()
    filename = str(payload.get("filename") or "unknown")
    mime_type = str(payload.get("mime_type") or "")
    consent_flag = bool(consent_forensic or payload.get("consent_forensic", False))

    # Bytes arrive as "file_bytes" (main.py /api/verify), with content/bytes
    # kept as fallbacks for direct callers.
    content = payload.get("file_bytes") or payload.get("content") or payload.get("bytes") or b""
    if isinstance(content, str):
        content_bytes = content.encode("utf-8", errors="ignore")
    elif isinstance(content, (bytes, bytearray)):
        content_bytes = bytes(content)
    else:
        content_bytes = b""

    stem = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    active_plugins = list(plugins) if plugins else []

    # --- doc-type classification (M1 plugin matching) ---
    cls = classify(payload, active_plugins)
    doc_type = cls.get("doc_type", "unknown")

    is_pdf = stem == "pdf" or mime_type == "application/pdf"
    is_eml = stem == "eml" or mime_type == "message/rfc822"
    is_image = stem in {"png", "jpg", "jpeg", "webp"} or mime_type.startswith("image/")

    missing_checks: list[str] = []

    from app.router import (
        build_explainer_and_roadmap,
        build_findings_breakdown,
        compute_cval_cfor,
        run_ai_forensic_review,
        run_pre_checks,
        run_tier_a_pyhanko,
        run_tier_b_qr,
    )

    # --- Tier A: pyHanko digital signature (PDF only) ---
    tier_a = run_tier_a_pyhanko(content_bytes, is_pdf)
    signature_present = bool(tier_a["signature_present"])
    tier_a_passed = bool(tier_a["passed"])
    if is_pdf and not signature_present:
        missing_checks.append("digital_signature")

    # --- Tier B: QR decode + deterministic .eml header checks ---
    eml_missing: list[str] = []
    if is_eml and content_bytes:
        header_block = content_bytes.split(b"\r\n\r\n", 1)[0]
        header_block = header_block.split(b"\n\n", 1)[0]
        hdr = header_block.decode("latin-1", errors="ignore").upper()
        if "SUBJECT:" not in hdr:
            missing_checks.append("subject_header")
            eml_missing.append("subject_header")
        if "MIME-VERSION:" not in hdr:
            missing_checks.append("mime_version")
            eml_missing.append("mime_version")

    doc_text = str(payload.get("text") or "")
    tier_b_qr = run_tier_b_qr(content_bytes, is_pdf, is_image, doc_text)
    if (is_pdf or is_image) and not tier_b_qr["qr_found"]:
        missing_checks.append("qr_decode")

    tier_b_passed = (not eml_missing) if is_eml else bool(tier_b_qr["passed"])

    # --- Deterministic pre-checks (hard blocks) ---
    pre_checks = run_pre_checks(
        file_bytes=content_bytes,
        text=doc_text,
        is_pdf=is_pdf,
        is_eml=is_eml,
        tier_a=tier_a,
        tier_b=tier_b_qr,
    )
    tampered_hard_block = bool(pre_checks["is_hard_block"])

    # --- Tier C: probabilistic trust scoring ---
    if tier_a.get("passed"):
        cauth = 1.0
    elif signature_present and not tier_a.get("tampered"):
        cauth = 0.75
    elif content_bytes:
        cauth = 0.5
    else:
        cauth = 0.0

    if is_pdf:
        from app.router import run_pdf_forensics
        _pf = run_pdf_forensics(content_bytes, is_pdf=True)
        clayout = 0.5
        if any("Consistent page dimensions" in g for g in _pf["genuine"]):
            clayout += 0.25
        if any("Consistent font palette" in g for g in _pf["genuine"]) or any("Moderately diverse fonts" in u for u in _pf["unclear"]):
            clayout += 0.25
        if any("Unusually high number of distinct fonts" in s for s in _pf["suspicious"]):
            clayout = max(0.1, clayout - 0.35)
        clayout = round(min(1.0, clayout), 2)
    else:
        clayout = 0.5 if stem in {"eml"} else 0.2

    cval, cfor, scam_intent_score = compute_cval_cfor(
        text=doc_text,
        doc_type=doc_type,
        tier_a=tier_a,
        tier_b=tier_b_qr,
        pre_checks=pre_checks,
    )
    ai_review = run_ai_forensic_review(doc_text, consent_forensic=consent_flag)
    if ai_review["used"]:
        # Do not let LLM heuristics override a cryptographically intact PDF signature
        effective_ai_risk = (
            min(ai_review["risk_score"], 25.0)
            if (signature_present and not tier_a.get("tampered") and not tampered_hard_block)
            else ai_review["risk_score"]
        )
        if effective_ai_risk > scam_intent_score:
            scam_intent_score = effective_ai_risk
            if not tampered_hard_block:
                cfor = max(0.1, round(min(cfor, 1.0 - (scam_intent_score / 100.0)), 2))
    tier_c_result = compute_tier_c(cauth, clayout, cval, cfor)
    base_score = tier_c_result["score"]

    suspicious_cap = 60.0
    verified_min = 80.0
    if tampered_hard_block:
        score = 0.0
        cap_note = "tampered_hard_block"
    elif (is_pdf and not signature_present) or eml_missing:
        score = round(min(base_score, suspicious_cap), 2)
        cap_note = "suspicious_cap"
    elif not tier_a_passed and not tier_b_passed and base_score >= verified_min:
        score = round(min(base_score, verified_min - 1.0), 2)
        cap_note = "tier_c_max_likely_genuine"
    else:
        score = base_score
        cap_note = None

    verdict_subtype: str | None = None
    if tampered_hard_block or scam_intent_score >= 70.0:
        verdict_level = "unsafe"
        verdict_subtype = "hard_block" if tampered_hard_block else "high_scam_intent"
    elif score >= verified_min and scam_intent_score < 25.0:
        verdict_level = "verified"
    elif score >= suspicious_cap + 1 and scam_intent_score < 25.0:
        verdict_level = "likely_genuine"
    elif score >= 1:
        verdict_level = "suspicious"
        if score >= 40.0 and scam_intent_score < 25.0:
            verdict_subtype = "incomplete_low_risk"
        else:
            verdict_subtype = "risk_detected"
    else:
        verdict_level = "unsafe"
        verdict_subtype = "low_score"

    labels = {
        "verified": ("Verified", "सत्यापित"),
        "likely_genuine": ("Likely genuine", "प्रभावी रूप से शुद्ध"),
        "suspicious": ("Suspicious", "शक के घेरे में"),
        "unsafe": ("Unsafe", "असुरक्षित"),
    }
    if verdict_subtype == "incomplete_low_risk":
        verdict_en, verdict_hi = ("Incomplete · Low risk", "अपूर्ण · कम जोखिम")
    else:
        verdict_en, verdict_hi = labels[verdict_level]

    if tampered_hard_block:
        reason = "Document failed the hard tamper check (invalid/corrupt structure) — unsafe"
    elif verdict_subtype == "high_scam_intent":
        reason = f"High scam intent detected ({round(scam_intent_score)}%) — unsafe despite document score"
    elif verdict_subtype == "incomplete_low_risk":
        missing_str = ", ".join(missing_checks) if missing_checks else "cryptographic proof"
        reason = f"No major scam indicators detected, but evidence is incomplete — missing: {missing_str}"
    elif cap_note:
        reason = "Evidence capped at Suspicious — missing checks: " + ", ".join(missing_checks)
    else:
        reason = str(tier_c_result.get("reason", "weighted_tier_c"))

    score_breakdown = {
        "cauth": cauth,
        "clayout": clayout,
        "cval": cval,
        "cfor": cfor,
        "tier_c_score": base_score,
        "final_score": score,
        "cap": cap_note,
    }

    tier_results = {
        "A": {"passed": tier_a_passed, "check": "digital_signature"},
        "B": {"passed": tier_b_passed, "check": "pre_checks_qr_ocr"},
        "C": {"passed": base_score >= verified_min, "score": base_score},
    }

    m4 = build_explainer_and_roadmap(doc_type, verdict_level, verdict_subtype)
    findings = build_findings_breakdown(
        file_bytes=content_bytes,
        text=doc_text,
        doc_type=doc_type,
        is_pdf=is_pdf,
        is_eml=is_eml,
        tier_a=tier_a,
        tier_b=tier_b_qr,
        pre_checks=pre_checks,
        missing_checks=missing_checks,
        scam_intent_score=scam_intent_score,
    )
    if ai_review["used"] and ai_review["red_flags"]:
        for flag in ai_review["red_flags"]:
            findings["suspicious_signals"].append(f"[AI Forensic] {flag}")

    # Scan clarity / deskew warnings & format-ceiling notice (Item 7)
    scan_warnings: list[str] = []
    if is_image:
        scan_warnings.append("Images are not deskewed or histogram-equalized; blurry, angled, or cropped photos reduce OCR accuracy.")
        if not doc_text.strip():
            scan_warnings.append("No readable text extracted from this image. Try a clearer, well-lit photo or upload the original PDF.")
    if is_pdf and not signature_present:
        format_ceiling_notice = (
            "Unsigned PDFs cannot be cryptographically verified — authenticity is capped at 60/100 (Incomplete · Low risk) "
            "even when no scam indicators are found."
        )
    elif is_image:
        format_ceiling_notice = (
            "Photos and image scans carry no verifiable digital signature — they cannot be cryptographically verified "
            "or rated above Incomplete · Low risk without an original signed PDF."
        )
    else:
        format_ceiling_notice = None

    from app.privacy import guard_list
    guarded_roadmap, gr_count = guard_list(m4["roadmap"])
    latency_ms = round((_time.perf_counter() - _t0) * 1000, 1)
    telemetry = {
        "route_used": ai_review.get("route_used", "local_fallback"),
        "pii_redaction_count": int(ai_review.get("pii_redaction_count", 0)),
        "guardrail_rewrites": gr_count,
        "latency_ms": latency_ms,
        "consent_forensic": consent_flag,
    }

    return {
        "doc_type": doc_type,
        "label_en": cls.get("label_en", "Unknown document"),
        "label_hi": cls.get("label_hi", "अज्ञात दस्तावेज़"),
        "confidence": cls.get("confidence", 0.0),
        "verdict_level": verdict_level,
        "verdict_subtype": verdict_subtype,
        "verdict_en": verdict_en,
        "verdict_hi": verdict_hi,
        "score": score,
        "authenticity_score": score,
        "scam_intent_score": scam_intent_score,
        "findings": findings,
        "scan_warnings": scan_warnings,
        "format_ceiling_notice": format_ceiling_notice,
        "doc_explainer": m4["doc_explainer"],
        "roadmap": guarded_roadmap,
        "independent_verification_reminder": m4["independent_verification_reminder"],
        "score_breakdown": score_breakdown,
        "tier_results": tier_results,
        "missing_checks": missing_checks,
        "tampered_hard_block": tampered_hard_block,
        "reason": reason,
        "telemetry": telemetry,
    }


# ------------------------------------------------------------ triage (M5)
# Emergency Legal Triage — information only, NEVER legal advice.
# Local mode is deterministic (built-in topic list + corpus statute names);
# Gemini is opt-in and degrades to local mode on any failure (privacy rule).

_TRIAGE_TOPICS: list[dict[str, Any]] = [
    {
        "key": "police_fir",
        "label_en": "Police / FIR / arrest / custody",
        "keywords": ("police", "fir", "arrest", "custody", "constable", "complaint", "complain", "lodged"),
        "statute": "Bharatiya Nyaya Sanhita, 2023",
        "urgent": True,
    },
    {
        "key": "assault",
        "label_en": "Assault / injury",
        "keywords": ("assault", "beaten", "hurt", "injur", "threat", "attack"),
        "statute": "Bharatiya Nyaya Sanhita, 2023",
        "urgent": True,
    },
    {
        "key": "theft_fraud",
        "label_en": "Theft / fraud / cyber crime",
        "keywords": ("stolen", "theft", "fraud", "scam", "cheated", "cyber", "online", "bank", "transfer", "phishing"),
        "statute": "Bharatiya Nyaya Sanhita, 2023",
        "urgent": False,
    },
    {
        "key": "women_dv",
        "label_en": "Women / domestic matters",
        "keywords": ("dowry", "domestic", "violence", "husband", "in-laws", "protection order", "stridhan"),
        "statute": None,  # DV Act 2005 not in the staged corpus — never cited from general knowledge
        "urgent": True,
    },
    {
        "key": "tenancy",
        "label_en": "Tenancy / rental / eviction",
        "keywords": ("rent", "rental", "tenant", "landlord", "evict", "lease", "deed", "deposit", "flat"),
        "statute": "Model Tenancy Act, 2021",
        "urgent": False,
    },
    {
        "key": "employment",
        "label_en": "Employment / wages / labour",
        "keywords": ("salary", "wage", "employee", "employer", "labour", "labourer", "retrench", "gratuity", "overtime", "factory"),
        "statute": "The Code on Wages, 2019 / The Industrial Relations Code, 2020",
        "urgent": False,
    },
    {
        "key": "social_security",
        "label_en": "Social security / workmen",
        "keywords": ("pension", "injury at work", "compensation", "worker injured", "social security"),
        "statute": "The Code on Social Security, 2020",
        "urgent": False,
    },
    {
        "key": "workplace_safety",
        "label_en": "Workplace safety / working conditions",
        "keywords": ("workplace", "safety", "accident at work", "machinery", "working conditions"),
        "statute": "The Occupational Safety, Health and Working Conditions Code, 2020",
        "urgent": False,
    },
    {
        "key": "child",
        "label_en": "Child matters",
        "keywords": ("child", "minor", "custody of child", "15100"),
        "statute": None,  # child-welfare statutes not in the staged corpus
        "urgent": True,
    },
]


def _triage_local_summary(cleaned: str, matched: list[dict[str, Any]]) -> str:
    if not matched:
        return (
            "Local summary: your statement did not clearly match the built-in triage topics. "
            "A fuller local summary will be produced once the ASR pipeline is connected. "
            "If you are in immediate danger, call 112 now."
        )
    names = ", ".join(t["label_en"] for t in matched[:3])
    urgent = "If you are in immediate danger, call 112 now. " if any(t["urgent"] for t in matched) else ""
    return (
        f"Local summary: your statement is about {names}. {urgent}"
        "This is information and triage only — it is not legal advice."
    )


def _triage_gemini_summary(statement: str, model_id: str, api_key: str) -> str:
    """Opt-in Gemini summary via the public REST API (stdlib only, no SDK dep)."""
    import urllib.request

    system = (
        "You summarise a user's spoken statement for an emergency legal-triage app "
        "aimed at lay users in India. Reply with 2-3 plain, neutral sentences in English. "
        "Information and triage only — never give legal advice, and never describe "
        "anything as safe or verified. You may reference ONLY these statutes: "
        "Bharatiya Nyaya Sanhita 2023; Model Tenancy Act 2021; Code on Social Security 2020; "
        "Code on Wages 2019; Industrial Relations Code 2020; Occupational Safety, Health "
        "and Working Conditions Code 2020. Do not invent provisions."
    )
    body = json.dumps(
        {
            "system_instruction": {"parts": [{"text": system}]},
            "contents": [{"parts": [{"text": statement}]}],
        }
    ).encode("utf-8")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent"
    req = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    parts = data["candidates"][0]["content"]["parts"]
    return " ".join(p.get("text", "") for p in parts).strip()


def triage(
    text: str,
    gemini_opt_in: bool = False,
    settings: Any = None,
    language: str = "auto",
) -> dict[str, Any]:
    """Emergency Legal Triage (Service 1). Deterministic, local-first.

    - Runs pre-RAG scope gate before any LLM call.
    - Redacts PII before sending text to Groq / Gemini.
    - Anchors key slots (dispute_type, amount, currency, counterparty, language).
    - Rewrites helpline-as-law, ignore-notice phrasing, placeholder URLs, and dummy phones.
    - Marks grounding_status='ungrounded_draft_navigation' until dense RAG is connected.
    """
    import time as _time
    from .config import load_settings
    from .privacy import apply_output_guardrails, check_scope_gate, extract_slots, guard_list, redact_pii

    _t0 = _time.perf_counter()
    cleaned = " ".join(str(text or "").split())

    settings = load_settings()
    emergency = settings.emergency or {}

    # Pre-RAG scope gate (Item 5)
    scope = check_scope_gate(cleaned)
    if not scope["allowed"]:
        return {
            "disclaimer_en": "Information and triage only — not legal advice.",
            "disclaimer_hi": "केवल जानकारी और पहचान — कानूनी सलाह नहीं।",
            "grounding_status": "ungrounded_draft_navigation",
            "scope_blocked": True,
            "scope_category": scope["category"],
            "summary_en": scope["message"],
            "legal_aspects": ["No statute citation — request was filtered by the scope gate."],
            "next_steps": [
                "If this is an emergency, call 112 (Police/Emergency), 1930 (Cyber Fraud), or 15100 (NALSA Legal Aid).",
                "Describe the specific Indian legal issue (e.g., unpaid wages, eviction threat, fraud notice, police encounter).",
            ],
            "slots": extract_slots(cleaned, language),
            "nearest_authority": {
                "police": {"label_en": "Police", "label_hi": "पुलिस", "number": str(emergency.get("police", "112"))},
                "women_helpline": {"label_en": "Cyber Fraud", "label_hi": "साइबर अपराध", "number": str(emergency.get("women_helpline", "1930"))},
                "child_line": {"label_en": "Legal Aid", "label_hi": "विधिक सहायता", "number": str(emergency.get("child_line", "15100"))},
            },
            "map_stub": True,
            "gemini_opt_in": False,
            "gemini_used": False,
            "gemini_note": f"Scope gate blocked ({scope['category']}); no external AI call made.",
            "citations_note": "Ungrounded / Draft Navigation — statute RAG retrieval is not yet connected.",
            "telemetry": {
                "route_used": "local_fallback",
                "pii_redaction_count": 0,
                "guardrail_rewrites": 0,
                "latency_ms": round((_time.perf_counter() - _t0) * 1000, 1),
            },
        }

    # Redact PII before any external AI call (Item 3)
    redacted_text, pii_count = redact_pii(cleaned)
    slots = extract_slots(cleaned, language)

    low = cleaned.lower()
    matched = [t for t in _TRIAGE_TOPICS if any(kw in low for kw in t["keywords"])]

    summary_en = _triage_local_summary(cleaned, matched)
    ai_next_steps: list[str] | None = None
    ai_legal_aspects: list[str] | None = None
    gemini_used = False
    route_used = "local_fallback"
    gemini_note = "AI consent OFF — local mode (no external call made)."
    if gemini_opt_in:
        import os
        from dotenv import load_dotenv
        load_dotenv()
        groq_key = os.environ.get("GROQ_API_KEY", "").strip()
        slot_hint = (
            f"Anchored context slots (do NOT drift): dispute_type={slots['dispute_type']}, "
            f"amount={slots['amount'] or 'unspecified'}, currency={slots['currency'] or 'unspecified'}, "
            f"counterparty={slots['counterparty'] or 'unspecified'}, language={slots['language']}."
        )
        if groq_key:
            try:
                import json as _json
                import urllib.request as _req
                if language == "auto":
                    if re.search(r"[\u0A80-\u0AFF]", cleaned):
                        lang_rule = "Respond strictly in Gujarati (ગુજરાતી script)."
                    elif re.search(r"[\u0B80-\u0BFF]", cleaned):
                        lang_rule = "Respond strictly in Tamil (தமிழ் script)."
                    elif re.search(r"[\u0C00-\u0C7F]", cleaned):
                        lang_rule = "Respond strictly in Telugu (తెలుగు script)."
                    elif re.search(r"[\u0980-\u09FF]", cleaned):
                        lang_rule = "Respond strictly in Bengali (বাংলা script)."
                    elif re.search(r"[\u0C80-\u0CFF]", cleaned):
                        lang_rule = "Respond strictly in Kannada (ಕನ್ನಡ script)."
                    elif re.search(r"[\u0D00-\u0D7F]", cleaned):
                        lang_rule = "Respond strictly in Malayalam (മലയാളം script)."
                    elif re.search(r"[\u0A00-\u0A7F]", cleaned):
                        lang_rule = "Respond strictly in Punjabi (Gurmukhi script)."
                    elif re.search(r"[\u0900-\u097F]", cleaned):
                        lang_rule = "Respond strictly in Hindi (Devanagari script)."
                    else:
                        lang_rule = (
                            "Respond STRICTLY in clear, simple English (Latin script only). "
                            "Do NOT reply in Hindi or Devanagari unless the user explicitly wrote in Hindi."
                        )
                else:
                    lang_rule = (
                        f"Respond STRICTLY in {language} "
                        "(clear, simple language suitable for a lay user in India)."
                    )
                body = _json.dumps({
                    "model": "openai/gpt-oss-20b",
                    "messages": [
                        {
                            "role": "system",
                            "content": (
                                "You are LegalEYEZ, an Indian emergency legal triage assistant. "
                                "Provide information and triage only (never legal advice). "
                                "NEVER present helpline numbers (112, 1930, 181, 15100) as laws or sections. "
                                "NEVER invent URLs or placeholder domains like bankname.com or dummy phone numbers. "
                                "NEVER tell a user to simply 'ignore' an official notice; advise independent verification. "
                                f"{slot_hint} "
                                "Use only real, accurate Indian laws and official bodies "
                                "(e.g., BNS 2023 instead of IPC, Motor Vehicles Act 1988 & Rule 139 CMVR for DigiLocker/mParivahan validity, "
                                "POSH Act 2013 with ICC/LCC/shebox.wcd.gov.in, Code on Wages 2019, "
                                "Model Tenancy Act 2021 — never invent section numbers or acronyms). "
                                f"{lang_rule} "
                                "Reply ONLY with valid JSON: "
                                '{"summary": "2-3 clear sentences directly addressing the user\'s exact situation and rights", '
                                '"legal_aspects": ["Applicable Indian Act/Rule and brief accurate meaning", "Applicable Act/Rule 2"], '
                                '"next_steps": ["Step 1: RIGHT NOW / ON THE SPOT — immediate calm, safe action to take right this moment", '
                                '"Step 2: Evidence to capture right now (names, badge, photo/video, receipts, screenshots)", '
                                '"Step 3: Immediate complaint / escalation channel (portal, senior officer, helpline)", '
                                '"Step 4: Formal follow-up & free legal aid (call 15100 / DLSA / court)"]} '
                                "Do NOT include '1.' or '2.' prefixes inside next_steps strings. "
                                "ALWAYS start next_steps[0] with what the user should do RIGHT NOW in the middle of the situation before telling them to visit any office or police station."
                            ),
                        },
                        {"role": "user", "content": redacted_text},
                    ],
                    "temperature": 0.2,
                    "max_tokens": 1600,
                    "reasoning_effort": "low",
                    "response_format": {"type": "json_object"},
                }).encode("utf-8")
                req = _req.Request(
                    "https://api.groq.com/openai/v1/chat/completions",
                    data=body,
                    headers={
                        "Content-Type": "application/json",
                        "Authorization": f"Bearer {groq_key}",
                        "User-Agent": "LegalEYEZ/2.0",
                    },
                    method="POST",
                )
                with _req.urlopen(req, timeout=15) as resp:
                    data = _json.loads(resp.read().decode("utf-8"))
                    content = (data["choices"][0]["message"]["content"] or "").strip()
                    if content:
                        try:
                            m = re.search(r"\{.*\}", content, re.DOTALL)
                            raw_json = m.group(0) if m else content
                            parsed = _json.loads(raw_json, strict=False)
                            if isinstance(parsed, dict) and parsed.get("summary"):
                                summary_en = str(parsed["summary"]).strip()
                                if isinstance(parsed.get("next_steps"), list) and parsed["next_steps"]:
                                    ai_next_steps = [str(s).strip() for s in parsed["next_steps"] if str(s).strip()]
                                if isinstance(parsed.get("legal_aspects"), list) and parsed["legal_aspects"]:
                                    ai_legal_aspects = [str(a).strip() for a in parsed["legal_aspects"] if str(a).strip()]
                            else:
                                summary_en = content
                        except Exception:
                            if '"summary"' in content:
                                sm = re.search(r'"summary"\s*:\s*"((?:[^"\\]|\\.)*)"', content)
                                summary_en = sm.group(1) if sm else summary_en
                            else:
                                summary_en = content
                        gemini_used = True
                        route_used = "groq"
                        gemini_note = "Groq AI summary generated."
            except Exception as exc:
                gemini_note = f"Groq call failed ({type(exc).__name__}); fell back to local mode."
        else:
            model_id = settings.gemini_model_id
            api_key = settings.gemini_api_key
            if model_id and api_key:
                try:
                    summary_en = _triage_gemini_summary(redacted_text, model_id, api_key)
                    gemini_used = True
                    route_used = "gemini"
                    gemini_note = "Gemini AI summary generated."
                except Exception as exc:
                    gemini_note = f"Gemini call failed ({type(exc).__name__}); fell back to local mode."
            else:
                gemini_note = "No AI API key configured — local mode used."

    # Prefer AI-extracted applicable Indian laws when available; fall back to local corpus matching.
    legal_aspects = []
    if ai_legal_aspects:
        legal_aspects = ai_legal_aspects
    else:
        for t in matched:
            if t.get("statute"):
                legal_aspects.append(f"{t['label_en']} — {t['statute']} (law corpus)")
            else:
                legal_aspects.append(f"{t['label_en']} — statute reference pending in law corpus")
        if not legal_aspects:
            legal_aspects.append("No built-in triage topic matched — no statute citation yet (corpus-only rule).")

    topic_labels = " ".join(t.get("label_en", "").lower() for t in matched)
    if "wage" in topic_labels or "employment" in topic_labels or "labour" in topic_labels:
        next_steps = [
            "Send a written demand (email/WhatsApp/registered post) to your employer stating the unpaid amount and due dates.",
            "Preserve all proof: salary slips, bank statements, attendance logs, appointment letter, and employer messages.",
            "File a complaint with the Labour Commissioner or on the Samadhan Portal (samadhan.labour.gov.in) under the Code on Wages, 2019.",
            "Call NALSA Legal Aid (15100) for free assistance with a labour claim.",
        ]
    elif "tenancy" in topic_labels or "rent" in topic_labels or "landlord" in topic_labels:
        next_steps = [
            "Preserve your rent agreement, rent receipts/UPI transfers, and any lockout or eviction messages.",
            "Illegal lockout without due process can be reported to the local Rent Authority or police (112).",
            "Call NALSA Legal Aid (15100) for free guidance under the Model Tenancy Act, 2021.",
        ]
    elif "cyber" in topic_labels or "fraud" in topic_labels:
        next_steps = [
            "Call 1930 immediately and report the incident on cybercrime.gov.in to freeze fraudulent transactions.",
            "Do not share OTPs, PINs, or click any further links; take screenshots of all messages and transaction IDs.",
            "Notify your bank's fraud desk immediately.",
        ]
    else:
        next_steps = [
            "If you or someone else is in immediate danger, call 112 now.",
            "Preserve all evidence — dates, names, screenshots, messages, and receipts — in one place.",
            "Contact NALSA Legal Aid (15100) for free statutory guidance.",
        ]

    final_steps = ai_next_steps if ai_next_steps else next_steps
    summary_en, rw_sum = apply_output_guardrails(summary_en)
    legal_aspects, rw_la = guard_list(legal_aspects)
    final_steps, rw_ns = guard_list(final_steps)
    guardrail_rewrites = rw_sum + rw_la + rw_ns

    return {
        "disclaimer_en": "Information and triage only — not legal advice.",
        "disclaimer_hi": "केवल जानकारी और पहचान — कानूनी सलाह नहीं।",
        "grounding_status": "ungrounded_draft_navigation",
        "scope_blocked": False,
        "scope_category": "in_scope",
        "slots": slots,
        "summary_en": summary_en,
        "legal_aspects": legal_aspects,
        "next_steps": final_steps,
        "nearest_authority": {
            "police": {"label_en": "Police", "label_hi": "पुलिस", "number": str(emergency.get("police", "112"))},
            "women_helpline": {
                "label_en": "Cyber Fraud",
                "label_hi": "साइबर अपराध",
                "number": str(emergency.get("women_helpline", "1930")),
            },
            "child_line": {
                "label_en": "Legal Aid",
                "label_hi": "विधिक सहायता",
                "number": str(emergency.get("child_line", "15100")),
            },
        },
        "map_stub": True,
        "gemini_opt_in": bool(gemini_opt_in),
        "gemini_used": gemini_used,
        "gemini_note": gemini_note,
        "citations_note": "Ungrounded / Draft Navigation — statute RAG retrieval is not yet connected.",
        "telemetry": {
            "route_used": route_used,
            "pii_redaction_count": pii_count,
            "guardrail_rewrites": guardrail_rewrites,
            "latency_ms": round((_time.perf_counter() - _t0) * 1000, 1),
        },
    }
