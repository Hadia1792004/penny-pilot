# CLAUDE.md — Hisaab Expense Tracker

Guidance for Claude Code working in this repository. It summarises rules that are defined in
detail in `docs/`. **When this file and `docs/PROJECT_CONTEXT.md` (Decision Log) disagree, the
Decision Log wins** — report the conflict instead of guessing.

## 1. Project overview

Hisaab (_"Every rupee, accounted for."_) is an **offline-first personal expense tracker for
Android**, built as an individual academic project (BS Computer Engineering Technology, IIUI).
Users record income and expenses in **Pakistani Rupees**, organise them into categories, set
monthly budgets, and view reports. All data stays on the phone in SQLite.

Hard constraints (Decision Log D-01 … D-108):

- Android first; iOS is not tested (D-02). English only (D-07). PKR only (D-08).
- No analytics, ads or crash reporting. Accounts, authentication, cloud sync and backup are approved
  for Phase 8 (D-97, superseding D-05 and authentication in D-12). The provider is **Firebase**
  (Firebase Authentication + Cloud Firestore — D-108, the supervisor's instruction as reported by
  the student; it supersedes Supabase, D-104). The free Spark plan and avoiding Cloud Functions are
  proposed technical assumptions, pending confirmation — not supervisor-approved. The account
  stays optional, so the app stays offline-first (D-104 (2), carried into D-108; supervisor
  confirmation pending). Other open decisions (`PROJECT_CONTEXT.md` §5.2c and D-108 (5): Q-P8-02 …
  06, 08 … 11) still apply: write no code that depends on one until it is recorded. App lock stays
  out of scope.
- Five bottom tabs — Home · Transactions · Budgets · Reports · Settings — plus a floating Add
  button that opens Add Transaction as a **modal** (D-04, D-35). Do not add an "Add" tab.
- Version 1 scope is fixed in `docs/FEATURES.md` and `docs/SCOPE_AND_REQUIREMENTS.md`. Never add
  features that are not listed there; out-of-scope ideas go to "Future improvements".

Key documents: `docs/PROJECT_CONTEXT.md` (start here), `SCOPE_AND_REQUIREMENTS.md` (FR/NFR IDs),
`UI_UX_AND_BRANDING.md`, `APP_ARCHITECTURE.md`, `DATABASE_DESIGN.md`, `DEVELOPMENT_PHASES.md`,
`TESTING_STRATEGY.md`, `GIT_WORKFLOW.md`, `TECH_STACK_AND_LIBRARIES.md`.

## 2. Current status

- **Phase 1** (setup and navigation) is complete and merged into `main` (PR #1); all acceptance
  criteria are met (P1-01 accepted, D-50). Tagged `phase-1-complete` on merge commit `30b1dc8`
  (11 November 2026).
- **Phase 2** (design system and static screens) is complete and merged into `main` (PR #2);
  device tests P2-01 to P2-13 passed and acceptance criteria are met, two with documented gaps
  (D-51). Tagged `phase-2-complete` on merge commit `60f6183` (12 November 2026). Screens still
  show hard-coded **sample data** (`src/constants/sampleData.ts`, D-40/D-49) — nothing is saved.
- **Phase 3** (database and transactions) is complete and merged into `main` (PR #4); all device
  tests and the on-phone Diagnostics run (28/28) passed and acceptance criteria are met, with
  device cases for later features deferred (D-52). Tagged `phase-3-complete` on merge commit
  `4fb76cb` (13 November 2026). Decisions D-52 … D-59.
- **Phase 4** (categories and transaction history) is complete and merged into `main` (PR #6);
  all device tests and the on-phone Diagnostics run (28/28) passed and acceptance criteria are
  met, with TC-CAT-12 moved to Phase 5 (D-61). Tagged `phase-4-complete` on merge commit
  `32b4351` (14 November 2026). Decisions D-60 … D-67.
- **Phase 5** (budgets) is complete and merged into `main` (PR #9); all device tests and the
  on-phone Diagnostics run (28/28) passed and acceptance criteria are met, with TC-BUD-06 and
  TC-BUD-07 automated only. Tagged `phase-5-complete` on merge commit `5eac156` (14 November
  2026). Decisions D-79 … D-84 (D-68 … D-78 are reserved for CHANGE_REQUEST_CR-01.md, still
  under review).
- **Phase 6** (reports) is complete and merged into `main` (PR #11); all device tests
  (TC-REP-01 … 09, themes, largest font) and the on-phone Diagnostics run (28/28) passed and
  acceptance criteria are met. Task 6 (trend line) was not done and the narrow bar tap targets
  are an accepted gap (D-90). Tagged `phase-6-complete` on merge commit `6f79c5f` (15 November
  2026). Decisions D-85 … D-90. Every screen uses the real database; the Phase 2 sample data is
  removed (D-88).
- **Phase 7** (settings, themes and optional features) is complete and merged into `main`
  (PR #13); tasks 1–6 (theme selection, Reset all data, About, Diagnostics hiding, CSV export,
  trend line) are done, `npm run check` passes (88 suites, 1,522 tests) and all device tests and
  the on-phone Diagnostics run (29/29) passed on 16 November 2026, with TC-SET-07 deferred to
  Phase 10, the release phase (D-93, D-98). Tagged `phase-7-complete` on merge commit `f48c681` (17 November 2026).
  Decisions D-91 … D-96; D-94 point 6 (NFR-08 wording) and D-96 (About credits) are flagged
  for supervisor review.
- **Phase 8** (accounts, cloud sync, backup and Home improvements) scope was approved by the
  supervisor in a meeting on 17 November 2026 (D-97). Student decisions, not supervisor-approved:
  phases renumbered so QA is Phase 9 and release Phase 10 (D-98); CR-01 superseded (D-99). Open decisions
  Q-P8-02 … Q-P8-11 are pending (Q-P8-07 provisionally answered by D-100; Q-P8-02 in part by
  D-104; Q-P8-01 answered by D-108 — Firebase). Task 1 (Home month
  navigation and selected-month figures, D-100) is complete: `npm run check` passes and device
  tests P8-01 … P8-07 passed on 17 November 2026 (commit `f0ebeb3`, `docs/test-reports/phase-8.md`).
  Task 2 (sync groundwork: migration 2 — global ids, deletion markers, change counters, pre-migration
  copy, D-101) is complete: `npm run check` passes and device tests P8-08 … P8-11 passed on 18 November
  2026 (commit `95898ed`, `docs/test-reports/phase-8.md`).
  Task 3 (NFR-17 performance targets D-102 and their measurement D-103) is complete: `npm run check`
  passes and device tests P8-12 … P8-16 passed on 18 November 2026 (commit `f368588`).
  Task 4A (Supabase authentication foundation, D-104: client, secure session storage, email
  sign-up/sign-in/sign-out service — no sync, no OAuth; commit `7622cae`) and Task 4B (account
  screens, D-105: Settings → Account, the Account screen, AuthProvider; commit `7bfbb96`) are
  complete: `npm run check` passes and device tests TC-AUTH-01 … 09 passed on 18 November 2026.
  Tasks 4A and 4B were built on the superseded provider (Supabase); F2 moved them to Firebase.
  Task 4C (email confirmation and password reset: 6-digit codes, D-106, then PKCE links, D-107)
  was partly implemented in the working tree, never committed or device-tested, and did not pass
  `npm run check`; it is superseded by D-108 and was removed in roadmap F1 (safety copy outside
  the repository, `hisaab-safety-copies/2026-11-19-task4c-before-F0`, next to the project folder).
  **Firebase migration roadmap F0–F13** (`DEVELOPMENT_PHASES.md`, approved by the student 19 November
  2026): F0 (decision and documents) approved by the student and committed on 19 November 2026;
  F1 (clean-up of the Task 4C work) done 19 November 2026 — `npm run check` passes. **F2
  complete** (D-109; Option A — it also moved the Task 4B email accounts to Firebase): implemented
  with automated checks passing (commits `2dc7473` … `48a760d`), `@supabase/supabase-js`
  uninstalled; device tests P8-F2-01 … 10 passed on 20 November 2026 (`docs/test-reports/phase-8.md`;
  P8-F2-10 with a documented limitation). **F3 complete** (D-110: Sign in has no password upper limit,
  Create account keeps 72 bytes; the password-policy error maps to "Choose a stronger password."):
  `npm run check` passes and device test P8-F3-01 passed on 20 November 2026. **F4 complete** (D-111:
  verification email after sign-up, Settings rows to resend and check, Forgot password? with the
  same answer for every address; supervisor confirmation of Q-P8-09 pending): `npm run check`
  passes and device tests P8-F4-01 … 07 passed on 20 November 2026. **F5–F13 (20 Nov 2026, the
  student's instruction to finish Phase 8; commits `ed2c29f` … `283054f`):** F5 — Firestore location `me-central1`
  (Doha) decided, `firestore.rules` written; the database **created** and the Rules Playground
  ownership cases passed (20 Nov 2026; location reported as `me-central1` (Doha) — in error, the database is in `nam5`, D-125; rules published and the test document removed — reported by the student). F6–F10 implemented with automated tests — migration 3, the sync
  engine, Sync now, logout/Reset rules, account deletion, Export JSON (D-113 … D-116); their device
  tests passed on 20 November 2026 (reported by the student). F11 Google and F12 Apple sign-in **not implemented** (D-117, D-118);
  FR-UIX-01 in part (D-119). `npm run check` passes (117 suites, 1,984 tests).
  **D-123 (22 Nov 2026):** account deletion recovery — sync gate, deletion order, persistent
  deletion stages, Settings notice (Try again / Keep my account), metadata-preserving cloud
  restore, recreated-document conflict rule; `forgetCloudCopy` removed. **D-123 amendment
  (23 Nov 2026):** deletion and restore never run at the same time (`SyncGate.tryExclusive()`;
  a second one is refused with a busy message). `npm run check` passes (127 suites, 2,202 tests).
  Device tests P8-D123-01 … 05, 08 and 09 passed on 24 November 2026 (reported by the student);
  **06 not run** (needs a second phone; its one-phone variant was stopped without a result on
  25 Nov 2026); 07 passed on 25 Nov 2026 as the one-phone variant
  (Firebase console, test account; `TESTING_STRATEGY.md` §7.15) — reported by the student; not
  supported by the PC's Expo logs; rerun pending (note of 26 Nov 2026).
  **D-124 (23 Nov 2026):** post-device-testing fixes — `penny-pilot-…` export names, largest-font
  layout (tab bar, category grid, list rows), one account-data text, separate Log in and Create
  account screens, Resend toast, account card. `npm run check` passes (129 suites, 2,229 tests);
  device tests P8-D124-01 … 10 passed on 24 November 2026 (reported by the student).
  **D-125 (24 Nov 2026):** Firestore location corrected — the `(default)` database is in `nam5`
  (United States — Central multi-region), not `me-central1` (Doha); the account-data text and the
  current-state documents updated, earlier records marked. `npm run check` passes (130 suites,
  2,233 tests); device tests P8-D125-01 and P8-D124-05 and console check P8-D124-10 (`nam5`) passed on
  24 November 2026 (reported by the student).
  **Close-out checks (24 Nov 2026, PC only):** the expo-sqlite test stand-in recreates and cleans
  its temporary folder; rules consistency tests (`firestoreRulesConsistency.test.ts`, text-based,
  not enforcement) and deleted-elsewhere session tests (D-123 (8)) added; emulator tests prepared,
  not set up (`TESTING_STRATEGY.md` §7.13). `npm run check` passes (132 suites, 2,242 tests).
  **D-126 (25 Nov 2026):** `app.json` → `android.allowBackup: false` and four unused default
  permissions blocked; the `expo-secure-store` plugin stays for its device-transfer rules
  (`__tests__/appConfig.test.ts`). `npm run check` passes (133 suites, 2,247 tests); device tests
  P8-D126-01 … 05 need a development or release build (Phase 10).
  **D-127 (25 Nov 2026):** SDK 58 patch updates with `npx expo install --fix` — `expo` 58.0.26,
  `expo-file-system` 58.0.14, `expo-router` 58.0.32, `expo-sqlite` 58.0.18, `jest-expo` 58.0.15
  (`TECH_STACK_AND_LIBRARIES.md` §7.8; the added `expo-sqlite` plugin entry not kept).
  `expo-doctor` 20/20; `npm run check` passes (133 suites, 2,247 tests); CI on PR #15 passes;
  device checks P8-D127-01 … 04 passed on 25 November 2026 (reported by the student).
  **P8-F7-03 (reinstall restore) passed on 25 Nov 2026 as the one-phone variant** (temporary
  slug, test account; `TESTING_STRATEGY.md` §7.14; counts not noted; Home figures reported by the
  student on 27 Nov 2026, not verified); P8-F7-04 still needs a second phone. Six rerun
  attempts on 27 Nov 2026 stopped without a result (step 3, then five times step 1b with no phone
  load in the Expo log, once over a tunnel).
  **P8-D122-01 (Welcome note) passed on 25 Nov 2026 as a one-phone variant** (old build `22ec447`
  in a temporary worktree, temporary slug, new test account; migration 4 ran on a device;
  P8-D122-08 then passed with a second variant, slug `hisaab-d122-08`); `TESTING_STRATEGY.md` §7.18.
  **Note (26 Nov 2026):** these 25 Nov results (P8-D127-01 … 04, P8-F7-03, P8-D123-07,
  P8-D122-01, P8-D122-08), reported by the student, are not supported by the PC's Expo logs —
  no `expo start` that day before 15:09:42 (`docs/test-reports/phase-8.md`, "25 November 2026
  results and the Expo logs"). P8-D127-01 … 04 were rerun on 26 Nov 2026 (below); the reruns of
  P8-F7-03, P8-D123-07, P8-D122-01 and P8-D122-08 were pending; on 27 Nov 2026 the student confirmed that all
  required mobile tests were completed and passed (student-reported, no step results; P8-F7-03's
  restore steps not verified; second-phone and Phase 10 build tests not covered).
  **D-128 (26 Nov 2026):** Expo slug `hisaab` → `pennypilot` (supersedes D-120 (5) for the slug
  only; every other legacy identifier kept). The old `hisaab` Expo Go data area stays separate;
  only synced account records return through Firebase (commits `cd513b4`, `48e6a4b`).
  **Rerun on a verified Expo load (26 Nov 2026, reported by the student):** P8-D128-01,
  P8-D127-01 (32/32), P8-D127-03 and P8-D127-02's JSON part passed. **Reported by the student
  from separate phone testing (26 Nov 2026; not matched to an Expo run in the PC's logs):**
  P8-D127-02's CSV part, P8-D127-04 and P8-D128-02 passed
  (`docs/test-reports/phase-8.md`, "D-127 — device checks rerun"; `TESTING_STRATEGY.md` §7.23).
  **Close-out review (26 Nov 2026): Phase 8 not complete — blocked** on the supervisor's approval
  of the excluded requirements (Google and Apple sign-in, FR-UIX-01 in part) and on the open
  device tests (`docs/test-reports/phase-8.md`, "Conclusion"). PR #15 stays a draft; no
  `phase-8-complete` tag.
  **D-129 (27 Nov 2026, commit `3db7fc9`):** SDK 58 updates with `npx expo install --fix` — `expo`
  58.1.0, `expo-file-system` 58.0.15, `expo-router` 58.0.33, `expo-sharing` 58.0.24,
  `expo-splash-screen` 58.0.15, `jest-expo` 58.0.16 (`TECH_STACK_AND_LIBRARIES.md` §7.9; the added
  `expo-sharing` plugin entry not kept). `expo-doctor` 20/20; `npm run check` passes (133 suites,
  2,247 tests); CI on PR #15 passes (run `45959716795` on `ce03bfb`). Device checks (reported by the student): P8-D129-01 (32/32), 02, 03 and 05 passed;
  **04 completed with an issue** (Welcome once stuck showing only "Penny-Pilot"; not reproduced in
  3 recorded attempts on a verified load or in Jest, `a4ef28b`); **open defect:**
  the Reports trend chart error `Cannot add new property 'isActiveClone'` (not reproduced in a
  later device check; cause not established;
  `docs/test-reports/phase-8.md`, "D-129").
  **D-130 … D-132 (27 Nov 2026, commits `e0fcfe1`, `50b9eb5`):** Google sign-in implemented (D-130, supersedes
  D-117) — `@react-native-google-signin/google-signin` 17.0.0 and `expo-dev-client` ~58.0.22
  (`TECH_STACK_AND_LIBRARIES.md` §7.10), loaded only in a build with the native module and
  `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (never in Expo Go); a Google-only account confirms deletion
  with Google; `eas.json` profiles `development` and `preview`. `npm run check` passes (134
  suites, 2,291 tests). EAS project linked (`70e9707`). Checked on the stand-alone `preview`
  APK on 29 Nov 2026 (not the development build of `TESTING_STRATEGY.md` §7.25; student-reported):
  the APK opens without a development server, P8-D130-02 … 06 passed (03 … 06 with no step
  results); P8-D130-01 (Expo Go) not part of it. Apple sign-in deferred (D-131). Supervisor
  testing of a stand-alone build is a gate before publication (D-132, the supervisor's
  instruction as reported) — **not started**.
  **D-133 (27 Nov 2026, commit `49ccd5c`):** UI/UX consistency fixes — "Log in" wording, pressed
  date fields, 48 dp budget rows, toast full stops. `npm run check` passes (134 suites, 2,294 tests).
  **D-134 (30 Nov 2026):** sync keeps the cloud's `createdAt` — a kept local copy
  takes it, and the Firestore adapter keeps it on an update and reports it, repairing stuck rows
  (cause of the budget `permission-denied` in P8-F7-03 on the preview APK). `npm run check` passes
  (134 suites, 2,300 tests); CI on PR #15 passes. New preview APK `6a3df2f7-c5c4-400e-bf58-e654d160891b`
  (commit `703c933`, 30 Nov 2026). On it, **P8-F7-03 run as a real APK reinstall (§7.26): restore
  Pass** on exports compared by Claude (14 categories, 7 transactions, 3 budgets; no duplicates);
  renamed-default, deleted-record and Home checks **not established** (setup not done; the student
  chose not to repeat it). P8-D134-01 passed in part on the same exports (toast and log not
  captured). Supervisor package: `docs/PHASE_8_SUPERVISOR_REVIEW.md`. **PR #15 marked ready for
  review (30 Nov 2026, the student's request);** not merged — merging and `phase-8-complete` wait
  for the supervisor's testing and acceptance (D-132) and the open supervisor items.
  Branch `phase-8/supabase-auth-cloud-sync` (name kept).
  **Phase 9 fix 1 (1 Dec 2026, `f4ff92a`):** the Reports trend chart error `isActiveClone` (a
  development-only freeze) is fixed; automated checks and CI pass; P9-F1-5 and P9-F1-6 passed,
  student-reported (`docs/test-reports/phase-9.md`).
  **D-135 (1 Dec 2026):** the supervisor approved publishing on **Google Play** (reported by the
  student); Play Store publication moves into scope and supersedes D-132's publication restriction.
  It does **not** approve merging PR #15 or Phase 8 acceptance; supervisor testing of the APK is
  **not recorded**. Release steps: `docs/PLAY_STORE_RELEASE.md`; nothing is published yet.
- Phase 0 documentation is still marked _Draft for supervisor review_; the `phase-0-approved`
  tag does not exist yet. Do not describe Phase 0 as approved without documented confirmation.
- Check `README.md` → "Development status" and `docs/test-reports/` before assuming anything
  is complete.

## 3. Technology stack (installed)

| Area          | Package (version)                                                         |
| ------------- | ------------------------------------------------------------------------- |
| Framework     | Expo SDK 58 (`expo` 58.1.x), React Native 0.88.1, React 19.3.0            |
| Language      | TypeScript 6.0 (`strict`, `noUncheckedIndexedAccess`)                     |
| Navigation    | Expo Router 58 (file-based, typed routes, root `app/` folder — D-32)      |
| Icons         | `@expo/vector-icons` (Ionicons only)                                      |
| Fonts         | Inter via `@expo-google-fonts/inter` 0.4.2 (weights 400, 500, 600, 700)   |
| Testing       | Jest 30, `jest-expo` 58, React Native Testing Library 14.1, test-renderer |
| Lint / format | ESLint 9 (`eslint-config-expo`) + Prettier 3 (`eslint-config-prettier`)   |
| Device        | Physical Android phone with Expo Go (no emulator)                         |

**Libraries are installed phase by phase (D-34).** Do not install a package before its phase
(`TECH_STACK_AND_LIBRARIES.md` §7):

| Phase | Planned packages                                                                                                     |
| ----- | -------------------------------------------------------------------------------------------------------------------- |
| 3     | `expo-sqlite`, `zod`, `react-hook-form`, `@hookform/resolvers`, `date-fns`, `@react-native-community/datetimepicker` |
| 6     | `react-native-gifted-charts`, `react-native-svg`, `expo-linear-gradient`                                             |
| 7     | `expo-file-system`, `expo-sharing` (stretch: CSV export only) — installed 16 Nov 2026 (D-94)                         |
| 8     | `@supabase/supabase-js` 2.118.0, `expo-secure-store` — installed 18 Nov 2026 (D-104); file picker: Q-P8-06           |

Phase 8 after D-108: `firebase` 13.1.0 installed 19 Nov 2026 (F2, `TECH_STACK_AND_LIBRARIES.md` §7.7);
it replaces `@supabase/supabase-js`, uninstalled 19 Nov 2026 (F2 step 12). Google sign-in
(D-130, 27 Nov 2026): `@react-native-google-signin/google-signin` 17.0.0 and `expo-dev-client`
~58.0.22; it works only in a development or release build (EAS, `eas.json`). `expo-secure-store` stays.

Rules for dependencies:

- Install Expo-related packages with `npx expo install <pkg>` so the SDK-matched version is used;
  dev-only packages go in `devDependencies`.
- Before adding anything, check maintenance status, Expo SDK 58 / Expo Go compatibility, and
  need. Ask the user first, and record the version in `TECH_STACK_AND_LIBRARIES.md` §7.
- Never add global state libraries, UI kits, or emulator E2E tools (Detox, Maestro) — rejected in
  `TECH_STACK_AND_LIBRARIES.md` §3.4 and `TESTING_STRATEGY.md` §2.
- Do not run `npm audit fix`: its suggested fixes downgrade Expo/Jest (see the Phase 1 test report).

## 4. Architecture and folder structure

Layered design (`APP_ARCHITECTURE.md` §1). Each layer only calls the one below it:

```
Screens (app/) → Components (src/components/) → Feature hooks → Services → Repositories → DbClient
```

| Layer        | Must not                                      |
| ------------ | --------------------------------------------- |
| Screens      | contain SQL or money arithmetic               |
| Components   | access the database                           |
| Hooks        | build SQL strings                             |
| Services     | import React or UI code                       |
| Repositories | contain UI text or business decisions         |
| `src/lib/`   | have side effects (pure functions only)       |
| `src/theme/` | read or write data, or contain business rules |

What exists today:

```
app/                     Expo Router routes — every file here is a screen
  _layout.tsx            Fonts + splash, ThemeProvider, DatabaseProvider, ToastProvider, root Stack;
                         unstable_settings.anchor = '(tabs)'
  (tabs)/                The five tabs and their _layout.tsx
  transaction/           new.tsx (modal), [id].tsx
  categories/            index.tsx, new.tsx, [id].tsx
  welcome.tsx, about.tsx, account.tsx (D-105), account-delete.tsx (D-114), +not-found.tsx
src/components/ui/       Design system: AppText, Button, IconButton, Icon, Card, TextField,
                         AmountInput, SegmentedControl, Chip, StatusChip, ProgressBar,
                         EmptyState, ErrorBanner, Toast, Sheet, Dialog, ListRow, Screen,
                         FloatingAddButton (+ index.ts)
src/components/common/   CategoryIcon, CategoryTile, CategoryRow, TransactionRow, BudgetRow,
                         SectionHeader, StatCard, BalanceCard, DatabaseErrorView, MonthSwitcher
                         (+ index.ts)
src/features/            transactions/components (TransactionForm, FilterSheet),
                         budgets/components (BudgetSnapshotCard, SetBudgetSheet),
                         categories/components (CategoryForm)
src/features/reports/    services/reportService.ts (loadReport — D-86), hooks/useReport.ts,
                         components/ (MonthBarChart, DailyBarChart, CategoryDonut — D-87;
                         TrendLineChart — D-95), chartSummaries.ts (TalkBack summaries,
                         formatShareTenths)
src/db/                  client.ts (DbClient, DbError, createDbClient, openDb — D-55),
                         expoClient.ts (expo-sqlite driver), migrate.ts (runner),
                         migrations/ (001_initial.ts, 002_sync_groundwork.ts — D-101,
                         003_cloud_sync.ts — D-113, 004_local_only.ts — D-122, index.ts),
                         profileDatabase.ts (which file is whose — D-122), trackedClient.ts,
                         migrationBackup.ts + migrationBackupFiles.ts (pre-migration copy — D-101),
                         seed.ts (frozen defaults — D-56),
                         repositories/ (settings, category, transaction, budget, sync — D-113,
                         export — D-116), errors.ts (user messages)
src/dev/                 adapterContract.ts (AC-01 … AC-13), selfTests.ts (DEV-01 … DEV-19, 32 checks
                         with AC since Phase 8), expoSelfTestDatabase.ts, historySeed.ts (1,000 test
                         transactions — D-67), screenTiming.ts (NFR-17 timing — D-103) — Diagnostics,
                         development only
src/providers/           ToastProvider (showToast via useToast()), DatabaseProvider (device database:
                         useDeviceSettings(); useDb() reads the profile's — D-57, D-122),
                         ProfileDatabaseProvider (the guest's or account's file, switching — D-122),
                         ThemeSettingProvider (applies the saved theme — D-91),
                         OnboardingProvider (useOnboarding() — D-58), DataVersionProvider (useDataVersion()),
                         AuthProvider (useAuth(): unavailable / signedOut / signedIn — D-105),
                         SyncProvider (useSync(): status, syncNow, pause — D-115)
src/features/auth/       services/ (Firebase since D-108/D-109: firebaseConfig: `.env` Web app
                         settings, refuses service-account keys; firebaseClient: getFirebaseAuth,
                         created once on first use, removes the old Supabase session;
                         firebaseSessionStorage: SecureStore-safe keys over secureSessionStorage, the
                         chunked SecureStore adapter; firebaseReactNative.d.ts: type of
                         getReactNativePersistence; authService: email sign-up/in/out, getAccount,
                         onAccountChange, verification email, reload, password reset on
                         firebaseAuthApi — D-104, D-105, D-109, D-111), hooks/useCooldown (60 s
                         resend wait), components/AccountForm (Forgot password?),
                         DeleteAccountForm (D-114), AccountDeletionNotice (D-123)
src/features/sync/       services/ (syncService: download/upload, conflict rule — D-113;
                         firestoreClient, firestoreCloudStore (Firestore adapter), syncErrors,
                         accountDeletion — D-114, D-123: finishAccountDeletion, keepAccount;
                         syncGate — D-123), hooks/useAccountDeletionStage, syncStatusText (D-115)
src/features/settings/   services/ (settingsService: onboarding flag and theme; resetService — D-92;
                         exportService, shareFile — D-94; jsonExportService — D-116), hooks/
                         (useThemeSetting, useResetAllData, useExportCsv, useExportJson),
                         components/ThemeSheet
src/features/transactions/ services/transactionService.ts, hooks/ (useTransactionData — useAsyncData,
                         useDashboard), components/TransactionForm.tsx (React Hook Form + Zod)
src/features/categories/ categoryVisual.ts (stored icon/colour → typed UI values)
src/validation/          settings.ts, transaction.ts (form and service schemas)
src/constants/           app.ts, limits.ts (shared limits), categories.ts (13 defaults, D-46);
                         the Phase 2 sample data was removed in Phase 6 (D-88)
src/lib/                 dates.ts, money.ts (parse, format, signed, spoken, input text, plain),
                         csv.ts (RFC 4180 + formula-injection guard — D-94), swipe.ts (Home month
                         swipe rules — D-100)
src/theme/               colors.ts (semantic + category), tokens.ts (spacing, radius, size,
                         elevation, opacity, duration, typography), fonts.ts, useTheme.ts,
                         ThemeProvider.tsx, navigationTheme.ts (+ index.ts)
src/test/                Test helpers: AppProviders (root providers), touchEvent (pressed state)
__tests__/               Route-level tests (navigation, screens, fonts, dark theme, icons)
__tests__/db/            Real-SQLite tests (Jest project `db`, D-54); nodeClient.ts is the only
                         user of node:sqlite
assets/images/           Icon, adaptive icon, splash, favicon
firestore.rules          Cloud Firestore security rules (D-112; pasted into the console)
docs/                    Planning documents and test-reports/phase-N.md
```

Planned folders (`src/validation/`, `src/types/`) are created **only in the phase that first needs
them** — never as empty scaffolding.

Import rules:

- Use the `@/` alias for `src/` (`@/theme`, `@/components/ui`) and `@/assets/...` for assets.
  Relative imports only within the same folder (e.g. `./AppText`).
- Import from a folder's `index.ts` barrel when one exists; add new exports to it.
- Import order: external packages, blank line, `@/` imports, blank line, relative imports.

## 5. Coding standards

- **TypeScript strict.** No `any`, no `@ts-ignore`, no non-null `!` to silence errors. With
  `noUncheckedIndexedAccess`, handle `undefined` from index access explicitly.
- Function components only, exported as **named** exports from `src/`; route files in `app/`
  use a `default` export (Expo Router requirement).
- Props are a `type XxxProps = { … }` declared above the component; document non-obvious props
  with a short `/** … */` comment, as existing components do.
- Styles: `StyleSheet.create` at the bottom of the file; theme-dependent values (colours) are
  applied inline from `useTheme()`.
- **No raw colours or magic numbers in screens and components.** Use `useTheme().colors`,
  `spacing`, `radius`, `typography`, `iconSize`, `MIN_TOUCH_TARGET` from `@/theme`. New colour
  values are added to `docs/UI_UX_AND_BRANDING.md` §2.1 first, then `src/theme/colors.ts`, for
  both light and dark.
- All text goes through `AppText` (typography variant + colour token), not bare `Text`.
- Icons go through `Icon` (decorative and hidden from TalkBack unless given a label) or
  `IconButton` (requires a label). An element with an accessibility role (alert, progressbar,
  header) must also be `accessible`, or TalkBack does not treat it as one item.
- Screens contain no money arithmetic (APP_ARCHITECTURE.md §1): totals, shares and percentages
  come from helpers (`src/constants/sampleData.ts` in Phase 2, services from Phase 3).
- Not-yet-built actions (Save, Delete, Archive, Reset, Apply filters) show a toast naming the
  phase that delivers them; replace the toast when the phase implements the action.
- Font weight comes from the typography token's Inter `fontFamily` (`fontFamily` in
  `@/theme`). Never set `fontWeight` on text: Android would synthesise bold on top of Inter.
- **Money is integer paisa** (`amount_minor`), never floating point, formatted by the in-house
  formatter in `src/lib/money.ts` (D-27, Phase 2) — not `Intl` or `toLocaleString`.
- Dates use the device's local calendar; weeks start on Monday (D-25); transaction dates are
  `2000-01-01` … today (D-17). See `UI_UX_AND_BRANDING.md` §7 and `DATABASE_DESIGN.md`.
- No `console.log` in committed code. `console.error` for unexpected errors only inside
  `__DEV__`.
- Keep comments brief and explain _why_. Reference the spec section a component implements
  (e.g. `/** Card (§3.3) */`) as the existing code does.
- Prettier (`.prettierrc.json`: single quotes, trailing commas, width 100) and ESLint decide
  formatting — do not hand-format against them.

## 6. Naming conventions

| Item                      | Convention                                   | Example                         |
| ------------------------- | -------------------------------------------- | ------------------------------- |
| Components                | `PascalCase.tsx`                             | `ListRow.tsx`                   |
| Route files               | Expo Router names, lower-case                | `app/categories/[id].tsx`       |
| Hooks                     | `useSomething.ts`                            | `useTheme.ts`                   |
| Other modules             | `camelCase.ts`                               | `navigationTheme.ts`            |
| Constants                 | `UPPER_SNAKE_CASE`                           | `MIN_TOUCH_TARGET`              |
| Types                     | `PascalCase`                                 | `ColorTokens`, `ListRowProps`   |
| Database tables / columns | `snake_case`, mapped to `camelCase` in TS    | `amount_minor` → `amountMinor`  |
| Unit / component tests    | co-located `*.test.ts(x)` (D-33)             | `src/lib/dates.test.ts`         |
| Route / navigation tests  | `__tests__/` (files in `app/` become routes) | `__tests__/navigation.test.tsx` |

## 7. UI/UX guidelines

Follow `docs/UI_UX_AND_BRANDING.md` exactly — it specifies tokens (§2), components (§3),
navigation (§4) and every screen (§5).

- Every screen works in **light and dark** themes (Light / Dark / System chosen in Settings since
  Phase 7, D-91; tests mock the phone's scheme or store a theme setting).
- Screens use the `Screen` component (safe area, background, padding). Tab screens pass `title`;
  stack screens rely on the navigation header and omit it.
- Empty states use `EmptyState` (icon · title · one sentence). Placeholder screens keep their
  `footnote` naming the phase that delivers the feature until that phase is implemented.
- Accessibility checklist (§6), required on every screen:
  - text contrast meets §2.1 (≥ 4.5 : 1; checked by `src/theme/contrast.test.ts`);
  - touch targets ≥ 48 × 48 dp (`MIN_TOUCH_TARGET`);
  - icon-only buttons have `accessibilityLabel`; decorative icons are hidden from TalkBack;
  - status is shown by text or icon as well as colour;
  - usable at the largest Android font size; nothing hidden behind system bars.
- Android Back must always return within the app; modals close with Back.
- Never show raw errors, SQL, or stack traces to the user.

## 8. Security and privacy

- No analytics, crash reporting, or third-party SDKs that send data. Network requests only to
  the approved provider — Firebase (D-108, D-109) — and only after the user creates an account or
  signs in (NFR-08). Import only the Firebase modules a feature needs (`firebase/app`,
  `firebase/auth`; never analytics, messaging or performance).
- No secrets in code or Git (`.gitignore` covers `.env*`, keystores, certificates). Only the four
  public Firebase Web app values go in `.env` (`.env.example` has placeholders);
  `readFirebaseConfig` refuses anything that looks like a service-account key, which must never be
  in the app. Test fixtures use made-up values that do not look like real Google API keys.
- Session tokens live only in `expo-secure-store` (`firebaseSessionStorage.ts` over
  `secureSessionStorage.ts`) — never in SQLite, AsyncStorage, files, logs or error messages.
- SQL uses **bound parameters only** — never concatenate user input into SQL (Phase 3+).
- Validate all input with Zod in forms **and** in services; the database constraints are the
  final safeguard (D-19).
- The database is **not encrypted** — never describe it as encrypted or secure storage.
- The Diagnostics screen and any developer tools are reachable only when `__DEV__` is true.
- CSV export (stretch) prefixes cells beginning with `=`, `+`, `-` or `@` with `'` to prevent
  spreadsheet formula injection (`DATABASE_DESIGN.md` §10, TC-SET-09).

## 9. Testing requirements

Commands:

| Command                 | Purpose                                                       |
| ----------------------- | ------------------------------------------------------------- |
| `npm run typecheck`     | `tsc --noEmit` for the app, then `-p __tests__/db` (D-54)     |
| `npm run lint`          | `expo lint`                                                   |
| `npm run format:check`  | Prettier check (`npm run format` to fix)                      |
| `npm test`              | All Jest tests                                                |
| `npm run test:coverage` | Jest with coverage; enforces the thresholds in `package.json` |
| `npm run check`         | All of the above in sequence — the CI and pre-commit gate     |
| `npx expo-doctor`       | Expo SDK compatibility check                                  |

Rules:

- Run `npm run check` before saying any task is finished. Report the **actual** output — never
  claim a test passed that was not run, and report failures and skips as such.
- Every new pure function in `src/lib/` gets unit tests including documented examples and
  boundaries. Coverage threshold: `src/lib/` ≥ 95 % lines (`TESTING_STRATEGY.md` §3); services
  and repositories ≥ 85 % once they exist (add their thresholds in the phase that creates them).
- Every new UI component gets a co-located component test of its key behaviour, in both themes
  where colours matter.
- Wrap components in `AppProviders` from `@/test/providers` (safe area, theme, toasts) or just
  `ThemeProvider`. Test the pressed state with `touchEvent()` from `@/test/press`
  (`responderGrant` / `responderRelease`). Test empty states with `renderApp()` on an empty or
  seeded database.
- Route tests render the app with `renderApp()` from `@/test/renderApp` (an onboarded database);
  use `renderApp({ onboarded: false })` to start like a fresh install (D-58).
- Router tests: the native-stack header title is a prop of the header config, not text, and a
  Modal's Android Back is its `onRequestClose` (find it through `render(...).root`).
- New routes are added to the navigation smoke test in `__tests__/navigation.test.tsx`.
- **RNTL v14:** `render`, `renderHook`, `fireEvent` and `act` are async — always `await` them.
  Queries return host elements only. Prefer `getByText`, `getByRole`, `getByLabelText`.
- Components call `useTheme()`, which requires `ThemeProvider`: render them with
  `render(<X />, { wrapper: ThemeProvider })`. Mock the colour scheme with
  `jest.mock('react-native/Libraries/Utilities/useColorScheme', …)` to test dark mode.
- Database code (Phase 3+) is tested against real SQLite via the `node:sqlite` test adapter, plus
  the on-device Diagnostics self-tests (`TESTING_STRATEGY.md` §4). Mocks alone are not enough.
- Every fixed bug gets a regression test where automation is possible.
- **Device testing is done by the student.** Claude never records a device result the student
  has not reported. Results go into `docs/test-reports/phase-N.md` using the template in
  `TESTING_STRATEGY.md` §9.

## 10. Git conventions

- Branches: `main` (reviewed, working code) and `phase-N/<feature-name>` per phase, created from
  `main` and merged by pull request (`GIT_WORKFLOW.md` §2). Also `fix/<name>`, `chore/<name>`.
  (`phase-1` predates this naming and is kept as-is because PR #1 is open on it.)
- Commit messages follow Conventional Commits: `<type>(<scope>): <summary>` — types `feat`, `fix`,
  `docs`, `test`, `refactor`, `style`, `chore`, `ci`, `release`. Summary ≤ 72 characters,
  present tense, no full stop.
- One logical change per commit. Never commit failing type checks, lint, or tests.
- **Claude does not commit, push, tag, merge, or open PRs unless the user explicitly asks.**
  Inspect `git diff` before every commit. Never force-push or rewrite pushed history.
- Tags `phase-N-complete` are created only after the phase's acceptance criteria are met and the
  student confirms.
- Pull requests include: summary, requirement IDs covered, actual test results, screenshots for
  UI changes, and any libraries added with verification notes (`GIT_WORKFLOW.md` §4).

## 11. Phase-wise workflow

Phases are defined in `docs/DEVELOPMENT_PHASES.md` (0 Planning · 1 Setup · 2 Design system ·
3 Database & transactions · 4 Categories & history · 5 Budgets · 6 Reports · 7 Settings &
themes · 8 Accounts, sync & Home · 9 QA · 10 Release — D-98).

1. A phase starts only when the previous phase meets its acceptance criteria **and** the user
   approves starting it.
2. At the start of a phase: present its exact scope, task order, acceptance criteria and test
   plan from `DEVELOPMENT_PHASES.md`, and wait for confirmation.
3. Implement tasks in the documented order; work only on the current phase's tasks.
4. **Definition of Done:** all tasks done; no open Critical/High defects; `npm run check` passes;
   manual device tests executed by the student with results recorded in
   `docs/test-reports/phase-N.md`; README status and version records updated.
5. Phase-specific decisions (e.g. a library choice) are added to the Decision Log in
   `docs/PROJECT_CONTEXT.md` §5 as a new `D-xx` row.

## 12. Rules for modifying existing code

- **Read before editing.** Understand the file and its tests first.
- Make the smallest change that achieves the task. No unrequested refactors, renames, or
  "improvements" to working code.
- Do not invent features, requirements, or project facts (names, dates, versions, device
  details). If information is missing, leave the placeholder and ask.
- Approved decisions are never changed silently. Changes follow the change-control process in
  `PROJECT_CONTEXT.md` §5.3: propose with reason and impact → user confirms → new Decision Log
  row; old rows are marked _Superseded_, never deleted.
- For anything non-trivial (new files, config changes, dependencies, deleting code), **show the
  proposed change and wait for approval** before making it.
- Keep code and documentation in step: if behaviour changes, update the relevant `docs/` file in
  the same task.
- Don't edit generated files (`expo-env.d.ts`, `.expo/`, `package-lock.json` by hand).
