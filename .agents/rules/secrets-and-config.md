---
trigger: always_on
description: Enforce config-driven models, zero hardcoded secrets, and graceful missing-key fallbacks.
---

- Never guess, invent, hardcode, or log API keys, model IDs, endpoints, or certificate paths.
- Read secrets from `.env` (git-ignored) and weights, thresholds, neutral Cauth, and model IDs from `backend/config/*.yaml`.
- If a key, corpus file, or certificate is missing, fail gracefully with a clear message or marked stub—never crash or fake results.
