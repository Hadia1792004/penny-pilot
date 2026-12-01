# Penny-Pilot

**Every rupee, accounted for.**

Penny-Pilot is an offline-first personal expense tracker for Android. It helps you record daily income and expenses in Pakistani Rupees, organise them into categories, stay within monthly budgets, and understand your spending through clear charts. Your data is stored on your phone and works without an account; with an optional account it is also synced to your own cloud copy (see [Data and privacy](#data-and-privacy)).

> **Project status (30 November 2026):** Phases 1–7 are complete, merged into `main` and tagged (`phase-1-complete` … `phase-7-complete`). **Phase 8** — accounts, cloud sync, backup and Home improvements — is implemented on the branch `phase-8/supabase-auth-cloud-sync` (pull request #15, ready for review since 30 November 2026, **not merged**) and is **not yet complete**.
>
> - **Branding:** the app is **Penny-Pilot** (D-120); Android package `com.ziaships.pennypilot`; Expo slug `pennypilot` (D-128). Some internal names keep "hisaab" on purpose, for compatibility with existing data — for example the database file `hisaab.db` and the export format `hisaab-export`.
> - **Accounts (optional):** create an account, log in and log out with email and password through **Firebase Authentication**, with email verification and password reset (D-108 … D-111, D-121). **Continue with Google** works in a development or release build, not in Expo Go (D-130); Apple sign-in is deferred (D-131).
> - **Local storage:** every record is stored on the phone in SQLite. The guest and each account have their own database file, so their data is kept apart (D-122).
> - **Cloud sync:** with a verified email, categories, transactions and budgets also sync with **Cloud Firestore** (United States — Central multi-region, `nam5`, D-125), automatically and with **Sync now** (D-113, D-115).
> - **Backup, restore and account deletion:** the cloud copy is the backup — logging in again after a reinstall or on another phone restores the synced records (D-116). Deleting the account deletes its cloud copy and the Firebase account; a deletion that stops part-way can be finished or undone (D-114, D-123).
> - **Export:** CSV (transactions) and JSON (all records) (D-94, D-116).
> - **30 November 2026:** a sync fix (D-134: an upload no longer changes a record's creation time, which the cloud's rules refuse) and a new preview APK (build `6a3df2f7-c5c4-400e-bf58-e654d160891b`, commit `703c933`). On that APK, **restore after a real uninstall and reinstall passed** on exports compared on the PC (14 categories, 7 transactions and 3 budgets returned, nothing duplicated; P8-F7-03); a renamed default category, a deleted transaction and the Home comparison were not part of that check. Supervisor review package: [docs/PHASE_8_SUPERVISOR_REVIEW.md](docs/PHASE_8_SUPERVISOR_REVIEW.md).
> - **Checks:** `npm run check` passes (134 suites, 2,300 tests, 30 November 2026); earlier: 134 suites, 2,294 tests, 27 November 2026; `npx expo-doctor` passes (20/20); the GitHub Actions checks passed on PR #15. **Preview APK (29 November 2026, reported by the student):** the stand-alone `preview` build opens without a development server and Google sign-in passed on it (P8-D130-02 … 06); the supervisor has not tested it yet (D-132). Device results are in the [Phase 8 test report](docs/test-reports/phase-8.md). On 26 November 2026, on an Expo load verified on the PC, P8-D128-01 (a new, empty data area), P8-D127-01 (Diagnostics, 32/32) and P8-D127-03 (navigation, including Home, Transactions and Settings) passed, as did the JSON part of P8-D127-02. **Reported by the student from separate phone testing on 26 November 2026** (not matched to an Expo run in the PC's logs; recorded as such in the test report): P8-D127-02 (CSV export), P8-D127-04 (sync with Firebase) and P8-D128-02 (restore from the cloud copy) passed, with no errors or crashes. On 27 November 2026 the student confirmed that all required mobile tests were completed and passed (student-reported). **Still open:** the cloud restore on the current code (P8-F7-03, **not verified** — until 30 November 2026, see above), the two-phone tests (P8-F7-04, P8-D123-06), the build checks (P8-D120-05, P8-D126-01 … 05; not run) and the Firestore emulator tests. Phase 8 is **not complete**: it also needs the supervisor's approval of the requirements not implemented (Apple sign-in; FR-UIX-01 in part) and the supervisor's testing of the APK (D-132).
> - **1 December 2026:** the Reports trend chart error (`isActiveClone`, development builds only) is fixed ([Phase 9 test report](docs/test-reports/phase-9.md)). The supervisor approved publishing Penny-Pilot on **Google Play** (D-135, reported by the student); publication is in progress and **nothing is published yet** — the remaining steps are in [docs/PLAY_STORE_RELEASE.md](docs/PLAY_STORE_RELEASE.md). D-135 does not approve merging PR #15 or accepting Phase 8; the supervisor's testing of the APK is not recorded.
> - **Pending decisions:** the supervisor's answers to Q-P8-02, Q-P8-04 – Q-P8-06 and Q-P8-08 – Q-P8-11, and confirmation of Q-P8-01, Q-P8-03 and Q-P8-07. D-112 … D-134 are the student's decisions and are **not supervisor-approved**.
>
> **Phases 1–7 (history):** [Phase 1](docs/test-reports/phase-1.md), [Phase 2](docs/test-reports/phase-2.md), [Phase 3](docs/test-reports/phase-3.md), [Phase 4](docs/test-reports/phase-4.md) and [Phase 5](docs/test-reports/phase-5.md) test reports; two Phase 2 acceptance criteria accepted with documented gaps, D-51; Phase 3 device cases that need later features deferred, D-52. Phase 6: automated checks, all TC-REP device tests, the theme and font-size checks and the on-phone Diagnostics (28/28) pass ([Phase 6 test report](docs/test-reports/phase-6.md); the optional trend line is not done in Phase 6 and the narrow bar tap targets are an accepted gap, D-90). Phase 7 adds theme selection, Reset all data, CSV export and the six-month spending trend line ([Phase 7 test report](docs/test-reports/phase-7.md); automated checks, all device tests and the on-phone Diagnostics (29/29) pass).

---

## Main features (Version 1)

- **Dashboard** — available balance, the selected month's income and expenses (with month navigation), budget snapshot, recent transactions.
- **Income and expense tracking** — add, edit, and delete transactions with amount, category, date, and note.
- **Categories** — 13 default categories plus custom categories (create, edit, archive).
- **Transaction history** — search, filter by type, category, and date range, and sort.
- **Monthly budgets** — overall and per-category budgets that repeat every month, with progress bars and warnings at 80 % and 100 %. Changing a budget never alters past months.
- **Reports** — income vs. expenses, category breakdown, weekly and monthly summaries.
- **Themes** — Light, Dark, and System.
- **Works offline, account optional** — no account and no internet needed for normal use; without an account no data leaves the device (see [Data and privacy](#data-and-privacy)).
- **Accounts (optional, Phase 8)** — create an account, log in and log out with email and password (Firebase Authentication), with email verification and password reset; Continue with Google in a development or release build (not in Expo Go). Apple sign-in is deferred.
- **Cloud sync and backup (Phase 8)** — with a verified email, records sync with your own Cloud Firestore copy, automatically and with Sync now; logging in after a reinstall or on another phone restores them. Deleting the account deletes its cloud copy.
- **Export** — CSV (transactions) and JSON (all records).

The Phase 8 features are on the Phase 8 branch and not yet merged into `main`. See [docs/FEATURES.md](docs/FEATURES.md) for the full feature list and what is planned for later versions.

## Technology stack

Installed:

| Area | Technology |
|---|---|
| Framework | React Native 0.88 with Expo SDK 58 |
| Language | TypeScript (strict) |
| Navigation | Expo Router |
| Icons | Ionicons (`@expo/vector-icons`) |
| Fonts | Inter (`@expo-google-fonts/inter`) |
| Database | Expo SQLite (local; one file per profile since D-122) |
| Forms and validation | React Hook Form + Zod |
| Charts | react-native-gifted-charts (with react-native-svg and expo-linear-gradient) |
| Export and sharing | expo-file-system, expo-sharing |
| Accounts and cloud sync (Phase 8 branch) | Firebase JS SDK (Authentication, Cloud Firestore); `expo-secure-store` for the sign-in session |
| Testing | Jest (jest-expo), React Native Testing Library; real-SQLite tests (`node:sqlite`); on-device Diagnostics self-tests |
| Code quality | ESLint (Expo config), Prettier, GitHub Actions checks on pull requests |
| Device testing | Physical Android phone with Expo Go |

Planned (installed in the phase that needs them):

| Area | Technology | Phase |
|---|---|---|
| Firestore rules tests | Firebase emulator with `@firebase/rules-unit-testing` (prepared, not set up) | 9 |
| Release build | EAS Build (APK) | 10 |

`date-fns`, planned for Phase 3, was not needed and is not installed (D-59, D-85).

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

### Android development build and Google sign-in (D-130)

Google sign-in needs a native module, so it works only in a **development or release build**, not in Expo Go. Everything else still runs in Expo Go. One-time set-up (your own accounts and credentials; nothing here is in the repository):

1. Firebase console → Authentication → Sign-in method → **Google** → enable. Copy the **Web client ID** (Web SDK configuration) into `.env` as `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.
2. Install the EAS CLI and sign in with a free Expo account: `npm install -g eas-cli`, then `eas login`.
3. Link the project: `eas init` (adds `owner` and `extra.eas.projectId` to `app.json` — review and commit that change).
4. Give EAS the public `EXPO_PUBLIC_*` values, because `.env` is not uploaded: `eas env:create` for each of the five variables (environments `development` and `preview`).
5. Build: `eas build -p android --profile development`. EAS creates the signing key; `eas credentials -p android` shows its **SHA-1**.
6. Firebase console → Project settings → Add app → **Android**, package `com.ziaships.pennypilot`, with that SHA-1 (no `google-services.json` is needed).
7. Install the APK from the EAS link on the phone, run `npx expo start --dev-client` and open the project in the installed app.

For the supervisor's testing before publication (D-132): `eas build -p android --profile preview` gives a stand-alone APK. Google Play publication was approved by the supervisor on 1 December 2026 (D-135, reported by the student); it uses the `production` profile (an Android App Bundle) and the steps in [docs/PLAY_STORE_RELEASE.md](docs/PLAY_STORE_RELEASE.md). Nothing is published yet. The supervisor's test notes: [docs/SUPERVISOR_TEST_SHEET.md](docs/SUPERVISOR_TEST_SHEET.md).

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
| 8 | Accounts, cloud sync, backup and Home improvements | 🟡 Not complete — blocked (close-out review of 27 Nov 2026) — on branch `phase-8/supabase-auth-cloud-sync` (PR #15, ready for review since 30 Nov 2026, **not merged** — merging waits for the supervisor, D-132; no `phase-8-complete` tag); scope approved by the supervisor (D-97). Implemented: Home month navigation (D-100), sync groundwork (D-101), loading-performance targets (D-102, D-103), email accounts on Firebase with verification and password reset (D-108 … D-111; the earlier Supabase accounts, D-104 and D-105, are superseded), Firestore rules and sync, logout and Reset rules, account deletion and its recovery, Export JSON (D-112 … D-116, D-123), the Penny-Pilot rebrand, Welcome and guest mode, profile isolation (D-120 … D-122), post-testing fixes and updates (D-124 … D-127), the `pennypilot` slug (D-128), the SDK 58 updates to `expo` 58.1 (D-129) and the UI/UX consistency fixes from a code-level audit — "Log in" wording everywhere, pressed date fields, 48 dp budget rows (D-133), and the sync fix for the creation-time refusal (D-134). `npm run check` passes (134 suites, 2,300 tests, 30 Nov 2026) and CI on PR #15 passes. Device tests: confirmed complete by the student on 27 Nov 2026 (student-reported); the cloud restore on the current code (P8-F7-03) **passed on 30 Nov 2026** as a real reinstall of the preview APK `6a3df2f7-…` (exports compared on the PC; the renamed-default, deleted-record and Home checks not established); P8-F7-04 and P8-D123-06 need a second phone; P8-D120-05 and P8-D126-01 – 05 need a development or release build (not run). **Blocked on the supervisor:** Google sign-in implemented (D-130) and checked on the stand-alone preview APK on 29 Nov 2026 (student-reported); the supervisor's testing of that APK (D-132) is pending; Apple sign-in deferred (D-131) and FR-UIX-01 in part (D-119) — exclusions not approved (Q-P8-09, Q-P8-10); also pending: Q-P8-02, Q-P8-04 – Q-P8-06, Q-P8-08, Q-P8-11; confirmation of Q-P8-01, Q-P8-03 and Q-P8-07; D-112 … D-134. Details: [test report](docs/test-reports/phase-8.md); supervisor review: [package](docs/PHASE_8_SUPERVISOR_REVIEW.md) |
| 9 | Testing and fixes | ⚪ Not started (was Phase 8, D-98) |
| 10 | Release and delivery | ⚪ Not started (was Phase 9, D-98) |

Plan: [docs/DEVELOPMENT_PHASES.md](docs/DEVELOPMENT_PHASES.md) · Testing: [docs/TESTING_STRATEGY.md](docs/TESTING_STRATEGY.md)

## Data and privacy

**Current implementation (26 November 2026; Phase 8 is on its branch, not yet merged):**

- **Stored locally:** every record is stored on the phone in local SQLite databases — one file for the guest and one for each account (D-122) — and every screen reads it from there. Without an account nothing is sent anywhere.
- **Optional account (Firebase):** email and Google accounts use Firebase Authentication (email: D-108 … D-111, device-tested on 20 November 2026; Google: D-130, checked on the preview APK on 29 November 2026). Your email and password go to Firebase (Google); the sign-in session is kept only in Android's encrypted storage. With **Continue with Google** (development and release builds only, D-130), you choose an account in Google's own account picker on the phone, and Google gives the app a one-time sign-in token that is passed straight to Firebase; the app never sees or stores your Google password, and the token is not saved or logged. Firebase then keeps your Google account's email address and basic profile (name and profile picture) with your account. Logging out or deleting the account also makes the app forget the Google account you chose. (Until 19 November 2026 the accounts used Supabase, D-104, D-105.)
- **Cloud copy when signed in (D-112, D-113):** with a verified email, your categories, transactions and budgets are also kept in your own Cloud Firestore documents, in the **United States — Central multi-region** (`nam5`, D-125) — outside Pakistan, as Firestore has no location there. Only you can read or change them (security rules, `firestore.rules`). Deleting your account deletes the cloud copy too; the data on the phone is kept (D-114).
- **Not encrypted:** the SQLite database is **not encrypted**. It sits in the app's private storage, but anyone with low-level access to the device (for example a rooted phone) could read it. The app stores no passwords or bank details.
- **Backup and restore:** with an account, signing in again after a reinstall or on another phone brings the synced data back (FR-BAK-01, D-116). **Without an account, uninstalling the app deletes all data.** Changes not yet synced are lost on uninstall. Before a database upgrade the app keeps a copy of the database next to it (also **not encrypted**; Reset all data deletes it); it is in the same private storage, so uninstalling removes it too. Export JSON and Export CSV save a copy you can keep, but the app cannot import them.
- **Internet:** the app does **not** need an internet connection for normal use; signing in, verification, password reset, sync and account deletion do. During development only, running the app through Expo Go requires the phone to connect to the development server on the PC (same Wi-Fi network, a hotspot, or an Expo tunnel).
- **Development in Expo Go:** Expo Go keeps the app's data under its Expo slug. Since D-128 that is `pennypilot`; data saved earlier under `hisaab` stays in a separate area and is not moved. Only an account's synced records come back through Firebase; guest data and unsynced changes do not.

**Phase 8 accounts and sync — implemented on the Phase 8 branch, not yet merged:** on the supervisor's instruction Firebase replaced Supabase (D-108). With a verified email, Cloud Firestore keeps a per-user cloud copy for sync, and for restore on a reinstalled or second phone (D-113, D-116). The account stays optional and the app keeps working offline; the phone's SQLite database stays the main store, with one file per profile (D-122). Google sign-in is implemented for development and release builds (D-130); Apple sign-in is deferred (D-131). Details, and the decisions still pending, are in [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) (D-108 … D-133) and [docs/DEVELOPMENT_PHASES.md](docs/DEVELOPMENT_PHASES.md) (roadmap F0–F13).

## Future improvements

PDF reports · recurring transactions · app lock with database encryption · reminders and notifications · multiple currencies. (Backup and restore and cloud sync moved into Version 1 with the Phase 8 scope, D-97.)

## Supervisor review guide

1. [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) — summary, constraints, and the **Decision Log** (decisions marked *Recommended* came from the final consistency review).
2. [docs/SCOPE_AND_REQUIREMENTS.md](docs/SCOPE_AND_REQUIREMENTS.md) — what Version 1 must do.
3. [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) and [docs/DEVELOPMENT_PHASES.md](docs/DEVELOPMENT_PHASES.md) — how it will be built.
4. Remaining documents as needed.

Feedback can be left as GitHub Issues on this repository.

## Acknowledgements

Developed by Hadia Hassan (BS Computer Engineering Technology, International Islamic University Islamabad (IIUI)) under the supervision of Zia ur Rahman.
