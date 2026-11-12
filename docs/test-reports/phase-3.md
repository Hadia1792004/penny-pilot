# Test Report — Phase 3

Date: 12 November 2026 (in progress) | Tester: Claude Code (automated checks); Hadia Hassan (device tests — **not started**) | Branch: `phase-3/database-transactions` | App version: 0.1.0
Device: Samsung Galaxy A04s (SM-A047F/DS), Android 14 | Expo Go: 58.0.5 / SDK 58

Scope: database setup and transaction management — [DEVELOPMENT_PHASES.md — Phase 3](../DEVELOPMENT_PHASES.md#phase-3--database-setup-and-transaction-management), tasks 1–12 in order. Decisions: D-52 (device-test deferrals), D-53 (category with budget history cannot be deleted), D-54 (Node types and Jest projects for database tests), D-55 (`DbClient` design), D-56 (migration 1 details), D-57 (`DatabaseProvider`), D-58 (first-launch routing).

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
| P3-01 | Start the app in Expo Go (after `npm start -- --clear`): the splash stays until the app is ready, then Home appears with no database error view. This is the first run of the real expo-sqlite connection and migrations on the phone. | Pending |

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
| TC-ONB-01 | Clear Expo Go's storage (Android Settings → Apps → Expo Go → Storage → Clear storage; this deletes all Expo Go app data, including Hisaab's database), then open the app: Welcome appears | Pending |
| TC-ONB-02 | Tap Get Started → Home; Back on Home leaves the app; close the app fully (swipe away) and reopen → Home opens directly, no Welcome | Pending |
| TC-ONB-03 | After Reset all data, Welcome is still not shown | Deferred to Phase 7 (D-52) |

## Automated checks (executed on the PC)

| # | Command | Result |
|---|---|---|
| A1 | `npm run check` (typecheck app + db → lint → Prettier → `jest --coverage --ci`) | **Pass** — 49 suites, **612 passed, 0 failed, 0 skipped**; exit 0 (12 November 2026, after task 5; after task 4: 46 suites, 589; after task 3: 42, 570; after task 2: 39, 507; after task 1: 36, 458) |
| A2 | Coverage | 99.19 % lines, 93 % branches overall; `src/db/` (incl. `migrations/`, `repositories/`) 100 % lines (≥ 85 % threshold); `src/providers/`, `src/features/settings/`, `src/validation/` 100 % lines; `src/lib/` 100 % lines (≥ 95 %) |
| A3 | `npx expo install --check` | **Pass** — "Dependencies are up to date" |
| A4 | `npx expo-doctor@1.21.6` | **Pass** — 20/20 checks |

## On-device database self-tests (Diagnostics)

Not run yet — the Diagnostics screen is task 12.

## Manual test cases on the phone

Not started. Scope per DEVELOPMENT_PHASES.md Phase 3 and D-52: TC-ONB (except TC-ONB-03), TC-DSH (except TC-DSH-05), TC-TXN (except TC-TXN-06), TC-VAL, TC-PER (transaction parts of TC-PER-01 to 03, TC-PER-04, 05, 07).

## Defects found

None so far.

## Conclusion

In progress — tasks 1 to 5 of 12 complete (task 5 awaiting the student's review before commit; device checks P3-01, TC-ONB-01 and TC-ONB-02 pending).
