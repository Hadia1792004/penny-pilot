# Test Report — Phase 3

Date: 12 November 2026 | Tester: Claude Code (automated checks); Hadia Hassan (device tests — **all reported Pass**, 12 November 2026) | Branch: `phase-3/database-transactions` | App version: 0.1.0
Device: Samsung Galaxy A04s (SM-A047F/DS), Android 14 | Expo Go: 58.0.5 / SDK 58

Scope: database setup and transaction management — [DEVELOPMENT_PHASES.md — Phase 3](../DEVELOPMENT_PHASES.md#phase-3--database-setup-and-transaction-management), tasks 1–12 in order. Decisions: D-52 (device-test deferrals), D-53 (category with budget history cannot be deleted), D-54 (Node types and Jest projects for database tests), D-55 (`DbClient` design), D-56 (migration 1 details), D-57 (`DatabaseProvider`), D-58 (first-launch routing), D-59 (tasks 6–12 details).

## Task 1 — SQLite verification

| # | Check | Result |
|---|---|---|
| T1-1 | `node:sqlite` loads inside Jest (project `db`, preset `jest-expo/node`, Node 24.18.0) | **Pass** — `__tests__/db/sqliteFeatures.test.ts` runs; no experimental warning printed |
| T1-2 | `node:sqlite` SQLite version ≥ 3.37 (`STRICT` support) | **Pass** — SQLite 3.53.1 |
| T1-3 | `STRICT` column types enforced | **Pass** — TEXT `'12.5'` rejected for an INTEGER column; integer accepted |
| T1-4 | Partial unique index applies only to matching rows | **Pass** — duplicate overall month rejected (`UNIQUE`); duplicate rows outside the index condition accepted |
| T1-5 | Trigger raises a custom error code | **Pass** — `RAISE(ABORT, 'CATEGORY_TYPE_IMMUTABLE')` reaches the caller |
| T1-6 | Foreign keys enforced once enabled (DBT-MIG-05 basis) | **Pass** — `PRAGMA foreign_keys` is 1; `ON DELETE RESTRICT` blocks the delete |
| T1-7 | SQLite bundled with `expo-sqlite` 58.0.16 | **3.53.3**, read from `node_modules/expo-sqlite/vendor/sqlite3/sqlite3.h` (≥ 3.37). Confirmed on the phone later by Diagnostics DEV-01 (task 12). |
| T1-8 | App code cannot import `node:sqlite` (D-54) | **Pass** — a temporary file in `src/` importing `node:sqlite` failed `tsc --noEmit` (TS2591); the file was deleted |

The adapter contract tests (APP_ARCHITECTURE.md §4.2) come with task 2.

## Task 2 — DbClient, adapters and contract

| # | Check | Result |
|---|---|---|
| T2-1 | Adapter contract AC-01 … AC-13 against `NodeDbClient` (real SQLite, in memory), each case on a fresh database | **Pass** — 13/13 (`__tests__/db/adapterContract.test.ts`) |
| T2-2 | All 13 cases in sequence on one shared database, as the Diagnostics screen will run them | **Pass** |
| T2-3 | File database uses the WAL journal (AC-13 on a real file) | **Pass** — `journal_mode` = `wal` |
| T2-4 | The contract detects broken adapters: no start-up PRAGMAs (AC-12, AC-13 fail), null-prototype rows (AC-03 fails), unchecked parameters (AC-06 fails), no transaction queue (AC-11 fails) | **Pass** — each case fails as expected |
| T2-5 | Core unit tests (`src/db/client.test.ts`): error classification incl. expo-sqlite's Android format `Error code 19: …`, parameter checks, bigint/unsafe results, BEGIN/COMMIT/ROLLBACK, original error kept when ROLLBACK fails, finished `tx` rejected, queue continues after a failure | **Pass** |
| T2-6 | expo-sqlite driver (`src/db/expoClient.test.ts`, fake database): parameter array copy, run result, `BEGIN IMMEDIATE` on the same connection (not `withExclusiveTransactionAsync`), start-up PRAGMAs | **Pass** — the real expo-sqlite runs the contract on the phone in task 12 |

**Adapter differences found by the contract and fixed in the Node adapter** (APP_ARCHITECTURE.md §4.2):
1. node:sqlite returns rows with a null prototype; the driver copies them to plain objects (AC-03).
2. node:sqlite enables foreign keys by default, unlike standard SQLite and expo-sqlite; test databases are opened with them off, so the app's start-up PRAGMA is what turns them on (AC-12, AC-13).

**Found while reading expo-sqlite 58.0.16:** `withExclusiveTransactionAsync` opens a second connection and issues `BEGIN` before the work runs, so foreign keys would be off inside it. Not used (D-55).

## Task 3 — Migration runner and migration 1

| # | Check | Result |
|---|---|---|
| T3-1 | Migration 1 SQL equals the SQL block in DATABASE_DESIGN.md §8 (whitespace-insensitive; includes D-53) | **Pass** (`__tests__/db/schema.test.ts`) |
| T3-2 | DBT-MIG-01: empty database → `user_version` 1; 4 tables, 6 indexes, 8 triggers by name | **Pass** |
| T3-3 | DBT-MIG-02: 13 default categories (keys, names, types, icons, colours, sort order 1–13, timestamps) and 2 settings seeded exactly once; a second run changes nothing | **Pass** |
| T3-4 | DBT-MIG-03: a failing second migration and a failing first migration roll back completely; `user_version` unchanged (1 and 0) | **Pass** |
| T3-5 | DBT-MIG-05: `PRAGMA foreign_keys` = 1 | **Pass** |
| T3-6 | DBT-MIG-06: `integrity_check` = `ok`, `foreign_key_check` empty | **Pass** |
| T3-7 | A newer schema version (5) is refused with `SchemaVersionError`; a misnumbered migration list is rejected before anything runs | **Pass** |
| T3-8 | File database: migrate, write, close, reopen → runner changes nothing, data identical (TC-PER-07 basis) | **Pass** |
| T3-9 | Frozen seed equals the UI's `DEFAULT_CATEGORIES`; keys unique and snake_case (`src/db/seed.test.ts`) | **Pass** |
| T3-10 | Schema constraints and triggers (`__tests__/db/schema.test.ts`): category name rules, case-insensitive uniqueness per type, `default_key` rule, `CATEGORY_TYPE_IMMUTABLE`, `DEFAULT_CATEGORY_NOT_DELETABLE`, delete blocked by transactions (TC-CAT-10) and by budget history (TC-CAT-13, D-53); amount limits and STRICT decimal rejection (DEV-06); valid and invalid dates (DEV-07); note rules; `CATEGORY_TYPE_MISMATCH` on insert, update and missing category (TC-TXN-09, DEV-05); `CATEGORY_ARCHIVED` on insert and switch, editing within an archived category allowed (DEV-08, TC-TXN-06 database part); `BUDGET_CATEGORY_NOT_EXPENSE`; partial unique budget indexes (DEV-12); month and limit checks; one row per setting | **Pass** — 51 tests |

DBT-MIG-04 (upgrade from the previous version with data) applies from migration 2 onward. The migrations run on the phone through Diagnostics DEV-02 (task 12) and on app start (task 4).

## Task 4 — Database at app start

| # | Check | Result |
|---|---|---|
| T4-1 | `DatabaseProvider` opens and migrates the database and provides one `DbClient` (13 seeded categories read through `useDb()`) | **Pass** (`src/providers/DatabaseProvider.test.tsx`) |
| T4-2 | Nothing renders and the splash stays while the database opens; the splash hides once it is ready | **Pass** (provider test and `__tests__/database-startup.test.tsx`) |
| T4-3 | Open failure, migration failure and a newer schema (`SchemaVersionError`) show the error view with the exact UI_UX_AND_BRANDING.md §5.1 message and only **Try again**; no Reset, no raw error text; details logged with `console.error` in development | **Pass** |
| T4-4 | **Try again** shows a busy, disabled button, then opens the database on the next attempt; in the full app, Home appears after recovery | **Pass** |
| T4-5 | The connection is closed after a failure, on unmount, and when opening finishes after unmount | **Pass** |
| T4-6 | `DatabaseErrorView`: announced as one alert, one 48 dp button, light and dark theme colours | **Pass** (`DatabaseErrorView.test.tsx`) |
| T4-7 | Jest stand-in for expo-sqlite runs the real migrations in the `app` project; each open is a fresh database | **Pass** (`__tests__/expoSqliteMock.test.ts`); all existing route tests pass on it |
| T4-8 | Android bundle with expo-sqlite (`npx expo export --platform android`) | **Pass** — 1,261 modules, 2.7 MB |

### Device check for task 4

| ID | Test | Result |
|---|---|---|
| P3-01 | Start the app in Expo Go (after `npm start -- --clear`): the splash stays until the app is ready, then Home appears with no database error view. This is the first run of the real expo-sqlite connection and migrations on the phone. | **Pass** — reported by the student on 12 November 2026: the app opens without the database error view. |

The error view cannot easily be forced on the phone; it is covered by the automated tests above.

## Task 5 — Settings repository and Welcome logic

| # | Check | Result |
|---|---|---|
| T5-1 | Settings repository against real SQLite: seeded values, `null` for a missing key, update with `updated_at`, insert when missing, value bound as a parameter | **Pass** (`__tests__/db/settingsRepository.test.ts`) |
| T5-2 | Zod schemas: `onboarding_complete` only `'0'`/`'1'`, theme only `system`/`light`/`dark`; every seeded setting has a schema and a valid value | **Pass** (`src/validation/settings.test.ts`) |
| T5-3 | Service: fresh database not complete; `completeOnboarding` stores `'1'` and the time; invalid stored values (`'2'`, `'yes'`, `'true'`, `' 1'`, empty) and a missing row count as not complete | **Pass** (`settingsService.test.ts`) |
| T5-4 | TC-ONB-01 (automated): a fresh install opens Welcome (path `/welcome`) with the 13 default categories seeded | **Pass** (`__tests__/welcome.test.tsx`) |
| T5-5 | TC-ONB-02 (automated): Get Started stores `'1'`, opens Home, `router.canGoBack()` is false (defect #12 stays fixed); the next start on the same database opens Home directly | **Pass** |
| T5-6 | Guards: before onboarding `/transactions` opens Welcome; after onboarding `/welcome` opens Home | **Pass** |
| T5-7 | Splash stays until the flag is read; a read failure shows the error view and Try again reads it again; a save failure shows the toast, opens Home and leaves the stored value `'0'` | **Pass** |
| T5-8 | All 16 other route test files run through `renderApp()` on an onboarded database; navigation smoke test opens `/welcome` with `onboarded: false` | **Pass** |
| T5-9 | Android bundle (`npx expo export --platform android`) | **Pass** — 1,360 modules, 3.4 MB (2.7 MB before zod; see TECH_STACK_AND_LIBRARIES.md §7.3) |

### Device checks for task 5

| ID | Test | Result |
|---|---|---|
| TC-ONB-01 | Clear Expo Go's storage (Android Settings → Apps → Expo Go → Storage → Clear storage; this deletes all Expo Go app data, including Hisaab's database), then open the app: Welcome appears | **Pass** — reported by the student on 12 November 2026: Welcome appears after clearing Expo Go's storage. |
| TC-ONB-02 | Tap Get Started → Home; Back on Home leaves the app; close the app fully (swipe away) and reopen → Home opens directly, no Welcome | **Pass** — reported by the student on 12 November 2026: Home opens directly after reopening. |
| TC-ONB-03 | After Reset all data, Welcome is still not shown | Deferred to Phase 7 (D-52) |

## Tasks 6–9 — Category repository, validation, transaction repository and service, form

| # | Check | Result |
|---|---|---|
| T6-1 | Category repository (real SQLite): typed mapping, missing id → `null`, active categories per type in display order, archived left out, an edited transaction's own archived category kept (FR-TXN-07), other type not added, empty list | **Pass** — 8 tests (`__tests__/db/categoryRepository.test.ts`) |
| T7-1 | `src/lib/dates.ts`: local `YYYY-MM-DD` keys (1 a.m. stays on its day), real-date validation (`2026-02-30`, `2025-02-29`, `2026-13-01` rejected; `2024-02-29` accepted), `addDays` across month and year ends, month ranges, "Today" / "Yesterday" / "Tue, 3 Nov" / "3 Nov 2025" labels | **Pass** (`src/lib/dates.test.ts`; `src/lib/` 100 % lines) |
| T7-2 | Transaction schemas: TC-VAL-01 … 15 with the §5.4 messages; the service schema rejects amount 0, a decimal, above the maximum, a future date, a date before 2000, an unknown type, a note over 200 after trimming; a blank note becomes `NULL` | **Pass** (`src/validation/transaction.test.ts`) |
| T7-3 | Zod and SQLite agree on every boundary (amount, date, note), and migration 1 uses the shared limits (APP_ARCHITECTURE.md §6.1) | **Pass** (`__tests__/db/validationConsistency.test.ts`) |
| T8-1 | Transaction repository (real SQLite): insert and read back, `NULL` note, update keeps `created_at`, missing id → 0 changes, delete, database rejects a type mismatch (TC-TXN-09, database layer), note bound as a parameter; recent list newest by date → creation time → id, at most 5 (TC-DSH-04); totals zero, TC-DSH-02 by hand (balance Rs 45,749.50), month boundaries, TC-VAL-16 (0.10 + 0.20 = 0.30), 50 × the maximum stays exact | **Pass** (`__tests__/db/transactionRepository.test.ts`) |
| T8-2 | Transaction service: valid adds (TC-TXN-02, 03), invalid input rejected before writing, type mismatch rejected by the service (TC-TXN-09), missing or archived category, edits (TC-TXN-05), an archived own category stays editable (TC-TXN-06 logic), type changes, `NOT_FOUND`, delete (TC-TXN-08), dashboard figures (TC-DSH-01 … 04) on the local month | **Pass** (`__tests__/db/transactionService.test.ts`) |
| T9-1 | Add/Edit Transaction on the real database: TC-TXN-01, 02, 03 (date picker: max today, min 1 Jan 2000; dismiss keeps the date), 04, 05, 06, 07, 08, 10, 11 (Discard changes?), field messages, the amount stops at 2 decimals, Save twice saves once, a failure keeps the entry, not-found ids, no active categories | **Pass** — 28 tests (`__tests__/transaction-form.test.tsx`, `transaction-form-empty.test.tsx`) |

## Task 10 — DataVersionProvider and Home

| # | Check | Result |
|---|---|---|
| T10-1 | Home on the real database: TC-DSH-01 (empty: Rs 0 and the tip), TC-DSH-02 (by hand), TC-DSH-03 (`−Rs 500`), TC-DSH-04 (5 newest), the date shown when there is no note, TC-DSH-06 (edit from Home; Home updates without restarting), TC-DSH-07 (floating Add), See all and the budget prompt | **Pass** (`__tests__/home.test.tsx`, `home-empty.test.tsx`) |
| T10-2 | Reload when the app returns to the foreground (§5.1); a load failure shows placeholders (no numbers) and Try again recovers | **Pass** |
| T10-3 | `DataVersionProvider` (bump, foreground only, listener removed), `useAsyncData` (loading, error and retry, the newer request wins, previous figures kept while reloading), `Skeleton` in both themes | **Pass** |

## Task 11 — Error mapping

| # | Check | Result |
|---|---|---|
| T11-1 | Every trigger code and `FOREIGN_KEY` map to the DATABASE_DESIGN.md §11 messages; service codes map the same way; `UNIQUE`, `CHECK`, `NOT_NULL` and `UNKNOWN` use the caller's fallback; raw SQL and library text are never returned; details are logged in development only, nothing in a release build | **Pass** — 19 tests (`src/db/errors.test.ts`) |
| T11-2 | Form: archived category → "This category is archived. Choose another one."; damaged database → the §5.4 banner, no SQL shown; deleting a transaction that was removed meanwhile → "This transaction no longer exists." | **Pass** |

## Task 12 — Diagnostics (development only)

| # | Check | Result |
|---|---|---|
| T12-1 | Self-tests DEV-01 … DEV-16 (except DEV-15, Phase 7) and AC-01 … AC-13 against real SQLite on a temporary file: 28/28 pass | **Pass** (`__tests__/db/selfTests.test.ts`) |
| T12-2 | The run reports failures without stopping (missing start-up PRAGMAs → DEV-03, DEV-09 and AC-12 fail with messages); the temporary database is always closed and deleted, also when it cannot be opened | **Pass** |
| T12-3 | Diagnostics screen: "28/28 passed", SQLite and schema version shown, the temporary file deleted, only `hisaab_selftest.db` opened (the user's transaction and budgets unchanged), a failure shown with its message | **Pass** (`__tests__/diagnostics.test.tsx`) |
| T12-4 | Settings → Developer → Diagnostics only in development; in a release build (`__DEV__` false) the row is hidden and `/diagnostics` redirects to Home | **Pass** |

## Automated checks (executed on the PC)

| # | Command | Result |
|---|---|---|
| A1 | `npm run check` (typecheck app + db → lint → Prettier → `jest --coverage --ci`) | **Pass** — 61 suites, **831 passed, 0 failed, 0 skipped**; exit 0 (12 November 2026, after task 12; after task 5: 49 suites, 612; after task 1: 36, 458). Each commit for tasks 6–12 was also checked on its own in a clean worktree. Re-run 13 November 2026 after the Expo patch update: same result. |
| A2 | Coverage | 98.74 % lines, 91.26 % branches overall; `src/db/` 100 % lines (≥ 85 % threshold); `src/lib/` 100 % lines (≥ 95 %); transaction services and hooks 100 % lines (unchanged on 13 November 2026) |
| A3 | `npx expo install --check` | **Pass** — "Dependencies are up to date" (12 and 13 November 2026) |
| A4 | `npx expo-doctor@1.21.6` | **Pass** — 20/20 checks on 13 November 2026, after the Expo patch update below (some earlier runs needed a retry after network errors reaching Expo's servers: "fetch failed", "unexpected server response") |
| A5 | `npx expo export --platform android` | **Pass** — 1,394 modules; Hermes bundle 3.7 MB (12 November 2026), reported as 3.8 MB on 13 November 2026 after the Expo patch update |

**CI on PR #4 (`9ce956f`, 13 November 2026):** `npm run check` passed (61 suites, 831 tests), but `expo-doctor` failed 19/20: `expo` 58.0.24 and `expo-sqlite` 58.0.16 were one patch behind the SDK 58 versions published on 12 November (58.0.25 and 58.0.17). Both were updated with `npx expo install`; the `"expo-sqlite"` plugin entry the command added to `app.json` was not kept (D-59). Checks A1–A5 above were re-run locally after the update. The device tests and the on-phone Diagnostics run used 58.0.24 · 58.0.16; expo-sqlite 58.0.17 changes only native code, and Expo Go runs the same JavaScript with either version, so they were not repeated (TECH_STACK_AND_LIBRARIES.md §7.3).

## On-device database self-tests (Diagnostics)

Run on the phone on 12 November 2026 (reported by the student): **28/28 passed**. **To repeat:** Settings → Developer → Diagnostics → **Run database self-tests**.

| ID | Test | Result |
|---|---|---|
| P3-02 | Diagnostics on the phone: 28/28 passed; SQLite version shown (expected 3.53.x); no "temporary self-test file could not be deleted" warning | **Pass** — reported by the student on 12 November 2026: 28/28 passed. SQLite version and screenshot not reported yet. |

## Manual test cases on the phone

Device: Samsung Galaxy A04s (SM-A047F/DS), Android 14, Expo Go 58.0.5. Start with `npm start -- --clear`. Scope per DEVELOPMENT_PHASES.md Phase 3 and D-52. **No result is recorded until the student reports it.**

| ID | Test (TESTING_STRATEGY.md §7) | Result |
|---|---|---|
| P3-01 | The app starts without the database error view | **Pass** — reported by the student on 12 November 2026: the app opens without the database error view. |
| TC-ONB-01 | Fresh install (Expo Go storage cleared) → Welcome | **Pass** — reported by the student on 12 November 2026: Welcome appears after clearing Expo Go's storage. |
| TC-ONB-02 | Get Started → Home; reopen → Home directly | **Pass** — reported by the student on 12 November 2026: Home opens directly after reopening. The remaining check (Back on Home): confirmed complete by the student's summary report of 12 November 2026 ("All test cases have passed"). |
| TC-ONB-03 | After Reset all data, Welcome not shown | Deferred to Phase 7 (D-52) |
| TC-DSH-01 | No transactions → balance Rs 0, empty state with the Other Income tip | **Pass** — reported by the student on 12 November 2026: Rs 0 balance and the empty state are shown. |
| TC-DSH-02 | Income Rs 50,000 + expense Rs 1,250.50 this month + expense Rs 3,000 last month → balance Rs 45,749.50, month income Rs 50,000, month expenses Rs 1,250.50 | **Pass** — reported by the student on 12 November 2026: balance Rs 45,749.50 shown. The remaining check (month income and expense cards): confirmed complete by the student's summary report of 12 November 2026 ("All test cases have passed"). |
| TC-DSH-03 | Expenses exceed income by Rs 500 → "−Rs 500" on the Balance card | **Pass** — reported by the student on 12 November 2026: "−Rs 500" balance shown. |
| TC-DSH-04 | 7 transactions on different dates → exactly 5 shown, newest first; a tap opens Edit | **Pass** — reported by the student on 12 November 2026: exactly the 5 newest transactions shown. |
| TC-DSH-05 | Budget snapshot | Excluded until Phase 5 (D-52) |
| TC-DSH-06 | Edit a transaction amount, return to Home → figures updated without restarting | **Pass** — reported by the student on 12 November 2026: the figures update after editing. |
| TC-DSH-07 | Floating Add on Home and Transactions opens Add as a modal; closing returns to the same tab | **Pass** — reported by the student on 12 November 2026: Add opens and closing returns to the same tab. |
| TC-TXN-01 | Add opens with Expense and Today; Save without amount or category shows the messages | **Pass** — reported by the student on 12 November 2026: the validation messages appear. The remaining check (Expense and Today defaults): confirmed complete by the student's summary report of 12 November 2026 ("All test cases have passed"). |
| TC-TXN-02 | Income Rs 25,000, Salary, today, note "November salary" → saved; "+Rs 25,000" on Home | **Pass** — reported by the student on 12 November 2026: the income is saved and shown on Home. |
| TC-TXN-03 | Expense Rs 450, Transportation, yesterday (date picker), no note → "Yesterday" shown | **Pass** — reported by the student on 12 November 2026: "Yesterday" shown and future dates blocked in the picker. |
| TC-TXN-04 | Select Food, switch to Income → category cleared, only income categories | **Pass** — reported by the student on 12 November 2026: the category is cleared when switching to Income. The remaining check (only income categories shown): confirmed complete by the student's summary report of 12 November 2026 ("All test cases have passed"). |
| TC-TXN-05 | Edit TC-TXN-03 to Rs 500 and 3 days ago → saved, totals updated | **Pass** — reported by the student on 12 November 2026: the amount and date are updated. The remaining check (totals updated): confirmed complete by the student's summary report of 12 November 2026 ("All test cases have passed"). |
| TC-TXN-06 | Edit a transaction whose category was archived | Deferred to Phase 4 — archiving (D-52); covered by automated tests |
| TC-TXN-07 | Delete → Cancel → still exists | **Pass** — reported by the student on 12 November 2026: the transaction is kept after Cancel. |
| TC-TXN-08 | Delete → Delete → removed, totals updated | **Pass** — reported by the student on 12 November 2026: the transaction is deleted and the totals are updated. |
| TC-TXN-09 | Mismatch rejected by the service and the database | Automated only (A) — **Pass** (T8-1, T8-2) |
| TC-TXN-10 | Valid save → toast, the modal closes | **Pass** — reported by the student on 12 November 2026: the toast is shown and the screen closes. |
| TC-TXN-11 | Change the amount, press Android Back → "Discard changes?" | **Pass** — reported by the student on 12 November 2026: the "Discard changes?" dialog is shown. |
| TC-VAL-01 | Amount empty → "Enter an amount." | **Pass** — reported by the student on 12 November 2026: "Enter an amount." shown. |
| TC-VAL-02 | Amount `0` or `0.00` → "Amount must be more than Rs 0." | **Pass** — reported by the student on 12 November 2026: "Amount must be more than Rs 0." shown. |
| TC-VAL-03 | Amount `0.01` → accepted (Rs 0.01) | **Pass** — reported by the student on 12 November 2026: `0.01` accepted. |
| TC-VAL-04 | Amount `1,250.5` → accepted (Rs 1,250.50) | **Pass** — reported by the student on 12 November 2026: saved as Rs 1,250.50. |
| TC-VAL-05 | Amount `12.345` → typing stops at `12.34` | **Pass** — reported by the student on 12 November 2026: typing stops at `12.34`. |
| TC-VAL-06 | Amount `99999999.99` → accepted | **Pass** — reported by the student on 12 November 2026: `99999999.99` accepted. |
| TC-VAL-07 | Amount `100000000` → "Amount can't be more than Rs 99,999,999.99." | **Pass** — reported by the student on 12 November 2026: the maximum-amount message is shown. |
| TC-VAL-08 | Amount `-5`, `abc`, `1.2.3`, `.` → rejected (the number keyboard cannot type `-` or letters) | **Pass** — minus and letters cannot be typed (reported 12 November 2026); the second `.` and the lone `.` checks confirmed by the student's summary report of 12 November 2026 ("All test cases have passed"). |
| TC-VAL-09 | No category → "Choose a category." | **Pass** — reported by the student on 12 November 2026: "Choose a category." shown. |
| TC-VAL-10 | Tomorrow cannot be chosen in the date picker | **Pass** — reported by the student on 12 November 2026: tomorrow cannot be selected. |
| TC-VAL-11 | Today, 1 Jan 2000 and 29 Feb 2024 can be chosen | **Pass** — reported by the student on 12 November 2026 in a summary report ("All Phase 3 manual mobile testing is now complete. All test cases have passed."); no individual observations given. |
| TC-VAL-12 | 31 Dec 1999 cannot be chosen (and 30 Feb does not exist in the picker) | **Pass** — reported by the student on 12 November 2026 in a summary report ("All Phase 3 manual mobile testing is now complete. All test cases have passed."); no individual observations given. |
| TC-VAL-13 | A 200-character note is accepted | **Pass** — reported by the student on 12 November 2026 in a summary report ("All Phase 3 manual mobile testing is now complete. All test cases have passed."); no individual observations given. |
| TC-VAL-14 | Typing in the note stops at 200 characters | **Pass** — reported by the student on 12 November 2026 in a summary report ("All Phase 3 manual mobile testing is now complete. All test cases have passed."); no individual observations given. |
| TC-VAL-15 | A note of only spaces is saved as no note (the row shows the date) | **Pass** — reported by the student on 12 November 2026 in a summary report ("All Phase 3 manual mobile testing is now complete. All test cases have passed."); no individual observations given. |
| TC-VAL-16 | 0.10 + 0.20 as two transactions → Rs 0.30 | **Pass** — reported by the student on 12 November 2026 in a summary report ("All Phase 3 manual mobile testing is now complete. All test cases have passed."); no individual observations given. Not reported individually: which amounts were entered and which total was observed on the phone. |
| TC-PER-01 | Add 3 transactions → swipe the app away → reopen → identical (category and budget steps: Phases 4–5, D-52) | **Pass** — reported by the student on 12 November 2026 in a summary report ("All Phase 3 manual mobile testing is now complete. All test cases have passed."); no individual observations given. |
| TC-PER-02 | Same → Android Settings → Force stop → reopen | **Pass** — reported by the student on 12 November 2026 in a summary report ("All Phase 3 manual mobile testing is now complete. All test cases have passed."); no individual observations given. |
| TC-PER-03 | Same → restart the phone → reopen | **Pass** — reported by the student on 12 November 2026 in a summary report ("All Phase 3 manual mobile testing is now complete. All test cases have passed."); no individual observations given. |
| TC-PER-04 | Edit and delete transactions → reopen → persisted | **Pass** — reported by the student on 12 November 2026 in a summary report ("All Phase 3 manual mobile testing is now complete. All test cases have passed."); no individual observations given. |
| TC-PER-05 | Reload from the Expo developer menu → data present | **Pass** — reported by the student on 12 November 2026 in a summary report ("All Phase 3 manual mobile testing is now complete. All test cases have passed."); no individual observations given. |
| TC-PER-06 | Release APK | Deferred to Phase 9 (D-52) |
| TC-PER-07 | Write → close the file → reopen → read (A) | Automated only — **Pass** (T3-8) |

## Defects found

| # | Severity | Description | Status |
|---|---|---|---|
| 15 | Medium | Pressing Save twice in the same moment saved two transactions: the spinner disables the button only after the next render. A synchronous guard now ignores a second press. | Fixed; regression test "pressing Save twice saves only once" |
| 16 | Medium | "Discard changes?" → Discard did not leave the screen: the unsaved-changes guard was still active when the leave action was replayed. The guard is now switched off first. | Fixed; covered by the TC-TXN-11 test |
| — | — (adapter) | node:sqlite rows with a null prototype, and foreign keys on by default (task 2), found by the adapter contract and fixed in the test adapter | Fixed (APP_ARCHITECTURE.md §4.2) |

## Known limitations (by design in Phase 3)

- Transactions history, Budgets, Reports, Manage Categories and the category form still show Phase 2 sample data (Phases 4–6); tapping a sample history row shows a toast instead of opening Edit (D-59).
- Home's budget snapshot shows the "Set a monthly budget" prompt until budgets exist (Phase 5).
- DEV-15 (reset) arrives with Reset all data in Phase 7. `date-fns` is not installed; the week calculations arrive in Phase 6 (D-59).

## Conclusion

Acceptance criteria met: **Yes** (12 November 2026, recorded from the student's reports) — automated checks pass (A1–A5, T1–T12); every Phase 3 device test passed on the Samsung Galaxy A04s (SM-A047F/DS), Android 14, Expo Go 58.0.5, except the cases deferred by D-52 (TC-ONB-03 → Phase 7, TC-DSH-05 → Phase 5, TC-TXN-06 → Phase 4, TC-PER-06 → Phase 9) and the automated-only TC-TXN-09 and TC-PER-07, which pass.

- [x] Migration 1 passes from an empty database in Jest (T3-2) and on the phone (P3-02, Diagnostics 28/28).
- [x] Type/category mismatch is rejected in every layer: the form offers only categories of the selected type (FR-TXN-03, TC-TXN-04, T9-1), the service rejects it (T8-2) and the database rejects it (T8-1, TC-TXN-09).
- [x] All TC-TXN, TC-VAL, TC-DSH (except the budget snapshot), TC-ONB and TC-PER cases pass on the phone, except those deferred by D-52.
- [x] Balance and monthly totals match hand-calculated values: in the automated tests, balance, month income and month expenses are all checked exactly (T8-1, T8-2, T10-1); on the phone, the balance Rs 45,749.50 was reported individually (TC-DSH-02) and the month income and expense cards were confirmed by the summary report.

Notes for review:
- TC-VAL-11 to 16, TC-PER-01 to 05 and the second part of TC-VAL-08 were reported together in one summary statement, without individual observations.
- P3-02: the SQLite version and a screenshot were not reported.
- D-59 (implementation choices for tasks 6–12) was approved by the student on 13 November 2026 without changes; supervisor agreement for D-51, D-52, D-53 and D-59 is not recorded.

PR #4 was merged into `main` on 13 November 2026 (merge commit `4fb76cb`) after CI passed on `289eb1b`. The post-merge smoke test (TESTING_STRATEGY.md §8) was reported Pass by the student on 13 November 2026. Tagged `phase-3-complete` on the reviewed merge commit `4fb76cb` on 13 November 2026, with the student's confirmation.
