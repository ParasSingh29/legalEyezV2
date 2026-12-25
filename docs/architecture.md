# Architecture & File Placements — LegalEYEZ v2

```text
legalezez-v2/
├── AGENTS.md
├── README.md
├── tech_stack.md
├── .env.example
├── .gitignore
├── .agents/rules/
│   ├── secrets-and-config.md
│   ├── verification-router.md
│   └── privacy-and-triage.md
├── docs/
│   ├── architecture.md
│   ├── theme.md
│   └── page-controls.md
├── mobile/app/
│   ├── (auth)/login.tsx, register.tsx
│   └── (tabs)/_layout.tsx, index.tsx, service1.tsx, service2.tsx, profile.tsx
└── backend/
    ├── config/app_config.yaml, doc_plugins/*.yaml
    ├── corpus/                # Law PDFs (git-ignored)
    ├── certs/cca/             # 2 CCA certs (git-ignored)
    ├── certs/uidai/           # UIDAI cert (git-ignored)
    └── app/
