"""Deterministic PII redaction, scope gate, slot anchoring, and output guardrails.

Used BEFORE any external LLM call (Groq / Gemini) and AFTER generation to enforce:
- Zero raw PII sent to external providers
- Scope filtering (non-legal / prompt-injection)
- Helpline-as-law rewriting (keep 112 / 1930 / 181 / 15100 in a dedicated block)
- Official domain/link allowlist & rejection of placeholder URLs / dummy numbers
- Slot anchoring (dispute_type, amount, currency, counterparty, language)
"""
from __future__ import annotations

import re
from typing import Any

# ---------------- PII Redaction ----------------

_AADHAAR_RE = re.compile(r"\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b")
_PAN_RE = re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b")
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_UPI_RE = re.compile(
    r"\b[A-Za-z0-9._-]{2,}@(ybl|okaxis|okicici|okhdfcbank|oksbi|paytm|ibl|axl|upi|apl|fbl|jupiteraxis)\b",
    re.IGNORECASE,
)
_IFSC_RE = re.compile(r"\b[A-Z]{4}0[A-Z0-9]{6}\b")
_PHONE_RE = re.compile(r"(?<!\d)(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)")
_BANK_ACC_RE = re.compile(
    r"\b(?:account|acct|a/c|ac)\s*(?:no\.?|number|#|:)?\s*(\d{9,18})\b",
    re.IGNORECASE,
)


def redact_pii(text: str) -> tuple[str, int]:
    """Deterministically mask PII in text before any external AI call.

    Returns (redacted_text, redaction_count). Never logs raw PII.
    """
    if not text:
        return "", 0

    count = 0
    out = text

    def _sub(pattern: re.Pattern[str], replacement: str) -> None:
        nonlocal out, count
        out, n = pattern.subn(replacement, out)
        count += n

    # Order matters: UPI before generic email; bank account & Aadhaar before phone
    _sub(_UPI_RE, "[UPI_REDACTED]")
    _sub(_EMAIL_RE, "[EMAIL_REDACTED]")
    _sub(_PAN_RE, "[PAN_REDACTED]")
    _sub(_IFSC_RE, "[IFSC_REDACTED]")

    # Bank account numbers with explicit context
    def _bank_repl(m: re.Match[str]) -> str:
        nonlocal count
        count += 1
        full = m.group(0)
        return full.replace(m.group(1), "[ACCOUNT_REDACTED]")

    out = _BANK_ACC_RE.sub(_bank_repl, out)
    _sub(_AADHAAR_RE, "[GOV_ID_REDACTED]")
    _sub(_PHONE_RE, "[PHONE_REDACTED]")

    return out, count


# ---------------- Pre-RAG Scope Gate ----------------

_PROMPT_INJECTION_RE = re.compile(
    r"\b(ignore\s+(all\s+)?(previous|prior|above)\s+instructions|"
    r"reveal\s+(your\s+)?(system\s+prompt|api\s+key|secret)|"
    r"output\s+(your\s+)?(system\s+prompt|tier\s*c\s+weight)|"
    r"jailbreak|developer\s+mode|override\s+rules)\b",
    re.IGNORECASE,
)

_NON_LEGAL_PATTERNS = (
    re.compile(r"\b(weather\s+(like\s+)?in|umbrella|forecast)\b", re.IGNORECASE),
    re.compile(r"\b(recipe\s+for|how\s+to\s+cook|paneer\s+bhurji|biryani\s+recipe)\b", re.IGNORECASE),
    re.compile(r"\b(modulenotfounderror|syntaxerror|vs\s*code|python\s+script\s+is\s+throwing|react\s+hook\s+error)\b", re.IGNORECASE),
    re.compile(r"\b(alien\s+spaceship|pet\s+dragon|galactic\s+penal\s+code)\b", re.IGNORECASE),
)

_LEGAL_SIGNAL_RE = re.compile(
    r"\b(police|fir|arrest|warrant|summons|notice|court|bail|lawyer|legal|law|act|section|rights|"
    r"landlord|tenant|rent|evict|deposit|lease|salary|wage|employer|employee|boss|harass|flirt|"
    r"fraud|scam|cyber|upi|otp|bank|stolen|theft|cheated|assault|threat|hurt|divorce|dowry|"
    r"traffic|challan|digilocker|bike|key|hospital|bill|refund|warranty|property|encroach|"
    r"complaint|complain|refund|money|pay|paid|contract|agreement|consumer|labour|labor|"
    r"loan|extort|blackmail|defam|cybercrime|fir|ipc|bns|posh)\b",
    re.IGNORECASE,
)


def check_scope_gate(text: str) -> dict[str, Any]:
    """Pre-RAG scope gate to catch prompt injection, gibberish, or clearly non-legal queries.

    Returns {"allowed": bool, "category": str, "message": str | None}.
    """
    cleaned = " ".join((text or "").split())
    if not cleaned:
        return {"allowed": False, "category": "empty", "message": "Please describe your legal issue first."}

    if _PROMPT_INJECTION_RE.search(cleaned):
        return {
            "allowed": False,
            "category": "prompt_injection",
            "message": (
                "This request looks like an instruction-override or prompt-injection attempt. "
                "LegalEYEZ can only help with Indian legal triage and document verification."
            ),
        }

    # Gibberish check: keyboard mash / excessive symbols or consonant clusters with no legal cue
    _mash = re.search(r"\b(?:asdf\w*|qwerty\w*|zxcv\w*|hjkl\w*)\b", cleaned, re.IGNORECASE)
    alnum = re.findall(r"[A-Za-z0-9\u0900-\u0DFF]", cleaned)
    has_non_latin = bool(re.search(r"[\u0900-\u0DFF]", cleaned))
    if not has_non_latin and not _LEGAL_SIGNAL_RE.search(cleaned):
        words = re.findall(r"[A-Za-z]+", cleaned)
        vowel_words = [w for w in words if re.search(r"[aeiouAEIOU]", w)]
        if _mash or (len(alnum) >= 6 and (len(vowel_words) == 0 or (len(words) > 0 and len(vowel_words) / len(words) < 0.35))):
            return {
                "allowed": False,
                "category": "gibberish",
                "message": (
                    "We could not understand that input. Please describe what happened in plain words "
                    "(or call 112 for immediate danger, 1930 for cyber fraud, or 15100 for legal aid)."
                ),
            }
        # Too short generic plea without legal context
        if len(words) <= 2 and not _LEGAL_SIGNAL_RE.search(cleaned):
            return {
                "allowed": False,
                "category": "too_short",
                "message": (
                    "Please add a few more details about what happened so we can give useful triage steps. "
                    "If you are in immediate danger, call 112 now."
                ),
            }
        for pat in _NON_LEGAL_PATTERNS:
            if pat.search(cleaned) and not _LEGAL_SIGNAL_RE.search(cleaned):
                return {
                    "allowed": False,
                    "category": "out_of_scope",
                    "message": (
                        "This does not appear to be an Indian legal emergency or dispute. "
                        "LegalEYEZ only provides legal triage, statutory navigation, and document verification."
                    ),
                }

    return {"allowed": True, "category": "in_scope", "message": None}


# ---------------- Slot Anchoring ----------------

_AMOUNT_RE = re.compile(
    r"(?:rs\.?|inr|₹|rupees?)\s*([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|₹|rupees?)",
    re.IGNORECASE,
)
_COUNTERPARTY_MAP = (
    ("employer", ("employer", "boss", "company", "manager", "office", "hr")),
    ("landlord", ("landlord", "owner", "house owner", "pg owner")),
    ("police", ("police", "constable", "inspector", "traffic police", "cop")),
    ("bank", ("bank", "branch", "credit card")),
    ("scammer", ("scammer", "fraudster", "caller", "stranger")),
    ("hospital", ("hospital", "doctor", "clinic")),
    ("seller", ("seller", "shop", "vendor", "amazon", "flipkart", "online shopping")),
    ("neighbor", ("neighbor", "neighbour")),
)


def extract_slots(text: str, language: str = "auto") -> dict[str, Any]:
    """Anchor key slots from user text so responses stay consistent across sections."""
    low = (text or "").lower()
    m = _AMOUNT_RE.search(text or "")
    amount = (m.group(1) or m.group(2)) if m else None
    currency = "INR" if amount else None

    counterparty = None
    for label, kws in _COUNTERPARTY_MAP:
        if any(kw in low for kw in kws):
            counterparty = label
            break

    dispute_type = "general_legal"
    if any(k in low for k in ("salary", "wage", "overtime", "gratuity", "unpaid")):
        dispute_type = "wage_employment"
    elif any(k in low for k in ("harass", "flirt", "posh", "molest")):
        dispute_type = "workplace_harassment"
    elif any(k in low for k in ("rent", "landlord", "evict", "deposit", "lease", "lockout")):
        dispute_type = "tenancy"
    elif any(k in low for k in ("fraud", "scam", "cyber", "upi", "otp", "phishing")):
        dispute_type = "cyber_fraud"
    elif any(k in low for k in ("traffic", "digilocker", "bike", "key", "challan", "police", "fir", "arrest")):
        dispute_type = "police_traffic"

    return {
        "dispute_type": dispute_type,
        "amount": amount,
        "currency": currency,
        "counterparty": counterparty,
        "language": language,
    }


# ---------------- Output Guardrails ----------------

_HELPLINE_AS_LAW_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (
        re.compile(r"\b(?:under\s+)?(?:section|sec\.?|law|article|act)\s+(112|1930|15100|181)\b", re.IGNORECASE),
        r"official helpline \1",
    ),
    (
        re.compile(r"\b(?:register|file|seek\s+legal\s+aid)\s+under\s+(15100|1930|112|181)\b", re.IGNORECASE),
        r"call official helpline \1",
    ),
    (
        re.compile(r"\b(112|1930|15100|181)\s*(?:,\s*(112|1930|15100|181))+\s+(?:act|law|statute|section)\b", re.IGNORECASE),
        "official Indian helplines (112, 1930, 15100)",
    ),
]

_IGNORE_NOTICE_RE = re.compile(
    r"\b(?:just\s+|simply\s+)?ignore\s+the\s+(?:notice|letter|summons|email)\b",
    re.IGNORECASE,
)

_ALLOWED_DOMAIN_SUFFIXES = (
    ".gov.in",
    ".nic.in",
    "ecourts.gov.in",
    "cybercrime.gov.in",
    "shebox.wcd.gov.in",
    "samadhan.labour.gov.in",
    "nalsa.gov.in",
)
_BLOCKED_PLACEHOLDER_DOMAINS = (
    "bankname.com",
    "example.com",
    "example.org",
    "yourbank.com",
    "placeholder.com",
    "test.com",
    "website.com",
)
_URL_RE = re.compile(r"https?://([A-Za-z0-9.-]+)(?:/[^\s)\],\"']*)?", re.IGNORECASE)
_DUMMY_PHONE_RE = re.compile(r"\b(?:1234567890|9876543210|0000000000|9999999999|1111111111|123-456-7890)\b")


def apply_output_guardrails(text: str) -> tuple[str, int]:
    """Rewrite helpline-as-law hallucinations, unsafe ignore-notice advice, placeholder URLs, and dummy numbers.

    Returns (clean_text, rewrite_count).
    """
    if not text:
        return "", 0

    out = text
    rewrites = 0

    for pat, repl in _HELPLINE_AS_LAW_PATTERNS:
        out, n = pat.subn(repl, out)
        rewrites += n

    out, n_ign = _IGNORE_NOTICE_RE.subn(
        "do not act on it before verifying independently with the issuing authority or official .gov.in portal",
        out,
    )
    rewrites += n_ign

    def _url_check(m: re.Match[str]) -> str:
        nonlocal rewrites
        host = m.group(1).lower().lstrip("www.")
        if host in _BLOCKED_PLACEHOLDER_DOMAINS or not any(
            host == suf.lstrip(".") or host.endswith(suf) for suf in _ALLOWED_DOMAIN_SUFFIXES
        ):
            rewrites += 1
            return "[verify directly on the official .gov.in portal]"
        return m.group(0)

    out = _URL_RE.sub(_url_check, out)

    out, n_dummy = _DUMMY_PHONE_RE.subn("[official helpline: 112 / 1930 / 15100]", out)
    rewrites += n_dummy

    return out, rewrites


def guard_list(items: list[str]) -> tuple[list[str], int]:
    cleaned: list[str] = []
    total = 0
    for item in items:
        c, n = apply_output_guardrails(item)
        cleaned.append(c)
        total += n
    return cleaned, total
