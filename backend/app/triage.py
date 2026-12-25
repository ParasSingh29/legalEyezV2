"""Service 1 Emergency Legal Triage Pipeline (Milestone 5).

- Retrieves relevant statutory clauses from backend/corpus/*.pdf (in-memory, zero retention)
- Local-only mode by default (gemini_opt_in=False): returns retrieved clauses only
- Information & triage only; never legal advice
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

_CORPUS_DIR = Path(__file__).resolve().parent.parent / "corpus"

_TOPIC_KEYWORDS: dict[str, tuple[str, list[str]]] = {
    "wage": ("The Code on Wages, 2019", ["wage", "salary", "pay", "employer", "overtime", "deduction"]),
    "tenancy": ("Model Tenancy Act, 2021", ["landlord", "tenant", "rent", "evict", "lockout", "deposit"]),
    "criminal": ("Bharatiya Nyaya Sanhita, 2023", ["assault", "threat", "fraud", "theft", "arrest", "harass", "extort"]),
    "social": ("The Code on Social Security, 2020", ["pf", "esi", "gratuity", "maternity", "compensation"]),
}


def retrieve_corpus_clauses(query: str, top_k: int = 3) -> list[dict[str, str]]:
    """Retrieve matching statutory clauses from backend/corpus/*.pdf."""
    tokens = [t for t in re.findall(r"[a-z]{3,}", (query or "").lower())]
    if not _CORPUS_DIR.exists() or not tokens:
        return []

    hits: list[tuple[int, dict[str, str]]] = []
    try:
        import pymupdf
    except ImportError:
        return []

    for pdf_path in sorted(_CORPUS_DIR.glob("*.pdf")):
        try:
            doc = pymupdf.open(str(pdf_path))
            # Scan first 15 pages for fast in-memory retrieval
            for page_idx in range(min(len(doc), 15)):
                page_text = doc[page_idx].get_text("text") or ""
                lower = page_text.lower()
                score = sum(lower.count(tok) for tok in tokens)
                if score > 0:
                    snippet = " ".join(page_text.split())[:260]
                    hits.append((
                        score,
                        {
                            "source": pdf_path.stem,
                            "page": str(page_idx + 1),
                            "excerpt": snippet + ("..." if len(page_text) > 260 else ""),
                        },
                    ))
            doc.close()
        except Exception:
            continue

    hits.sort(key=lambda x: x[0], reverse=True)
    return [item for _, item in hits[:top_k]]


def run_triage(text: str, *, gemini_opt_in: bool = False, settings: Any = None) -> dict[str, Any]:
    """Run Service 1 triage: corpus retrieval + roadmap + nearest authority."""
    clauses = retrieve_corpus_clauses(text, top_k=3)

    if clauses:
        sources = ", ".join(dict.fromkeys(c["source"] for c in clauses))
        summary = (
            f"Information & triage only (not legal advice). "
            f"Retrieved {len(clauses)} relevant statutory reference(s) from: {sources}."
        )
    else:
        summary = (
            "Information & triage only (not legal advice). "
            "No exact corpus match found; review emergency helplines (112, 1930, 15100) below."
        )

    next_steps = [
        "Preserve all evidence (messages, call logs, receipts, or notices) without altering them.",
        "For immediate physical danger, call 112. For cyber fraud, call 1930 immediately.",
        "Contact NALSA Legal Aid (15100) for free statutory guidance.",
    ]

    return {
        "mode": "gemini_opt_in" if gemini_opt_in else "local_only",
        "summary": summary,
        "legal_aspects": clauses,
        "next_steps": next_steps,
        "nearest_authority": {
            "emergency": "112",
            "cyber_fraud": "1930",
            "legal_aid": "15100",
            "pins": [
                {"label": "Nearest Police Station (112)", "type": "police"},
                {"label": "District Legal Services Authority (15100)", "type": "legal_aid"},
                {"label": "District Court Complex", "type": "court"},
            ],
        },
    }
