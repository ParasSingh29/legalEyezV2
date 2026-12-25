---
name: milestone-1-complete
description: Milestone 1 — Auth stack + 4-tab shell (mobile + backend) both verified, lint clean, typecheck clean, doctor 20/20
metadata:
  type: project
  status: complete
  date: 2026-12-18
---

Milestone 1 verification:

### Backend (FastAPI + SQLite)
- ✅ SQLite user store (argon2 hashing, masked IDs per privacy rule)
- ✅ Auth endpoints: `/api/auth/register` (DPDP consent checked), `/api/auth/login`, `/api/auth/forgot-password`
- ✅ Classifier: `/api/doc-types` + `/api/classify` — plugin-based YAML plugins
- ✅ Health check reports JWT config, gemini/maps status, asset availability
- ✅ `.env.example` + `.agents/rules/secrets-and-config.md` enforced

### Mobile (Expo SDK 58, TypeScript, NativeWind v4.2.7)
- ✅ AuthProvider + AsyncStorage persistence + `Stack.Protected` guard → `/login`
- ✅ 4-tab bottom bar (NativeTabs): Home | Triage | Verify | Profile
- ✅ Home: title, EN/HI toggle, emergency strip (112/1930/15100 tap-to-call)
- ✅ Service 1: Gemini opt-in (OFF/by default), 88px mic, editable transcript, Clear/Send, Summary/Legal Aspects/Roadmap, map stub
- ✅ Service 2: Scan/upload → classify → Authenticity/Scam Intent meters (never "Safe") → What This Document Is → independent verification reminder → Export/Share
- ✅ Profile: masked IDs, EN/HI toggle, Local-Only / AI sharing toggles, privacy notice, sign out
- ✅ NativeWind config + global.css per docs/theme.md
- ✅ Two i18n locales (en.json, hi.json) with EN/HI toggle
- ✅ API client wired to FastAPI backend
- ✅ Lint + typecheck: 0 errors, 0 warnings
- ✅ expo-doctor: 20/20 checks passed

### Remaining Milestones (2‑7)
M2 Tier‑C scoring + unit tests → M3 router (pyHanko + QR/OCR) → M4 Cval/Cfor + two-meter UI → M5 Service 1 pipeline + map → M6 evaluation harness → M7 polish/i18n/privacy/README
