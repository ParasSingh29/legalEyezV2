"""Unit tests for Milestone 6 evaluation harness."""

from app.eval_harness import run_batch_evaluation


def test_batch_evaluation_passes_all():
    report = run_batch_evaluation()
    assert report["total_cases"] == 5
    assert report["passed_cases"] == 5
    assert report["pass_rate"] == 1.0
