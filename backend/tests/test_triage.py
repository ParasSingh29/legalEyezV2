"""Unit tests for Milestone 5 Service 1 triage & corpus retrieval."""

from app.classifier import triage
from app.triage import retrieve_corpus_clauses, run_triage


def test_triage_local_mode_default():
    res = triage("employer is not paying my wages", gemini_opt_in=False, settings=None)
    assert res["gemini_used"] is False
    assert "summary_en" in res or "summary" in res


def test_run_triage_corpus_retrieval():
    res = run_triage("employer is not paying my wages", gemini_opt_in=False)
    assert res["mode"] == "local_only"
    assert isinstance(res["legal_aspects"], list)
    assert len(res["next_steps"]) >= 2
    assert res["nearest_authority"]["emergency"] == "112"
    assert res["nearest_authority"]["cyber_fraud"] == "1930"
    assert res["nearest_authority"]["legal_aid"] == "15100"


def test_retrieve_corpus_clauses_empty_query():
    assert retrieve_corpus_clauses("") == []
