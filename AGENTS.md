# LegalEYEZ v2 — Master Instructions

You are building **LegalEYEZ v2**, a mobile-first app in **Google Antigravity** for lay users in India.
**Stop after Milestone 1 and wait for approval** before writing Milestone 2+ code.

## Specs & Rules in This Repo

- `tech_stack.md`
- `README.md`
- `docs/architecture.md`
- `docs/theme.md`
- `docs/page-controls.md`
- `.agents/rules/secrets-and-config.md`
- `.agents/rules/verification-router.md`
- `.agents/rules/privacy-and-triage.md`

## Mandatory App Flow

1. **Auth Stack (signed out):** Login & Register (email/phone, password, show/hide toggle, forgot password, DPDP consent notice; optional AI sharing unchecked by default).
2. **4-Tab Bottom Bar:** `Home`, `Service 1`, `Service 2`, `Profile`.
3. **Home:** Title, greeting, `EN/HI` toggle, pinned emergency banner (`112`, `1930`, `15100` tap-to-call), two service cards (`Start Triage`, `Verify Document`).
4. **Service 1 (Emergency Legal Triage):** Opt-in Gemini toggle (OFF / Local Mode by default) -> large `88px` mic button -> Whisper ASR fills editable text -> Send -> Summary, Legal Aspects (citations only from retrieved corpus), Future Roadmap -> location & nearest police/legal-aid/court map. Information and triage only; never legal advice.
5. **Service 2 (Document / Email Verification):** Scan/upload PDF/image/`.eml` -> Tiered router (Tier A `pyHanko`, Tier B QR/OCR, pre-checks, Tier C) -> Authenticity & Scam Intent meters (never "Safe"), reasons, What This Document Is (when legitimate), future roadmap + independent verification reminder.
6. **Profile:** User summary (masked IDs), `EN/HI` toggle, Local-Only / opt-in AI toggles, privacy notice, sign out.

## Staged Assets (Git-Ignored)

- Law corpus PDFs (BNS, tenancy, labour codes): `backend/corpus/`
- 2 CCA India certificates: `backend/certs/cca/`
- UIDAI public certificate: `backend/certs/uidai/`
- Secrets: `.env` (never commit or log)

## Milestones (Demo & Approve One at a Time)

1. Skeleton (Auth stack + 4-tab shell, FastAPI backend, config + `.env`, doc-type classifier)
2. Service 2 Tier C v2 scoring + unit tests
3. Router (`pyHanko` + QR decode/cross-check + deterministic pre-checks)
4. `Cval` + `Cfor` + two-meter UI + document explainer + roadmap
5. Service 1 pipeline + map in app
6. Evaluation harness + batch reports
7. Polish, i18n, privacy review, README
