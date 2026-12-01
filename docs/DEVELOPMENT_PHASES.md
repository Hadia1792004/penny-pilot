# Development Phases

> **Project:** Hisaab — *Every rupee, accounted for.*
> **Document status:** Phase 0 — Draft for supervisor review

---

## 1. Rules for every phase

1. A phase starts only when the previous phase's acceptance criteria are met (or the dependency table below allows overlap).
2. Each phase is developed on its own branch (`phase-N/<short-name>`) and merged to `main` when complete (see [GIT_WORKFLOW.md](GIT_WORKFLOW.md)).
3. **Definition of Done** for every phase:
   - All tasks complete; no known *Critical* or *High* defects.
   - `npx tsc --noEmit` reports no errors; `npx expo lint` reports no errors.
   - All automated tests pass (`npm test`).
   - The phase's manual device tests are executed on the phone **and the actual results recorded** in `docs/test-reports/phase-N.md`.
   - Documentation updated (README status, version record in TECH_STACK_AND_LIBRARIES.md §7, decision log if anything changed).
   - The student can explain what was built and why.
4. Nothing is marked complete without verification. Failed or skipped tests are reported as failed or skipped.
5. Exact terminal commands are provided at the start of each phase, not in advance.

## 2. Phase overview and dependencies

| Phase | Name | Depends on | Relative size |
|---|---|---|---|
| 0 | Requirements, planning, documentation | — | M |
| 1 | Project setup, configuration, navigation skeleton | 0 (supervisor approval) | S |
| 2 | Design system, reusable components, static screens | 1 | L |
| 3 | Database and transaction management | 1, 2 | L |
| 4 | Categories and transaction history | 3 | M |
| 5 | Budget management | 3 (4 for category UI) | M |
| 6 | Reports and analytics | 3, 4 | M |
| 7 | Settings, themes, About, stretch features | 2, 3 | S–M |
| 8 | Accounts, cloud sync, backup and Home improvements (D-97, D-98) | 1–7 | L–XL (to be estimated) |
| 9 | Testing, bug fixing, performance | 1–8 | M |
| 10 | Release build, final documentation, delivery | 9 | S |

```mermaid
flowchart LR
    P0[0 Planning] --> P1[1 Setup]
    P1 --> P2[2 Design system]
    P2 --> P3[3 Database and transactions]
    P3 --> P4[4 Categories and history]
    P3 --> P5[5 Budgets]
    P4 --> P5
    P4 --> P6[6 Reports]
    P3 --> P7[7 Settings]
    P5 --> P8[8 Accounts, sync, Home]
    P6 --> P8
    P7 --> P8
    P8 --> P9[9 QA]
    P9 --> P10[10 Delivery]
```

Phases 5, 6 and 7 may proceed in any order after Phase 4, but the recommended order is 5 → 6 → 7.

---

## Phase 0 — Requirements analysis, planning, and documentation

**Objectives:** Agree what will be built, how, and how it will be verified, before writing code.

**Tasks:**
1. Analyse the brief; identify gaps, conflicts, and risks.
2. Evaluate features (MVP / stretch / future).
3. Research and select the technology stack.
4. Design the database; verify the schema against real SQLite.
5. Design the brand, design system, screens, and navigation.
6. Plan phases and the testing strategy.
7. Write the 12 documentation files and `.gitignore`; perform a consistency review.
8. Create the GitHub repository, upload documentation, request supervisor review.

**Outputs:** `README.md`, `docs/*.md` (11 files), `.gitignore`, GitHub repository.

**Testing:** Consistency review (cross-document check of decisions, requirement IDs, field names, links); schema verification script run against SQLite.

**Acceptance criteria:** Supervisor has reviewed and approved the documentation; any requested changes are made and recorded in the Decision Log.

**Git milestone:** `docs: add phase 0 planning documentation` → tag `phase-0-approved` after approval.

---

## Phase 1 — Project setup, Expo configuration, folder structure, navigation

**Objectives:** A clean, correctly configured project that runs on the phone, with tooling and tests working from day one.

**Tasks (in order):**
1. Verify tools: Node 24 LTS, npm, Git, VS Code extensions.
2. **Compatibility gate:** check the SDK supported by the installed Expo Go; re-verify library compatibility ([TECH_STACK_AND_LIBRARIES.md §6](TECH_STACK_AND_LIBRARIES.md#6-expo-go-and-sdk-compatibility-policy)).
3. Create the Expo project (TypeScript template, matching SDK) **in the existing repository folder**, keeping the docs.
4. Remove template example screens; create the folder structure from [APP_ARCHITECTURE.md §2](APP_ARCHITECTURE.md#2-folder-structure-planned).
5. Configure `app.json`: name *Hisaab*, slug, Android package `com.<yourname>.hisaab` (to be chosen), version `0.1.0`, orientation portrait, splash and adaptive icon placeholders, `userInterfaceStyle: automatic`.
6. Enable TypeScript `strict`; configure path alias (e.g. `@/` → `src/`).
7. Set up ESLint (`npx expo lint`) and Prettier; add npm scripts `lint`, `typecheck`, `test`, `format`.
8. Set up Jest with `jest-expo` and React Native Testing Library; add one sample test.
9. Create the root layout, the five bottom tabs with placeholder screens and icons, and placeholder routes for Add/Edit Transaction, Categories, About.
10. Run on the phone via Expo Go; test tab navigation and Android Back behaviour.
11. Run `npx expo-doctor`; record versions.

**Files:** `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `app/(tabs)/*.tsx`, placeholder route files, `app.json`, `tsconfig.json`, ESLint/Prettier/Jest config, `src/` folders.

**Dependencies:** Phase 0 approval.

**Expected output:** App opens on the phone showing five working tabs and placeholder screens.

**Testing:** Sample unit test passes; manual: launch, switch every tab, open and close a placeholder modal, Back button behaviour.

**Acceptance criteria** (met 11 November 2026 — [test report](test-reports/phase-1.md), D-50):
- [x] Project SDK matches Expo Go; app runs on the phone.
- [x] `typecheck`, `lint`, and `test` scripts all pass.
- [x] Five tabs and placeholder routes navigate correctly.
- [x] Versions recorded in TECH_STACK_AND_LIBRARIES.md §7.

**Git milestone:** `chore: initialize expo project and navigation skeleton` → tag `phase-1-complete`.

---

## Phase 2 — Design system, reusable components, main UI screens

**Objectives:** Implement the visual identity and every screen's layout with sample (hard-coded) data, in light and dark themes.

**Tasks** (order 1 → 2 → 5 → 3 → 4 → 6 → 7 → 8, D-45; static category form uses the 13 default-category icons, D-46):
1. Load Inter fonts; hide splash after fonts load.
2. Extend the Phase 1 theme (`tokens.ts`, `colors.ts`, `useTheme()`; D-37): add the category colours, and add `ThemeProvider` (theme follows system for now).
3. Build UI components: Button (all variants/states), Card, TextField, AmountInput, SegmentedControl, Chip, ProgressBar, EmptyState, ErrorBanner, Toast, Sheet, Dialog, FAB.
4. Build common components: CategoryTile, TransactionRow, BudgetRow, SectionHeader, StatCard, BalanceCard.
5. Implement `lib/money.ts` (`parseAmountToMinor`, `formatMinor`) with unit tests — needed to display sample amounts correctly.
6. Build static versions of: Welcome, Home, Add/Edit Transaction, Transactions, Budgets, Reports (chart placeholders), Settings, Manage Categories, Category form, About.
7. Verify icon names, tabular figures, contrast, and large-font behaviour on the phone; verify BigInt support in Hermes with a temporary development-only log, removed after the test (D-39).
8. Verify the app icon and splash assets created in Phase 1 (D-41; no redesign).

**Files:** `src/theme/*`, `src/components/ui/*`, `src/components/common/*`, `src/lib/money.ts`, screen files, `assets/*`.

**Dependencies:** Phase 1.

**Expected output:** A clickable, fully styled prototype with sample data; no database yet.

**Testing:** Unit tests for money parsing/formatting; component tests (Button states, AmountInput behaviour, EmptyState, ProgressBar status colours); manual UI review in both themes against [UI_UX_AND_BRANDING.md](UI_UX_AND_BRANDING.md).

**Acceptance criteria** (met 12 November 2026 — [test report](test-reports/phase-2.md); the second and fourth accepted with documented gaps, D-51):
- [x] All components use tokens only (no raw colours/sizes in screens).
- [x] All listed screens match the specification in light and dark themes on the phone.
- [x] Money unit tests pass, including all examples in DATABASE_DESIGN.md §6.
- [x] Accessibility checklist (UI_UX_AND_BRANDING.md §6) reviewed for every screen.

**Git milestone:** `feat: add design system, components and static screens` → tag `phase-2-complete`.

---

## Phase 3 — Database setup and transaction management

**Objectives:** Persistent storage with migrations, and complete add/edit/delete of transactions with accurate balance and monthly totals.

**Tasks (in order):**
1. Verify `node:sqlite` in the Jest environment and the SQLite version bundled with `expo-sqlite` (STRICT, partial indexes, triggers).
2. Implement `DbClient`, `ExpoDbClient`, and the test `NodeDbClient`.
3. Implement migration runner and migration 1 (schema from DATABASE_DESIGN.md §8) with seed data.
4. Wire `SQLiteProvider` into the root layout with the startup error view. *(Implemented as the app's own `DatabaseProvider` instead of `SQLiteProvider`, D-57.)*
5. Implement settings repository; Welcome screen logic (`onboarding_complete`).
6. Implement category repository (read operations needed by the transaction form).
7. Implement Zod schemas (transaction) and `lib/dates.ts`.
8. Implement transaction repository and service (create, update, delete, get by id, recent, totals, balance).
9. Connect Add/Edit Transaction form (React Hook Form + Zod, date picker with max date = today, discard-changes dialog, delete confirmation).
10. Implement `DataVersionProvider`; connect Home (balance, month totals, recent transactions, empty state).
11. Implement `src/db/errors.ts` mapping.
12. Build the development-only Diagnostics screen with the first set of self-tests.

**Files:** `src/db/*`, `src/validation/transaction.ts`, `src/lib/dates.ts`, `src/features/transactions/*`, `src/providers/DataVersionProvider.tsx`, `src/dev/*`, `app/diagnostics.tsx`, test files.

**Dependencies:** Phases 1–2.

**Expected output:** Transactions can be created, edited and deleted; Home shows real figures; data survives restarts.

**Testing:** Real-SQLite tests for migrations, constraints, triggers, transaction repository; service unit tests; form component tests; Diagnostics self-tests on the phone; manual TC-TXN, TC-VAL, TC-DSH, TC-ONB, TC-PER.

**Acceptance criteria** (met 12 November 2026 — [test report](test-reports/phase-3.md); device cases deferred by D-52):
- [x] Migration 1 passes from an empty database, both in Jest (`node:sqlite`) and on the phone (Diagnostics).
- [x] Type/category mismatch is rejected by validation, service, **and** database (tests for each layer).
- [x] All TC-TXN, TC-VAL, TC-DSH (except budget snapshot), TC-ONB and TC-PER cases pass on the phone, except the cases deferred to later phases by D-52.
- [x] Balance and monthly totals match hand-calculated expected values.

**Status (12 November 2026):** tasks 1–12 implemented on `phase-3/database-transactions`; automated checks pass; all Phase 3 device tests and the on-phone Diagnostics run (28/28) reported Pass by the student ([test report](test-reports/phase-3.md)). **Complete (13 November 2026):** merged into `main` through PR #4 (merge commit `4fb76cb`), post-merge smoke test reported Pass by the student, and tagged `phase-3-complete` on the merge commit.

**Git milestone:** `feat: add sqlite database, migrations and transaction management` → tag `phase-3-complete`.

---

## Phase 4 — Categories and transaction history

**Objectives:** Full category management and a searchable, filterable, sortable history.

**Tasks (in order):**
1. Category Zod schema; category service (create, update, archive/restore, delete-if-unused, usage count).
2. Manage Categories and Category form screens (icon grid, colour swatches, preview, archived toggle).
3. Archive rules (confirmation; budget-ending is connected in Phase 5).
4. Transaction query builder: search, type, categories, date range, sort — all parameterised.
5. Transactions screen: sectioned list, daily totals, summary line, search with debounce, filter/sort sheet, filter chips, empty states.
6. Performance check with 1,000 seeded transactions (development seed script).

**Files:** `src/features/categories/*`, `src/validation/category.ts`, `src/features/transactions/services/query.ts`, `app/(tabs)/transactions.tsx`, `app/categories/*`, tests.

**Dependencies:** Phase 3.

**Expected output:** Users can manage categories and find any transaction.

**Testing:** Real-SQLite tests for category rules (uniqueness, defaults not deletable, used not deletable, type immutable) and for every filter/sort combination; component tests for the filter sheet; manual TC-CAT, TC-HIS.

**Acceptance criteria** (TC-CAT-12 moved to Phase 5 by D-61):
- [x] All TC-CAT and TC-HIS cases pass.
- [x] Combined filters return exactly the expected rows in automated tests.
- [x] History scrolls smoothly with 1,000 transactions on the phone.

**Status (14 November 2026):** tasks 1–6 implemented on `phase-4/categories-history`; automated checks pass; all Phase 4 device tests and the on-phone Diagnostics run (28/28) reported Pass by the student ([test report](test-reports/phase-4.md)). **Complete (14 November 2026):** merged into `main` through PR #6 (merge commit `32b4351`), post-merge smoke test reported Pass by the student, and tagged `phase-4-complete` on the merge commit.

**Git milestone:** `feat: add category management and transaction history filters` → tag `phase-4-complete`.

---

## Phase 5 — Budget management

**Objectives:** Overall and category budgets with preserved history, progress, and warnings.

**Tasks (in order):**
1. Budget Zod schema; budget repository (upsert for current month, removed markers, limit-for-month queries).
2. `lib/budgetStatus.ts` (integer thresholds) with unit tests.
3. Budget service: budgets for a month with spent/remaining/status; over-allocation notice.
4. Budgets screen: month switcher (read-only past months), overall card, category list, Set Budget sheet, remove with confirmation, empty state.
5. Connect archive-with-budget rule from Phase 4 (transaction: archive + removed marker).
6. Home budget snapshot.

**Files:** `src/features/budgets/*`, `src/validation/budget.ts`, `src/lib/budgetStatus.ts`, `app/(tabs)/budgets.tsx`, Home updates, tests.

**Dependencies:** Phases 3–4.

**Expected output:** Working budgets whose past months never change when the budget is edited.

**Testing:** Real-SQLite tests for the effective-month model (the example in DATABASE_DESIGN.md §5.3, month boundaries, removal and re-adding); unit tests for status thresholds at 79 %, 80 %, 99 %, 100 %, 101 %; manual TC-BUD.

**Acceptance criteria:**
- [x] Changing a budget in the current month leaves every earlier month's limit unchanged (automated + manual test).
- [x] Status thresholds are correct at every boundary.
- [x] All TC-BUD cases and the Home budget snapshot cases pass.

**Status (14 November 2026):** tasks 1–6 implemented on `phase-5/budgets`; automated checks pass; all Phase 5 device tests and the on-phone Diagnostics run (28/28) reported Pass by the student ([test report](test-reports/phase-5.md); TC-BUD-06 and TC-BUD-07 automated only). **Complete (14 November 2026):** merged into `main` through PR #9 (merge commit `5eac156`), post-merge smoke test reported Pass by the student, and tagged `phase-5-complete` on the merge commit.

**Git milestone:** `feat: add monthly budgets with history and warnings` → tag `phase-5-complete`.

---

## Phase 6 — Reports and analytics

**Objectives:** Clear weekly and monthly insights with charts whose totals exactly match the data.

**Tasks (in order):**
1. Install and verify the chart library on the phone (Expo Go) with a minimal example.
2. Report service: period ranges (Monday weeks, calendar months), totals, 6-month series, daily series, category breakdown with percentages.
3. Chart components themed with tokens: grouped bar, daily bar, donut; accessible text summaries.
4. Reports screen: Week/Month toggle, period switcher, summary row, charts, ranked list, empty states.
5. Tap category → Transactions tab pre-filtered.
6. (Could) Trend line.

**Files:** `src/features/reports/*`, `app/(tabs)/reports.tsx`, tests.

**Dependencies:** Phases 3–4 (charts are more meaningful after Phase 5 but do not depend on it).

**Expected output:** Reports tab with working charts in both themes.

**Testing:** Real-SQLite tests comparing service outputs to hand-calculated fixtures (including month/week boundaries, empty periods, single category); manual TC-REP; visual check in both themes.

**Acceptance criteria:**
- [x] Every chart value and list total equals the corresponding SQL total in tests.
- [x] Week view uses Monday–Sunday; month view uses calendar months.
- [x] All TC-REP cases pass on the phone.

**Status (15 November 2026):** tasks 1–5 implemented on `phase-6/reports`; task 6 (trend line, *Could*) not done and remains available as Phase 7 task 6 (D-90); automated checks pass; all Phase 6 device tests and the on-phone Diagnostics run (28/28) reported Pass by the student ([test report](test-reports/phase-6.md)). **Complete (15 November 2026):** merged into `main` through PR #11 (merge commit `6f79c5f`), post-merge smoke test reported Pass by the student, and tagged `phase-6-complete` on the merge commit.

**Git milestone:** `feat: add reports and analytics charts` → tag `phase-6-complete`.

---

## Phase 7 — Settings, themes, and optional features

**Objectives:** Complete settings and polish; stretch features if time allows.

**Tasks (in order):**
1. Theme selection (Light/Dark/System) saved in settings; applied immediately, including status bar.
2. Reset all data (two confirmations, single transaction, restore defaults).
3. About screen with data-storage notice and acknowledgements.
4. Hide Diagnostics entry outside development mode.
5. (Could) CSV export with formula-injection protection and share sheet.
6. (Could) Trend line if not done in Phase 6.

**Files:** `src/features/settings/*`, `app/(tabs)/settings.tsx`, `app/about.tsx`, tests.

**Dependencies:** Phases 2–3 (reset also touches data from 4–5).

**Expected output:** Finished Settings and About; optional features only if all Must items are done.

**Testing:** Theme persistence after restart; real-SQLite test for reset (including the renamed-default edge case); manual TC-SET.

**Acceptance criteria:**
- [x] All TC-SET cases pass.
- [x] Theme persists after closing and reopening the app.
- [x] Reset leaves exactly the 13 default categories and keeps the theme.

**Status (17 November 2026):** tasks 1–6 implemented on `phase-7/settings-themes-optional-features` (D-91 … D-96); automated checks pass; all Phase 7 device tests and the on-phone Diagnostics run (29/29) reported Pass by the student; TC-SET-07 deferred to Phase 10, the release phase (D-93, D-98) ([test report](test-reports/phase-7.md)). **Complete (17 November 2026):** merged into `main` through PR #13 (merge commit `f48c681`), smoke test reported Pass by the student, and tagged `phase-7-complete` on the merge commit.

**Git milestone:** `feat: add settings, theme selection, reset and about` → tag `phase-7-complete`.

---

## Phase 8 — Accounts, cloud sync, backup and Home improvements

Scope added by D-97 (approved by the supervisor, 17 November 2026); phase numbering by D-98 (a student decision).

**Objectives:** Deliver the supervisor's Phase 8 requirements — FR-AUTH-01 … 06, FR-SYNC-01 … 04, FR-BAK-01, FR-DSH-08, FR-DSH-09, FR-UIX-01, FR-SET-05 (data export) and NFR-17 ([SCOPE_AND_REQUIREMENTS.md §3.9 – §3.12](SCOPE_AND_REQUIREMENTS.md)).

**Open decisions:** Q-P8-01 … Q-P8-11 ([PROJECT_CONTEXT.md §5.2c](PROJECT_CONTEXT.md#52c-phase-8-scope-17-november-2026)); Q-P8-01 (provider) is answered by D-108 (Firebase) and Q-P8-07 provisionally by D-100, the others are pending. A task that depends on an open decision does not start until the decision is recorded as a new Decision Log row.

**Proposed task order** (from the Phase 8 audit; **not approved by the supervisor**; each stage is presented and confirmed by the student before it starts, CLAUDE.md §11):
1. **Home and local features** (no provider needed): selected-month Home figures (FR-DSH-09, after Q-P8-07); month switcher and swipe (FR-DSH-08); loading performance (NFR-17); backup file and restore if required (FR-BAK-01, after Q-P8-06); UI/UX refresh, specification first in UI_UX_AND_BRANDING.md (FR-UIX-01, after Q-P8-10).
2. **Sync groundwork** (technical prerequisite): migration 2 with global ids and deletion markers; soft deletes in the repositories; sync state (after Q-P8-02 and Q-P8-04).
3. **Accounts** (after Q-P8-01 and Q-P8-09): backend tables and per-user access rules; auth service and secure session storage; sign-in guard; email sign-up, sign-in and verification; password recovery; logout; Google sign-in; Apple sign-in.
4. **Sync and account lifecycle:** push and pull; conflict rule; first sign-in merge, reinstall and second-phone restore (after Q-P8-03); sync status; account deletion (after Q-P8-05); privacy notice, About text and documentation.

**Progress so far:** tasks 1 (Home month navigation, D-100), 2 (sync groundwork, migration 2, D-101) and 3 (NFR-17, D-102, D-103) are complete and device-tested. Tasks 4A and 4B (email accounts and account screens on Supabase, D-104, D-105) are complete and device-tested but use the superseded provider. Task 4C (email confirmation and password reset, D-106, then D-107) was partly implemented, never committed or device-tested, and is replaced by the roadmap below.

#### Firebase migration roadmap (D-108)

The supervisor instructed the use of Firebase instead of Supabase (D-108). The roadmap below comes from the Firebase migration audit and was **approved by the student on 19 November 2026**. Its tasks replace stages 3 and 4 above for the account and sync work. **F0 to F4 are done; F6–F10 are implemented with automated tests and their device tests passed (20 Nov 2026); F5's database is created and its Playground ownership cases passed (location reported as `me-central1` (Doha) — in error, the database is in `nam5`, United States — Central multi-region, D-125; rules published and the test document removed — reported by the student); F11 and F12 are not implemented (D-117, D-118).** Each task is presented in detail and approved before it starts (CLAUDE.md §11). A task that depends on a pending decision does not start until that decision is recorded.

| Task | Objective | Depends on | Expo Go or development build | Status |
|---|---|---|---|---|
| F0 | Record the Firebase decision (D-108) and update the documentation; safety copy of the uncommitted Task 4C work outside the repository | — | Not applicable (documents only) | Done — approved by the student (19 Nov 2026) |
| F1 | Clean up the uncommitted Task 4C work so `npm run check` passes again; keep the reusable parts (`PasswordField`, `useCooldown`, `secureSessionStorage`); may be combined with F2 | F0 | Expo Go | Done (19 Nov 2026) — combined with F2 (Option A, approved by the student 19 Nov 2026); `PasswordField` and `useCooldown` were removed with the rest of the Task 4C work (kept in the safety copy, may return in F4) |
| F2 | Firebase foundation: install `firebase` (with approval), Firebase settings from `.env` that refuse any service-account key, a client created on first use with the session in SecureStore; remove Supabase code and `@supabase/supabase-js` | F0, F1 | Expo Go | Done (20 Nov 2026) — with Option A it also moved the Task 4B email accounts to Firebase (D-109); implemented with automated checks passing (19 Nov 2026); `@supabase/supabase-js` uninstalled; device tests P8-F2-01 … 10 passed (20 Nov 2026, Phase 8 test report) |
| F3 | Email/password sign-up, sign-in and sign-out on Firebase (FR-AUTH-01, FR-AUTH-05); AuthProvider and Account screen on the new service; new privacy line (wording to be approved) | F2 | Expo Go | Done (20 Nov 2026) — sign-up, sign-in, sign-out, the provider and the privacy line were done in F2 (Option A, D-109); F3 reviewed the password limit (Sign in has no upper limit) and mapped the password-policy error (D-110); automated checks pass; device test P8-F3-01 passed |
| F4 | Email verification and password reset through Firebase's own email pages, without deep links (FR-AUTH-04); Firebase Console email settings | F3 | Expo Go | Done (20 Nov 2026) — D-111: verification email after sign-up, Settings rows to resend and check, Forgot password? with the same answer for every address; automated checks pass; device tests P8-F4-01 … 07 passed |
| F5 | Cloud Firestore set-up and security rules (each user can reach only `users/{their uid}`; field checks); how the rules are tested — emulator (new dev dependency) or the console's Rules Playground — is decided then | F2; Firestore region (pending) | Expo Go | Implemented in part (20 Nov 2026) — D-112: location `me-central1` (Doha) decided; `firestore.rules` written; database created and Rules Playground ownership cases P8-F5-01 … 05, 14 passed (reported by the student, 20 Nov 2026); location reported as `me-central1` (Doha) — in error, the database is in `nam5`, United States — Central multi-region, D-125; rules published and the test document removed — reported by the student |
| F6 | Migration 3 (trigger and index changes the cloud download needs; no table rebuild, no data change) and the sync repository | F5; Q-P8-04; approval of migration 3 | Expo Go | Implemented (20 Nov 2026) — D-113: migration 3 and the sync repository; automated checks pass; device test P8-F6-01 passed (20 Nov 2026) |
| F7 | Sync engine: upload, download and the conflict rule; first sign-in with existing data (FR-SYNC-01 … 04, FR-BAK-01) | F6; Q-P8-03, Q-P8-04 | Expo Go | Implemented (20 Nov 2026) — D-113: download/upload with versions, the conflict rule, merge on first sign-in, reinstall and second phone, verified email required; automated checks pass; device tests P8-F7-01 … 06 passed (20 Nov 2026) |
| F8 | Sync lifecycle and status in Settings (sync now, last synced, offline); logout and Reset all data while signed in | F7; Q-P8-05 | Expo Go | Implemented (20 Nov 2026) — D-114, D-115: Sync now with status, automatic syncs, logout and Reset rules; automated checks pass; device tests P8-F8-01 … 03 passed (20 Nov 2026) |
| F9 | Account deletion with the user's cloud data (FR-AUTH-06) | F7; Q-P8-05 | Expo Go (Google re-sign-in needs F11) | Implemented (20 Nov 2026) — D-114: client-side deletion of the cloud copy, then the account; phone data kept; automated checks pass; device tests P8-F9-01 … 03 passed (20 Nov 2026) |
| F10 | JSON export alongside the existing CSV export (FR-SET-05) | F0 | Expo Go | Implemented (20 Nov 2026) — D-116: Export JSON; backup and restore met by the cloud copy; automated checks pass; device tests P8-F10-01 and 02 passed (20 Nov 2026) |
| F11 | Development build (EAS) and Google sign-in (FR-AUTH-02) | F3; Q-P8-09 (development build) | **Development build** | **Implemented** (D-130, 27 Nov 2026; supersedes D-117) — `@react-native-google-signin/google-signin` 17.0.0 and `expo-dev-client`; `eas.json` profiles `development` and `preview`; the console set-up and the builds are the student's (README); checked on the stand-alone `preview` APK on 29 Nov 2026 (P8-D130-02 … 06 passed, student-reported; P8-D130-01 is an Expo Go check, not part of it) |
| F12 | Apple sign-in (FR-AUTH-03) | F11; Q-P8-09 (paid Apple developer account, CON-5) | **Development build** | **Deferred** (D-131, 27 Nov 2026) — D-118: needs the paid Apple Developer Program (CON-5) |
| F13 | Phase 8 account and sync close-out: test report, TESTING_STRATEGY.md test cases, README, pull request description | F1 … F12 as decided | — | In progress — close-out review 26 Nov 2026: **blocked** on the supervisor's approval of the excluded requirements and on open device tests (Phase 8 test report, "Conclusion"); P8-D127-01 … 04 and P8-D128-01, 02 passed on 26 Nov 2026 (a verified Expo load and the student's separate phone testing). F5's console steps are done (the database is in `nam5`, D-125); the device tests are recorded in the Phase 8 test report (20 and 24 Nov 2026) except P8-D120-05 (development build), P8-F7-04 on the D-122 code and P8-D123-06 (second phone; its one-phone variant stopped without a result on 25 Nov 2026; P8-F7-03, P8-D123-07, P8-D122-01 and P8-D122-08 passed as one-phone variants on 25 Nov 2026 — reported by the student; not supported by the PC's Expo logs; rerun pending — note of 26 Nov 2026); close-out checks on the PC done 24 Nov 2026 (test-helper fix, rules consistency and deleted-account tests, `npm run check`, expo-doctor, Android bundle, release configuration review; Phase 8 test report); `npm run check` passes; emulator tests of the rules prepared, not set up; PR #15 stays a draft until the supervisor items are settled. **30 Nov 2026:** D-134 (sync fix) and a new preview APK (`6a3df2f7-…`, commit `703c933`); P8-F7-03 run as a real APK reinstall — restore passed on the exports (two cases not established); supervisor review package `docs/PHASE_8_SUPERVISOR_REVIEW.md`; PR #15 marked ready for review (not merged; merging waits for the supervisor, D-132); still blocked on the supervisor items and the second-phone tests |

FR-UIX-01 (UI/UX refresh) is not part of this roadmap; the new Phase 8 screens follow the design system, and the broader redesign waits for a specification (D-119, Q-P8-10). Pending decisions are listed in [PROJECT_CONTEXT.md §5.2c](PROJECT_CONTEXT.md#52c-phase-8-scope-17-november-2026) and D-108 (5).

**Dependencies:** Phases 1–7 (Phase 7 complete, tag `phase-7-complete`).

**Testing:** Real-SQLite tests for every migration, query and service; tests against a fake backend for auth and sync; on-phone Diagnostics; new manual test cases (added to TESTING_STRATEGY.md §7 in Phase 8) including airplane mode, reinstall and a second phone.

**Acceptance criteria** (detailed per stage when the open decisions are recorded):
- [ ] Every Phase 8 requirement is implemented as decided, or its exclusion is approved by the supervisor.
- [ ] No data loss in migration, sync, restore, logout or account deletion tests.
- [ ] `npm run check` passes; device tests pass and are recorded in `docs/test-reports/phase-8.md`.

**Git milestone:** tag `phase-8-complete`.

---

## Phase 9 — Testing, bug fixing, performance improvements

**Objectives:** Confirm the whole app meets its requirements and is stable.

**Tasks (in order):**
1. Run the complete automated suite; review coverage of `lib/`, services and repositories.
2. Execute the full manual test checklist ([TESTING_STRATEGY.md §7](TESTING_STRATEGY.md#7-test-cases)) on the phone, including airplane mode and largest font size.
3. Log defects in GitHub Issues with severity; fix and re-test; add a regression test for every fixed bug.
4. Performance: 1,000+ transactions; cold start; filter response times.
5. Accessibility review (contrast, labels, touch targets).
6. Code clean-up: remove dead code and stray `console` output; final lint and typecheck.

**Dependencies:** Phases 1–8.

**Expected output:** Test report `docs/test-reports/phase-9-final.md` with actual results; no open Critical/High defects.

**Acceptance criteria:**
- [ ] 100 % of Must test cases executed; all pass (or failures documented and accepted by the supervisor).
- [ ] NFR-01 to NFR-17 verified and results recorded.
- [ ] No open Critical/High issues.

**Git milestone:** `test: complete system testing and fixes` → tag `phase-9-complete`.

---

## Phase 10 — Final build, documentation, project delivery

**Objectives:** Deliver an installable app and complete, honest documentation.

**Tasks (in order):**
1. Create a free Expo account; configure EAS Build with an APK build profile (commands provided at the time).
2. Set final version `1.0.0`; verify app icon, splash, name, package id.
3. Build the APK in the cloud; install it on the phone; run the smoke-test subset and persistence tests on the release build.
4. Take real screenshots; complete the README (setup instructions, screenshots, status, limitations, future work).
5. Update all docs to match what was actually built; final decision log entries.
6. Prepare supervisor deliverables (repository link, APK, test reports, any required report/presentation).
7. Create GitHub release `v1.0.0` with the APK attached (if allowed by the supervisor).
8. **Added by D-135 (1 Dec 2026):** publish on Google Play — a `production` build (Android App Bundle), the privacy policy and account deletion page hosted publicly, the store listing and declarations, any testing track the Play Console requires, then the production release ([PLAY_STORE_RELEASE.md](PLAY_STORE_RELEASE.md)).

**Dependencies:** Phase 9.

**Expected output:** Signed release APK, final documentation, GitHub release; and, by D-135, the app published on Google Play.

**Testing:** Smoke tests and TC-PER on the release APK; NFR-02 cold-start timing on the release build.

**Acceptance criteria:**
- [ ] APK installs and passes the smoke tests on the phone.
- [ ] README and docs match the delivered app; no claims of untested features.
- [ ] Supervisor has received all deliverables.

**Git milestone:** `release: v1.0.0` → tag `v1.0.0`.

---

## 3. Final deliverables

1. Source code in the GitHub repository (`main` branch, tag `v1.0.0`).
2. Release APK for Android.
3. Complete documentation (`README.md`, `docs/`).
4. Test reports for each phase and the final system test report.
5. Screenshots of all main screens (light and dark).
6. Any report or presentation required by the supervisor (format to be confirmed).
