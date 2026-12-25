# Tech Stack — LegalEYEZ v2

## Frontend (Mobile + Web Demo)

- **Framework:** Expo (React Native, TypeScript)
- **Routing:** `expo-router`
- **Styling:** NativeWind (Tailwind CSS for React Native)
- **Device APIs:** `expo-camera`, `expo-av`, `expo-document-picker`, `expo-location`, native share sheet
- **Maps:** `react-native-maps` (native) with web fallback
- **i18n:** `i18next` + `react-i18next` (`en.json`, `hi.json`, extensible)

## Backend

- **API:** Python FastAPI (`uv` / venv)
- **ASR:** Whisper (configurable checkpoint from config)
- **OCR:** Tesseract (default), PaddleOCR (optional)
- **RAG:** Configurable `sentence-transformers` + LangChain vector index over `backend/corpus/`
- **Tier A:** `pyHanko` against `backend/certs/cca/`
- **Tier B:** `pyzbar` + OpenCV against `backend/certs/uidai/` (clearly marked stubs where no public spec exists)
- **Tier C:** Config-driven `w1..w4` scoring (`S = 100 * (Cauth^w1 * Clayout^w2 * Cval^w3 * Cfor^w4) * Pling * Pint`) with configurable neutral `Cauth` and `Suspicious` cap

## AI, Config & Tooling

- **Hosted LLM:** Gemini API (opt-in only; local mode returns retrieved clauses only)
- **Config & Secrets:** `backend/config/*.yaml`, `.env` (git-ignored), `.env.example`
- **IDE & VCS:** Google Antigravity, Git & GitHub
