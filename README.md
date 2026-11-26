# Hisaab

**Every rupee, accounted for.**

Hisaab is an offline-first personal expense tracker for Android. It helps you record daily income and expenses in Pakistani Rupees, organise them into categories, stay within monthly budgets, and understand your spending through clear charts — with all data kept privately on your phone.

> **Project status: Phase 7 — Settings, themes and optional features is complete (merged into `main`, tagged `phase-7-complete`). Phase 8 — Accounts, cloud sync, backup and Home improvements — was approved by the supervisor on 17 November 2026 (D-97); its first tasks — Home month navigation, the sync groundwork (database migration 2), the NFR-17 loading-performance targets and measurement, and optional email accounts (sign up, sign in, sign out; Supabase — D-104, D-105; no cloud sync yet) — are complete and device-tested. On the supervisor's instruction the account and cloud provider is now **Firebase** (D-108): the email accounts have moved to Firebase in the code (roadmap F2, D-109; complete — automated checks pass and device tests P8-F2-01 – 10 passed on 20 November 2026; roadmap F3, the password limit, D-110, complete), email verification and password reset are implemented and device-tested (roadmap F4, D-111, 20 November 2026; the supervisor has not yet confirmed both are required), cloud sync (Cloud Firestore in the United States, `nam5` multi-region — D-125), backup and restore through the cloud copy, account deletion and JSON export are **implemented and device-tested** (20 November 2026; the Firestore database was created the same day) (roadmap F5–F10, D-112 … D-116, 20 November 2026, commits `ed2c29f` … `283054f`); Google and Apple sign-in are **not implemented** (D-117, D-118). Open decisions Q-P8-02, Q-P8-04 – Q-P8-06 and Q-P8-08 – Q-P8-11 are pending; Q-P8-03 is answered by D-122 (the student's decision, supervisor confirmation pending).**
> Transactions, categories and budgets are saved in a local SQLite database: Add/Edit Transaction, Home (including the budget snapshot), the Transactions history, the category screens, Budgets and Reports (weekly and monthly charts, category breakdown) use real data; the Phase 2 sample data has been removed. Phases 1–7 are complete and merged into `main` ([Phase 1](docs/test-reports/phase-1.md), [Phase 2](docs/test-reports/phase-2.md), [Phase 3](docs/test-reports/phase-3.md), [Phase 4](docs/test-reports/phase-4.md) and [Phase 5](docs/test-reports/phase-5.md) test reports; two Phase 2 acceptance criteria accepted with documented gaps, D-51; Phase 3 device cases that need later features deferred, D-52). Phase 6: automated checks, all TC-REP device tests, the theme and font-size checks and the on-phone Diagnostics (28/28) pass ([Phase 6 test report](docs/test-reports/phase-6.md); the optional trend line is not done in Phase 6 and the narrow bar tap targets are an accepted gap, D-90). Phase 7 adds theme selection, Reset all data, CSV export and the six-month spending trend line ([Phase 7 test report](docs/test-reports/phase-7.md); automated checks, all device tests and the on-phone Diagnostics (29/29) pass). Features below are **planned** for Version 1.

---

## Main features (planned for Version 1)

- **Dashboard** — available balance, this month's income and expenses, budget snapshot, recent transactions.
- **Income and expense tracking** — add, edit, and delete transactions with amount, category, date, and note.
- **Categories** — 13 default categories plus custom categories (create, edit, archive).
- **Transaction history** — search, filter by type, category, and date range, and sort.
- **Monthly budgets** — overall and per-category budgets that repeat every month, with progress bars and warnings at 80 % and 100 %. Changing a budget never alters past months.
- **Reports** — income vs. expenses, category breakdown, weekly and monthly summaries.
- **Themes** — Light, Dark, and System.
- **Private and offline** — no account and no internet needed for normal use; without an account no data leaves the device (see [Data and privacy](#data-and-privacy)).

Stretch goal: CSV export. See [docs/FEATURES.md](docs/FEATURES.md) for the full feature list and what is planned for later versions.

## Technology stack

Installed:

| Area | Technology |
|---|---|
| Framework | React Native 0.88 with Expo SDK 58 |
| Language | TypeScript (strict) |
| Navigation | Expo Router |
| Icons | Ionicons (`@expo/vector-icons`) |
| Fonts | Inter (`@expo-google-fonts/inter`) — Phase 2 |
| Testing | Jest (jest-expo), React Native Testing Library |
| Code quality | ESLint (Expo config), Prettier, GitHub Actions checks on pull requests |
| Device testing | Physical Android phone with Expo Go |

Planned (installed in the phase that needs them):

| Area | Technology | Phase |
|---|---|---|
| Database | Expo SQLite (offline, local) | 3 |
| Forms and validation | React Hook Form + Zod | 3 |
| Dates | date-fns | 3 |
| Database testing | Real-SQLite tests (`node:sqlite`) and on-device self-tests | 3 |
| Charts | react-native-gifted-charts | 6 |
| Release build | EAS Build (APK) | 9 |

Details, exact versions and justification: [docs/TECH_STACK_AND_LIBRARIES.md](docs/TECH_STACK_AND_LIBRARIES.md).

## Screenshots

_Screenshots will be added when the screens are implemented and tested on a real device (Phase 10). No mock-ups are presented as the real app._

| Home | Add transaction | Transactions | Budgets | Reports |
|---|---|---|---|---|
| _pending_ | _pending_ | _pending_ | _pending_ | _pending_ |

## Project structure

Current (Phase 1):

```
penny-pilot/
├── app/                        Expo Router routes (each file is a screen)
│   ├── _layout.tsx             Root stack + navigation theme
│   ├── (tabs)/
│   │   ├── _layout.tsx         Bottom tabs: Home · Transactions · Budgets · Reports · Settings
│   │   ├── index.tsx           Home (Dashboard)
│   │   ├── transactions.tsx
│   │   ├── budgets.tsx
│   │   ├── reports.tsx
│   │   └── settings.tsx
│   ├── transaction/
│   │   ├── new.tsx             Add Transaction (modal, opened by the floating + button)
│   │   └── [id].tsx            Edit Transaction
│   ├── categories/
│   │   ├── index.tsx           Manage Categories
│   │   ├── new.tsx             Add Category
│   │   └── [id].tsx            Edit Category
│   ├── welcome.tsx             Welcome (first launch only, until Get Started)
│   ├── about.tsx
│   └── +not-found.tsx
├── src/
│   ├── components/ui/          Design system: Button, TextField, AmountInput, SegmentedControl, Chip,
│   │                           ProgressBar, EmptyState, ErrorBanner, Toast, Sheet, Dialog, ListRow, …
│   ├── components/common/      CategoryTile, TransactionRow, BudgetRow, SectionHeader, StatCard, BalanceCard
│   ├── features/               Screen-specific parts: transaction form and filters, budget sheet, category form
│   ├── providers/              ToastProvider
│   ├── constants/              App name and version, default categories, shared limits
│   ├── lib/                    Pure helpers: dates, money (integer paisa parsing and formatting)
│   ├── theme/                  Colour (incl. category), typography, spacing, size and motion tokens;
│   │                           Inter fonts; ThemeProvider and useTheme()
│   └── test/                   Test helpers (app providers, touch events)
├── __tests__/                  App-level tests (navigation, screens, fonts, icons)
├── assets/images/              App icon, adaptive icon, splash, favicon
├── .github/workflows/          CI: project checks on every pull request
├── docs/
│   ├── PROJECT_CONTEXT.md      ← start here: summary and decision log
│   ├── PROBLEM_STATEMENT_AND_OBJECTIVES.md
│   ├── SCOPE_AND_REQUIREMENTS.md
│   ├── FEATURES.md
│   ├── UI_UX_AND_BRANDING.md
│   ├── TECH_STACK_AND_LIBRARIES.md
│   ├── DATABASE_DESIGN.md
│   ├── APP_ARCHITECTURE.md
│   ├── DEVELOPMENT_PHASES.md
│   ├── TESTING_STRATEGY.md
│   ├── GIT_WORKFLOW.md
│   └── test-reports/           phase-1.md, phase-2.md
├── app.json · tsconfig.json · eslint.config.js · .prettierrc.json · package.json
├── CLAUDE.md                   Development rules for Claude Code (AI assistant)
└── README.md
```

Unit and component tests live next to the code they test (`*.test.ts(x)`); route-level tests live in `__tests__/` because files inside `app/` are treated as routes. Folders such as `src/db/` and `src/validation/` are created in the phase that first needs them (see [docs/APP_ARCHITECTURE.md](docs/APP_ARCHITECTURE.md)).

## Setup instructions

Prerequisites:

- Windows 10, VS Code (recommended extensions are suggested automatically from `.vscode/extensions.json`)
- Node.js 24 LTS (24.3 or newer) and npm
- Git
- An Android phone with **Expo Go** installed from the Play Store, supporting **Expo SDK 58**
- The phone and PC on the same Wi-Fi network (or the PC on the phone's hotspot)

```bash
git clone https://github.com/Hadia1792004/penny-pilot.git
cd penny-pilot
npm install
npm start                   # then scan the QR code with Expo Go
```

If the phone cannot reach the PC (common on university Wi-Fi), use `npx expo start --tunnel`.

Optional — accounts (D-108, D-109): copy `.env.example` to `.env` and fill in the four values of your Firebase project's **Web app** (Firebase console → Project settings → General → Your apps), with the Email/Password sign-in method switched on; then start with `npx expo start --clear` so the new values are read. `.env` is ignored by Git; never put a service-account key in it. Without `.env` the app works as before and Settings shows no Account group.

### Commands

| Command | What it does |
|---|---|
| `npm start` | Start the Expo development server (scan the QR code with Expo Go) |
| `npm run android` | Start the server and open the app on a connected Android device |
| `npm run ios` | Start the server and open the iOS simulator (macOS only; iOS is not tested in V1) |
| `npm run web` | Start the server and open the app in a browser |
| `npm run lint` | ESLint (Expo config + Prettier compatibility) |
| `npm run typecheck` | TypeScript strict type check (`tsc --noEmit`) |
| `npm run format` | Format all code with Prettier (`format:check` only checks) |
| `npm test` | Run Jest unit, component and navigation tests (`test:watch` re-runs on changes) |
| `npm run test:coverage` | Run the tests with a coverage report; fails if `src/lib/` line coverage is below 95 % |
| `npm run check` | Typecheck, lint, format check and tests with coverage in one command (also run by CI on pull requests) |
| `npx expo-doctor` | Check the project for Expo SDK compatibility problems |

## Development status

| Phase | Description | Status |
|---|---|---|
| 0 | Requirements, planning, documentation | 🟡 In review |
| 1 | Project setup and navigation | 🟢 Complete — merged into `main` (PR #1); all automated checks and device tests P1-01–P1-11 passed (P1-01 accepted, D-50); tagged `phase-1-complete` (`30b1dc8`) — [test report](docs/test-reports/phase-1.md) |
| 2 | Design system and screens | 🟢 Complete — merged into `main` (PR #2); all automated checks and device tests P2-01–P2-13 passed; acceptance criteria met (two with documented gaps, D-51); tagged `phase-2-complete` (`60f6183`) — [test report](docs/test-reports/phase-2.md) |
| 3 | Database and transactions | 🟢 Complete — merged into `main` (PR #4); all automated checks, device tests and the on-phone Diagnostics (28/28) passed; acceptance criteria met (device cases for later features deferred, D-52); tagged `phase-3-complete` (`4fb76cb`) — [test report](docs/test-reports/phase-3.md) |
| 4 | Categories and history | 🟢 Complete — merged into `main` (PR #6); all automated checks, device tests and the on-phone Diagnostics (28/28) passed; acceptance criteria met (TC-CAT-12 moved to Phase 5, D-61); tagged `phase-4-complete` (`32b4351`) — [test report](docs/test-reports/phase-4.md) |
| 5 | Budgets | 🟢 Complete — merged into `main` (PR #9); all automated checks, device tests and the on-phone Diagnostics (28/28) passed; acceptance criteria met (TC-BUD-06 and TC-BUD-07 automated only); tagged `phase-5-complete` (`5eac156`) — [test report](docs/test-reports/phase-5.md) |
| 6 | Reports | 🟢 Complete — merged into `main` (PR #11); all automated checks, device tests TC-REP-01–09, P6-02, P6-03 and the on-phone Diagnostics (28/28) passed; acceptance criteria met (task 6, trend line, not done; bar tap-target gap accepted — D-90); tagged `phase-6-complete` (`6f79c5f`) — [test report](docs/test-reports/phase-6.md) |
| 7 | Settings and themes | 🟢 Complete — merged into `main` (PR #13); tasks 1–6 implemented (theme, reset, About, Diagnostics, CSV export, trend line; D-91 – D-96); all automated checks, device tests and the on-phone Diagnostics (29/29) passed; acceptance criteria met (TC-SET-07 deferred to Phase 10, D-93, D-98); tagged `phase-7-complete` (`f48c681`) — [test report](docs/test-reports/phase-7.md) |
| 8 | Accounts, cloud sync, backup and Home improvements | 🟡 In progress — scope approved by the supervisor (D-97); task 1, Home month navigation and selected-month figures (D-100), complete (automated checks and device tests P8-01 – P8-07 passed); task 2, sync groundwork (migration 2, D-101), complete (automated checks and device tests P8-08 – P8-11 passed); task 3, NFR-17 loading-performance targets and measurement (D-102, D-103), complete (automated checks and device tests P8-12 – P8-16 passed; slowest screen load 23 ms against 300 ms); tasks 4A and 4B, email accounts (sign up, sign in, sign out; Supabase, optional — D-104, D-105), complete (automated checks and device tests TC-AUTH-01 – TC-AUTH-09 passed) — [test report](docs/test-reports/phase-8.md); task 4C (email confirmation and password reset on Supabase, D-106/D-107) not completed and superseded; **Firebase replaces Supabase (D-108)** — roadmap F0–F13: F0 (decision and documents) done, approved by the student (19 Nov 2026), F1 (clean-up of the Task 4C work) done (automated checks pass), F2 (email accounts on Firebase, D-109) complete — automated checks pass, device tests P8-F2-01 – 10 passed (20 Nov 2026), `@supabase/supabase-js` uninstalled; F3 (password limit and password-policy message, D-110) complete — automated checks pass, device test P8-F3-01 passed (20 Nov 2026); F4 (email verification and password reset, D-111) complete — automated checks pass, device tests P8-F4-01 – 07 passed (20 Nov 2026); F5 Firestore rules written, location recorded as Doha (`me-central1`) — in error, the database is in `nam5` (United States — Central multi-region, D-125), database created and the Rules Playground ownership cases passed (20 Nov 2026, D-112); F6–F10 sync, account deletion and JSON export implemented with automated checks (117 suites, 1,984 tests), device tests passed (D-113 … D-116, 20 Nov 2026); F11 Google and F12 Apple sign-in not implemented (D-117, D-118); F13 close-out in progress; D-123 account deletion recovery implemented (22 Nov 2026); device tests passed on 24 Nov 2026 except P8-D123-06 (needs a second phone, not run; its one-phone variant stopped without a result on 25 Nov 2026; 07 passed on 25 Nov 2026 as a one-phone variant, reported by the student — not supported by the PC's Expo logs; rerun pending); open decisions Q-P8-02, Q-P8-04 – Q-P8-06 and Q-P8-08 – Q-P8-11 pending; Q-P8-03 answered by D-122 (supervisor confirmation pending) |
| 9 | Testing and fixes | ⚪ Not started (was Phase 8, D-98) |
| 10 | Release and delivery | ⚪ Not started (was Phase 9, D-98) |

Plan: [docs/DEVELOPMENT_PHASES.md](docs/DEVELOPMENT_PHASES.md) · Testing: [docs/TESTING_STRATEGY.md](docs/TESTING_STRATEGY.md)

## Data and privacy

**Current implementation (20 November 2026):**

- **Stored locally:** all data is stored on the phone, in a local SQLite database, and every screen reads it from there. Without an account nothing is sent anywhere.
- **Optional account (Firebase):** email accounts use Firebase Authentication (D-108 … D-111; device-tested on 20 November 2026). Your email and password go to Firebase (Google); the sign-in session is kept only in Android's encrypted storage. (Until 19 November 2026 the accounts used Supabase, D-104, D-105.)
- **Cloud copy when signed in (D-112, D-113):** with a verified email, your categories, transactions and budgets are also kept in your own Cloud Firestore documents, in the **United States — Central multi-region** (`nam5`, D-125) — outside Pakistan, as Firestore has no location there. Only you can read or change them (security rules, `firestore.rules`). Deleting your account deletes the cloud copy too; the data on the phone is kept (D-114).
- **Not encrypted:** the SQLite database is **not encrypted**. It sits in the app's private storage, but anyone with low-level access to the device (for example a rooted phone) could read it. The app stores no passwords or bank details.
- **Backup and restore:** with an account, signing in again after a reinstall or on another phone brings the synced data back (FR-BAK-01, D-116). **Without an account, uninstalling the app deletes all data.** Changes not yet synced are lost on uninstall. Before a database upgrade the app keeps a copy of the database next to it (also **not encrypted**; Reset all data deletes it); it is in the same private storage, so uninstalling removes it too. Export JSON and Export CSV save a copy you can keep, but the app cannot import them.
- **Internet:** the app does **not** need an internet connection for normal use; signing in, verification, password reset, sync and account deletion do. During development only, running the app through Expo Go requires the phone to connect to the development server on the PC (same Wi-Fi network, a hotspot, or an Expo tunnel).

**Phase 8 accounts and sync — implemented on the Phase 8 branch, not yet merged:** on the supervisor's instruction Firebase replaced Supabase (D-108). With a verified email, Cloud Firestore keeps a per-user cloud copy for sync, and for restore on a reinstalled or second phone (D-113, D-116). The account stays optional and the app keeps working offline; the phone's SQLite database stays the main store, with one file per profile (D-122). Google and Apple sign-in are not implemented (D-117, D-118). Details, and the decisions still pending, are in [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) (D-108 … D-125) and [docs/DEVELOPMENT_PHASES.md](docs/DEVELOPMENT_PHASES.md) (roadmap F0–F13).

## Future improvements

PDF reports · recurring transactions · app lock with database encryption · reminders and notifications · multiple currencies. (Backup and restore and cloud sync moved into Version 1 with the Phase 8 scope, D-97.)

## Supervisor review guide

1. [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) — summary, constraints, and the **Decision Log** (decisions marked *Recommended* came from the final consistency review).
2. [docs/SCOPE_AND_REQUIREMENTS.md](docs/SCOPE_AND_REQUIREMENTS.md) — what Version 1 must do.
3. [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) and [docs/DEVELOPMENT_PHASES.md](docs/DEVELOPMENT_PHASES.md) — how it will be built.
4. Remaining documents as needed.

Feedback can be left as GitHub Issues on this repository.

## Acknowledgements

Developed by Hadia Hassan (BS Computer Engineering Technology, International Islamic University Islamabad (IIUI)) under the supervision of `[Supervisor Name]`.
