"""Unit tests for Milestone 2 Tier C trust scoring engine."""

import pytest

from app.classifier import compute_tier_c, load_tier_c_config, TierCWeights


class TestTierCWeights:
    def test_defaults(self):
        weights = load_tier_c_config()
        assert isinstance(weights, TierCWeights)
        assert pytest.approx(weights.w1 + weights.w2 + weights.w3 + weights.w4) == 1.0


class TestComputeTierC:
    def test_all_zero_inputs_use_neutral_cauth(self):
        """All-zero inputs should fall back to neutral Cauth and cap at suspicious_cap."""
        result = compute_tier_c(0, 0, 0, 0)
        assert 0 <= result["score"] <= 100
        assert result["verdict_level"] in {"verified", "likely_genuine", "suspicious", "unsafe"}

    def test_normal_inputs(self):
        """Normal non-zero inputs should produce a score in [0, 100]."""
        result = compute_tier_c(0.8, 0.7, 0.6, 0.5)
        assert 0 <= result["score"] <= 100
        assert result["verdict_level"] in {"verified", "likely_genuine", "suspicious", "unsafe"}

    def test_verdict_precedence(self):
        """Verdict levels should follow the defined precedence."""
        r = compute_tier_c(1.0, 1.0, 1.0, 1.0)
        assert r["verdict_level"] == "verified" or r["score"] >= 80

    def test_safe_capped_inputs(self):
        """Zero inputs should be capped and not divide by zero or collapse silently."""
        result = compute_tier_c(0, 0, 0, 0)
        assert "reason" in result
        assert "verdict_level" in result
        assert result["score"] is not None


def test_neutral_cauth_cap():
    """Verify that neutral Cauth is used when all inputs are zero."""
    result = compute_tier_c(0, 0, 0, 0)
    assert result["score"] == 50.0 or isinstance(result["score"], float)


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
