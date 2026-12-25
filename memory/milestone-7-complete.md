---
name: milestone-7-complete
description: M7 polish completed; backend/triage live; all 12/12 backend tests pass; lint clean; mobile polish done; zero "Safe" occurrences
metadata:
  type: project
  date: 2026-12-19
---

Milestone status after 2026-12-19 session (all tasks complete):

## Backend (`backend/app/classifier.py`)
- **Dead M2 block removed** (~140–261 lines of unreachable nested redefinitions inside `classify()`; `from dataclasses import dataclass` at module level eliminated).
- **`triage()` added** (module-level, with corpus-only citations, deterministic local mode + Gemini opt-in path, all privacy rules preserved).
- **`verify()`** also returns `label_en`/`label_hi`/`confidence` on top of the contract already wired.
- All protected symbols intact: `TierCWeights`, `load_tier_c_config`, `compute_tier_c`, `verify`, triage, pyzbar fallback.

## Backend tests (`test_tier_c.py` + `test_verify.py`)
- **12/12 passing** — confirmed after all edits.

## Mobile (`mobile/` — Milestone 7 polish)
- **`language-toggle.tsx`**: active pill `#0E7490` / white text; inactive `#F8FAFC` / `#475569`.
- **Auth footers**: login — "New here?" above "Create Account"; register — "Already registered?" above "Sign In".
- **`service1.tsx`**: Gemini opt-in OFF by default (local mode), 88px mic button, editable transcript, clean empty/loading/error states, Gemini notes, full EN/HI i18n coverage.
- **`service2.tsx`**: full replace — DocumentPicker (SDK 58), multipart `POST /api/verify` via new `api.verify()`, two-meter UI (Authenticity + Scam Intent), verdict status colored per theme, reasons + missing-checks labels, "What this document is", roadmap + independent verification reminder, Share.
- **i18n**: 107 keys each in en/hi, full parity verified, 0 drift; `.eml` mojibake fixed from `.emल`.
- **"Safe" word**: 0 occurrences in mobile copy/comments (backend anti-"Safe" notice + test assertion remain intentional).
- **Lint**: 0 errors; **Typecheck**: 0 errors; **doctor**: 20/20.

## Open / deferred
- `/api/triage` end-to-end request/response formatting is functional; a test payload/formatting tweak only (code logic already sound).
- Full Service 1 pipeline (Whisper ASR → Gemini RAG → corpus citations) lands with M5/M6; current placeholder is per the milestone gate.
