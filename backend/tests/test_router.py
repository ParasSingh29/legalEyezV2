"""Unit tests for Milestone 3 verification router (Tier A pyHanko, Tier B QR, pre-checks)."""

from app.classifier import verify
from app.router import run_pre_checks, run_tier_a_pyhanko, run_tier_b_qr


def test_tier_a_unsigned_pdf():
    res = run_tier_a_pyhanko(b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF", is_pdf=True)
    assert res["passed"] is False
    assert res["signature_present"] is False
    assert res["tampered"] is False


def test_tier_a_non_pdf():
    res = run_tier_a_pyhanko(b"plain text", is_pdf=False)
    assert res["passed"] is False
    assert res["tampered"] is False


def test_tier_b_qr_no_qr():
    res = run_tier_b_qr(b"not-an-image", is_pdf=False, is_image=True, text="")
    assert res["passed"] is False
    assert res["qr_found"] is False


def test_pre_checks_invalid_pdf_header():
    res = run_pre_checks(
        file_bytes=b"NOT_A_PDF",
        text="",
        is_pdf=True,
        is_eml=False,
        tier_a={"tampered": False},
        tier_b={"mismatch": False},
    )
    assert res["is_hard_block"] is True


def test_pre_checks_eml_dkim_fail():
    res = run_pre_checks(
        file_bytes=b"Authentication-Results: dkim=fail\r\n\r\nBody",
        text="Authentication-Results: dkim=fail",
        is_pdf=False,
        is_eml=True,
        tier_a={"tampered": False},
        tier_b={"mismatch": False},
    )
    assert res["is_hard_block"] is True


def test_pre_checks_digital_arrest_hard_block():
    res = verify(
        {
            "filename": "notice.txt",
            "mime_type": "text/plain",
            "file_bytes": b"You are under digital arrest. Pay via UPI immediately.",
            "text": "You are under digital arrest. Pay via UPI immediately.",
        }
    )
    assert res["tampered_hard_block"] is True
    assert res["verdict_level"] == "unsafe"
    assert res["score"] == 0.0


def test_cval_cfor_and_m4_fields():
    res = verify(
        {
            "filename": "summons.txt",
            "mime_type": "text/plain",
            "file_bytes": b"CNR DLCT01-001234 dated 12/05/2026 under Section 138 ecourts.gov.in",
            "text": "CNR DLCT01-001234 dated 12/05/2026 under Section 138 ecourts.gov.in",
        }
    )
    assert "authenticity_score" in res
    assert "scam_intent_score" in res
    assert res["scam_intent_score"] == 0.0
    assert isinstance(res["roadmap"], list) and len(res["roadmap"]) >= 2
    assert "independent_verification_reminder" in res


def test_incomplete_low_risk_distinct_from_high_scam():
    unsigned_clean = verify(
        {
            "filename": "notice.pdf",
            "mime_type": "application/pdf",
            "file_bytes": b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF",
            "text": "Government of India Ministry of Finance Public Notice F. No. 1/2026",
        }
    )
    assert unsigned_clean["scam_intent_score"] < 25.0
    assert unsigned_clean["verdict_level"] == "suspicious"
    assert unsigned_clean["verdict_subtype"] == "incomplete_low_risk"
    assert unsigned_clean["verdict_en"] == "Incomplete · Low risk"

    scam_doc = verify(
        {
            "filename": "alert.txt",
            "mime_type": "text/plain",
            "file_bytes": b"Urgent warning! Pay via UPI immediately or CBI arrest warrant will be issued. Share OTP now.",
            "text": "Urgent warning! Pay via UPI immediately or CBI arrest warrant will be issued. Share OTP now.",
        }
    )
    assert scam_doc["scam_intent_score"] >= 70.0
    assert scam_doc["verdict_level"] == "unsafe"
