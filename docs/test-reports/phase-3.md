# Test Report — Phase 3

Date: 12 November 2026 (in progress) | Tester: Claude Code (automated checks); Hadia Hassan (device tests — **not started**) | Branch: `phase-3/database-transactions` | App version: 0.1.0
Device: Samsung Galaxy A04s (SM-A047F/DS), Android 14 | Expo Go: 58.0.5 / SDK 58

Scope: database setup and transaction management — [DEVELOPMENT_PHASES.md — Phase 3](../DEVELOPMENT_PHASES.md#phase-3--database-setup-and-transaction-management), tasks 1–12 in order. Decisions: D-52 (device-test deferrals), D-53 (category with budget history cannot be deleted), D-54 (Node types and Jest projects for database tests).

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

## Automated checks (executed on the PC)

| # | Command | Result |
|---|---|---|
| A1 | `npm run check` (typecheck app + db → lint → Prettier → `jest --coverage --ci`) | **Pass** — 36 suites, **458 passed, 0 failed, 0 skipped**; exit 0 (12 November 2026, after task 1) |
| A2 | Coverage | 98.88 % lines, 94.86 % branches overall; `src/lib/` 100 % lines (≥ 95 % threshold) |
| A3 | `npx expo install --check` | **Pass** — "Dependencies are up to date" |
| A4 | `npx expo-doctor@1.21.6` | **Pass** — 20/20 checks |

## On-device database self-tests (Diagnostics)

Not run yet — the Diagnostics screen is task 12.

## Manual test cases on the phone

Not started. Scope per DEVELOPMENT_PHASES.md Phase 3 and D-52: TC-ONB (except TC-ONB-03), TC-DSH (except TC-DSH-05), TC-TXN (except TC-TXN-06), TC-VAL, TC-PER (transaction parts of TC-PER-01 to 03, TC-PER-04, 05, 07).

## Defects found

None so far.

## Conclusion

In progress — task 1 of 12 complete.
