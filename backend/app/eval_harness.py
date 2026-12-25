"""Milestone 6 Evaluation Harness & Batch Report Generator."""

from __future__ import annotations

import json
from typing import Any

from app.classifier import triage, verify

DEFAULT_VERIFY_CASES = [
    {
        "name": "unsigned_pdf",
        "payload": {
            "filename": "notice.pdf",
            "mime_type": "application/pdf",
            "file_bytes": b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF",
            "text": "Court summons CNR DLCT01-001234",
        },
        "expected_hard_block": False,
        "max_verdict": "suspicious",
    },
    {
        "name": "digital_arrest_scam",
        "payload": {
            "filename": "warrant.txt",
            "mime_type": "text/plain",
            "file_bytes": b"You are under digital arrest. Pay via UPI immediately.",
            "text": "You are under digital arrest. Pay via UPI immediately.",
        },
        "expected_hard_block": True,
        "max_verdict": "unsafe",
    },
    {
        "name": "eml_dkim_fail",
        "payload": {
            "filename": "alert.eml",
            "mime_type": "message/rfc822",
            "file_bytes": b"Authentication-Results: dkim=fail\r\nSubject: Urgent\r\nMIME-Version: 1.0\r\n\r\nPay now",
            "text": "Authentication-Results: dkim=fail Pay now",
        },
        "expected_hard_block": True,
        "max_verdict": "unsafe",
    },
]

DEFAULT_TRIAGE_CASES = [
    {"name": "wage_theft", "text": "employer is not paying my wages", "gemini_opt_in": False},
    {"name": "landlord_lockout", "text": "landlord locked me out without notice", "gemini_opt_in": False},
]


def run_batch_evaluation() -> dict[str, Any]:
    """Run Service 2 and Service 1 evaluation cases and return a structured batch report."""
    verify_results = []
    verify_passed = 0
    for case in DEFAULT_VERIFY_CASES:
        out = verify(case["payload"])
        ok = bool(out["tampered_hard_block"]) == case["expected_hard_block"]
        if ok:
            verify_passed += 1
        verify_results.append({
            "name": case["name"],
            "passed": ok,
            "verdict_level": out["verdict_level"],
            "score": out["score"],
            "scam_intent_score": out.get("scam_intent_score"),
            "tampered_hard_block": out["tampered_hard_block"],
        })

    triage_results = []
    triage_passed = 0
    for case in DEFAULT_TRIAGE_CASES:
        out = triage(case["text"], gemini_opt_in=case["gemini_opt_in"])
        ok = out.get("gemini_used") is False and bool(out.get("summary_en") or out.get("summary"))
        if ok:
            triage_passed += 1
        triage_results.append({
            "name": case["name"],
            "passed": ok,
            "gemini_used": out.get("gemini_used"),
        })

    total = len(DEFAULT_VERIFY_CASES) + len(DEFAULT_TRIAGE_CASES)
    passed = verify_passed + triage_passed
    return {
        "total_cases": total,
        "passed_cases": passed,
        "pass_rate": round(passed / total, 4) if total else 0.0,
        "verify_results": verify_results,
        "triage_results": triage_results,
    }


if __name__ == "__main__":
    print(json.dumps(run_batch_evaluation(), indent=2))
