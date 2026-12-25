---
name: milestone-8-restyle
description: Full visual restyle from screenshots; editorial navy design, serif headings, cards, tab pill, and web frame all verified; lint/tsc clean.
metadata:
  type: project
  date: 2026-12-19
---

Milestone 8 visual restyle (completed 2026-12-19):

## Changes

**Layout & Web Framing**
- `WebFrame.tsx` added: centers the app in a 430px frame on web over a `#F5F6F8` canvas.
- `#F8FAFC` off-white background applied across all screens.

**Header & Branding**
- `PageHeader.tsx` added: navy rounded scales icon + serif wordmark.
- Serif headings (Georgia / system serif) applied to all main screen titles.

**Home Screen Overhaul**
- Eyebrow badges, italic headline emphasis, and 3-column emergency tiles.
- Service cards: Navy primary ("Instant Help") and white secondary ("Check Document").
- Numbered 01/02/03 architecture list and safety score formula card.
- Dark navy "Privacy & Indian Statutes" card with "INDEXED" statute chips.

**Service Screens**
- **Service 1 (Help)**: Navy "Tap to Speak" action + Audio secondary; lang dropdown; PII scrubber + GIS location + Gemini consent card.
- **Service 2 (Verify)**: Dashed upload card; "Appendix A.1" and "Appendix A.2" result pills; volatile-RAM notice.

**Profile & Tabs**
- **Profile**: Restyled as "Privacy & Methodology" with block pipeline and arrow connectors.
- **Tab Bar**: Navy active pill highlight with white icon/label; muted slate inactive.

**Verification**
- `npx tsc --noEmit` → **0 errors**.
- `npx expo lint` → **0 problems**.
- `npx expo-doctor` → **20/20** checks passed.
- Backend pytest suite → **12/12** passing.
- standalone `"Safe"` count across mobile: **0**.
- i18n EN/HI parity: **157 keys each**, 0 drift.
