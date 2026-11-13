# Project Context

> **Project:** Hisaab — *Every rupee, accounted for.*
> **Document status:** Phase 0 — Draft for supervisor review
> **Last updated:** 9 November 2026

This document is the single entry point for anyone (student, supervisor, or AI assistant) who needs to understand the project quickly. It records **what** is being built, **why**, the **constraints**, and every **finalized decision**. Other documents go into detail; when they disagree with the Decision Log below, the Decision Log wins and the conflicting document must be corrected.

---

## 1. Project summary

Hisaab is an offline-first personal expense tracker for Android, built with React Native, Expo, and TypeScript. Users record income and expenses, organise them into categories, set monthly budgets, and understand their spending through summaries and charts. All data is stored locally on the phone in a SQLite database. There is no account, no backend, and no internet requirement.

## 2. Academic context

| Item | Detail |
|---|---|
| Student |  Hadia Hassan — 50-FET/BSCET/F23 |
| Programme | BS Computer Engineering Technology |
| Institution | International Islamic University Islamabad — Computer Engineering Technology |
| Supervisor | Muhammad Arslan Butt |
| Project type | Practical software development project (individual) |
| Deadline | `[To be confirmed with supervisor]` |

> Placeholders in `[brackets]` must be filled in by the student before submission.

## 3. Development environment

| Item | Value |
|---|---|
| Operating system | Windows 10 |
| Editor | Visual Studio Code |
| AI assistance | Claude Code (in VS Code) |
| Node.js | 24 LTS (24.3 or newer) — see [TECH_STACK_AND_LIBRARIES.md](TECH_STACK_AND_LIBRARIES.md) |
| Test device | The student's physical Android phone, using **Expo Go** |
| Emulator | Not used / not assumed available |

## 4. Working rules (summary of the master brief)

1. React Native with Expo; **not** RapidNative.
2. TypeScript throughout.
3. Android first.
4. Planning and documentation are completed and **approved by the supervisor before any code is written**.
5. Work is divided into phases; a phase is complete only when its acceptance criteria and tests pass.
6. No library is added without checking maintenance status, Expo compatibility, and need.
7. Nothing is reported as implemented or tested unless it has actually been verified.
8. No secrets in source code or Git.
9. Git commits at meaningful milestones.
10. Approved requirements are never changed silently; changes are explained and confirmed first.

## 5. Decision Log

Status key: **Approved** = confirmed by the student · **Recommended** = proposed during the final consistency review and documented here so it is visible for review; the student/supervisor may change it before approval.

### 5.1 Product decisions

| ID | Decision | Status |
|---|---|---|
| D-01 | Application name **Hisaab**, tagline **"Every rupee, accounted for."** | Approved |
| D-02 | Android first; iOS is not tested in Version 1. | Approved |
| D-03 | React Native + Expo + TypeScript. | Approved |
| D-04 | Five bottom tabs — Home, Transactions, Budgets, Reports, Settings — plus a floating Add Transaction button on Home and Transactions. | Approved |
| D-05 | Offline-first; no backend, no cloud sync, no accounts in Version 1. | Approved |
| D-06 | Local database: Expo SQLite. | Approved |
| D-07 | English-only user interface in Version 1. | Approved |
| D-08 | **PKR only.** No currency selection setting. Amounts are formatted as `Rs 1,250` / `Rs 1,250.50`. | Approved |
| D-09 | Monthly **repeating** budgets: one overall budget and optional per-category budgets. | Approved |
| D-10 | Default categories plus custom categories (create, edit, archive). | Approved |
| D-11 | Themes: Light, Dark, System (default System). | Approved |
| D-12 | No authentication / app lock in Version 1. | Approved |
| D-13 | Testing on the physical Android phone is mandatory; Expo Go is used if the selected SDK and libraries support it. | Approved |
| D-14 | MVP scope as listed in [FEATURES.md](FEATURES.md); CSV export is a stretch goal; PDF export, recurring transactions, authentication, cloud backup, notifications, currency conversion are out of scope. | Approved |
| D-15 | A single Welcome screen on first launch (no multi-slide onboarding). | Approved |

### 5.2 Decisions from the final consistency review

| ID | Decision | Reason | Status |
|---|---|---|---|
| D-16 | **Budgets are stored as effective-dated records.** A budget change creates or updates a record that takes effect from the current month onward; earlier months keep the limit that applied at the time. Past months' budgets are read-only. | Satisfies "repeating monthly" (D-09) **and** "changing a budget must not change previous months' reports". Details in [DATABASE_DESIGN.md §5](DATABASE_DESIGN.md#5-budget-history-model). | Recommended |
| D-17 | **Future-dated transactions are not allowed.** Valid dates are 1 January 2000 to today (device local date). | Simpler option. Planned expenses would need a separate "scheduled" state, would distort balance and budget figures, and overlap with recurring transactions (out of scope). | Recommended |
| D-18 | **A category's type (income/expense) cannot be changed after creation.** | Guarantees that a transaction's type always matches its category's type, even for existing transactions. | Recommended |
| D-19 | Transaction/category type match is enforced in **three layers**: form validation (Zod), the repository layer, and SQLite triggers. | Defence in depth; the database rejects bad data even if UI code has a bug. | Recommended |
| D-20 | **Categories used by any transaction cannot be deleted**, only archived. Default categories can never be deleted, but may be renamed, re-iconed, recoloured, or archived. | Keeps history intact. | Recommended |
| D-21 | Archiving a category that has an active budget ends that budget from the current month (after a confirmation dialog). Archived categories cannot be chosen for new transactions; existing transactions keep them. | Avoids "invisible" budgets. | Recommended |
| D-22 | Category budgets may add up to more than the overall budget; the app shows an informational notice but does not block it. | Simple, non-blocking, still honest to the user. | Recommended |
| D-23 | Budget warning thresholds are **fixed** in Version 1: warning at ≥ 80 %, exceeded at ≥ 100 %. No setting to change them. | Removes an unnecessary setting. | Recommended |
| D-24 | There is no separate "opening balance" feature. Users record money they already have as an income transaction (category *Other Income*); the Home empty state explains this. | Avoids a special-case data type. | Recommended |
| D-25 | Weeks start on **Monday**; months are calendar months. | Common convention in Pakistan (ISO 8601). | Recommended |
| D-26 | **Reset all data** deletes all transactions, budgets, and custom categories, and restores default categories to their original state. It keeps the theme setting and does not show the Welcome screen again. Requires two confirmations. | Clear, predictable behaviour. | Recommended |
| D-27 | Money is stored as **integer paisa** and formatted by a small custom formatter (not `Intl`). | Exact arithmetic; deterministic, testable output that does not depend on the JavaScript engine's locale data. | Recommended |
| D-28 | Real-database testing uses (a) Jest tests that run the app's actual SQL migrations and queries against real SQLite via Node's built-in `node:sqlite`, and (b) a **development-only Diagnostics screen** that runs database self-tests on the phone using the real `expo-sqlite`. The Diagnostics screen is excluded from release builds. | Meets the requirement to test migrations and real database operations, not only mocks. | Recommended |
| D-29 | Expo SDK target is **SDK 58**, to be **confirmed at the start of Phase 1** by checking which SDK the installed Expo Go supports. All library versions are re-verified at that point. | Expo Go supports only one SDK at a time. | Recommended |
| D-30 | If Expo Go later moves to a newer SDK during development, the project performs a **controlled SDK upgrade** on a separate branch with full regression testing (see [TECH_STACK_AND_LIBRARIES.md §6](TECH_STACK_AND_LIBRARIES.md#6-expo-go-and-sdk-compatibility-policy)). | Replaces any "disable auto-update" approach. | Recommended |

### 5.2a Decisions made during Phase 1 (10 November 2026)

| ID | Decision | Reason | Status |
|---|---|---|---|
| D-31 | **Expo SDK 58** (expo 58.0.x, React Native 0.88.1, React 19.3.0) selected, as targeted by D-29. The on-phone Expo Go gate (TECH_STACK_AND_LIBRARIES.md §6) must still be confirmed by the student on the physical phone and recorded in `docs/test-reports/phase-1.md`. | SDK 58 is the current `latest` release on npm; Expo Go on the Play Store tracks the latest SDK. | Recommended |
| D-32 | Routes live in a root-level **`app/`** folder (as planned in UI_UX_AND_BRANDING.md §4.3), not in `src/app/` used by the SDK 58 template. The `@/` alias maps to `src/`. | Matches the approved route map and architecture. | Recommended |
| D-33 | Unit and component tests are **co-located** (`*.test.ts(x)` next to the code); route-level navigation tests live in `__tests__/` because every file inside `app/` is treated as a route. | Resolves the open choice in APP_ARCHITECTURE.md §2. | Recommended |
| D-34 | Phase 1 installs only what Phase 1 needs (TECH_STACK_AND_LIBRARIES.md §7). `expo-sqlite`, `zod`, `react-hook-form`, `@hookform/resolvers`, `date-fns` (Phase 3) and the charting library (Phase 6) are installed in their phases with `npx expo install`. | Follows the approved phase-by-phase installation plan; avoids unused dependencies. | Recommended |
| D-35 | The Phase 1 brief listed tabs as Dashboard · Transactions · Add Expense · Budgets · Profile/Settings. The implementation follows the **approved D-04** instead: Home (Dashboard) · Transactions · Budgets · Reports · Settings, with **Add Transaction** opened as a modal by the floating Add button on Home and Transactions. No Profile screen exists because V1 has no accounts (D-05, D-12). | Approved requirements are not changed silently (working rule 10). Changing to an "Add" tab would need a change request under §5.3. | Recommended |
| D-36 | Android application ID (package name) is **`com.hadiahassan.hisaab`**. | Fills the "to be chosen" placeholder in DEVELOPMENT_PHASES.md Phase 1 task 5. It identifies the app on the device and cannot be changed after the app is published. | Approved (10 Nov 2026) |

### 5.2b Decisions made while preparing Phase 2 (11 November 2026)

| ID | Decision | Reason | Status |
|---|---|---|---|
| D-37 | Light and dark semantic colours stay together in the existing **`src/theme/colors.ts`**; they are not split into `light.ts` / `dark.ts` as originally planned. APP_ARCHITECTURE.md §2 and §8 and DEVELOPMENT_PHASES.md Phase 2 task 2 are updated to match the code. | The Phase 1 file works and is tested; splitting it adds no value. | Approved (11 Nov 2026) |
| D-38 | **Category colours are never the only cue.** A category icon or tile is always shown together with the category name, category colours are not used for text, and all text meets the §2.1 contrast ratios. The §3.4 palette is unchanged. Measured in Phase 2 preparation: on the 15 % tinted tile (§2.5) the light-theme icons for `cat.orange` (2.96 : 1), `cat.amber` (2.72), `cat.green` (2.78) and `cat.lime` (2.65) are below the 3 : 1 icon target of NFR-10; every category colour is ≥ 3 : 1 on `surface`, and every dark-theme tile is ≥ 4.6 : 1. | The visible name carries the meaning, so the icon colour is supplementary (UI_UX_AND_BRANDING.md design principle 4). | Approved (11 Nov 2026) |
| D-39 | BigInt support in Hermes (DATABASE_DESIGN.md §6.5) is verified in Phase 2 **on the student's phone in Expo Go**, using a temporary development-only log that is removed after the test. The result is recorded in `docs/test-reports/phase-2.md` only after the student has run it. | Jest runs on Node, not Hermes, so only the device can prove it. | Approved (11 Nov 2026) |
| D-40 | Phase 2 static screens use hard-coded **sample data**, kept until Phase 3 replaces it with database data. Test fixtures are kept. | Phase 2 has no database (DEVELOPMENT_PHASES.md Phase 2). | Approved (11 Nov 2026) |
| D-41 | The app icon and splash created in Phase 1 are kept. Phase 2 task 8 verifies them; no redesign. | They already follow UI_UX_AND_BRANDING.md §1. | Approved (11 Nov 2026) |
| D-42 | The About screen's developer and supervisor credits (UI_UX_AND_BRANDING.md §5.11) stay as unconfirmed placeholders until the student provides the confirmed details. | Names are not assumed from draft documents. | Approved (11 Nov 2026) |
| D-43 | The 64 dp minimum list-row height (UI_UX_AND_BRANDING.md §2.3) also applies to Settings rows. The Phase 1 `ListRow` (56 dp) is updated in Phase 2. | Follows the documented token. | Approved (11 Nov 2026) |
| D-44 | Budget status uses the **corrected threshold formula in DATABASE_DESIGN.md §6.4** (`warningThreshold = floor((4 × limit + 4) / 5)`). The older `spent × 100` against `limit × 80` wording of BR-05 is superseded and BR-05 is corrected. | The older form multiplies an unbounded total and could exceed JavaScript's safe integer range (§6.5). | Approved (11 Nov 2026) |
| D-45 | Phase 2 task order is **1 → 2 → 5 → 3 → 4 → 6 → 7 → 8**: money helpers (task 5) are built before the UI and common components (tasks 3–4). The tasks themselves are unchanged. | Rows and cards need `formatMinor` to display sample amounts. | Approved (11 Nov 2026) |
| D-46 | The curated set of 24 category icons (FEATURES.md §2.4, UI_UX_AND_BRANDING.md §5.10) is not yet defined. In Phase 2 the static category form shows only the **13 icons of the default categories** (FEATURES.md §3). The full set of 24 is finalised by the student before Phase 4. | Icon names are not invented. | Superseded by D-60 (13 Nov 2026) |
| D-47 | A **negative balance** on the Balance card keeps the readable `onPrimary` text colour and is shown with the U+2212 minus sign (e.g. `−Rs 500`), not in the expense colour. FR-DSH-01 and TC-DSH-03 are corrected. | The expense colour on the `primary` card measures 1.14 : 1 (light) and 1.04 : 1 (dark) — unreadable (NFR-10). | Approved (11 Nov 2026) |
| D-48 | The **Destructive** button label (UI_UX_AND_BRANDING.md §3.1, "white text") uses the existing `onPrimary` token: white in the light theme (6.47 : 1 on `error`, as documented) and `#0B0F14` in the dark theme (6.95 : 1). No new colour is added. | §2.1 gives no dark value; white on the dark `error` colour measures only 2.77 : 1, below the 4.5 : 1 text minimum (NFR-10). | Approved (11 Nov 2026) |
| D-49 | Phase 2 sample data (D-40) lives in **`src/constants/sampleData.ts`**, with small helpers for totals, sections and shares so screens contain no money arithmetic. Every screen that shows it carries a "Sample data" note. | Location given by the student for Phase 2; the note keeps screenshots from being mistaken for real figures (README: no mock-ups presented as the real app). | Approved (11 Nov 2026) |
| D-50 | **Phase 1 test P1-01 (SDK gate) is accepted as Pass.** The real Hisaab project (SDK 58.0.0) runs successfully in Expo Go 58.0.5 on the student's Samsung Galaxy A04s (Android 14), so TECH_STACK_AND_LIBRARIES.md §6 gate steps 1–3 are taken as satisfied: the installed Expo Go supports the project's SDK. The blank-template trial (§6 steps 2–3) is not required retroactively. This completes the on-phone confirmation that D-31 left open. | The gate exists to prove the chosen SDK runs in the phone's Expo Go; the real project running on the phone (P1-02 to P1-11, and Phase 2's P2-08) proves this directly. | Approved (11 Nov 2026) |
| D-51 | **Phase 2 acceptance criteria "light and dark themes on the phone" and "accessibility checklist for every screen" are accepted with documented gaps.** All device tests P2-01 to P2-13 were reported Pass, but these two criteria ask for a check of every screen, which the device tests did not fully cover: (a) light theme — P2-01 was reported Pass without confirmation that every listed screen was checked (the dark theme, P2-02, covered all screens); (b) TalkBack was checked on Home (P2-06) and Add Transaction (P2-07) only, so defect #10 (ListRow icons) is not confirmed with TalkBack on Settings. Contrast, touch targets, labels and status text are covered by automated tests, and the largest font size passed on all screens (P2-05). The remaining screens are not re-tested. | Decision of the student (12 Nov 2026), choosing to accept the gaps rather than re-test; the uncovered checks are recorded in the Phase 2 test report. Supervisor agreement is not recorded. | Approved (12 Nov 2026) |
| D-52 | **Phase 3 device acceptance is limited to what Phase 3 delivers.** The criterion "All TC-TXN, TC-VAL, TC-DSH (except budget snapshot), TC-ONB and TC-PER cases pass on the phone" (DEVELOPMENT_PHASES.md, Phase 3) excludes cases that need later features, which are run in the phase that delivers them: TC-ONB-03 (needs Reset all data) → Phase 7; TC-TXN-06 (needs archiving) → Phase 4; the category and budget steps of TC-PER-01 to TC-PER-03 → Phases 4 and 5 (Phase 3 runs them with transactions only); TC-PER-06 (release APK) → Phase 9. | These cases depend on features that do not exist until later phases. Decision of the student (12 Nov 2026); supervisor agreement is not recorded. | Approved (12 Nov 2026) |
| D-53 | **A category that has budget history cannot be deleted (DATABASE_DESIGN.md §5.5, option B).** `budgets.category_id` uses `ON DELETE RESTRICT` instead of `ON DELETE CASCADE`: a custom category can be deleted only if no transaction and no budget record uses it; otherwise it can only be archived. No history is ever deleted. | The recommended option in §5.5; consistent with the rule that historical records are never removed. Chosen by the student (12 Nov 2026) before migration 1 is written; §5.5 asked for supervisor approval, which is not recorded. | Approved (12 Nov 2026) |
| D-54 | **Database tests get Node types without exposing them to app code.** `@types/node` 24.x is a dev dependency; the root `tsconfig.json` excludes `__tests__/db`, and `__tests__/db/tsconfig.json` extends it with `types: ["jest", "node"]`. `npm run typecheck` checks both (`tsc --noEmit && tsc --noEmit -p __tests__/db`). Database tests run in a separate Jest project (`db`, preset `jest-expo/node`); component tests stay in the `app` project. | `node:sqlite` must be used only by the test adapter (TECH_STACK_AND_LIBRARIES.md §4.2). With global Node types, an accidental Node-only import in app code would pass the type check and fail on the phone; this setup rejects it (checked in Phase 3 task 1). Chosen by the student (12 Nov 2026). | Approved (12 Nov 2026) |
| D-55 | **`DbClient` design (APP_ARCHITECTURE.md §4, §4.1 rule 5, §4.2).** Positional `?` parameters only. One shared core, `createDbClient(driver)`, implements the adapter contract (parameter and result checks, `DbError` codes read from the message text, transactions); expo-sqlite and node:sqlite are thin drivers. Transactions run on the **single connection** with `BEGIN IMMEDIATE`, and a queue makes every other query wait until the transaction ends; `withExclusiveTransactionAsync` is not used. The adapter contract cases AC-01 … AC-13 live in `src/dev/adapterContract.ts` and run in Jest and on the phone (Diagnostics). | expo-sqlite 58.0.16's exclusive transaction opens a second connection and starts the transaction before the work runs, so `PRAGMA foreign_keys` would be off inside it. Writing the rules once and testing them against real SQLite on the PC keeps the phone adapter equal to the test adapter. §4.1 rule 5 already allowed serialising instead of the exclusive API. Approved by the student (12 Nov 2026). | Approved (12 Nov 2026) |
| D-56 | **Migration 1 details (DATABASE_DESIGN.md §8, §9).** Default categories get the `default_key` values listed in §8 (snake case of the name, e.g. `food_groceries`) and `sort_order` 1–13 in FEATURES.md §3 order. The seed is frozen in `src/db/seed.ts`, not read from `DEFAULT_CATEGORIES`, and a test keeps the two equal. Migrations are `{ version, up(tx, now) }` functions. A database with a newer schema version than the app is refused (`SchemaVersionError`). | The docs gave only one example key and no sort order; keys are permanent once data exists. Migrations must never change after release, so they cannot depend on a constant that may change. Seed inserts need bound parameters. Opening a newer schema could damage data. Approved by the student (12 Nov 2026). | Approved (12 Nov 2026) |
| D-57 | **The app opens its database with its own `DatabaseProvider`, not expo-sqlite's `SQLiteProvider` (APP_ARCHITECTURE.md §3.1).** It opens `hisaab.db`, runs the start-up PRAGMAs and migrations, provides only the `DbClient` (`useDb()`), shows `DatabaseErrorView` (UI_UX_AND_BRANDING.md §5.1: the specified message and only **Try again**, no icon or title) on failure, and closes the connection after a failure and on unmount. In Jest, the `app` project maps `expo-sqlite` to a `node:sqlite`-backed stand-in, so route tests run the real migrations. | `SQLiteProvider` (expo-sqlite 58.0.16) reports errors while rendering or throws (catching that needs a class error boundary), has no retry, leaves the connection open when initialisation fails, and exposes the raw database, which could bypass the `DbClient` queue (D-55). Approved by the student (12 Nov 2026). | Approved (12 Nov 2026) |
| D-58 | **First-launch routing (FR-ONB-01–03, UI_UX_AND_BRANDING.md §5.2).** `OnboardingProvider` reads `onboarding_complete` after the database opens; the splash hides only once it is known. The root stack uses Expo Router's `Stack.Protected`: before Get Started only Welcome is reachable (other routes redirect to `/welcome`); afterwards Welcome is not (a link to it opens Home), and Back never returns to it. A missing or invalid stored value counts as not complete. A read failure shows the database error view with **Try again**; a save failure shows a toast ("Couldn't save your progress. Welcome will show again next time.") and still opens Home. Settings values are validated with Zod (`src/validation/settings.ts`, zod installed in task 5). Route tests render the app through `renderApp()` (`src/test/renderApp.ts`), which opens an onboarded database unless `onboarded: false`. | The guards replace the Phase 2 `router.dismissTo('/')` and keep defect #12 fixed. Treating an invalid value as not complete has a harmless outcome (Welcome once more). A fresh test database is not onboarded, so screen tests need an onboarded one. Approved by the student (12 Nov 2026). | Approved (12 Nov 2026) |
| D-59 | **Phase 3 tasks 6–12 implementation details (recorded for the student's review).** (1) Libraries: `react-hook-form` 7.91.0 and `@hookform/resolvers` 5.9.2 (the documented v5 line for Zod 4; majors 6 and 7 were under four weeks old), `@react-native-community/datetimepicker` 9.2.1 (Expo SDK 58's version); the full `zod` entry point is kept (no `zod/mini`; no size requirement exists). (2) `date-fns` is **not installed** in Phase 3: `src/lib/dates.ts` covers the Phase 3 needs (local `YYYY-MM-DD` keys, month ranges, labels) in plain code; the Monday-start week calculations arrive with Reports (Phase 6), where `date-fns` is re-evaluated. (3) Config plugins that `npx expo install` added to `app.json` (`expo-sqlite`, `@react-native-community/datetimepicker`) are not kept: without options they change nothing. (4) The Transactions tab keeps its sample rows until Phase 4; tapping one shows a toast instead of opening Edit, because sample ids would open real transactions. (5) Home's budget snapshot shows its "Set a monthly budget" prompt until budgets exist (Phase 5; TC-DSH-05 is excluded by D-52). (6) Wording not given by the specification: amount `INVALID` → "Enter a valid amount, like 1,250 or 1,250.50."; date outside 2000-01-01…today → "Choose a date from 1 Jan 2000 to today."; discard dialog "Discard changes?" / "Your changes to this transaction will be lost." with **Keep editing** / **Discard**; toasts "Transaction saved", "Transaction deleted", "Couldn't delete the transaction. Try again."; service messages "This transaction no longer exists." and "This category no longer exists. Choose another one."; Home load error "Couldn't load your figures.". (7) Diagnostics runs DEV-01…DEV-16 except DEV-15 (reset, Phase 7) plus AC-01…AC-13 (28 checks). | Choices needed to implement the approved tasks; each follows the documents where they speak and is listed here so the student and supervisor can change any of them. All seven items reviewed and approved by the student without changes (13 Nov 2026); supervisor agreement is not recorded. | Approved (13 Nov 2026) |
| D-60 | **The curated set of 24 category icons (FEATURES.md §2.4, UI_UX_AND_BRANDING.md §5.10; supersedes D-46).** The icon grid shows the 13 default-category icons first, in default order (FEATURES.md §3), then 11 more: `home-outline`, `restaurant-outline`, `cart-outline`, `phone-portrait-outline`, `shirt-outline`, `gift-outline`, `heart-outline`, `airplane-outline`, `people-outline`, `cash-outline`, `trending-up-outline`. All are Ionicons outline icons verified in `@expo/vector-icons` 15.1.1. | D-46 required the student to finalise the set before Phase 4. Chosen by the student from a verified shortlist (13 Nov 2026); supervisor agreement is not recorded. | Approved (13 Nov 2026) |
| D-61 | **TC-CAT-12 (archiving a category with an active budget ends that budget, FR-CAT-07) moves to Phase 5.** Phase 4 builds the archive confirmation without the budget step, as DEVELOPMENT_PHASES.md Phase 4 task 3 already states ("budget-ending is connected in Phase 5"). The Phase 4 criterion "All TC-CAT and TC-HIS cases pass" excludes TC-CAT-12. TC-CAT-13 (budget history blocks deletion, D-53) stays automated-only in Phase 4, because budgets cannot be created on the phone until Phase 5. | Budgets do not exist until Phase 5. Decision of the student (13 Nov 2026); supervisor agreement is not recorded. | Approved (13 Nov 2026) |
| D-62 | **1,000-transaction performance data (Phase 4 task 6, TC-HIS-12, NFR-03).** The development-only Diagnostics screen gets **Seed 1,000 test transactions** and **Remove test transactions**. Seeded rows are marked so that Remove deletes only them, never the user's own transactions. Both actions are hidden in release builds (`__DEV__`), like the rest of Diagnostics. | The history must be timed on the phone with real data, and Reset all data does not exist until Phase 7. Decision of the student (13 Nov 2026); supervisor agreement is not recorded. | Approved (13 Nov 2026) |
| D-63 | **Phase 4 task 1 details (category schema and service).** (1) Wording not given by the specification (UI_UX_AND_BRANDING.md §5.10): one transaction → "Used by 1 transaction — archive it instead."; the duplicate message names the type ("You already have an income category called 'Salary'.") or, if the existing category is archived, "You already have an archived category called 'Food'. Restore it instead?"; the Edit Category screen shows "This category no longer exists." when the category was removed meanwhile (the transaction form keeps "…Choose another one."). (2) A new category gets `sort_order` = highest existing + 1, so it appears after all existing categories in creation order; reordering is not in Version 1. (3) Coverage threshold: 85 % lines for `src/features/categories/services/` (TESTING_STRATEGY.md §3). (4) Duplicate names are found in SQL with `COLLATE NOCASE`, like the unique index, so the service and the database always agree (NOCASE ignores case for A–Z only). (5) The edit schema is strict: an input that tries to change the type is rejected, not ignored. | Choices needed to implement task 1; each follows the documents where they speak. Decision of the student (13 Nov 2026); supervisor agreement is not recorded. | Approved (13 Nov 2026) |
| D-64 | **Phase 4 tasks 2–3 details (Manage Categories and the category form).** (1) Wording not given by the specification: toasts "Category added", "Category saved", "Category restored", "Category deleted" ("Category archived" is in UI_UX_AND_BRANDING.md §3); load error "Couldn't load your categories." (also on Edit Category); delete failure "Couldn't delete the category. Try again."; an empty active list says "No active expense categories" / "No active income categories" (the wording of the transaction form); archive confirmation (task 3) "Archive 'Gym'?" / "It won't be offered for new transactions. Past transactions keep it, and you can restore it any time." with **Cancel** / **Archive** — every archive asks first (§3 lists "delete/archive category" among confirmation dialogs); the budget wording of §5.10 is added in Phase 5 (D-61). (2) No "Discard changes?" dialog on the category form: the specification asks for it only on Add/Edit Transaction (§5.4). (3) "Restore it instead?" is the Name field's message only; restoring is done from "Show archived". (4) After Save, Archive, Restore or Delete the form shows its toast and returns to Manage Categories. (5) The Phase 2 helpers `sampleCategoryId` and `sampleCategoryById` are removed: the category screens read the database. | Choices needed to implement the approved tasks; each follows the documents where they speak. Decision of the student (13 Nov 2026); supervisor agreement is not recorded. | Approved (13 Nov 2026) |
| D-65 | **Phase 4 task 4 details (transaction history query, FR-HIS-02–07).** (1) "Last 3 months" is the current calendar month and the two before it (e.g. 1 Sep – today on 13 Nov), like "This month" and "Last month"; a custom range includes both its start and end days. (2) With Highest or Lowest amount, equal amounts are ordered newest first. (3) The history loads every matching row at once (no paging); the virtualised list handles 1,000 rows, measured in task 6 (TC-HIS-12) — paging is added only if that fails. (4) `src/features/transactions/services/query.ts` holds the filter type and the pure date-range preparation; the SQL is built in `transactionRepository.ts` with bound parameters only, so SQL stays in the repository layer (APP_ARCHITECTURE.md §1). Search uses `LIKE … ESCAPE '\'` on the note and the category name (case-insensitive for A–Z; `%`, `_` and `\` typed by the user are escaped); the summary and the daily net per date are summed in SQL (§9). (5) Coverage threshold: 85 % lines for `src/features/transactions/services/`. | Choices needed to implement task 4; each follows the documents where they speak. Decision of the student (13 Nov 2026); supervisor agreement is not recorded. | Approved (13 Nov 2026) |

### 5.3 Change control

After supervisor approval, any change to a decision above must be:

1. Proposed with its reason and impact (screens, database, tests, timeline).
2. Confirmed by the student (and the supervisor for scope changes).
3. Recorded here as a new row (`D-31`, …) with the date; the old row is marked *Superseded by D-xx*, never deleted.

## 6. Known limitations (Version 1)

- The SQLite database is **not encrypted**. Anyone with low-level access to the device's app storage (for example a rooted phone or forensic tools) could read it. The app stores no passwords or bank credentials.
- Data lives only on the phone. **Uninstalling the app can delete all data.** (During development in Expo Go, the data belongs to Expo Go; clearing Expo Go's storage or uninstalling it also deletes the data.) Android's own system backup is not relied upon.
- No backup/restore, no sync between devices.
- PKR only; English only; Android only.

## 7. Document map

| Document | Purpose |
|---|---|
| [README.md](../README.md) | Overview for visitors to the repository |
| [PROBLEM_STATEMENT_AND_OBJECTIVES.md](PROBLEM_STATEMENT_AND_OBJECTIVES.md) | Why the project exists and what it must achieve |
| [SCOPE_AND_REQUIREMENTS.md](SCOPE_AND_REQUIREMENTS.md) | Scope, functional and non-functional requirements (with IDs) |
| [FEATURES.md](FEATURES.md) | Feature catalogue with MVP / stretch / future classification |
| [UI_UX_AND_BRANDING.md](UI_UX_AND_BRANDING.md) | Brand, design system, screen specifications, navigation |
| [TECH_STACK_AND_LIBRARIES.md](TECH_STACK_AND_LIBRARIES.md) | Technology choices, alternatives, installation plan |
| [DATABASE_DESIGN.md](DATABASE_DESIGN.md) | Schema, validation, money and date handling, migrations |
| [APP_ARCHITECTURE.md](APP_ARCHITECTURE.md) | Layers, folders, data flow, error handling |
| [DEVELOPMENT_PHASES.md](DEVELOPMENT_PHASES.md) | Phase plan with tasks, tests, acceptance criteria |
| [TESTING_STRATEGY.md](TESTING_STRATEGY.md) | Test levels, tools, test cases, device testing |
| [GIT_WORKFLOW.md](GIT_WORKFLOW.md) | Branching, commits, GitHub setup, supervisor review |
