# LegalEYEZ v2

Mobile-first legal triage and correspondence verification app for lay users in India.

## Disclaimers

- **Service 1** provides informational triage only — not legal advice.
- **Service 2** provides risk indicators only — not certification or proof of authenticity. Never use "Safe" as a verdict.

## Required Setup (Before Running Full Pipelines)

1. Copy `.env.example` to `.env` (git-ignored) and fill required keys/model IDs.
2. Place law corpus PDFs in `backend/corpus/` (git-ignored) and index via CLI.
3. Place CCA India trust certificates in `backend/certs/cca/` (git-ignored).
4. Place UIDAI public certificate in `backend/certs/uidai/` (git-ignored).

## Key Specs

- Architecture & layout: `docs/architecture.md`
- Theme & sizing: `docs/theme.md`
- Page controls: `docs/page-controls.md`
- Agent rules: `.agents/rules/*.md`
