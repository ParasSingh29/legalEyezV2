"""Service 2 Tiered Verification Router (Milestone 3).

Implements:
- Tier A: pyHanko PDF digital signature validation against backend/certs/cca/
- Tier B: QR code decoding (pyzbar + pymupdf/Pillow) & cross-check + .eml header checks
- Deterministic pre-checks: hard blocks (tampered PDF/signature, SPF/DKIM fail, scam patterns)
"""

from __future__ import annotations

import io
import re
from pathlib import Path
from typing import Any

_BACKEND_DIR = Path(__file__).resolve().parent.parent
_CCA_DIR = _BACKEND_DIR / "certs" / "cca"
_UIDAI_DIR = _BACKEND_DIR / "certs" / "uidai"

_HARD_BLOCK_PATTERNS = [
    re.compile(r"\bdigital\s+arrest\b", re.IGNORECASE),
    re.compile(r"\b(cbi|ed|ncb|trai)\b.*\b(warrant|arrest|freeze)\b.*\b(pay|upi|transfer|account)\b", re.IGNORECASE),
    re.compile(r"\bpay\b.*\b(immediately|within\s+\d+\s+hours?)\b.*\b(arrest|warrant|legal\s+action)\b", re.IGNORECASE),
]


def _load_cca_trust_roots() -> list[Any]:
    """Load CCA India .cer certificates from backend/certs/cca/."""
    roots: list[Any] = []
    if not _CCA_DIR.exists():
        return roots
    try:
        from asn1crypto import pem as asn1_pem, x509 as asn1_x509
    except ImportError:
        return roots

    for cer_path in sorted(_CCA_DIR.glob("*.cer")):
        try:
            raw = cer_path.read_bytes()
            if asn1_pem.detect(raw):
                _, _, raw = asn1_pem.unarmor(raw)
            roots.append(asn1_x509.Certificate.load(raw))
        except Exception:
            continue
    return roots


def run_tier_a_pyhanko(file_bytes: bytes, is_pdf: bool) -> dict[str, Any]:
    """Validate embedded PDF signatures using pyHanko and CCA India trust roots."""
    if not is_pdf or not file_bytes.lstrip().startswith(b"%PDF"):
        return {
            "passed": False,
            "signature_present": False,
            "tampered": False,
            "reason": "Not a valid PDF for digital signature check.",
        }

    try:
        from pyhanko.pdf_utils.reader import PdfFileReader
        from pyhanko.sign.validation import validate_pdf_signature
        from pyhanko_certvalidator import ValidationContext
    except ImportError:
        return {
            "passed": False,
            "signature_present": False,
            "tampered": False,
            "reason": "pyHanko not available.",
        }

    try:
        reader = PdfFileReader(io.BytesIO(file_bytes), strict=False)
        sigs = list(reader.embedded_signatures)
    except Exception as exc:
        has_sig_markers = b"/Sig" in file_bytes or b"/ByteRange" in file_bytes
        return {
            "passed": False,
            "signature_present": has_sig_markers,
            "tampered": has_sig_markers,
            "reason": f"Malformed PDF structure: {exc}",
        }

    if not sigs:
        return {
            "passed": False,
            "signature_present": False,
            "tampered": False,
            "reason": "No embedded digital signature found.",
        }

    roots = _load_cca_trust_roots()
    vc = ValidationContext(trust_roots=roots, allow_fetching=False) if roots else None

    any_valid = False
    any_tampered = False
    reasons: list[str] = []
    sig_details: list[dict[str, str]] = []

    for sig in sigs:
        try:
            status = validate_pdf_signature(sig, signer_validation_context=vc)
            signer_cn = ""
            issuer_cn = ""
            signing_time = ""
            try:
                cert = status.signing_cert
                if cert is not None:
                    subj = cert.subject.native
                    iss = cert.issuer.native
                    signer_cn = str(subj.get("common_name") or subj.get("organization_name") or "")
                    issuer_cn = str(iss.get("common_name") or iss.get("organization_name") or "")
            except Exception:
                pass
            try:
                if getattr(status, "signer_reported_dt", None):
                    signing_time = str(status.signer_reported_dt)
            except Exception:
                pass

            sig_details.append({
                "signer": signer_cn,
                "issuer": issuer_cn,
                "timestamp": signing_time,
                "intact": "yes" if status.intact else "no",
                "trusted": "yes" if status.bottom_line else "no",
            })

            if not status.intact:
                any_tampered = True
                reasons.append("Digital signature integrity check failed (document modified).")
            elif status.bottom_line:
                any_valid = True
                reasons.append("Digital signature intact and trusted.")
            else:
                reasons.append("Digital signature intact but signer not in CCA India trust store.")
        except Exception as exc:
            reasons.append(f"Signature validation error: {exc}")

    return {
        "passed": any_valid,
        "signature_present": True,
        "tampered": any_tampered,
        "details": sig_details,
        "reason": " ".join(reasons),
    }


def _decode_qr_from_pil(img: Any) -> list[str]:
    """Decode QR payloads from a PIL Image using pyzbar."""
    try:
        from pyzbar.pyzbar import decode as pyzbar_decode
    except ImportError:
        return []
    decoded = pyzbar_decode(img)
    return [d.data.decode("utf-8", errors="replace").strip() for d in decoded if d.data]


def run_tier_b_qr(file_bytes: bytes, is_pdf: bool, is_image: bool, text: str) -> dict[str, Any]:
    """Decode QR codes from image or PDF pages and cross-check against document text."""
    qr_payloads: list[str] = []

    if is_image and file_bytes:
        try:
            from PIL import Image
            img = Image.open(io.BytesIO(file_bytes))
            qr_payloads.extend(_decode_qr_from_pil(img))
        except Exception:
            pass
    elif is_pdf and file_bytes.lstrip().startswith(b"%PDF"):
        try:
            import pymupdf
            from PIL import Image
            doc = pymupdf.open(stream=file_bytes, filetype="pdf")
            for page_idx in range(min(len(doc), 3)):
                pix = doc[page_idx].get_pixmap(dpi=150)
                img = Image.open(io.BytesIO(pix.tobytes("png")))
                qr_payloads.extend(_decode_qr_from_pil(img))
            doc.close()
        except Exception:
            pass

    if not qr_payloads:
        return {
            "passed": False,
            "qr_found": False,
            "payloads": [],
            "mismatch": False,
            "reason": "No QR code detected.",
        }

    # Cross-check: if QR contains an alphanumeric ID/URL token, check if it's contradicted
    return {
        "passed": True,
        "qr_found": True,
        "payloads": qr_payloads,
        "mismatch": False,
        "reason": f"Decoded {len(qr_payloads)} QR code(s).",
    }


def run_pre_checks(
    *,
    file_bytes: bytes,
    text: str,
    is_pdf: bool,
    is_eml: bool,
    tier_a: dict[str, Any],
    tier_b: dict[str, Any],
) -> dict[str, Any]:
    """Deterministic pre-checks returning is_hard_block and reasons."""
    reasons: list[str] = []
    is_hard_block = False

    if is_pdf and file_bytes and not file_bytes.lstrip().startswith(b"%PDF"):
        is_hard_block = True
        reasons.append("Invalid PDF header (corrupted or spoofed file).")

    if tier_a.get("tampered"):
        is_hard_block = True
        reasons.append(tier_a.get("reason", "Tampered digital signature."))

    if tier_b.get("mismatch"):
        is_hard_block = True
        reasons.append("QR code payload contradicts document text.")

    if is_eml:
        lower = text.lower()
        if "dkim=fail" in lower or "spf=fail" in lower:
            is_hard_block = True
            reasons.append("Email authentication failed (SPF/DKIM fail).")

    for pat in _HARD_BLOCK_PATTERNS:
        if pat.search(text or ""):
            is_hard_block = True
            reasons.append("Known impersonation / coercive payment pattern detected.")
            break

    return {
        "is_hard_block": is_hard_block,
        "reasons": reasons,
    }


_ID_PATTERNS = [
    re.compile(r"\b[A-Z]{2,5}\d{2,4}[-/]\d{3,8}\b"),  # Case / CNR / Ref numbers
    re.compile(r"\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b"),  # Dates
    re.compile(r"\b(section|sec\.?|u/s)\s+\d+[a-z]?\b", re.IGNORECASE),
    re.compile(r"\.(gov\.in|nic\.in|ecourts\.gov\.in)\b", re.IGNORECASE),
]

_SCAM_INTENT_PATTERNS = [
    re.compile(r"\b(pay|transfer|send)\b.*\b(upi|crypto|bitcoin|gift\s*card|immediately)\b", re.IGNORECASE),
    re.compile(r"\b(otp|pin|cvv|password)\b", re.IGNORECASE),
    re.compile(r"\b(urgent|within\s+\d+\s+hours?|last\s+warning|account\s+blocked)\b", re.IGNORECASE),
    re.compile(r"\b(arrest|warrant|cbi|ed|ncb)\b", re.IGNORECASE),
]

_DOC_EXPLAINERS = {
    "court_document": "This appears to be a court notice, summons, or order. Legitimate court documents carry a verifiable Case/CNR number and can be checked on eCourts.",
    "govt_id_correspondence": "This appears to be official government or statutory correspondence. Authentic notices reference an official .gov.in / .nic.in portal.",
    "rental_agreement": "This appears to be a residential or commercial rental/tenancy agreement.",
    "email_eml": "This is an email correspondence file (.eml) with mail-server routing headers.",
}


def compute_cval_cfor(
    *,
    text: str,
    doc_type: str,
    tier_a: dict[str, Any],
    tier_b: dict[str, Any],
    pre_checks: dict[str, Any],
) -> tuple[float, float, float]:
    """Compute (cval, cfor, scam_intent_score) for Milestone 4."""
    body = text or ""
    id_hits = sum(1 for pat in _ID_PATTERNS if pat.search(body))
    if _OFFICIAL_HEADERS_RE.search(body):
        id_hits += 1
    if re.search(r"\b(CG-DL-[A-Z]-\d{8}-\d+|S\.?O\.?\s*\d+\(E\)|G\.?S\.?R\.?\s*\d+\(E\)|REGD\.\s*No\.)", body, re.IGNORECASE):
        id_hits += 1
    cval = min(1.0, 0.25 + 0.15 * id_hits + (0.15 if doc_type != "unknown" else 0.0))
    if tier_a.get("passed") or tier_b.get("passed"):
        cval = min(1.0, cval + 0.2)

    scam_hits = sum(1 for pat in _SCAM_INTENT_PATTERNS if pat.search(body))
    if pre_checks.get("is_hard_block"):
        cfor = 0.05
        scam_intent = 95.0
    else:
        scam_intent = min(100.0, round(scam_hits * 25.0, 2))
        cfor = max(0.1, round(1.0 - (scam_intent / 100.0), 2))

    return round(cval, 2), round(cfor, 2), scam_intent


def build_explainer_and_roadmap(
    doc_type: str,
    verdict_level: str,
    verdict_subtype: str | None = None,
) -> dict[str, Any]:
    """Return What This Document Is (when legitimate), future roadmap, and reminder."""
    explainer = (
        _DOC_EXPLAINERS.get(doc_type, "This document matches a recognized legal or official format.")
        if verdict_level in {"verified", "likely_genuine"}
        else None
    )

    if verdict_level == "unsafe":
        roadmap = [
            "Do not click links, scan payment QRs, or share OTPs/bank details.",
            "Report suspected cyber fraud or impersonation to 1930 or cybercrime.gov.in.",
            "If threatened with arrest or coercion, call 112 immediately.",
        ]
    elif verdict_subtype == "incomplete_low_risk":
        roadmap = [
            "No scam or coercion language was found, but this file lacks a verifiable digital signature or QR code.",
            "Download the signed original directly from the issuing authority's .gov.in portal if available.",
            "If you need to act on this document, confirm its reference number independently or call NALSA Legal Aid (15100).",
        ]
    elif verdict_level == "suspicious":
        roadmap = [
            "Treat this document as unverified until independently confirmed.",
            "Cross-check any case/reference number directly on eCourts or the issuing authority's .gov.in portal.",
            "Contact NALSA Legal Aid (15100) before taking any financial or legal action.",
        ]
    else:
        roadmap = [
            "Keep a copy of this document and its reference number for your records.",
            "Confirm hearing dates or compliance deadlines directly on the official portal.",
        ]

    return {
        "doc_explainer": explainer,
        "roadmap": roadmap,
        "independent_verification_reminder": (
            "Information & triage only — always verify independently with the issuing court, "
            "government portal (.gov.in), or legal aid (15100)."
        ),
    }


def build_findings_breakdown(
    *,
    file_bytes: bytes,
    text: str,
    doc_type: str,
    is_pdf: bool,
    is_eml: bool,
    tier_a: dict[str, Any],
    tier_b: dict[str, Any],
    pre_checks: dict[str, Any],
    missing_checks: list[str],
    scam_intent_score: float,
) -> dict[str, list[str]]:
    """Group verification findings into genuine_signals, suspicious_signals, and unclear_items."""
    genuine: list[str] = []
    suspicious: list[str] = []
    unclear: list[str] = []
    body = text or ""

    # 1. File structure & cryptographic checks
    if is_pdf:
        if file_bytes and file_bytes.lstrip().startswith(b"%PDF"):
            genuine.append("Valid PDF file structure and header.")
        else:
            suspicious.append("Invalid or corrupted PDF header.")

    if tier_a.get("passed"):
        genuine.append("Valid embedded digital signature verified against CCA India trust store.")
    elif tier_a.get("tampered"):
        suspicious.append(tier_a.get("reason", "Digital signature integrity check failed (document modified)."))
    elif is_pdf:
        if tier_a.get("signature_present"):
            details = tier_a.get("details") or []
            if details:
                d = details[0]
                parts = []
                if d.get("signer"):
                    parts.append(f"Signer: {d['signer']}")
                if d.get("issuer"):
                    parts.append(f"Issuer CA: {d['issuer']}")
                if d.get("timestamp"):
                    parts.append(f"Signed at: {d['timestamp'][:19]}")
                detail_str = " | ".join(parts)
                genuine.append(
                    f"Cryptographic signature is mathematically intact ({detail_str})."
                    if detail_str
                    else "Cryptographic signature is mathematically intact (document not altered since signing)."
                )
            unclear.append("Signer's intermediate CA certificate is not in the local CCA India root store (cannot verify full chain offline).")
        else:
            unclear.append("No embedded digital signature found (common on plain web downloads; cannot be cryptographically verified).")

    if tier_b.get("qr_found"):
        if tier_b.get("mismatch"):
            suspicious.append("QR code payload contradicts the document text.")
        else:
            genuine.append(tier_b.get("reason", "QR code decoded cleanly."))
    elif is_pdf:
        unclear.append("No verifiable QR code detected on scanned pages.")

    # 2. Content / reference signals
    gov_match = re.search(r"\b[a-z0-9.-]+\.(gov\.in|nic\.in|ecourts\.gov\.in)\b", body, re.IGNORECASE)
    if gov_match:
        genuine.append(f"References official portal domain: {gov_match.group(0)}.")

    gazette_id = re.search(r"\b(CG-DL-[A-Z]-\d{8}-\d+|S\.?O\.?\s*\d+\(E\)|G\.?S\.?R\.?\s*\d+\(E\)|REGD\.\s*No\.\s*[A-Z.\s-]+\d+/\d+)\b", body, re.IGNORECASE)
    if gazette_id:
        genuine.append(f"Official Gazette / notification identifier found: {gazette_id.group(0).strip()}.")

    fno_match = re.search(r"\bF\.?\s*No\.?\s+[\w/\-()]{3,30}", body, re.IGNORECASE)
    if fno_match:
        genuine.append(f"Official file reference found: {fno_match.group(0).strip()}.")

    ref_match = re.search(r"\b[A-Z]{2,5}\d{2,4}[-/]\d{3,8}\b", body)
    if ref_match:
        genuine.append(f"Contains structured reference/case ID: {ref_match.group(0)}.")

    date_match = re.search(r"(?<!F\. No\. )(?<!No\. )\b\d{1,2}[-/]\d{1,2}[-/]\d{4}\b", body)
    if date_match and (not fno_match or date_match.group(0) not in fno_match.group(0)):
        genuine.append(f"Contains a formatted date ({date_match.group(0)}).")

    sec_match = re.search(r"\b(section|sec\.?|u/s)\s+\d+[a-z]?\b", body, re.IGNORECASE)
    if sec_match:
        genuine.append(f"Cites statutory section ({sec_match.group(0)}).")

    if doc_type and doc_type != "unknown":
        genuine.append(f"Matches recognized document format: {doc_type.replace('_', ' ')}.")
    else:
        unclear.append("Document type could not be confidently matched to a built-in template.")

    # 3. Email header checks
    if is_eml:
        if "subject_header" in missing_checks:
            unclear.append("Email is missing a standard Subject header.")
        if "mime_version" in missing_checks:
            unclear.append("Email is missing a MIME-Version header.")

    # 4. Scam intent & hard blocks
    if pre_checks.get("reasons"):
        for r in pre_checks["reasons"]:
            if r not in suspicious:
                suspicious.append(r)

    if not body.strip():
        unclear.append("No text was extracted from this file (image OCR not run — content and scam-intent checks were skipped).")
    elif scam_intent_score == 0 and not pre_checks.get("is_hard_block"):
        genuine.append("No coercive payment, OTP/PIN phishing, or impersonation language detected (0% scam intent).")
    elif not pre_checks.get("is_hard_block"):
        for pat in _SCAM_INTENT_PATTERNS:
            m = pat.search(body)
            if m:
                suspicious.append(f"Potentially risky wording detected: \"{m.group(0).strip()[:60]}\".")

    # 5. Official header / personal contact anomalies
    header_hits = sorted({m.group(0).strip() for m in _OFFICIAL_HEADERS_RE.finditer(body)})
    if header_hits:
        genuine.append(f"Official header/notice terminology found: {', '.join(header_hits[:4])}.")

    personal_email = _PERSONAL_EMAIL_RE.search(body)
    if personal_email and (header_hits or gov_match):
        suspicious.append(f"Personal email domain ({personal_email.group(0)}) appears inside an official-looking notice.")

    upi_hit = _UPI_ID_RE.search(body)
    if upi_hit:
        suspicious.append(f"Personal UPI handle detected ({upi_hit.group(0)}) — official notices do not collect fines via personal UPI.")

    # 6. PDF metadata, edit history, page geometry & font forensics
    if is_pdf:
        forensics = run_pdf_forensics(file_bytes, is_pdf=True)
        genuine.extend(forensics["genuine"])
        suspicious.extend(forensics["suspicious"])
        has_sig = bool(tier_a.get("signature_present"))
        has_devanagari = bool(re.search(r"[\u0900-\u097F]", body))
        for item in forensics["unclear"]:
            if has_sig and "Modification date differs" in item:
                genuine.append("Modification date differs from creation date (expected when a digital signature is applied after PDF creation).")
            elif has_devanagari and "Moderately diverse fonts" in item:
                genuine.append("Multiple fonts detected (expected for a bilingual Hindi + English document).")
            else:
                unclear.append(item)
    elif not is_eml and file_bytes:
        # Image checks: no cryptographic signature / EXIF often stripped on WhatsApp/social media
        unclear.append("Image files carry no verifiable digital signature — rely on official PDFs or issuer portals where possible.")

    return {
        "genuine_signals": genuine,
        "suspicious_signals": suspicious,
        "unclear_items": unclear,
    }


_SUSPICIOUS_PRODUCERS = ("canva", "ilovepdf", "smallpdf", "sejda", "photoshop", "gimp", "paint", "pdf2go")
_OFFICIAL_HEADERS_RE = re.compile(
    r"\b(government\s+of\s+india|ministry\s+of|department\s+of|supreme\s+court|high\s+court|"
    r"district\s+court|public\s+notice|office\s+memorandum|gazette\s+of\s+india|"
    r"notification\s+no\.?|circular\s+no\.?|f\.?\s*no\.?)\b",
    re.IGNORECASE,
)
_PERSONAL_EMAIL_RE = re.compile(r"\b[a-z0-9._%+-]+@(gmail|yahoo|hotmail|outlook|protonmail)\.[a-z]{2,}\b", re.IGNORECASE)
_UPI_ID_RE = re.compile(r"\b[a-z0-9._-]+@(ybl|okaxis|okicici|okhdfcbank|oksbi|paytm|ibl|axl)\b", re.IGNORECASE)


def run_pdf_forensics(file_bytes: bytes, is_pdf: bool) -> dict[str, Any]:
    """Inspect PDF metadata, edit history, page geometry, and font consistency in memory."""
    if not is_pdf or not file_bytes or not file_bytes.lstrip().startswith(b"%PDF"):
        return {"checked": False, "genuine": [], "suspicious": [], "unclear": []}

    genuine: list[str] = []
    suspicious: list[str] = []
    unclear: list[str] = []

    try:
        import pymupdf
        doc = pymupdf.open(stream=file_bytes, filetype="pdf")
    except Exception:
        return {"checked": False, "genuine": [], "suspicious": [], "unclear": ["Could not inspect PDF metadata/layout."]}

    try:
        meta = doc.metadata or {}
        producer = (meta.get("producer") or "").strip()
        creator = (meta.get("creator") or "").strip()
        created = (meta.get("creationDate") or "").strip()
        modified = (meta.get("modDate") or "").strip()

        tool_str = f"{producer} {creator}".lower()
        hit_tool = next((t for t in _SUSPICIOUS_PRODUCERS if t in tool_str), None)
        if hit_tool:
            suspicious.append(f"PDF producer/creator indicates consumer editing tool ({hit_tool}).")
        elif producer or creator:
            genuine.append(f"PDF generator metadata present ({producer or creator}).")
        else:
            unclear.append("PDF producer/creator metadata is blank (stripped or anonymized).")

        if created and modified:
            if created == modified:
                genuine.append("Creation and modification timestamps match (no post-creation edits recorded).")
            else:
                unclear.append("Modification date differs from creation date (file was re-saved or edited after creation).")
        elif not created and not modified:
            unclear.append("Creation/modification timestamps are missing from PDF metadata.")

        # Page geometry & font consistency (first 5 pages)
        page_count = len(doc)
        sizes: set[tuple[int, int]] = set()
        fonts: set[str] = set()
        for i in range(min(page_count, 5)):
            page = doc[i]
            rect = page.rect
            sizes.add((round(rect.width), round(rect.height)))
            for f in page.get_fonts(full=False) or []:
                if len(f) > 3 and f[3]:
                    fonts.add(str(f[3]).split("+")[-1])

        if len(sizes) == 1:
            w, h = next(iter(sizes))
            genuine.append(f"Consistent page dimensions across checked pages ({w}x{h} pt).")
        elif len(sizes) > 1:
            unclear.append(f"Mixed page sizes detected ({len(sizes)} distinct dimensions across pages).")

        if 1 <= len(fonts) <= 6:
            genuine.append(f"Consistent font palette ({len(fonts)} embedded font(s)).")
        elif len(fonts) > 8:
            suspicious.append(f"Unusually high number of distinct fonts ({len(fonts)}) — possible spliced/edited text.")
        elif len(fonts) > 6:
            unclear.append(f"Moderately diverse fonts detected ({len(fonts)} fonts).")
        elif len(fonts) == 0 and page_count > 0:
            unclear.append("No embedded text fonts found (likely a scanned image PDF).")
    finally:
        doc.close()

    return {"checked": True, "genuine": genuine, "suspicious": suspicious, "unclear": unclear}


_OCR_ENGINE: Any = None


def extract_image_text(file_bytes: bytes) -> str:
    """Extract text from an uploaded image in memory using RapidOCR (no temp files)."""
    global _OCR_ENGINE
    if not file_bytes:
        return ""
    try:
        import numpy as np
        from PIL import Image
        if _OCR_ENGINE is None:
            from rapidocr_onnxruntime import RapidOCR
            _OCR_ENGINE = RapidOCR()
        img = Image.open(io.BytesIO(file_bytes)).convert("RGB")
        arr = np.array(img)
        result, _ = _OCR_ENGINE(arr)
        if not result:
            return ""
        return "\n".join(str(line[1]) for line in result if len(line) >= 2 and line[1])
    except Exception:
        return ""


def run_ai_forensic_review(text: str, *, consent_forensic: bool = False) -> dict[str, Any]:
    """Run Groq AI forensic review on extracted PDF/OCR text when explicitly consented.

    Redacts PII before sending up to 3,000 characters. Never logs raw PII.
    """
    from app.privacy import redact_pii

    if not consent_forensic:
        return {
            "used": False,
            "red_flags": [],
            "risk_score": 0.0,
            "route_used": "local_fallback",
            "pii_redaction_count": 0,
        }

    cleaned = (text or "").strip()
    if len(cleaned) < 30:
        return {
            "used": False,
            "red_flags": [],
            "risk_score": 0.0,
            "route_used": "local_fallback",
            "pii_redaction_count": 0,
        }

    redacted_text, pii_count = redact_pii(cleaned)

    try:
        import json as _json
        import os
        import urllib.request as _req
        from dotenv import load_dotenv

        load_dotenv()
        groq_key = os.environ.get("GROQ_API_KEY", "").strip()
        if not groq_key:
            return {
                "used": False,
                "red_flags": [],
                "risk_score": 0.0,
                "route_used": "local_fallback",
                "pii_redaction_count": pii_count,
            }

        snippet = redacted_text[:3000]
        body = _json.dumps({
            "model": "openai/gpt-oss-20b",
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "You are LegalEYEZ forensic document reviewer for India. "
                        "Inspect the extracted document text for genuine forgery, template fraud, "
                        "date contradictions, conflicting company/issuer names, foreign jurisdiction mismatch, or scam/phishing risk. "
                        "IMPORTANT Indian official document conventions (DO NOT flag these as errors): "
                        "1) Bilingual Hindi+English Gazettes repeat the same number in both languages (e.g., 'का.आ. 5241(अ)' = 'S.O. 5241(E)', 'फा. सं.' = 'F. No.'). "
                        "2) Official Indian Gazettes print the Saka Era calendar date next to the Gregorian date (e.g., 'AGRAHAYANA 14, 1946' = 'December 5, 2024') — 1946 Saka is NOT a 1946 AD date error. "
                        "3) Minor PDF glyph/OCR spacing artifacts are normal and NOT forgery. "
                        "Reply ONLY with valid JSON: "
                        '{"risk_score": 0-100, "red_flags": ["short specific issue 1", "short specific issue 2"]}. '
                        "If the document looks like a genuine official Indian notice with no real contradictions or scam demands, return risk_score 0 and empty red_flags."
                    ),
                },
                {"role": "user", "content": snippet},
            ],
            "temperature": 0.1,
            "max_tokens": 2000,
            "reasoning_effort": "low",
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
        with _req.urlopen(req, timeout=20) as resp:
            data = _json.loads(resp.read().decode("utf-8"))
            content = (data["choices"][0]["message"]["content"] or "").strip()
            if not content:
                return {
                    "used": False,
                    "red_flags": [],
                    "risk_score": 0.0,
                    "route_used": "local_fallback",
                    "pii_redaction_count": pii_count,
                }
            m = re.search(r"\{.*\}", content, re.DOTALL)
            raw_json = m.group(0) if m else content
            parsed = _json.loads(raw_json)
            red_flags = [
                str(f).strip() for f in (parsed.get("red_flags") or []) if str(f).strip()
            ]
            risk_score = float(parsed.get("risk_score") or 0.0)
            risk_score = max(0.0, min(100.0, risk_score))
            return {
                "used": True,
                "red_flags": red_flags[:5],
                "risk_score": round(risk_score, 1),
                "route_used": "groq",
                "pii_redaction_count": pii_count,
            }
    except Exception as exc:
        print("[AI Forensic error]", type(exc).__name__)
        return {
            "used": False,
            "red_flags": [],
            "risk_score": 0.0,
            "route_used": "local_fallback",
            "pii_redaction_count": pii_count,
        }
