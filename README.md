# Hisaab

**Every rupee, accounted for.**

Hisaab is an offline-first personal expense tracker for Android. It helps you record daily income and expenses in Pakistani Rupees, organise them into categories, stay within monthly budgets, and understand your spending through clear charts — with all data kept privately on your phone.

> **Project status: Phase 0 — Planning and documentation (awaiting supervisor approval).**
> No application code has been written yet. Everything below describes the **planned** Version 1.

---

## Main features (planned for Version 1)

- **Dashboard** — available balance, this month's income and expenses, budget snapshot, recent transactions.
- **Income and expense tracking** — add, edit, and delete transactions with amount, category, date, and note.
- **Categories** — 13 default categories plus custom categories (create, edit, archive).
- **Transaction history** — search, filter by type, category, and date range, and sort.
- **Monthly budgets** — overall and per-category budgets that repeat every month, with progress bars and warnings at 80 % and 100 %. Changing a budget never alters past months.
- **Reports** — income vs. expenses, category breakdown, weekly and monthly summaries.
- **Themes** — Light, Dark, and System.
- **Private and offline** — no account and no internet needed for normal use; no data leaves the device (see [Data and privacy](#data-and-privacy)).

Stretch goal: CSV export. See [docs/FEATURES.md](docs/FEATURES.md) for the full feature list and what is planned for later versions.

## Technology stack (planned)

| Area | Technology |
|---|---|
| Framework | React Native with Expo (target SDK 58, confirmed at Phase 1) |
| Language | TypeScript (strict) |
| Navigation | Expo Router |
| Database | Expo SQLite (offline, local) |
| Forms and validation | React Hook Form + Zod |
| Dates | date-fns |
| Charts | react-native-gifted-charts |
| Testing | Jest (jest-expo), React Native Testing Library, real-SQLite database tests |
| Device testing | Physical Android phone with Expo Go |
| Release build | EAS Build (APK) |

Details and justification: [docs/TECH_STACK_AND_LIBRARIES.md](docs/TECH_STACK_AND_LIBRARIES.md).

## Screenshots

_Screenshots will be added when the screens are implemented and tested on a real device (Phase 9). No mock-ups are presented as the real app._

| Home | Add transaction | Transactions | Budgets | Reports |
|---|---|---|---|---|
| _pending_ | _pending_ | _pending_ | _pending_ | _pending_ |

## Project structure

Current (Phase 0):

```
hisaab-expense-tracker/
├── README.md
├── .gitignore
└── docs/
    ├── PROJECT_CONTEXT.md                  ← start here: summary and decision log
    ├── PROBLEM_STATEMENT_AND_OBJECTIVES.md
    ├── SCOPE_AND_REQUIREMENTS.md
    ├── FEATURES.md
    ├── UI_UX_AND_BRANDING.md
    ├── TECH_STACK_AND_LIBRARIES.md
    ├── DATABASE_DESIGN.md
    ├── APP_ARCHITECTURE.md
    ├── DEVELOPMENT_PHASES.md
    ├── TESTING_STRATEGY.md
    └── GIT_WORKFLOW.md
```

Planned application structure (from Phase 1): `app/` (screens and routes), `src/` (components, features, database, theme, validation), `assets/`, tests. See [docs/APP_ARCHITECTURE.md](docs/APP_ARCHITECTURE.md).

## Setup instructions

_To be completed in Phase 1._ Planned prerequisites:

- Windows 10, VS Code
- Node.js 24 LTS (24.3 or newer)
- Git
- An Android phone with Expo Go installed (supporting the same Expo SDK as the project)

## Development status

| Phase | Description | Status |
|---|---|---|
| 0 | Requirements, planning, documentation | 🟡 In review |
| 1 | Project setup and navigation | ⚪ Not started |
| 2 | Design system and screens | ⚪ Not started |
| 3 | Database and transactions | ⚪ Not started |
| 4 | Categories and history | ⚪ Not started |
| 5 | Budgets | ⚪ Not started |
| 6 | Reports | ⚪ Not started |
| 7 | Settings and themes | ⚪ Not started |
| 8 | Testing and fixes | ⚪ Not started |
| 9 | Release and delivery | ⚪ Not started |

Plan: [docs/DEVELOPMENT_PHASES.md](docs/DEVELOPMENT_PHASES.md) · Testing: [docs/TESTING_STRATEGY.md](docs/TESTING_STRATEGY.md)

## Data and privacy

- **Stored locally:** all data is stored only on the phone, in a local SQLite database. Nothing is sent to a server or the cloud, and no account is needed.
- **Not encrypted:** the SQLite database is **not encrypted**. It sits in the app's private storage, but anyone with low-level access to the device (for example a rooted phone) could read it. The app stores no passwords or bank details.
- **No backup:** there is no backup in Version 1, so **uninstalling the app can delete all data.**
- **Internet:** the app does **not** need an internet connection for normal use. During development only, running the app through Expo Go requires the phone to connect to the development server on the PC (same Wi-Fi network, a hotspot, or an Expo tunnel).

## Future improvements

Backup and restore · PDF reports · recurring transactions · app lock with database encryption · reminders and notifications · multiple currencies · cloud sync.

## Supervisor review guide

1. [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) — summary, constraints, and the **Decision Log** (decisions marked *Recommended* came from the final consistency review).
2. [docs/SCOPE_AND_REQUIREMENTS.md](docs/SCOPE_AND_REQUIREMENTS.md) — what Version 1 must do.
3. [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) and [docs/DEVELOPMENT_PHASES.md](docs/DEVELOPMENT_PHASES.md) — how it will be built.
4. Remaining documents as needed.

Feedback can be left as GitHub Issues on this repository.

## Acknowledgements

Developed by Hadia Hassan (BS Computer Engineering Technology, International Islamic University Islamabad (IIUI)) under the supervision of `[Supervisor Name]`.
