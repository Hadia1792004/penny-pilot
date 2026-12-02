# Testing Strategy

> **Project:** Hisaab — *Every rupee, accounted for.*
> **Document status:** Phase 0 — Draft for supervisor review

Testing is mandatory in every **implementation phase (Phases 1–9)**. A phase is not complete until its tests have been **run** and the **actual** results recorded. No result is ever reported without being observed. Phase 0 has no application to test; it is verified separately (§1.1).

---

## 1. Objectives

1. Prove every requirement in [SCOPE_AND_REQUIREMENTS.md](SCOPE_AND_REQUIREMENTS.md) works as specified.
2. Guarantee money and budget calculations are exact.
3. Prove that data is stored correctly and **persists** after closing and reopening the app.
4. Prove the database itself rejects invalid data (not only the UI).
5. Catch regressions when later phases change earlier code.

### 1.1 Verification by phase

| Phases | What is verified | How |
|---|---|---|
| **Phase 0** (planning) | The plan, not an app. No application exists yet, so there are **no** automated application tests, component tests, or physical-device tests in Phase 0. | (1) **Documentation review:** cross-document consistency of decisions, requirement IDs, field names, and links, plus supervisor review. (2) **Requirements-to-test traceability planning:** every functional requirement is mapped to at least one planned test case (§7) and to the phase that delivers it. (3) **Database schema verification:** the proposed SQL in DATABASE_DESIGN.md is executed against real SQLite to check its constraints, triggers, indexes, and key queries (design verification only — see §4.2). |
| **Phases 1–9** (implementation) | The application. | All test levels in §2 apply — automated unit, component, database, and integration tests, and manual testing on the physical Android phone — according to the "When" column and each phase's acceptance criteria in DEVELOPMENT_PHASES.md. |

## 2. Test levels

The levels below apply to the **implementation phases (1–10)** only. "Every phase" and "each phase" in this table mean every implementation phase.

| Level | What is tested | Tool | Runs on | When |
|---|---|---|---|---|
| **Unit** | Pure functions: money parse/format, date ranges, budget status, report aggregation, Zod schemas | Jest (`jest-expo`) | PC | Every phase, every commit |
| **Component** | UI components and forms: rendering, interaction, validation messages | React Native Testing Library | PC | Phases 2–7 |
| **Database (real SQLite)** | Migrations, constraints, triggers, repositories, queries — using the app's **actual SQL** | Jest + `node:sqlite` adapter | PC | Phases 3–7 |
| **On-device database self-tests** | The same critical database checks using the **real `expo-sqlite`** on the phone | Diagnostics screen (development only) | Phone | Phases 3–8 |
| **Integration** | Service + repository + database together (e.g. archive category ends budget) | Jest + `node:sqlite` | PC | Phases 3–7 |
| **Functional (manual)** | End-to-end user flows from the test cases in §7 | Manual checklist | Phone (Expo Go) | Each phase; full run in Phase 9 (D-98) |
| **UI / accessibility** | Design conformance, both themes, contrast, large fonts, touch targets | Manual checklist | Phone | Phases 2, 8 |
| **Validation** | Boundary and invalid input for every field | Unit + component + manual | PC + phone | Phases 3–5 |
| **Persistence** | Data after app close, force stop, reload, phone restart | Manual | Phone | Phases 3, 5, 7, 8, 9 |
| **Regression** | Full automated suite + smoke checklist | Jest + manual | PC + phone | End of every phase |
| **Release** | Smoke + persistence on the release APK | Manual | Phone | Phase 10 (D-98) |

**Not used in Version 1:** emulator-based end-to-end tools (Detox, Maestro) — they need an emulator or extra infrastructure (constraint CON-1). Structured manual device testing replaces them.

## 3. Coverage goals

| Code | Target |
|---|---|
| `src/lib/` (money, dates, budget status) | ≥ 95 % lines, 100 % of documented examples and boundaries |
| Services and repositories | ≥ 85 % lines |
| UI components | Key behaviours tested; no fixed percentage |

Coverage is a guide, not the goal; every business rule (BR-01…BR-09) must have at least one explicit test.

## 4. Database testing in detail

### 4.1 Why both mocks and real SQLite

Mocked repositories are useful for testing hooks and screens quickly, but they cannot prove that the SQL, constraints, and migrations are correct. Therefore **every repository and migration is tested against real SQLite** (requirement from the student's review).

### 4.2 Real-SQLite tests on the PC

- The repositories depend on a `DbClient` interface ([APP_ARCHITECTURE.md §4](APP_ARCHITECTURE.md#4-database-access-design)).
- In tests, `NodeDbClient` wraps Node's built-in `node:sqlite` (Node 24) and runs **the same migration and query code** as the app.
- Each test file creates a fresh in-memory database (`:memory:`), runs all migrations, and inserts fixtures.
- Persistence-style tests use a temporary file database: write → close → reopen → read.
- These tests run in a Jest project with the `node` test environment, separate from the React Native component tests.
- Component and route tests (the `app` Jest project) map `expo-sqlite` to a stand-in backed by `node:sqlite` (`__tests__/db/expoSqliteMock.ts`, D-57), so screens run the real migrations and SQL; each `openDatabaseAsync` call gets a fresh in-memory database. Route tests render the app with `renderApp()` (`src/test/renderApp.ts`), which opens a database where Get Started was already tapped; `renderApp({ onboarded: false })` starts like a fresh install (D-58).
- Prerequisites are verified at the start of Phase 3 (see [TECH_STACK_AND_LIBRARIES.md §4](TECH_STACK_AND_LIBRARIES.md#4-testing-tools-in-detail)).
- **If `node:sqlite` has compatibility problems,** the alternatives are **evaluated during Phase 3** — for example another maintained SQLite engine for the Node test adapter, or relying on the on-device self-tests for real-database coverage. The evaluation, the option chosen, and its impact on test coverage are documented and reviewed (recorded as a decision in the Decision Log) **before** Phase 3 continues. No fallback is adopted automatically or treated as final without that review. Whatever is decided, on-device `expo-sqlite` testing (§4.4) remains mandatory.

**Phase 0 evidence:** the proposed schema in [DATABASE_DESIGN.md §8](DATABASE_DESIGN.md#8-schema-migration-1) was executed against real SQLite 3.53.1 with 68 checks (constraints, triggers, partial unique indexes, budget-history queries, reset procedure); all passed. This is design verification only — not a test of the app, which does not exist yet.

### 4.3 Migration tests

| ID | Test |
|---|---|
| DBT-MIG-01 | Empty database → all migrations → `user_version` equals latest; all tables, indexes, and triggers exist. |
| DBT-MIG-02 | 13 default categories and 2 settings are seeded exactly once; running the runner again changes nothing. |
| DBT-MIG-03 | A failing migration rolls back completely and leaves `user_version` unchanged. |
| DBT-MIG-04 | (From migration 2 onward) Previous version with sample data → upgrade → data preserved and valid. Migration 2 (D-101): a populated version-1 database (renamed and archived defaults, custom categories, awkward notes, 1,000 test transactions, budget history with a removal marker, changed settings) keeps every version-1 column of every row, its totals, integrity and foreign keys; every row gets a unique UUID v4 and the defaults their fixed ids (`__tests__/db/migration002.test.ts`). |
| DBT-MIG-05 | `PRAGMA foreign_keys` is `1` on every opened connection. |
| DBT-MIG-06 | `PRAGMA integrity_check` returns `ok` and `PRAGMA foreign_key_check` returns no rows after migration and after reset. |
| DBT-MIG-07 | (D-101) The copy before migrating an existing database: written next to it, holds the old version's data, an existing copy is kept, no migration runs when it cannot be made, Reset deletes it. |
| DBT-DEL-01 | (D-101) Rows marked deleted are never read: every repository read and the main loaders return the same with and without such rows (`__tests__/db/softDelete.test.ts`); never-synced rows are removed for good, synced rows marked. |

### 4.4 On-device database self-tests (Diagnostics screen)

Run from Settings → Developer → Diagnostics (development mode only). Uses a separate temporary database file `hisaab_selftest.db` (and DEV-17's copy `hisaab_selftest_copy.db`), deleted after the run; the user's data is never touched. 32 checks since D-122 (DEV-01 … DEV-19, AC-01 … AC-13).

| ID | Self-test |
|---|---|
| DEV-01 | Open database; report SQLite version; confirm ≥ 3.37 (STRICT support). |
| DEV-02 | Run all migrations on an empty database; check `user_version`, tables, triggers. |
| DEV-03 | `foreign_keys` is enabled. |
| DEV-04 | Insert valid income and expense; read back identical values (amount, date, note). |
| DEV-05 | Type mismatch rejected (`CATEGORY_TYPE_MISMATCH`). |
| DEV-06 | Amount 0, negative, decimal (REAL), and above maximum rejected. |
| DEV-07 | Invalid dates (`2026-02-30`, `2026-13-01`, `1999-12-31`) rejected. |
| DEV-08 | Archived category rejected for new transactions. |
| DEV-09 | Used category cannot be deleted; default category cannot be deleted. |
| DEV-10 | Category type change rejected. |
| DEV-11 | Budget history example (DATABASE_DESIGN.md §5.3) returns expected limits for each month. |
| DEV-12 | Partial unique indexes reject duplicate overall/category budget months; upsert works. |
| DEV-13 | Transaction rollback: a failing multi-step write leaves no partial changes. |
| DEV-14 | Close and reopen the temporary file; data still present. |
| DEV-15 | Reset procedure restores defaults, including the renamed-default edge case. *(Added with Reset all data in Phase 7, D-59, D-92.)* |
| DEV-16 | Integrity and foreign-key checks pass. |
| DEV-17 | Migration 2: fixed default ids, UUID v4 ids for new rows, and the pre-migration copy step (`VACUUM INTO ?`) on the phone's expo-sqlite, read back through `ATTACH`; an existing copy is kept. *(Phase 8, D-101.)* |
| DEV-18 | Deleting: a never-synced transaction is removed for good; a synced one is marked deleted, waiting to upload, and no longer read or counted. *(Phase 8, D-101.)* |
| DEV-19 | A held row (`local_only = 1`) cannot be released (`LOCAL_ONLY_KEPT`) and stays held when edited. *(D-122.)* |

Results are displayed on screen and recorded (screenshot + summary) in the phase test report. The same definitions (`src/dev/selfTests.ts`, `src/dev/adapterContract.ts`) also run in Jest against `node:sqlite` (`__tests__/db/selfTests.test.ts`).

## 5. Device testing workflow (Expo Go)

### 5.1 Setup (once, in Phase 1)

1. Install **Expo Go** from the Play Store on the Android phone.
2. Confirm the SDK version Expo Go supports matches the project ([TECH_STACK_AND_LIBRARIES.md §6](TECH_STACK_AND_LIBRARIES.md#6-expo-go-and-sdk-compatibility-policy)).
3. Connect the phone and PC to the same Wi-Fi network (or the PC to the phone's hotspot).

### 5.2 Daily workflow

1. In VS Code's terminal, start the development server (`npx expo start`).
2. Scan the QR code with Expo Go.
3. Edit code → the app reloads on the phone automatically (Fast Refresh).
4. If the phone cannot connect (common on university networks that isolate devices): use the phone's hotspot, or start the server in **tunnel** mode.

### 5.3 Development build — is one needed?

**No**, for every library selected for Version 1 (all are included in or compatible with Expo Go). A development build would only become necessary for a future library with custom native code (for example database encryption). The **release APK** in Phase 9 is built with EAS Build, which is different from a development build.

### 5.4 Test device record

Recorded in each test report: phone model, Android version, Expo Go version and SDK, app version/commit, theme, font size setting.

## 6. Defect management

| Severity | Definition | Example | Rule |
|---|---|---|---|
| Critical | Data loss/corruption, crash, wrong money calculation | Balance wrong after edit | Fix before the phase closes |
| High | Core feature unusable, no workaround | Cannot save expense | Fix before the phase closes |
| Medium | Feature works with a workaround or partly | Filter chip doesn't clear | Fix by Phase 9 |
| Low | Cosmetic | Misaligned icon | Fix if time allows |

Defects are logged as GitHub Issues (`bug` label + severity label) with steps to reproduce, expected vs. actual result, device details, and screenshot. Every fixed bug gets a regression test where automation is possible.

## 7. Test cases

Format: **ID · Requirement · Steps / input · Expected result**. Manual cases are run on the phone; cases marked **(A)** are also automated.

### 7.1 Onboarding (TC-ONB)

| ID | Req | Steps / input | Expected |
|---|---|---|---|
| TC-ONB-01 | FR-ONB-01, 03 | Fresh install / cleared data → open app | Welcome screen; 13 default categories exist (A) |
| TC-ONB-02 | FR-ONB-02 | Tap Get Started → close app → reopen | Home opens directly; Welcome not shown |
| TC-ONB-03 | FR-ONB-02 | After onboarding, run Reset all data → reopen | Welcome still not shown |

### 7.2 Dashboard (TC-DSH)

| ID | Req | Steps / input | Expected |
|---|---|---|---|
| TC-DSH-01 | FR-DSH-06 | No transactions | Balance Rs 0; empty state with tip about Other Income |
| TC-DSH-02 | FR-DSH-01, 02 | Add income Rs 50,000 (this month), expense Rs 1,250.50 (this month), expense Rs 3,000 (last month) | Balance Rs 45,749.50; month income Rs 50,000; month expenses Rs 1,250.50 (A) |
| TC-DSH-03 | FR-DSH-01 | Expenses exceed income by Rs 500 | Balance "−Rs 500" (U+2212 minus) in the Balance card's `onPrimary` colour (D-47) (A) |
| TC-DSH-04 | FR-DSH-03 | Add 7 transactions with different dates | Exactly 5 most recent shown, newest first; tap opens Edit |
| TC-DSH-05 | FR-DSH-04 | Overall budget Rs 10,000; expenses this month Rs 8,500 | Snapshot shows Rs 8,500 of Rs 10,000, 85 %, "Warning" |
| TC-DSH-06 | FR-DSH-07 | Edit a transaction amount, return to Home | All Home figures updated without restarting |
| TC-DSH-07 | FR-DSH-05 | Tap the floating Add button on Home and on Transactions | Add Transaction opens as a modal; closing returns to the same tab |

### 7.3 Transactions (TC-TXN)

| ID | Req | Steps / input | Expected |
|---|---|---|---|
| TC-TXN-01 | FR-TXN-01, 02 | Open Add | Type Expense; date Today; Save disabled/invalid until amount and category given |
| TC-TXN-02 | FR-TXN-01 | Add income Rs 25,000, Salary, today, note "November salary" | Saved; appears in Home and History with "+Rs 25,000" (A) |
| TC-TXN-03 | FR-TXN-01 | Add expense Rs 450, Transportation, yesterday, no note | Saved; date shown as "Yesterday"; note stored as NULL (A) |
| TC-TXN-04 | FR-TXN-03 | Select Food, then switch to Income | Category cleared; only income categories shown |
| TC-TXN-05 | FR-TXN-07 | Edit TC-TXN-03 amount to Rs 500 and date to 3 days ago | Changes saved; totals updated (A) |
| TC-TXN-06 | FR-TXN-07 | Edit a transaction whose category was archived | Archived category shown selected; save succeeds |
| TC-TXN-07 | FR-TXN-08 | Delete → Cancel | Transaction still exists |
| TC-TXN-08 | FR-TXN-08 | Delete → Delete | Transaction removed; totals updated (A) |
| TC-TXN-09 | FR-TXN-09 | Attempt to save expense with an income category directly through the service and through SQL | Rejected at service and database (`CATEGORY_TYPE_MISMATCH`) (A) |
| TC-TXN-10 | FR-TXN-11 | Save valid transaction | Toast shown; modal closes |
| TC-TXN-11 | — | Change amount, press Back | "Discard changes?" dialog |

### 7.4 Input validation (TC-VAL)

Requirements covered: FR-TXN-04 (amount), FR-TXN-05 (date), FR-TXN-06 (note), FR-TXN-10 (field-level messages; invalid data never saved). Budget amounts reuse these rules (FR-BUD-10).

| ID | Field | Input | Expected |
|---|---|---|---|
| TC-VAL-01 | Amount | empty | "Enter an amount." (A) |
| TC-VAL-02 | Amount | `0`, `0.00` | "Amount must be more than Rs 0." (A) |
| TC-VAL-03 | Amount | `0.01` | Accepted → 1 paisa (A) |
| TC-VAL-04 | Amount | `1,250.5` | Accepted → 125050 (A) |
| TC-VAL-05 | Amount | `12.345` | "Use at most 2 decimal places." (A) |
| TC-VAL-06 | Amount | `99999999.99` | Accepted (A) |
| TC-VAL-07 | Amount | `100000000` | "Amount can't be more than Rs 99,999,999.99." (A) |
| TC-VAL-08 | Amount | `-5`, `abc`, `1.2.3`, `.` | Rejected with a validation message (A) |
| TC-VAL-09 | Category | none selected | "Choose a category." (A) |
| TC-VAL-10 | Date | tomorrow (via service/test; picker blocks it) | "Date can't be in the future." (A) |
| TC-VAL-11 | Date | today; 2000-01-01; 2024-02-29 | Accepted (A) |
| TC-VAL-12 | Date | 1999-12-31; 2026-02-30 | Rejected (A) |
| TC-VAL-13 | Note | 200 characters | Accepted (A) |
| TC-VAL-14 | Note | 201 characters | Rejected / input stops at 200 (A) |
| TC-VAL-15 | Note | only spaces | Saved as no note (NULL) (A) |
| TC-VAL-16 | Money calc | 0.10 + 0.20 entered as two transactions | Total exactly Rs 0.30 (A) |

### 7.5 Categories (TC-CAT)

| ID | Req | Steps / input | Expected |
|---|---|---|---|
| TC-CAT-01 | FR-CAT-01 | Fresh database | 9 expense + 4 income defaults, in order (A) |
| TC-CAT-02 | FR-CAT-02 | Create expense category "Gym", icon, colour | Appears in pickers and list (A) |
| TC-CAT-03 | FR-CAT-03 | Create expense "gym" when "Gym" exists | Duplicate error (A) |
| TC-CAT-04 | FR-CAT-03 | Create income "Gym" when expense "Gym" exists | Allowed (A) |
| TC-CAT-05 | FR-CAT-03 | Name empty / 31 characters / "  Gym  " | Errors / trimmed to "Gym" (A) |
| TC-CAT-06 | FR-CAT-04 | Edit category screen | Type is read-only; database rejects type change (A) |
| TC-CAT-07 | FR-CAT-05 | Archive "Gym" | Hidden from Add pickers; old transactions still show "Gym" (A) |
| TC-CAT-08 | FR-CAT-05 | Restore "Gym" | Available again |
| TC-CAT-09 | FR-CAT-06 | Delete unused custom category | Deleted (A) |
| TC-CAT-10 | FR-CAT-06 | Delete used custom category | Blocked; "archive it instead" message (A) |
| TC-CAT-11 | FR-CAT-06 | Delete default category | Not offered; database rejects (A) |
| TC-CAT-12 | FR-CAT-07 | Archive category with active budget → confirm | Category archived; budget removed from current month; past months unchanged (A) *(Run in Phase 5, D-61.)* |
| TC-CAT-13 | FR-CAT-06 | Delete an unused custom category that has budget history | Blocked; "Has budget history — archive it instead." message; database rejects (D-53) (A) |

### 7.6 History (TC-HIS)

Fixture: 30 transactions across 3 months, both types, 6 categories, notes including "Uber", "uber eats", "Books".

| ID | Req | Steps / input | Expected |
|---|---|---|---|
| TC-HIS-01 | FR-HIS-01 | Open Transactions | Grouped by date, newest first, correct daily net totals (A) |
| TC-HIS-02 | FR-HIS-02 | Search "uber" | Both "Uber" and "uber eats" rows; nothing else (A) |
| TC-HIS-03 | FR-HIS-02 | Search a category name, e.g. "Educ" | All Education transactions (A) |
| TC-HIS-04 | FR-HIS-03 | Type = Income | Only income (A) |
| TC-HIS-05 | FR-HIS-04 | Categories = Food + Transportation | Only those two categories (A) |
| TC-HIS-06 | FR-HIS-05 | Last month | Only previous calendar month (A) |
| TC-HIS-07 | FR-HIS-05 | Custom range, start after end | Error; Apply disabled |
| TC-HIS-08 | FR-HIS-06 | Sort by highest amount | Descending amounts (A) |
| TC-HIS-09 | FR-HIS-07 | Expense + Food + This month + search "lunch" + oldest first | Exactly the matching rows in the right order (A) |
| TC-HIS-10 | FR-HIS-07 | Clear all | Default view restored |
| TC-HIS-11 | FR-HIS-08 | Filters with no matches; empty database | Correct, distinct empty states |
| TC-HIS-12 | FR-HIS-09 | 1,000 seeded transactions | Smooth scrolling; filter updates ≤ 500 ms *(Seeded, timed and removed from Diagnostics → Performance data; procedure and criteria P4-PERF-1…4 in D-67.)* |

### 7.7 Budgets (TC-BUD)

| ID | Req | Steps / input | Expected |
|---|---|---|---|
| TC-BUD-01 | FR-BUD-01 | Set overall budget Rs 20,000 | Card shows limit, spent, remaining (A) |
| TC-BUD-02 | FR-BUD-02 | Set Food budget Rs 8,000 | Row shown with progress (A) |
| TC-BUD-03 | FR-BUD-02 | Try to set budget on an income category | Not offered in UI; database rejects (A) |
| TC-BUD-04 | FR-BUD-06 | Food spent Rs 6,399 / 6,400 / 7,999 / 8,000 / 8,001 of Rs 8,000 | On track / Warning / Warning / Limit reached / Over budget (A) |
| TC-BUD-05 | FR-BUD-05 | Spent Rs 9,000 of Rs 8,000 | "Rs 1,000 over", Over budget colour + label |
| TC-BUD-06 | FR-BUD-03 | Budget set this month; view next month (simulated in test) | Same limit applies (A) |
| TC-BUD-07 | FR-BUD-04 | History fixture: Jan Rs 8,000; change in Mar to Rs 10,000 | Jan–Feb show Rs 8,000; Mar onward Rs 10,000 (A) |
| TC-BUD-08 | FR-BUD-04 | Remove budget in current month | No budget from this month; earlier months unchanged (A) |
| TC-BUD-09 | FR-BUD-07 | Overall Rs 20,000; expenses in a category without a budget | Included in overall spent (A) |
| TC-BUD-10 | FR-BUD-08 | Navigate to previous month | Read-only view with that month's limits and spending |
| TC-BUD-11 | FR-BUD-09 | Category budgets total Rs 25,000, overall Rs 20,000 | Informational notice shown; saving allowed |
| TC-BUD-12 | FR-BUD-10 | Budget amount 0 / 12.345 / too large | Same errors as TC-VAL (A) |

### 7.8 Reports (TC-REP)

| ID | Req | Steps / input | Expected |
|---|---|---|---|
| TC-REP-01 | FR-REP-01 | Week view on a Wednesday | Period is Monday–Sunday of that week (A) |
| TC-REP-02 | FR-REP-02 | Month with income Rs 50,000, expenses Rs 32,450 | Income, expenses, net Rs 17,550 (A) |
| TC-REP-03 | FR-REP-03 | 6-month data fixture | Bars for 6 months match SQL totals; months without data show zero (A) |
| TC-REP-04 | FR-REP-04 | Week with expenses on 3 days | 7 bars; 4 are zero (A) |
| TC-REP-05 | FR-REP-05, 06 | Expenses Food Rs 5,000, Transport Rs 3,000, Bills Rs 2,000 | Donut and list: 50 %, 30 %, 20 %; amounts sum to Rs 10,000 (A) |
| TC-REP-06 | FR-REP-07 | Period with no data | Empty state |
| TC-REP-07 | FR-REP-01 | Try to move past the current period | Next arrow disabled |
| TC-REP-08 | — | Tap category in list | Transactions tab filtered by that category and period |
| TC-REP-09 | NFR-10 | Screen reader on chart | Text summary is read |
| TC-REP-10 | FR-REP-08 *(stretch)* | 6-month fixture → trend line | Points equal monthly expense totals (A) — only if implemented |

### 7.9 Settings (TC-SET)

| ID | Req | Steps / input | Expected |
|---|---|---|---|
| TC-SET-01 | FR-SET-01 | Select Dark → close and reopen app | Dark theme persists |
| TC-SET-02 | FR-SET-01 | Select System; change phone theme | App follows phone |
| TC-SET-03 | FR-SET-03 | Reset → cancel at first or second dialog | Nothing deleted |
| TC-SET-04 | FR-SET-03 | Reset → confirm both | No transactions/budgets/custom categories; 13 defaults in original state; theme unchanged (A) |
| TC-SET-05 | FR-SET-03 | Rename defaults (incl. one to another default's original name), archive one → Reset | All defaults restored correctly (A) |
| TC-SET-06 | FR-SET-04 | Open About | Version and data-storage notice shown |
| TC-SET-07 | — | Release build | Diagnostics entry not visible |
| TC-SET-08 | FR-SET-02 | Settings → Manage categories | Manage Categories opens; Back returns to Settings |
| TC-SET-09 | FR-SET-05 *(stretch)* | Export CSV with a note starting with `=` | File shared; correct columns and rupee amounts; cell prefixed with `'` (A) — only if implemented |

### 7.10 Persistence (TC-PER)

| ID | Steps | Expected |
|---|---|---|
| TC-PER-01 | Add 3 transactions, a category, and a budget → swipe the app away from Recents → reopen | All data present and identical |
| TC-PER-02 | Same → Android Settings → Force stop → reopen | All data present |
| TC-PER-03 | Same → restart the phone → reopen | All data present |
| TC-PER-04 | Edit and delete transactions → reopen | Edits and deletions persisted |
| TC-PER-05 | Reload the app from the Expo developer menu | Data present |
| TC-PER-06 | Repeat TC-PER-01…04 on the release APK (Phase 10) | Data present |
| TC-PER-07 | Real-SQLite automated: write → close file database → reopen → read (A) | Identical data |

### 7.11 UI and non-functional (TC-UI, TC-NFR)

| ID | Req | Steps | Expected |
|---|---|---|---|
| TC-UI-01 | NFR-12 | Review each screen in Light and Dark | Matches UI_UX_AND_BRANDING.md; no hard-coded colours |
| TC-UI-02 | NFR-10 | Check text contrast with a contrast tool on screenshots | Meets §2.1 ratios |
| TC-UI-03 | NFR-11 | Set Android font size to largest | No clipped or overlapping text |
| TC-UI-04 | NFR-10 | Enable TalkBack; navigate Home and Add | All controls announced meaningfully |
| TC-NFR-01 | NFR-01 | Time adding an expense from app open | ≤ 15 s, ≤ 5 taps (excluding typing) |
| TC-NFR-02 | NFR-02 | Cold start on release APK (3 runs) | ≤ 3 s to interactive Home |
| TC-NFR-03 | NFR-07 | Airplane mode; use every feature | Everything works |
| TC-NFR-04 | NFR-16 | Simulate database error (test hook in development) | Friendly message; no crash |
| TC-NFR-05 | NFR-17 | PERF-1 (D-102): 1,000 test transactions; Diagnostics times each screen's database load (Home current and past month, Transactions, Budgets, Reports Month and Week, Manage Categories), 3 runs | Slowest run ≤ 300 ms for each *(Diagnostics → Time screen loads, `src/dev/screenTiming.ts`, D-103; logic tested in `__tests__/db/screenTiming.test.ts`.)* |
| TC-NFR-06 | NFR-17 | PERF-2: open each tab; change month on Home, Budgets, Reports; switch Week/Month | Real figures replace the placeholders within about 1 s (by eye); no freeze |
| TC-NFR-07 | NFR-17 | PERF-3 (automated): one save, edit or delete with data screens open | Each open data screen reloads exactly once *(`__tests__/reloads.test.tsx`: add, edit, delete, return to the foreground; nothing after closing without saving.)* |
| TC-NFR-08 | NFR-17 | PERF-4 (automated, real SQLite): `EXPLAIN QUERY PLAN` of every loader query with a date range or category | Uses an index; no full scan of `transactions` *(`__tests__/db/queryPlans.test.ts`; all-time reads exempt as listed in D-103.)* |
| TC-NFR-09 | NFR-17 | PERF-5: Diagnostics times the database part of saving a new transaction, 3 runs | Slowest run ≤ 300 ms *(the same step; the Rs 1 `[dev-timing]` expense is deleted again, D-103.)* |
| TC-NFR-10 | NFR-17, NFR-03 | PERF-6: repeat P4-PERF-2 and P4-PERF-3 (D-67) after migration 2 | No visible stutter; slowest history query ≤ 500 ms |

### 7.12 Accounts (TC-AUTH) — Phase 8, D-104, D-105, D-109

TC-AUTH-01 … 09 were run on Supabase (D-104, D-105, device-verified 18 November 2026). Since D-108/D-109 accounts use Firebase; the Firebase device cases are P8-F2-01 … 10 at the end of this section. They need the student's Firebase project (a Web app, the Email/Password sign-in method on, email enumeration protection on) and a `.env` with its four `EXPO_PUBLIC_FIREBASE_*` values; the automated parts run against a fake of the Firebase calls and, for the session, the real Firebase React Native build on an in-memory SecureStore with a fake Identity Toolkit (`authSession.test.ts`).

| ID | Req | Steps | Expected |
|---|---|---|---|
| TC-AUTH-01 | FR-AUTH-01 | Settings → Sign in or create account → Create account with a real email and an 8+ character password | "Check your email" card naming the address; the mode switches to Sign in; the email arrives |
| TC-AUTH-02 | FR-AUTH-01 | Sign in before confirming the email | "Confirm your email address first, using the link we sent you." |
| TC-AUTH-03 | FR-AUTH-01 | Confirm with the link, then sign in | Toast "Signed in"; back on Settings; "Signed in as" shows the email |
| TC-AUTH-04 | FR-AUTH-01, NFR-04 | Close the app, reopen; force-stop and reopen | Still signed in; no error |
| TC-AUTH-05 | FR-AUTH-01 | Sign in with a wrong password; with an invalid email; with an empty password | "Incorrect email address or password."; field messages; nothing sent for invalid input |
| TC-AUTH-06 | NFR-07, FR-AUTH-05 | Airplane mode: sign in; use the rest of the app; sign out | "Couldn't connect. Check your internet connection and try again."; everything else works; sign-out works offline |
| TC-AUTH-07 | FR-AUTH-05 | Sign out → Cancel, then Sign out → Sign out | Cancel changes nothing; then toast "Signed out", the signed-out row and caption; every transaction, budget and category unchanged |
| TC-AUTH-08 | NFR-10, NFR-11 | Light and dark theme, largest font, TalkBack on the Account screen (fields, eye button, mode switch) | Readable, nothing cut off; "Show password" / "Hide password" read out; errors announced |
| TC-AUTH-09 | NFR-08 | Run the app with no `.env` | No Account group in Settings; the app is unchanged and makes no network call |

**On Firebase (roadmap F2, D-109).** TC-AUTH-02 (sign-in before confirming) does not apply until email verification (F4): Firebase signs a new account in at once.

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-F2-01 | FR-AUTH-01 | Settings → Sign in or create account → Create account with a real email and an 8+ character password | Toast "Account created"; back on Settings; "Signed in as" shows the email; the account is listed in Firebase console → Authentication → Users |
| P8-F2-02 | FR-AUTH-01 | Sign out, then sign in with the same account | Toast "Signed in"; "Signed in as" shows the email |
| P8-F2-03 | FR-AUTH-01, NFR-04 | Close and reopen the app; force-stop and reopen; restart the phone | Still signed in after each; no error |
| P8-F2-04 | FR-AUTH-01 | Sign in with a wrong password; with an invalid email; with an empty password | "Incorrect email address or password."; field messages; nothing sent for invalid input |
| P8-F2-05 | FR-AUTH-01 | Create account with an address that already has one | "Couldn't create an account with this email. If you already have one, sign in."; stays on Create account with the email kept |
| P8-F2-06 | NFR-07, FR-AUTH-05 | Airplane mode: sign in; use the rest of the app; sign out | "Couldn't connect. Check your internet connection and try again."; everything else works; sign-out works offline |
| P8-F2-07 | FR-AUTH-05 | Sign out → Cancel, then Sign out → Sign out | Cancel changes nothing; then toast "Signed out"; every transaction, budget and category unchanged |
| P8-F2-08 | NFR-10, NFR-11 | Light and dark theme, largest font, TalkBack on the Account screen | Readable, nothing cut off; announced as before; the privacy line names Firebase (Google) |
| P8-F2-09 | NFR-08 | Run the app with no `.env` | No Account group in Settings; the app is unchanged and makes no network call |
| P8-F2-10 | D-109 (E2) | On the phone that was signed in on Supabase (TC-AUTH tests), install this version with the Firebase `.env` and open Settings | No error; signed out (the old Supabase session is not used and is removed) |

**Roadmap F3 (D-110).** Automated: sign-in accepts a password over 72 bytes and sends it unchanged; Create account still refuses one ("Password is too long."); `auth/password-does-not-meet-requirements` → "Choose a stronger password."; the Account screen in the Dark theme; the email kept after a failed sign-up.

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-F3-01 | FR-AUTH-01, D-110 | After F3: sign out and sign in; wrong password, invalid email, empty password; Create account with an address that has an account; optionally a wrong password of 80+ characters on Sign in and on Create account | As P8-F2-02, 04 and 05; the long password gives "Incorrect email address or password." on Sign in and "Password is too long." on Create account |

**Roadmap F4 (D-111).** Automated: the service sends the verification email after sign-up (an account is kept if it fails), resends it, asks Firebase again (`reload`), and sends the reset email with the same answer for every address; nothing is sent for an invalid email; the real Firebase build on the fake Identity Toolkit (`accounts:sendOobCode`) keeps the verified state after a restart offline; `useCooldown`; `ListRow` disabled; the Settings rows and the Account screen's Forgot password, in both themes.

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-F4-01 | FR-AUTH-04 | Signed in, unverified: Settings → Resend verification email | "Not verified", the rows and the caption; toast "Verification email sent"; the email arrives; the row waits 60 s, disabled |
| P8-F4-02 | FR-AUTH-04 | I've verified before opening the link; open it; I've verified; restart | "Not verified yet…"; then "Email verified", rows gone; still verified after the restart |
| P8-F4-03 | FR-AUTH-04 | Create account with a new ("+") address | "Account created"; Not verified; the verification email arrives on its own |
| P8-F4-04 | FR-AUTH-04 | Signed out: Forgot password? with the account's address; set a new password on Firebase's page; sign in with it and with the old one | The reset card; the button waits 60 s; the new password signs in; the old one is refused |
| P8-F4-05 | FR-AUTH-04 | Forgot password? with an address without an account; with an invalid email | The same card, no email; "Enter a valid email address." |
| P8-F4-06 | NFR-07 | Airplane mode: Resend, I've verified, Forgot password? | "Couldn't connect…" each time |
| P8-F4-07 | NFR-10, NFR-11 | Light/dark, largest font, TalkBack on the new rows, caption, button and card | Readable, nothing cut off; the waiting row read as disabled; the card announced |

### 7.13 Cloud Firestore set-up and rules — Rules Playground (roadmap F5, D-112)

**Creating the database** (Firebase console, checked against Firebase's documentation on 20 Nov 2026): **Databases & Storage → Firestore → Create database** → **Standard** edition (not Enterprise) → database ID **`(default)`** (the app uses the default database, and the free quota covers one database per project) → location **`me-central1` (Doha)** (as planned; the database was actually created in `nam5`, United States — Central multi-region — D-125) → **production mode** → Create. If the location cannot be chosen (the project's default Google Cloud location is already set) or the console asks for billing, stop: nothing is created. The location cannot be changed afterwards. No index is needed (the sync's `syncedAt` query uses the automatic single-field index). Leave App Check enforcement off.

**Rules:** Rules tab → replace everything with `firestore.rules` → run the cases below in **Rules Playground** (it tests the rules in the editor) → **Publish** (changes can take about a minute to apply).

**What the Playground can and cannot show.** Every write the rules allow must carry `syncedAt` equal to the server's time of the write, which the Playground cannot produce, so **every simulated create or update is refused whatever its fields** — a Playground "Deny" for a write proves nothing about the field checks, and whether it can set the `email_verified` claim is not documented. The Playground therefore covers **ownership: reads, deletes and refused paths** (below). The rest is checked elsewhere:

- **accepted writes** — by the app's own sync on the phone (§7.14, P8-F7-01: a wrongly refused write shows "Couldn't sync");
- **refused bad data** (amounts, dates, notes, names, ids, extra or missing fields, versions, verified email) — **not tested until the emulator tests** (`@firebase/rules-unit-testing`, Phase 9, D-112 (6)); the app never sends such data, so the phone tests do not reach these rules.

For the cases below, first add one test document in **Data** (the console writes as an administrator): `users/test-owner/transactions/11111111-1111-4111-8111-111111111111` with `type` "expense", `amountMinor` 45000 (number), `categoryUid` "626409fb-058c-4d1c-88c9-b81f33ec21e2", `date` "2026-11-20", `note` null, `createdAt`/`updatedAt` "2026-11-20T10:00:00.000Z", `deletedAt` null, `version` 1 (number), `syncedAt` (timestamp, any). Afterwards delete it **and check that no `users/test-owner` document or subcollection is left**. Authenticated cases: provider *password*, Firebase UID `test-owner`.

| ID | Simulation | Path | Change | Expected |
|---|---|---|---|---|
| P8-F5-01 | get | `users/test-owner/transactions/1111…` | — | **Allow** |
| P8-F5-02 | get | same | UID `someone-else`; then unauthenticated | **Deny** (both) |
| P8-F5-03 | get | `users/test-owner`; `users/test-owner/notes/4444…` | — | **Deny** (both) |
| P8-F5-04 | delete | `users/test-owner/transactions/1111…` | UID `someone-else`; then unauthenticated | **Deny** (both) |
| P8-F5-05 | delete | same | UID `test-owner` | **Allow** |
| P8-F5-14 | get | `users/test-owner/budgets/overall_2026-11` | UID `someone-else` | **Deny** |

Cases P8-F5-06 … 13 of the earlier draft (writes with bad fields) are **moved to the emulator tests**: in the Playground they would be refused for the server-time reason alone.

**Automated consistency check (24 Nov 2026):** `__tests__/db/firestoreRulesConsistency.test.ts` runs the real sync on real SQLite into the fake cloud and compares every uploaded document with `firestore.rules` read as **text**: each rule's `hasExactly` field list (plus `syncedAt`, added by the Firestore adapter), the fixed default-category ids, the budget document ids, the colours and the name, note and amount limits. It catches the app and the rules drifting apart. It does **not** show that Firestore enforces the rules.

**Emulator tests: prepared, not set up, not run.** Each step needs the student's approval:
1. A Java runtime on the PC (JDK 21 suggested for the Firestore emulator), outside the project.
2. Dev dependencies `firebase-tools` (the Firebase CLI with the emulator) and `@firebase/rules-unit-testing`; their versions are chosen and checked against `firebase` 13.1.0 at install time and recorded in TECH_STACK_AND_LIBRARIES.md §7.
3. A `firebase.json` that only points the emulator at the rules: `{ "firestore": { "rules": "firestore.rules" }, "emulators": { "singleProjectMode": true, "firestore": { "port": 8080 } } }`. Nothing is deployed: no `firebase deploy`, and a `demo-` project id runs offline without signing in.
4. A separate Jest project `rules` (`__tests__/rules/*.test.ts`) and a script such as `"test:rules": "firebase emulators:exec --only firestore --project demo-penny-pilot \"jest --selectProjects rules\""`, kept out of `npm run check` because it needs Java.
5. Cases: the ownership cases P8-F5-01 … 05 and 14, and every refusal listed above (amounts, dates, notes, names, ids, extra or missing fields, versions, the server time, a verified email). Each refusal is paired with the same write made valid and accepted, so the refusal is shown to come from the field being checked.

### 7.14 Cloud sync, account deletion and JSON export (roadmap F6–F10, D-113 … D-116)

**Automated:** `__tests__/db/sync.test.ts` (real SQLite, a fake cloud with the rules' version check: first upload in the documented layout and never twice; a fresh phone and a reinstall get every record with defaults matched; first sign-in merges; edits, deletions, two edits (later wins, counted), edit over deletion, duplicate category names, one budget per month, archived categories, a deleted category in use, Reset all data, invalid and waiting documents, offline and a lost reply, 1,000 transactions, the account claim, detaching, migration 3); `accountDeletion.test.ts`; `jsonExport.test.ts`; `schema.test.ts` (migration 3 SQL = §8.5); `firestoreCloudStore.test.ts`, `firestoreClient.test.ts`, `SyncProvider.test.tsx`, `syncStatusText.test.ts`, `validation/sync.test.ts`; `authService.test.ts` and `authSession.test.ts` (re-authentication and deletion on the real Firebase build); route tests in `__tests__/account.test.tsx` and `__tests__/settings-export.test.tsx`.

**On the phone** (needs the database and published rules of D-112, a verified account, and for P8-F7-03 a second phone or a reinstall):

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-F6-01 | NFR-05, D-113 | Update the app on the phone that has data (migration 3); open every tab; Diagnostics | Figures unchanged; no error; Diagnostics all pass |
| P8-F7-01 | FR-SYNC-01 | Verified account: **log out and log in once** (so the sign-in token carries the verification the rules check) → Settings → Sync now | "Synced"; row shows "Synced <date, time>"; Firebase console → Firestore → `users/<uid>/categories`, `transactions`, `budgets` hold the records |
| P8-F7-02 | FR-SYNC-01 | Add, edit and delete a transaction; wait about 10 seconds (or Sync now) | The console shows the change (`version` up by 1; a deletion has `deletedAt`) |
| P8-F7-03 | FR-SYNC-03, 04, FR-BAK-01 | Reinstall Expo Go (or a second phone) → log in with the same account. Reinstalling erases all of Expo Go's data on that phone (the guest's, other accounts' and records kept on this phone only) | All transactions, categories (renamed defaults included) and budgets come back |
| P8-F7-04 | FR-SYNC-02 | Two phones (or reinstall + one): edit the same transaction differently on both, sync both | Both show the later edit; the toast mentions 1 record changed on two phones |
| P8-F7-05 | NFR-07 | Airplane mode: add a transaction; Sync now; then online again | "Offline · will try again"; the app works; later the change uploads |
| P8-F7-06 | D-113 | Unverified account | Row "Verify your email to sync", disabled; nothing in the console |
| P8-F8-01 | FR-AUTH-05, D-114 | Log out | Data stays on the phone with that account (D-122: logging in again shows it); the console still has the cloud copy |
| P8-F8-02 | D-114 | Another account signs in on the same phone | Row "Off for this account" and the caption; nothing uploaded to the other account |
| P8-F8-03 | FR-SET-03, D-114 | Signed in: Reset all data (the dialog mentions the cloud copy); sync | Phone reset; the console's documents are marked deleted; defaults restored |
| P8-F9-01 | FR-AUTH-06 | **A test account only:** Settings → Delete account → wrong password → Delete | "Incorrect email address or password."; nothing deleted |
| P8-F9-02 | FR-AUTH-06 | Same test account: correct password → Delete | "Account deleted"; back on Settings as the guest; the console shows no `users/<uid>` documents and no user in Authentication; the account's file stays on the phone but is never opened again (D-122) |
| P8-F9-03 | NFR-07 | Airplane mode: Delete account | The offline message; the account still exists |
| P8-F10-01 | FR-SET-05 | Settings → Export JSON → save or share | `penny-pilot-data-<date>.json` (D-124; earlier `hisaab-data-…`) opens as text with the format header, categories, transactions and budgets; Export CSV still works |
| P8-F10-02 | NFR-10, NFR-11 | Light/dark, largest font, TalkBack on the new rows and the Delete account screen | Readable; statuses read as words; disabled rows announced as disabled |

**P8-F7-03, one-phone variant (temporary slug; approved by the student 25 Nov 2026).** Expo Go keeps the app's on-phone data under the `slug` in `app.json` (the normal app's slug is `pennypilot` since D-128; D-120 kept `hisaab` until then, and that data area stays separate). A different slug gives the app a new data area, the state the app sees after a reinstall, while the real data stays under `pennypilot`. That the new area is **completely empty** (SQLite and SecureStore) is an assumption, checked by step 3 before anyone signs in. Use the **test** account only; the main account's cloud copy is not involved. On the empty area `hisaab.db` has no owner, so the account opens a new `hisaab-account-<uid>.db` that starts with the defaults and fills by download (D-122) — the path of a real reinstall on the current code.

| # | Who | Steps | Expected |
|---|---|---|---|
| 1 | Student | Normal app (slug `pennypilot`; `hisaab` before D-128): log in with the test account; its data includes a renamed default category, a custom category, transactions in at least two months, a budget and one deleted transaction. Sync now; Export JSON and keep the file off the phone; note Home's figures for the current month; log out | "Synced"; the export is the reference |
| 2 | Claude | Set `"slug": "hisaab-f7-03"` in `app.json`, **temporarily — never committed** | — |
| 3 | Student | `npx expo start --clear`; open the app in Expo Go | **Welcome** (a fresh install). Home or a signed-in account instead: **stop**, the area is not empty; step 7 at once |
| 4 | Student | Log in with the test account; wait for the automatic sync; Sync now once more | "Synced"; no error |
| 5 | Student | Compare with step 1: Export JSON (counts and names), the renamed default's name, the deleted transaction, the budget, Home's figures for the current month | All equal; the deleted transaction absent; nothing duplicated after the second sync |
| 6 | Student | Log out. **Do not use Reset all data in this copy while signed in**: it would also clear the test account's cloud copy (D-114) | Welcome |
| 7 | Claude | `git checkout -- app.json`; `git status` clean | Slug `pennypilot` again (`hisaab` before D-128) |
| 8 | Student | `npx expo start --clear`; open the app | The normal app exactly as before: same profile, data and theme |

Differences from a reinstall: Expo Go itself is not reinstalled — only the app's data area is new, which is what FR-SYNC-03 depends on. A copy of the test account's data stays in Expo Go's storage under `hisaab-f7-03` (not encrypted, like all local data) until Expo Go's storage is cleared. It does not replace P8-F7-04 (two phones). The result is recorded as P8-F7-03 with "one-phone variant (temporary slug)".


### 7.15 Account deletion recovery (D-123)

**Automated:** `__tests__/db/accountDeletion.test.ts` (real SQLite, the fake cloud: success; wrong password; no confirmation; offline in each collection and part-way; Try again; a legacy started marker; the app stopped before any delete, during transactions, budgets and categories, after the cloud copy, and after Firebase deleted the account — each followed by opening the file again; recent sign-in once and twice; account failures never taken for a deletion; waiting for a running sync; another phone uploading during the deletion, documents that keep appearing, and a document uploaded after the last check (the known limitation); held rows, guest and other-account files untouched; Keep my account after a partial and a complete deletion, a deletion not yet uploaded, another phone's deletion, another phone editing or deleting during the restore, a deletion after the restore, repeating the restore, a missing and a newer cloud document, an earlier uploaded deletion, the app stopped during the restore, offline, unverified, held rows and ids), `__tests__/db/sync.test.ts` (`decide` and two phones for documents deleted and created again), `src/features/sync/services/syncGate.test.ts`, `src/providers/SyncProvider.test.tsx` (gate, remount, paused while a stage is set), `__tests__/account.test.tsx` and `__tests__/profiles.test.tsx` (the Settings card, Try again, Keep my account with its progress dialog, failures, dark theme; the marker kept after sign-in).

**Deletion and restore one at a time:** `accountDeletion.test.ts` (Keep my account while a deletion runs, a deletion while the restore runs, two restores at once, Keep after a finished deletion, the gate free again afterwards), `syncGate.test.ts` (`tryExclusive`) and `__tests__/account.test.tsx` (Back from Try again, then Keep my account).

**On the phone** (a **test** account only — never the main account; two phones for P8-D123-06):

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-D123-01 | FR-AUTH-06 | Test account with data: Delete account → password → Delete | "Account deleted"; console: no `users/<uid>` documents and no user in Authentication |
| P8-D123-02 | NFR-07, D-123 | Test account: start Delete account, switch on airplane mode while "Deleting your account…" shows | Offline message; Settings shows "Account deletion didn't finish"; Sync now reads "Paused" |
| P8-D123-03 | D-123 | Same: Try again (password and dialog again) | "Account deleted"; console empty |
| P8-D123-04 | D-123 | Test account: interrupt as in 02, then Keep my account → Keep account | The progress dialog; Back does nothing; "Account kept…"; console: every record back; Sync now works again |
| P8-D123-05 | D-123 | Test account: start Delete account, then force-stop the app from Android's recent apps; open it again | Signed in: Settings shows the card; nothing synced meanwhile; no record missing on the phone |
| P8-D123-06 | D-123 | Two phones, same test account: phone B edits a transaction while phone A runs Keep my account; sync both | Both show the later edit |
| P8-D123-07 | D-123 (8) | After P8-D123-01 on a phone that was offline while deleting the account elsewhere: open it online | Signed out (Firebase's own sign-out); the account's file is not opened |
| P8-D123-08 | NFR-10, NFR-11 | Light/dark, largest font, TalkBack on the card, its dialogs and the Delete account texts | Readable; header announced; buttons labelled; nothing cut off |
| P8-D123-09 | D-123 | Test account with a stage set (as in 02): Try again → password → Delete; while "Deleting your account…" shows, Android Back, then Keep my account → Keep account | "Your account deletion or restore is still running. Wait for it to finish."; no progress dialog stays open; the deletion then ends as usual ("Account deleted", console empty) |

**Automated half of P8-D123-07 (24 Nov 2026):** `src/features/auth/services/authSession.test.ts` uses the real Firebase React Native SDK with a fake Identity Toolkit. An account deleted elsewhere while the phone was closed stays signed in when the app opens offline, and is signed out by Firebase's own account lookup (`USER_NOT_FOUND`) when it opens online. This is not a device result.

**P8-D123-07, one-phone variant (Firebase console): procedure approved by the student on 25 Nov 2026, as amended below. Run on 25 Nov 2026 after the student confirmed the test account and approved it: Pass, reported by the student (`docs/test-reports/phase-8.md`) — not supported by the PC's Expo logs; rerun pending (note of 26 Nov 2026).** It replaces "the account is deleted on another phone" with the Firebase console. **It permanently deletes a test account and its cloud data. Never the personal account.** The phone sees the same server state as after a deletion on another phone; the stopped-deletion stages are not involved, because nothing is deleted from this phone.

**Amended on 25 Nov 2026** (from the first proposal of 24 Nov 2026): step 1 checks that the UID belongs to the test address and forbids any change until step 7; step 4 is look-only; steps 7 and 8 are new; the pass and fail criteria cover them. Reason: a normal sync uploads only rows with a change waiting (`change_rev > synced_rev`), and recreating missing cloud documents (`fillGaps`) runs only from Keep my account, so with no change waiting a sync started with the old session before Firebase's sign-out can only download. A change made offline would wait to upload, and the deleted user's ID token stays valid for up to about an hour (D-123 known limitation), so it could recreate documents under `users/<test uid>`.

| # | Who | Steps | Expected |
|---|---|---|---|
| 1 | Student | Phone: a verified **test** account with a few records; Settings → Sync now. **From here until step 7, change nothing on the phone.** Console → Authentication → Users: note the test account's User UID and **check that the email next to it is the test address** | "Synced …"; the UID noted and matched to the test address. Any doubt about the account: **stop** |
| 2 | Student | Phone: swipe the app away from Recent apps; Airplane mode **on** | — |
| 3 | Student | Console: Firestore → Data → `users/<test uid>` → delete `transactions`, then `budgets`, then `categories` (the app's order); then Authentication → Users → the test user → **Delete account** | The three collections and the user are gone in the console |
| 4 | Student | Phone, offline: open the app and **only look** — Home, Transactions, Settings. **No add, edit or delete; no Sync now** | Still signed in as the test account; every record there; no error |
| 5 | Student | Phone: swipe the app away; Airplane mode **off**; open the app | — |
| 6 | Student | Watch for about a minute; if still signed in, swipe the app away and open it once more | Signed out by Firebase (Welcome, or Settings as the guest); none of the test account's records shown; no error |
| 7 | Student | Console → Firestore → `users/<test uid>` | **Empty**: nothing was uploaded |
| 8 | Student | Phone: Log in with the test account's email and password | Refused (the account no longer exists); the guest's data unchanged |

**Pass:** steps 4, 6, 7 and 8 as expected. **Fail:** still signed in after the second opening in step 6; an error screen; the test account's records shown to the guest; anything written under `users/<test uid>`; or a successful login in step 8.

**Afterwards:** the phone keeps the deleted account's file. It is never marked deleted (an Auth error is never taken as proof of a deletion, D-123 (8)) and never opened again, unreachable like a deleted account's file (D-122); recorded as observed, not as a defect. For later tests, create a new test account (the same email can be used again once the old account is deleted). P8-D123-06 stays open: it needs two phones editing at the same time.

**P8-D123-06, one-phone variant (two temporary slugs): procedure approved by the student on 25 Nov 2026; run attempted on 25 Nov 2026 and stopped without a result** (`docs/test-reports/phase-8.md`). A rerun uses two new slugs and a new test account, and before each scan confirms the slug the running server serves (its manifest) and afterwards the app load in Expo's log. Two Expo Go data areas on the same phone stand in for phones A and B (the temporary-slug method of P8-F7-03 and P8-D122-01): each slug has its own database and session, both sign in to the same **new** test account, and Claude switches the project's slug between them. Both run the current build from the project folder, so there is no worktree and no install. It checks that another phone's edit, made while A's account deletion is stopped, survives A's **Keep my account**: the restore downloads it first, and its gap-filling (`fillGaps`) only creates documents that are missing (base version 0), so it never overwrites B's edit. **Not covered:** B uploading *during* the restore itself — that interleaving needs a test hook and stays covered by `accountDeletion.test.ts` ("phone B edits while the restore runs"). A's deletion goes transactions → budgets → categories, so by step 3 X's cloud document may already be gone; B's edit then uploads over a missing or deleted document, which is the conflict the automated test checks. If the deletion is not interrupted in time the test account is deleted: only test data is lost, and the run gives no result. Never the main account.

| # | Who | Steps | Expected |
|---|---|---|---|
| 1 | Claude, then Student | Claude sets `"slug": "hisaab-d123-06a"` in `app.json` (**temporary — never committed**). Student: `npx expo start --clear`; open; Create account with a **new** test address; verify; add two transactions, one with the note **"X"**; Sync now | Welcome first (an empty area; anything else: **stop**); then "Synced" |
| 2 | Claude, then Student | Stop Expo; Claude sets `hisaab-d123-06b`. Student: start; open; Welcome → **Log in** with the same account; Sync now | Both transactions downloaded, X among them |
| 3 | Claude, then Student | Stop Expo; Claude sets `hisaab-d123-06a`. Student: open; Settings → Delete account → password → Delete; switch Airplane mode **on** while "Deleting your account…" shows (as P8-D123-02) | The offline message; Settings shows "Account deletion didn't finish". "Account deleted" instead: **stop**, no result |
| 4 | Student, then Claude | Swipe the app away; Airplane mode **off**. Stop Expo; Claude sets `hisaab-d123-06b` | — |
| 5 | Student | Open (B): change X's note to **"X (B)"**; Sync now | "Synced" |
| 6 | Claude, then Student | Stop Expo; Claude sets `hisaab-d123-06a`. Student: open (A, online): the card is still there; **Keep my account → Keep account** | The progress dialog; "Account kept…" |
| 7 | Student | A: Sync now; open the transactions | "Synced"; **X reads "X (B)"**; both transactions there |
| 8 | Claude, then Student | Stop Expo; Claude sets `hisaab-d123-06b`. Student: open (B); Sync now | **X reads "X (B)"**; the same records as A |
| 9 | Student | Firebase console → Firestore → `users/<test uid>/transactions` | Both documents live; X's note "X (B)" |
| 10 | Claude, then Student | Claude: `git checkout -- app.json`; `git status` clean. Student: `npx expo start --clear`; open | Slug `pennypilot` (`hisaab` before D-128); the normal app exactly as before |

**Pass:** steps 3, 6, 7, 8 and 9 as expected. **Stop without a result** if step 1 does not show an empty area, or step 3 ends in "Account deleted". Limits: two data areas are not two devices and never run at the same time; B's edit comes before the restore, not during it; Airplane mode is phone-wide, so it is on only in step 3; Expo Go keeps both data areas until its storage is cleared; the test account remains afterwards, with its data restored. Recorded as "one-phone variant (two temporary slugs)".

### 7.16 Rebrand to Penny-Pilot (D-120)

**Automated:** `src/theme/contrast.test.ts` (the documented ratios for the new palette, both themes), `src/theme/colors.test.ts`, `src/components/common/common.test.tsx` (a long category name hyphenates), and the route tests that show the app name.

**On the phone** (Expo Go shows its own launcher icon and package, so P8-D120-05 needs a development or release build):

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-D120-01 | D-120 (1) | Open Home, Settings, About, Log in, Create account, Delete account (test account) and, after Log out, Welcome | "Penny-Pilot" wherever the app's name appears; "Hisaab" in none of the app's texts |
| P8-D120-02 | D-120 (3), NFR-10 | Light and Dark theme: Home, Transactions, Budgets, Reports, Settings, a dialog and a toast | The navy and amber palette; amounts, buttons, chips and captions readable; nothing faint |
| P8-D120-03 | D-120 (6), NFR-11 | Manage Categories and the Add Transaction category grid, with a long name (e.g. "Transportation"), at the default and the largest font size | A long name breaks with a hyphen or fits; never split mid-word without one |
| P8-D120-04 | D-120 (5) | After installing this build over the previous one: the data, the theme, the signed-in account; Export CSV and Export JSON | Data, theme and sign-in unchanged (the slug is kept, so Expo Go keeps the data); file names `penny-pilot-transactions-*.csv` and `penny-pilot-data-*.json` (renamed by D-124; the contents are unchanged). **Slug expectation superseded by D-128 (26 Nov 2026):** the slug is now `pennypilot`, so Expo Go opens a new data area; see P8-D128-01 and 02 (§7.23) |
| P8-D120-05 | D-120 (2), (4) | **Development or release build only (Phase 10):** launcher icon, adaptive icon, splash in both themes, the installed package | The supplied coin logo; splash on navy `#0A1230` in both themes; package `com.ziaships.pennypilot` |

**P8-D120-05: build requirements (checked 24 Nov 2026; nothing installed or built).** Expo Go shows its own launcher icon, so this test needs an installable build of the app. This PC has no `eas.json`, no Android SDK and no JDK, so neither way of building is possible yet. Each needs the student's approval:
- **EAS cloud build** (Phase 10's plan): a free Expo account; `eas-cli`, run with `npx` rather than added to the project; `eas init`, which writes the project's id into `app.json`; an `eas.json` with an internal APK profile, for example `"preview": { "distribution": "internal", "android": { "buildType": "apk" } }`; and the four `EXPO_PUBLIC_FIREBASE_*` values as EAS environment variables. `.env` is git-ignored and is not uploaded to the build, so without those values the build has no accounts. Installing the APK from the build page on the student's own phone is not publishing.
- **Local build:** a JDK and the Android SDK on the PC, then `npx expo prebuild` (which creates an `android/` folder in the repository) and `npx expo run:android --variant release`.

A development build (`expo-dev-client`) is not needed for this test.

### 7.17 Welcome with accounts, guest mode and Log out (D-121)

**Automated:** `__tests__/account.test.tsx` ("Welcome and the account (D-121)"), `__tests__/welcome.test.tsx`, `__tests__/navigation.test.tsx`, `src/features/settings/services/settingsService.test.ts`.

**On the phone** (test accounts only — never the main account):

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-D121-01 | FR-ONB-01, D-121 (2) | Signed out, with `.env`: close and reopen the app | Welcome: logo, "Penny-Pilot", "Every rupee, accounted for.", **Log in**, **Create account**, **Continue without account**, caption "Without an account, your data stays on this phone. You can log in or create an account later in Settings." |
| P8-D121-02 | FR-AUTH-01, D-121 (3) | Welcome → Log in → log in with a verified test account | The Log in screen opens (D-124); after logging in Home opens; Back does not return to Log in or Welcome |
| P8-D121-03 | FR-AUTH-01, D-121 (3) | Welcome → Create account with a new test address | The Create account screen opens (D-124); after creating it Home opens |
| P8-D121-04 | FR-ONB-02, D-121 (4) | Welcome → Continue without account; open Settings | Home; Settings shows **Log in** and **Create account**; no data deleted |
| P8-D121-05 | D-121 (1) | Signed in: close and reopen; force-stop and reopen | Home directly, no Welcome |
| P8-D121-06 | FR-AUTH-05, D-121 (4) | Settings → Log out → Cancel; then Log out → Log out | Cancel changes nothing; dialog "Log out?" · "Your data stays on this phone."; the row reads "Logging out…"; toast "Logged out"; Welcome shows |
| P8-D121-07 | D-121 (3), D-105 | Guest: Settings → Log in → log in | Back on Settings, signed in (not Home) |
| P8-D121-08 | D-121 (2) | Start Metro with `EXPO_NO_DOTENV=1` (`.env` not moved or edited) and log out first | Welcome offers only **Continue without account**, caption "Your data stays on this phone." |
| P8-D121-09 | NFR-10, NFR-11 | Light and Dark, the largest font, TalkBack on Welcome | Readable, nothing cut off; the logo is skipped by TalkBack; the name is read as a header; the three buttons are labelled |

### 7.18 Guest data protection and profile isolation (D-122)

**Automated:** `__tests__/db/migration004.test.ts`, `src/db/profileDatabase.test.ts`, `src/db/trackedClient.test.ts`, `src/components/common/ProfileStatusView.test.tsx`, `__tests__/db/heldRecords.test.ts`, `__tests__/heldRecords.test.tsx`, `__tests__/profiles.test.tsx`, `__tests__/profileQueue.test.tsx`, `__tests__/db/lintRules.test.ts`, DEV-19 in `selfTests.test.ts`.

**On the phone.** Before starting: with the main account signed in, Sync now, then Export JSON and Export CSV and keep the files off the phone (the counts are the reference for P8-D122-04). Use two verified **test** accounts, A and B; the main account is only signed in to check that its data is unchanged. The cases assume the phone's `hisaab.db` belongs to the main account (the state after P8-F7-03).

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-D122-01 | D-122 (1), (4) | Main account signed in: Settings → Log out | Welcome shows the note "Data from your account stays with that account. Log in to see it." |
| P8-D122-02 | D-122 (1) | Continue without account; look at Home and Transactions; then Log in from Settings with the main account and Log out again | The guest starts empty (13 default categories, no transactions); none of the main account's records; the Welcome note does not show again |
| P8-D122-03 | FR-SYNC-03, D-122 (1) | As the guest add a transaction; then log in with test account A and Sync now | A sees none of the guest's records (it starts with the defaults and fills by download); console: the guest's transaction is not under A's `users/<uid>` |
| P8-D122-04 | D-122 (1) | Log out of A; log in with the main account | The main account's records equal the counts exported before the test; neither the guest's nor A's records appear |
| P8-D122-05 | D-122 (2) | Switch profiles from Settings (log in, log out) and from Welcome | "Opening your data…" with a spinner while it switches; Back does nothing meanwhile; lands on Settings (logged in from Settings), Home (from Welcome), Welcome (after Log out) |
| P8-D122-06 | D-122 (1) | Change the theme, then log in and out | The theme stays the same in every profile |
| P8-D122-07 | D-122 (6), FR-SET-03 | As the guest: Reset all data; then log in with the main account | Only the guest's data is reset; the main account's records are unchanged |
| P8-D122-08 | D-122 (3), (4) | **Only if the phone held records at the upgrade** (Settings shows "N records stay on this phone only."): open one; delete one that was uploaded before | The caption "This record stays on this phone only. Changes aren't synced."; the delete dialog says "This deletes it on this phone only. A copy may remain in your cloud copy and on your other phones."; toast "Deleted on this phone only". If nothing is held: not applicable (covered by the automated held-record tests) |
| P8-D122-09 | D-122 (6) | Diagnostics → Run database self-tests | All pass, including DEV-19 |
| P8-D122-10 | D-122 | Repeat P8-F7-01 … 06, P8-F8-01 … 03, P8-F9-01 … 03 and P8-F10-01 … 02 (§7.14) with test account B | As in §7.14, except where D-122 supersedes D-114: another account has its own file, so P8-F8-02's "Off for this account" no longer applies |
| P8-D122-11 | NFR-10, NFR-11 | Light and Dark, the largest font, TalkBack on the loading view, the Welcome note and (if any) the held-record caption and Settings count | Readable; the loading view is announced as progress; nothing cut off |

**P8-D122-01 (and optionally P8-D122-08 and the Welcome-note part of P8-D122-11), one-phone variant (old build + temporary slug): procedure approved by the student on 25 Nov 2026. Run on 25 Nov 2026: P8-D122-01 Pass, P8-D122-08 Pass in part, the P8-D122-11 note part Pass, reported by the student — not supported by the PC's Expo logs; rerun pending (note of 26 Nov 2026) (`docs/test-reports/phase-8.md`; in step 0b Claude copied `.env` on the student's instruction).** The note shows only when `hisaab.db` belongs to an account and the device setting `profile_notice_shown` is not yet saved. On the current code `hisaab.db` never gets an owner — an account's records go to `hisaab-account-<uid>.db`, which names its owner from the start (`ProfileDatabaseProvider`) — so only data synced **before D-122** makes the note appear. On the student's normal app it was most likely shown, unobserved, at the first logout on 24 Nov 2026, and the setting is saved; clearing it would need Reset all data while signed in as the main account, which also clears the main account's cloud copy. The variant recreates pre-D-122 data in a fresh Expo Go data area: the last commit before D-122, **`22ec447`** (migrations 1–3; a verified account's first sync claims `hisaab.db`, D-113), runs from a `git worktree` outside the project folder with a temporary slug; then the current build opens the **same** slug, so migration 4 runs on real old data. It also exercises the D-122 upgrade (migration 4) on a device, so far covered by automated tests only. Use a **new** test account, created in step 2; never the main account.

| # | Who | Steps | Expected |
|---|---|---|---|
| 0a | Claude | `git worktree add ..\pp-pre-d122 22ec447` (next to the project, outside the repository); `npm ci` there | Installed. Repeated npm network errors: **stop** and report |
| 0b | Student | Copy `.env` into `..\pp-pre-d122\` (Claude does not copy or read it) | The old build can reach Firebase |
| 0c | Claude | In the worktree only: `"slug": "hisaab-d122-01"` in its `app.json` | — |
| 1 | Student | Stop any Expo server; in `..\pp-pre-d122`: `npx expo start --clear`; open in Expo Go | The old first-launch screen (an empty data area). Data or a signed-in account instead: **stop** |
| 2 | Student | Get started; Settings → Account → Create account with the new test address; verify the email (Settings → I've verified my email); add 2–3 transactions; Sync now | "Synced": the old build has given `hisaab.db` to the test account |
| 3 | Student | *Optional, for P8-D122-08:* Airplane mode **on**; add one transaction; swipe the app away; keep Airplane mode on | One change waiting to upload |
| 4 | Student, then Claude | Stop the Expo server. Claude sets `"slug": "hisaab-d122-01"` in the **project's** `app.json` (**temporary — never committed**) | — |
| 5 | Student | In the project: `npx expo start --clear`; open the app | Still signed in as the test account with its records (migration 4 ran on the old data). Welcome or an empty app instead: the data area differs — **stop**, step 10 at once |
| 6 | Student | *Only after step 3:* Settings; open the held transaction; Airplane mode off; Sync now | "1 record stays on this phone only."; the caption "This record stays on this phone only. Changes aren't synced."; the held record never uploads. **This record was never uploaded, so its delete dialog is the ordinary "This can't be undone."** — the special dialog and toast of P8-D122-08 need a held record that was uploaded before (corrected 25 Nov 2026; see the P8-D122-08 variant below) |
| 7 | Student | Settings → Log out → Log out; check the screen at the largest font and with TalkBack | **Welcome shows the note** "Data from your account stays with that account. Log in to see it." (P8-D122-01); readable, nothing cut off, read as one item (P8-D122-11, note part) |
| 8 | Student | Continue without account | Guest Home, empty: the guest's own file |
| 9 | Student | Settings → Log in with the test account; then Log out again | The account's data back; **no note this time** (it shows once) |
| 10 | Claude | `git checkout -- app.json`; `git worktree remove ..\pp-pre-d122`; `git status` clean | The repository as before |
| 11 | Student | In the project: `npx expo start --clear`; open the app | The normal app exactly as before: same profile, data and theme |

**Pass (P8-D122-01):** steps 5, 7, 8 and 9 as expected. P8-D122-08 and the P8-D122-11 note part pass separately (steps 6 and 7). **Stop without a result** if step 1 or step 5 shows the wrong data area; nothing of the student's real data (slug `pennypilot`; `hisaab` before D-128) is touched either way. Limits: the old build syncs the new test account with its pre-D-122 behaviour (it merges the guest's data, only the defaults in a fresh area); after step 3 the test account keeps one record that never syncs, as intended; Expo Go keeps the `hisaab-d122-01` data area until its storage is cleared; the note shows once per data area, so a repeat needs a new slug; the switch also brings D-120 and D-121, as the student's own upgrade did on 23 Nov 2026. Recorded as "one-phone variant (old build `22ec447`, temporary slug)".

**P8-D122-08 (and the held-record part of P8-D122-11), second one-phone variant (old build + temporary slug `hisaab-d122-08`): procedure approved by the student on 25 Nov 2026. Run on 25 Nov 2026: P8-D122-08 Pass and the P8-D122-11 held-record part Pass, reported by the student — not supported by the PC's Expo logs; rerun pending (note of 26 Nov 2026) (`docs/test-reports/phase-8.md`; `.env` copied by Claude on the student's instruction).** The special delete dialog ("This deletes it on this phone only. A copy may remain in your cloud copy and on your other phones.") and the toast "Deleted on this phone only" appear only for a held record that also has a cloud copy (`deletesOnPhoneOnly`: held and `synced_rev > 0 OR cloud_version > 0`). So the test needs **T-up**, a transaction the old build uploaded and then saw edited offline (held, with a cloud copy), and, for the other branch, **T-new**, added offline and never uploaded (held, no cloud copy). Same method as the P8-D122-01 variant above, with a new slug so the data area is fresh. Use the **same test account as P8-D122-01**: in a fresh area the old build downloads its cloud copy and gives `hisaab.db` to it (pre-D-122 behaviour). Never the main account.

| # | Who | Steps | Expected |
|---|---|---|---|
| 0 | Claude | `git worktree add ..\pp-pre-d122 22ec447`; `npm ci` there; its `app.json` slug `hisaab-d122-08`. `.env` into the worktree: by the student, or by Claude only on the student's instruction (`Copy-Item`, checked by hash, never read) | As in the P8-D122-01 variant |
| 1 | Student | Stop any Expo server; in `..\pp-pre-d122`: `npx expo start --clear`; open in Expo Go | The old first-launch screen (an empty data area). Data or a signed-in account instead: **stop** |
| 2 | Student | Get started; Settings → Account → sign in with the test account; Sync now. Add a transaction with the note **"T-up"** and note its amount; Sync now | "Synced"; T-up uploaded |
| 3 | Student | Airplane mode **on**. Edit T-up: change its amount. Add a transaction with the note **"T-new"**. Swipe the app away; keep Airplane mode on | Two changes waiting |
| 4 | Student, then Claude | Stop the Expo server. Claude sets `"slug": "hisaab-d122-08"` in the **project's** `app.json` (**temporary — never committed**) | — |
| 5 | Student | In the project: `npx expo start --clear`; open the app (still offline) | Signed in as the test account; Settings shows **"2 records stay on this phone only."** Welcome or an empty app instead: **stop**, step 10 at once |
| 6 | Student | Open **T-up**: read the caption; **Delete**; read the dialog; confirm | Caption "This record stays on this phone only. Changes aren't synced."; dialog "This deletes it on this phone only. A copy may remain in your cloud copy and on your other phones."; toast **"Deleted on this phone only"** |
| 7 | Student | Open **T-new**: read the caption; **Delete**; read the dialog; confirm | The same caption; dialog **"This can't be undone."**; toast **"Transaction deleted"** |
| 8 | Student | Before step 6 or after 7: the Settings count and a held caption at the largest font and with TalkBack | Readable; nothing cut off; each read as one item (P8-D122-11, held-record part) |
| 9 | Student | Airplane mode off; Sync now; Firebase console → Firestore → `users/<test uid>/transactions` | **T-up's document still there with its first amount, not marked deleted** (neither the edit nor the deletion uploaded); **no document with the note "T-new"** |
| 10 | Claude | `git checkout -- app.json`; `git worktree remove --force ..\pp-pre-d122` after checking it holds only the slug change, `.env` and `node_modules`; `git status` clean | The repository as before |
| 11 | Student | In the project: `npx expo start --clear`; open the app | The normal app exactly as before |

**Pass (P8-D122-08):** steps 5, 6, 7 and 9 as expected. The P8-D122-11 held-record part passes separately (step 8). **Stop without a result** if step 1 or step 5 shows the wrong data area. Limits: the console check finds T-up and T-new by their notes; T-up's older copy stays in the test account's cloud copy, as the dialog says; Expo Go keeps the `hisaab-d122-08` data area until its storage is cleared. Recorded as "second one-phone variant (old build `22ec447`, temporary slug `hisaab-d122-08`)".

### 7.19 Post-device-testing fixes (D-124)

**Automated:** `src/lib/fontScale.test.ts` (tab label cap, tab bar height, grid columns, list-row stacking), `__tests__/largeFont.test.tsx` (font scale 1 and 2: tab labels, the category grid, list rows), `src/components/ui/ListRow.test.tsx` (value width, detail line, value under the label), `__tests__/account.test.tsx` (separate Log in and Create account screens, the links, the privacy text, the account card, the Resend toast), `__tests__/settings-export.test.tsx`, `__tests__/db/exportService.test.ts` and `__tests__/db/jsonExport.test.ts` (file names; the JSON format id unchanged), `__tests__/settings-categories.test.tsx` (About).

**On the phone** (test account only for 06 … 09; set the largest size in Android Settings → Display → Font size and style for 02 … 04):

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-D124-01 | FR-SET-05, D-124 (1) | Settings → Export CSV, then Export JSON | `penny-pilot-transactions-<date>.csv` and `penny-pilot-data-<date>.json`; contents as before (the CSV header row; the JSON's `format` `hisaab-export`) |
| P8-D124-02 | NFR-11, D-124 (2) | Largest font, Light and Dark: look at the tab bar on every tab; tap each tab | The whole bar is visible above the system bar; all five labels readable, none cut off at the bottom; every tab opens |
| P8-D124-03 | NFR-11, D-124 (2) | Largest font: Add Transaction (Expense and Income); then Transactions, Budgets and Reports with long category names ("Education", "Bills & Utilities", "Transportation") | The grid has two columns; every name readable in full (a long word may break with a hyphen); names in the lists wrap instead of ending in "…" |
| P8-D124-04 | NFR-11, D-124 (2), (7) | Largest font: Settings (Theme, Sync now, Version, the account card) | Each value sits under its label; no label squeezed into a narrow column; nothing cut off |
| P8-D124-05 | D-124 (3) | Read Settings → About, then the Log in and Create account screens | The same account-data sentence on all three, naming Firebase Authentication for the email and password and Cloud Firestore, nam5 multi-region (United States — Central), for the records |
| P8-D124-06 | FR-AUTH-01, D-124 (4) | Welcome (or Settings, signed out) → Log in; tap "Don't have an account? Create account"; tap "Already have an account? Log in"; then Welcome → Create account; Back | Log in: title and button "Log in", Forgot password?, no Create account form; Create account: title and button "Create account", the 8-character helper, no Forgot password?; the links switch between them; Back returns to Welcome or Settings |
| P8-D124-07 | FR-AUTH-04, D-124 (6), (7) | New unverified **test** account: Settings → Resend verification email; open the email's link; I've verified my email | Card: "Signed in as" with the email under it and "Not verified"; Sync now disabled ("Verify your email to sync"); toast "Verification email sent to *email*. Check your inbox and spam folder."; the email arrives (inbox or spam); after the link, "Email verified", the rows go and Sync now works |
| P8-D124-08 | FR-AUTH-04, D-124 (5) | Log in → enter the **test** account's address → Forgot password?; check inbox and spam; then an address with no account | The same card both times; for the test account the reset email arrives; for the other address none (enumeration protection) |
| P8-D124-09 | FR-AUTH-06, D-124 (7) | Signed in with the **test** account: look at Delete account; open it; Back without entering the password | Set apart from the other rows, in red; the screen asks for the password; Back deletes nothing |
| P8-D124-10 | D-124 (3) | **Firebase console** (not the phone): Firestore Database → the `(default)` database → its location | Reads `nam5` (United States (Central) — multi-region, D-125); the student reports the exact text |

### 7.20 Firestore location correction (D-125)

**Automated:** `src/constants/app.test.ts` (the account-data text names `nam5` and not `me-central1`, Doha or Qatar); `__tests__/settings-categories.test.tsx` (About) and `__tests__/account.test.tsx` (account screens) check the full text. P8-D124-05 and P8-D124-10 (§7.19) now expect `nam5`.

**On the phone:**

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-D125-01 | D-125 (3), NFR-11 | Read Settings → About, then the Log in and Create account screens, at the default and the largest font size | The same sentence on all three, ending "…stored in Cloud Firestore, in the nam5 multi-region (United States — Central)."; nothing cut off; no mention of Doha or Qatar |

### 7.21 Android backup and permissions (D-126)

**Automated:** `__tests__/appConfig.test.ts`: `app.json` has `allowBackup: false`, the four blocked permissions and the bare `expo-secure-store` plugin; the plugin's rule files (cloud backup, device transfer, Android 11 and lower) include only SharedPreferences and exclude `SecureStore`. The test reads files as text; what Android does with them is checked only on a build.

**On a development or release build** (Expo Go uses its own manifest, so these cannot run in Expo Go; Phase 10):

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-D126-01 | D-126 (3) | `adb shell dumpsys package com.ziaships.pennypilot`: the requested permissions | `android.permission.INTERNET`; none of `SYSTEM_ALERT_WINDOW`, `VIBRATE`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`. Any other permission the build adds is recorded with its source |
| P8-D126-02 | D-126 (1) | The same output: the package flags | `ALLOW_BACKUP` is absent |
| P8-D126-03 | D-126 (1) | `adb shell bmgr backupnow com.ziaships.pennypilot` | The app is reported as not eligible for backup; nothing is backed up |
| P8-D126-04 | D-126 (3), FR-SET-05 | Settings → Export CSV, then Export JSON; share each file | Both are shared through the share sheet; no permission prompt; no error |
| P8-D126-05 | D-126 (4) | As a guest, add a transaction; uninstall, reinstall, open the app. Then sign in with the **test** account that has synced data | After reinstalling: the first-launch Welcome, no data, signed out. After sign-in: the account's data downloads from the cloud |

### 7.22 SDK 58 patch updates (D-127)

**Automated:** `npm run check` (all suites, including PERF-3 in `reloads.test.tsx`), `npx expo install --check`, `npx expo-doctor@1.21.6` and the Android bundle export after the update (TECH_STACK_AND_LIBRARIES.md §7.8).

**On the phone** (Expo Go 58.0.5 runs every SDK 58 patch release; restart with `npx expo start --clear`):

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-D127-01 | D-127 (`expo-sqlite`) | Settings → Diagnostics → Run self-tests | Every check passes, the same number as before the update |
| P8-D127-02 | D-127 (`expo-file-system`), FR-SET-05 | Settings → Export CSV, then Export JSON; share each | Both files are shared through the share sheet; no error |
| P8-D127-03 | D-127 (`expo-router`) | From Welcome, Continue without account → Home; open all five tabs; the Add button opens Add Transaction and Android Back closes it; open a transaction, a category and Log in, and go Back from each; on Home, change month with the buttons and by swiping | Each screen opens; Back always returns within the app; the tabs and month switching behave as before |
| P8-D127-04 | D-127 | Log in with the **test** account; Settings → Sync now | The sync status reaches "Synced"; no error |

### 7.23 Expo slug `pennypilot` (D-128)

**Automated:** none needed (no code changes); `npm run check` passes unchanged.

**On the phone** (Expo Go; `npx expo start --clear` after the slug change). The old `hisaab` data area stays separate and is **not** opened, changed or cleared by these checks. Only an account's **synced** records come back through Firebase; guest data, held records and unsynced changes stay in the `hisaab` area and are not expected in the new one. In the new area, **never use Reset all data or Delete account while signed in with the main account**: either one clears that account's cloud copy (D-114), the only route by which its data reaches `pennypilot`.

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-D128-01 | D-128 (2) | Before opening: `npx expo config --type public` shows `"slug": "pennypilot"`. Open the app in Expo Go | **Welcome** (a new, empty data area), the system theme, no signed-in account. Home with data instead: **stop** — the slug did not take effect |
| P8-D128-02 | D-128 (3), FR-SYNC-03 | Welcome → Log in with the **test** account; wait for the automatic sync; Sync now | "Synced"; the test account's synced records appear. Nothing from the `hisaab` area's guest data or held records appears (expected, D-128 (3)) |

### 7.24 SDK 58 updates, including `expo` 58.1 (D-129)

**Automated:** `npm run check`, `npx expo install --check`, `npx expo-doctor@1.21.6`, the Android bundle export and `npm audit --package-lock-only` after the update (TECH_STACK_AND_LIBRARIES.md §7.9).

**On the phone** (Expo Go; `npx expo start --clear`). Before opening, confirm the slug the running server serves (its manifest: `pennypilot`), and afterwards the phone's load in Expo's log (`%LOCALAPPDATA%\Temp\event-log`). `expo` 58.1 brings `expo-modules-core` 58.2, whose native side in Expo Go only the phone can check — so P8-D129-01 comes first, and the update does not count as done until it passes.

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-D129-01 | D-129 (`expo`, `expo-modules-core`) | Force-stop Expo Go → open the app from the verified server → Settings → Diagnostics → Run self-tests | The app opens with no "incompatible", red-screen or native-module error; every check passes, the same number as before (32/32) |
| P8-D129-02 | D-129 (`expo-file-system`, `expo-sharing`), FR-SET-05 | Settings → Export CSV, then Export JSON; share each | Both open the share sheet; no error |
| P8-D129-03 | D-129 (`expo-splash-screen`) | Close Expo Go fully and reopen the app | The splash screen, then the app; no blank or stuck screen |
| P8-D129-04 | D-129 (`expo-router`, `Stack.Protected`) | As P8-D127-03 (all five tabs; Add opens and Back closes it; a transaction, a category and Log in, Back from each; Home's month by buttons and swipe), and: from Welcome, Continue without account → Home; log out or leave guest mode → Welcome; close Expo Go fully and reopen in each state | Each screen opens; Back stays in the app; the right screen after each reopen — no redirect loop, no blank or stuck screen |
| P8-D129-05 | D-129 | Log in with the **test** account; Settings → Sync now | "Synced"; no error |

### 7.25 Google sign-in and the build for the supervisor (D-130, D-132)

**Automated:** `src/features/auth/services/googleSignIn.test.ts` (client ID check, `.env.example` placeholder, the native module missing in Jest, every picker answer), `authService.test.ts` "Google sign-in" (offered only with Firebase and the native module, token handed to Firebase and never returned or logged, cancel, no Play services, `ACCOUNT_EXISTS`, sign-out and deletion forget the Google account, deletion confirmed with Google), `authSession.test.ts` "Google sign-in on the real Firebase" (the Google credential through `signInWithIdp`, a closed picker sends nothing, re-authentication and deletion, a different Google account refused), `AuthProvider.test.tsx`, `__tests__/account.test.tsx` "Google sign-in" (no button in Expo Go; sign-in lands on Settings; cancel shows nothing; a failure shows its message; a Google-only account deletes without a password field), `__tests__/db/accountDeletion.test.ts` (Google confirmation, also the second time).

**On the phone** — a **development build** from `eas build -p android --profile development` (not Expo Go), after the console set-up in the README. Use a **test** Google account.

| ID | Req | Steps | Expected |
|---|---|---|---|
| P8-D130-01 | D-130 (3) | Expo Go, as before: open Log in | No "Continue with Google"; everything else as before |
| P8-D130-02 | FR-AUTH-02 | Development build: Welcome → Log in → Continue with Google → choose the test Google account | "Logged in" (D-133); Home (from Welcome) or Settings shows the Google email; no "Verify email" row |
| P8-D130-03 | FR-SYNC-01, D-122 | Signed in with Google: add a transaction; Sync now; Firebase console → `users/<uid>` | "Synced"; the record is under the Google account's uid; the guest's data is not uploaded |
| P8-D130-04 | FR-AUTH-05 | Log out; Log in → Continue with Google again | Welcome after logging out; the account picker shows again; the account's data is back |
| P8-D130-05 | D-130 (4) | Continue with Google → close the picker | Nothing shown; still on Log in |
| P8-D130-06 | FR-AUTH-06, D-130 (5) | **Test Google account only:** Settings → Delete account → Delete account → Delete → choose the same Google account | "Account deleted"; the console has no `users/<uid>` documents and no user in Authentication |

**For the supervisor (D-132):** `eas build -p android --profile preview` gives a stand-alone APK (no development server needed). The supervisor installs it and can use guest mode, email accounts and Google sign-in; Reset all data and Delete account work on the supervisor's own data only. The test notes for the supervisor are [SUPERVISOR_TEST_SHEET.md](SUPERVISOR_TEST_SHEET.md) (build `d549c169-6651-4cb2-bab2-3275299591f7`, commit `70e9707`, 29 Nov 2026). Since 30 Nov 2026 the build for the supervisor is `6a3df2f7-c5c4-400e-bf58-e654d160891b`, commit `703c933`, which includes the D-134 sync fix; the sheet names it.

### 7.26 Preview APK session: reinstall restore and build checks (approved by the student 29 Nov 2026; gates G1 and G2 approved 30 Nov 2026; run 30 Nov 2026 — results in the Phase 8 test report, "P8-F7-03 — APK reinstall variant")

**Purpose.** One session on the student's phone with the stand-alone `preview` APK (build `6a3df2f7-c5c4-400e-bf58-e654d160891b`, commit `703c933`, which includes D-134; it replaces build `d549c169-6651-4cb2-bab2-3275299591f7`, commit `70e9707`, whose sync was refused with `permission-denied`) runs: **P8-D134-01** (gate G1, before anything else), **P8-F7-03** as a **real reinstall** (a variant of §7.14, replacing the temporary slug), **P8-D126-05** (the same reinstall), **P8-D126-04** (exports on a build), **P8-D120-05** (icon, splash, package), and looks at the Reports trend chart and at logging out (P8-D129-04). P8-F7-04, P8-D123-06 and P8-D126-01 … 03 are **not** part of it.

**Why the gates.** The APK has `allowBackup: false` (D-126), so uninstalling (B1) deletes every profile's SQLite file for good — the guest's, the test account's and any other account's, including records never uploaded. G1 and G2 make sure nothing unsynced is left on the phone before B1.

**Why the APK.** It is its own installed app (`com.ziaships.pennypilot`), separate from Expo Go: uninstalling it is a real reinstall and does not touch Expo Go's data. No Metro server is used, so there is no Expo log; the evidence is the **exported JSON files, compared on the PC by Claude**, plus the student's screenshots.

**Before starting (student):** the APK file (or the EAS link) kept for reinstalling; the **test** email account, verified, with its password (never the main account); the phone charged and online. Do **not** use Reset all data or Delete account while signed in (Reset all data would clear the account's cloud copy, D-114).

| # | Who | Steps | Expected | Evidence |
|---|---|---|---|---|
| G1 | Student | **Gate 1 (P8-D134-01; no uninstall).** Install the new APK **over** the existing one (do not uninstall first, so the stuck rows stay). Open it; sign in with the account that showed "Couldn't sync" if asked. Optional on the PC: `adb logcat -T 1 -v time ReactNativeJS:V *:S`. Settings → Sync now. Export JSON for this account and keep the file off the phone; then Log out | "Synced"; no `permission-denied` in the log; both November budgets keep their amounts. **Any other result: stop** — no step below is run, and B1 never | Toast text; the log lines with `failed with error`, if any; the JSON file |
| A1 | Student | APK: Log in with the test account; wait for the automatic sync | "Synced"; the test account's existing records | — |
| A2 | Student | Make sure the data includes: a **renamed default** category, a **custom** category, transactions in **two months**, a **budget**, and a transaction with the note **`F7-03 deleted`** that is then **deleted**. Sync now | "Synced" | Screenshot: Home (current month) |
| A3 | Student | Settings → Export JSON → save the file off the phone (email to self, Drive or USB) as **`before.json`**; then Export CSV (keep it too) | Share sheet for both; **no permission prompt; no error** (P8-D126-04) | `before.json`, the CSV |
| A4 | Student | Look at Reports → spending trend; switch month and back | The chart draws; no error screen | Note what is seen |
| A5 | Student | Log out | **Welcome** at once, not a "Penny-Pilot only" screen (watch only; P8-D129-04) | Note what is seen |
| A6 | Student | Continue without account; add a transaction with the note **`D126-05 guest`** | Shown on Home | — |
| G2 | Student + Claude | **Gate 2.** Check: G1 passed; A1 and A2 showed "Synced"; `before.json` (and G1's JSON file) are on the PC. The student confirms B1 | All true. **Otherwise: stop** — do not uninstall | — |
| B1 | Student | Uninstall Penny-Pilot (Settings → Apps → Penny-Pilot → Uninstall) | Removed | — |
| B2 | Student | Install the **same** APK again; look at the launcher icon; open it | The supplied coin icon (P8-D120-05); then **Welcome**, signed out, **no data** (P8-D126-05, part 1; also §7.14 step 3). If Home or an account shows instead: **stop** | Screenshots: launcher icon, Welcome |
| B3 | Student | Close the app fully; switch the phone to Dark mode; open; then Light mode; open | Splash on navy `#0A1230` in **both** themes (P8-D120-05) | Note or screenshot |
| B4 | Student | Settings → Apps → Penny-Pilot → App info | Name Penny-Pilot, version 0.1.0, and the package `com.ziaships.pennypilot` if App info shows it | Screenshot |
| C1 | Student | Log in with the test account; wait for the automatic sync; Sync now once more | "Synced"; no error (P8-D126-05, part 2) | Screenshot: Home (current month) |
| C2 | Student | Export JSON → **`after.json`**; Sync now again; Export JSON → **`after2.json`**; put the three JSON files in one folder on the PC and give its path | — | The three files |
| C3 | Claude | Copy the files into a new, empty scratchpad folder and compare them with a script there (nothing in the repository changes) | See "Pass" below | The comparison output, recorded in the test report |
| C4 | Student | Log out | Welcome | — |

**Not used:** reading the package and permissions from the APK's manifest on the PC (it would mean downloading the APK from EAS; declined by the student, 29 Nov 2026). P8-D126-01 … 03 need `adb` on a phone.

**Pass:**
- **P8-D134-01:** G1 — "Synced", no `permission-denied`, the two November budgets unchanged.
- **P8-F7-03 (APK reinstall variant):** `after.json` and `before.json` have the same category, transaction and budget records — matched by `id` (budgets by category and month), with equal names, types, amounts, categories, dates, notes, archived flags and limits; the renamed default keeps its new name; **no** transaction with the note `F7-03 deleted` or `D126-05 guest`; `after2.json` equals `after.json` (nothing duplicated); Home's figures in C1 equal A2's. Differences in `createdAt`, `updatedAt` or `exportedAt` are listed but do not fail the test.
- **P8-D126-05:** B2 shows Welcome, signed out, with no data; C1 brings the account's data back (C3).
- **P8-D126-04:** A3. **P8-D120-05:** B2, B3 and B4; if App info does not show the package, P8-D120-05 passes **in part** (the package line not verified).
- **Stop without a result** if G1 or G2 fails, B2 does not show an empty Welcome, or a sync shows an error. A stop before B1 leaves the phone's data in place.

**Recording.** Phone steps are **student-reported**; C3's comparison is **verified by Claude from the files**. The results are recorded as "P8-D134-01" (in the D-134 section) and "P8-F7-03 — APK reinstall variant" in `docs/test-reports/phase-8.md`. Limits: one phone only (P8-F7-04 and P8-D123-06 stay open); the reinstall is of the APK, not of Expo Go; the test account's data stays in its cloud copy.

## 8. Smoke test (run after every merge to `main`)

1. App launches to Home.
2. Add one expense and one income; Home totals update.
3. Edit and delete a transaction.
4. Open each tab.
5. Close and reopen; data present.

## 9. Test report template

Each phase produces `docs/test-reports/phase-N.md`:

```markdown
# Test Report — Phase N
Date: | Tester: | Commit: | App version:
Device: model, Android version | Expo Go version / SDK:

## Automated tests
Command: npm test — Result: X passed, Y failed, Z skipped (paste summary)
Coverage summary: (paste)

## On-device database self-tests (Diagnostics)
Result: X/Y passed (screenshot attached)

## Manual test cases
| ID | Result (Pass/Fail/Blocked/Not run) | Notes / defect link |

## Defects found
| Issue # | Severity | Status |

## Conclusion
Acceptance criteria met: Yes/No — explanation
```

Results are filled in only after the tests have been run.
