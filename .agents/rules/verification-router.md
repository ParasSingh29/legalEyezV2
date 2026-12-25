---
trigger: model_decision
description: Service 2 tiered verification router, verdict precedence, hard blocks, and output wording rules.
---

- Pipeline order: Ingest (keep original bytes) -> Doc-type plugin classifier -> Tier A (`pyHanko` vs `backend/certs/cca/`) -> Tier B (QR/OCR vs `backend/certs/uidai/`, no scraping/CAPTCHA bypass) -> Deterministic pre-checks -> Tier C (`S = 100 * (Cauth^w1 * Clayout^w2 * Cval^w3 * Cfor^w4) * Pling * Pint`).
- Pre-check hard blocks (`is_hard_block = 1`) override Tier C.
- Explicit no-seal AND no-email-header case uses a configurable neutral `Cauth` and caps the tier at `Suspicious`.
- Distinguish tampered/invalid (hard block) from incomplete evidence (capped confidence + `missing_checks[]`).
- Tiers: `Verified` (Tier A/B only), `Likely genuine`, `Suspicious`, `Unsafe`. Never use the word "Safe" or imply certification.
