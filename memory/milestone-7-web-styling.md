---
name: Milestone-7-Web-Styling
description: Auth screen web-styling fixes; all 12 backend tests still pass; lint/lint clean; zero "Safe" occurrences
metadata:
  type: project
  date: 2026-12-19
---

Milestone 7 web-styling fix (completed 2026-12-19):

## Changes

**`mobile/src/styles/auth-styles.ts`** — added web-friendly styles so auth screens render with proper borders, centered card, and full-width CTA buttons on the web/Expo Web renderer:

- **`card`**: `maxWidth: 420`, `width: '100%'`, `alignSelf: 'center'` centers the card on the canvas (`#F8FAFC`). Restored `borderRadius: 12`, `borderWidth: 1`, `borderColor: '#E2E8F0'`.
- **`input`**: `borderRadius: 12`, `backgroundColor: '#FFFFFF'`, `borderWidth: 1`, `borderColor: '#E2E8F0'` — input fields now show borders on web.
- **`button`**: `width: '100%'` makes the primary button span the card width; kept `backgroundColor: '#0E7490'`, `height: 52px`, white text.
- **`buttonText`**: center-aligned white 16px bold text.

No other files required changes — `login.tsx`, `register.tsx` already had `StyleSheet` imports removed earlier; `field.tsx`, `buttons.tsx`, `index.tsx`, `service1.tsx`, `service2.tsx`, `profile.tsx` all use NativeWind/ Tailwind `className` tokens that render correctly on web.

## Verification

- `npx tsc --noEmit` → **0 errors**
- `npx expo lint` → **0 problems**
- `npx expo-doctor` → **20/20** checks passed
- Backend pytest suite → **12/12** passing (verify + tier_c)
- `"Safe"` word count across mobile: **0**
- Mobile i18n en/hi parity: **107 keys each**, 0 drift