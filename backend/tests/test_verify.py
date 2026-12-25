"""Integration tests for Milestone 3 /api/verify endpoint."""

import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def get_auth_token():
    """Helper to register a user and return auth token.

    If the user already exists (409), log in with the same credentials
    and return the token instead.
    """
    creds = {"email": "verify_test@example.com", "password": "password123"}
    r = client.post("/api/auth/register", json={**creds, "dpdp_consent": True})
    if r.status_code == 409:
        r = client.post("/api/auth/login", json=creds)
    assert r.status_code in {200, 201}
    return r.json()["access_token"]


def test_verify_endpoint_pdf_no_signature():
    """Upload a PDF without signature -> Tier A fails, Tier B not applicable, Tier C capped at Suspicious."""
    token = get_auth_token()

    # Create a minimal PDF (no signature)
    pdf_bytes = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \ntrailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n149\n%%EOF"

    r = client.post(
        "/api/verify",
        files={"file": ("test.pdf", pdf_bytes, "application/pdf")},
        headers={"Authorization": f"Bearer {token}"}
    )

    assert r.status_code == 200
    data = r.json()

    # Structure checks
    assert "verdict_level" in data
    assert data["verdict_level"] in {"verified", "likely_genuine", "suspicious", "unsafe"}
    assert "score" in data
    assert 0 <= data["score"] <= 100
    assert "score_breakdown" in data
    assert "tier_results" in data
    assert "missing_checks" in data
    assert "tampered_hard_block" in data
    assert isinstance(data["tampered_hard_block"], bool)

    # No digital signature -> Tier A fails, Tier B N/A, Tier C capped at Suspicious (max 60)
    assert data["tier_results"]["A"]["passed"] is False
    assert "digital_signature" in data["missing_checks"]
    assert data["score"] <= 60  # suspicious_cap
    assert data["verdict_level"] in {"suspicious", "unsafe"}


def test_verify_endpoint_eml_missing_headers():
    """Upload an .eml with missing headers -> Tier B fails, Tier C capped at Suspicious."""
    token = get_auth_token()

    # Minimal .eml with missing headers
    eml_bytes = b"From: sender@example.com\nTo: recipient@example.com\n\nBody text"

    r = client.post(
        "/api/verify",
        files={"file": ("test.eml", eml_bytes, "message/rfc822")},
        headers={"Authorization": f"Bearer {token}"}
    )

    assert r.status_code == 200
    data = r.json()

    # Missing subject, mime-version should be in missing_checks
    assert "subject_header" in data["missing_checks"] or "mime_version" in data["missing_checks"]
    # Tier C capped at Suspicious
    assert data["score"] <= 60
    assert data["verdict_level"] in {"suspicious", "unsafe"}


def test_verify_endpoint_empty_file():
    """Empty file should return 400."""
    token = get_auth_token()

    r = client.post(
        "/api/verify",
        files={"file": ("empty.pdf", b"", "application/pdf")},
        headers={"Authorization": f"Bearer {token}"}
    )

    assert r.status_code == 400


def test_verify_endpoint_unauthorized():
    """Request without auth should return 401."""
    pdf_bytes = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\nxref\n0 1\n0000000000 65535 f \ntrailer\n<< /Size 1 /Root 1 0 R >>\nstartxref\n42\n%%EOF"

    r = client.post(
        "/api/verify",
        files={"file": ("test.pdf", pdf_bytes, "application/pdf")}
    )

    assert r.status_code == 401


def test_verify_endpoint_malformed_input():
    """Malformed file should not crash the pipeline."""
    token = get_auth_token()

    r = client.post(
        "/api/verify",
        files={"file": ("test.pdf", b"not a pdf at all", "application/pdf")},
        headers={"Authorization": f"Bearer {token}"}
    )

    # Should not crash, should return a result (possibly unsafe/suspicious)
    assert r.status_code in {200, 400, 422}
    if r.status_code == 200:
        data = r.json()
        assert "verdict_level" in data
        assert data["verdict_level"] in {"verified", "likely_genuine", "suspicious", "unsafe"}


def test_verify_response_structure():
    """Verify all required fields are present in response."""
    token = get_auth_token()

    pdf_bytes = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \ntrailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n149\n%%EOF"

    r = client.post(
        "/api/verify",
        files={"file": ("test.pdf", pdf_bytes, "application/pdf")},
        headers={"Authorization": f"Bearer {token}"}
    )

    assert r.status_code == 200
    data = r.json()

    # Required top-level fields
    required = [
        "doc_type", "verdict_level", "verdict_en", "verdict_hi",
        "score", "score_breakdown", "tier_results", "missing_checks",
        "tampered_hard_block", "reason"
    ]
    for field in required:
        assert field in data, f"Missing field: {field}"

    # Verdict must never be "Safe"
    assert data["verdict_level"] != "safe"
    assert "safe" not in data["verdict_en"].lower()


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
