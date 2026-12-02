# Test Report — Phase 8

Date: 17 November 2026 | Tester: Claude Code (automated checks); the student (device tests, 17 November 2026; task 2, task 3 and task 4B device tests, 18 November 2026; roadmap F2, F3 and F4 device tests, 20 November 2026) | Branch: `phase-8/supabase-auth-cloud-sync` | Commit: `f0ebeb3` (task 1 code and tests); report `7a75521`; `95898ed` (task 2 code and tests); `f368588` (task 3 code and tests); `7622cae` (task 4A code and tests); `7bfbb96` (task 4B code and tests); `3919628` (roadmap F1); `2dc7473` … `48a760d` (roadmap F2, 19 November 2026); `4879af9`, `ca8b166`, `e3c7fde` (roadmap F3, 20 November 2026); `82977c5`, `be9fca7`, `1d081df` (roadmap F4, 20 November 2026); `ed2c29f` … `283054f` (roadmap F5–F13, 20 November 2026); `92ae83f` (D-120 … D-122), `3d9e233` (D-123), `22997ab` (D-123 amendment) and the documentation commit after it (committed 23 November 2026); later commits are named in each section | App version: 0.1.0
Device: Samsung Galaxy A04s (SM-A047F/DS), Android 14 (reported by the student: same phone as earlier phases) | Expo Go / SDK: 58.0.5 / SDK 58; the EAS `preview` APK for D-130 and D-132 (29 November 2026)

Scope: Phase 8 — accounts, cloud sync, backup and Home improvements ([DEVELOPMENT_PHASES.md — Phase 8](../DEVELOPMENT_PHASES.md), D-97, D-98). This report grows task by task. Done so far: **task 1 — Home month navigation and selected-month figures** (FR-DSH-08, FR-DSH-09, NFR-17 in part; D-100) and **task 2 — sync groundwork, migration 2** (technical prerequisite for FR-SYNC; D-101; automated checks and device tests P8-08 – P8-11 passed) and **task 3 — NFR-17 performance targets and measurement** (D-102, D-103; automated checks and device tests P8-12 – P8-16 passed) and **tasks 4A and 4B — email accounts: Supabase foundation and account screens** (FR-AUTH-01, FR-AUTH-05; D-104, D-105; automated checks and device tests TC-AUTH-01 – TC-AUTH-09 passed) and **roadmap F1 and F2 — the same email accounts moved to Firebase** (D-108, D-109; automated checks passed; device tests P8-F2-01 – 10 passed on 20 November 2026) and **roadmap F3 — password limit and one error message** (D-110; automated checks passed; device test P8-F3-01 passed on 20 November 2026) and **roadmap F4 — email verification and password reset** (D-111; automated checks passed; device tests P8-F4-01 – 07 passed on 20 November 2026). Since then: **roadmap F5–F13** — Firestore, sync, account deletion, JSON export (D-112 … D-119; device tests passed on 20 November 2026; Google and Apple sign-in not implemented, D-117, D-118; FR-UIX-01 in part, D-119) — and **D-120 … D-123** — the Penny-Pilot rebrand, Welcome with guest mode and Log out, profile isolation and account deletion recovery, with the D-123 amendment of 23 November 2026 (automated checks pass; device tests run on 24 November 2026, see each section; not run: P8-D120-05, P8-D123-06 and 07, and P8-F7-03 and F7-04 within P8-D122-10; P8-D122-01 not confirmed). P8-F7-03, P8-D123-07 and P8-D122-01 passed on 25 November 2026 as one-phone variants (see their sections), and P8-D122-08 with a second variant — these four results were reported by the student but are **not supported by the PC's Expo logs; rerun pending** (note of 26 November 2026, see "25 November 2026 results and the Expo logs"). P8-D127-01 … 04, reported the same way on 25 November 2026, were **rerun on 26 November 2026** and passed (see "D-127 — device checks rerun"), as did P8-D128-01 and 02; part of that rerun is on a verified Expo load and part is student-reported from separate phone testing, as each row says. P8-D123-06's one-phone variant was attempted on 25 November 2026 and stopped without a result. Phase 8 is not complete.

## Task 1 — Home month navigation and selected-month figures (D-100)

| # | Check | Result |
|---|---|---|
| T1-1 | `src/lib/swipe.test.ts`: a finger moving right asks for the previous month, left for the next; drags shorter than 60 dp, or less than twice as far sideways as vertically, are ignored; a swipe only starts after 12 dp sideways | **Pass** |
| T1-2 | `__tests__/db/transactionRepository.test.ts`: `listRecentTransactions` with a range returns only that half-open month, newest first, at most the limit | **Pass** |
| T1-3 | `__tests__/db/transactionService.test.ts` (real SQLite): the current month keeps the all-time balance (BR-01) and equals the default; a past month's totals and its end-of-month balance (the month's last day counts, the next month's first day does not); end balance + next month's income − expenses = next month's end balance; a past month lists only its own transactions; a month before any transaction is all zero; the budget that applied in the past month; January 2000 reachable, December 1999, future months and malformed keys rejected | **Pass** |
| T1-4 | `useMonthSwipe.test.ts`: the responder claims a sideways drag but not taps or vertical scrolling, keeps the touch until release, and reports previous / next / nothing | **Pass** |
| T1-5 | Component tests: `MonthSwitcher` (header, caption, previous/next, disabled direction, "Back to this month"); `BalanceCard` with a past-month label (shown and read by TalkBack); `BudgetSnapshotCard` in a past month (no-budget note without a button; figures read-only, the month named to TalkBack) | **Pass** |
| T1-6 | `__tests__/home-month.test.tsx` (whole app, real database): opens on the current month with › disabled; ‹ shows last month's income, expenses, "Balance at end of …" and only that month's transactions; › and "Back to this month" return; an empty past month shows zeros and "No transactions in …" without the first-transaction tip; a past month's budget note; a swipe right/left changes month, a swipe left in the current month and a short drag do nothing | **Pass** |
| T1-7 | Existing Home tests (`home.test.tsx`, `home-empty.test.tsx`, navigation, dark theme) unchanged and passing | **Pass** |

## Automated checks (executed on the PC, 17 November 2026, on the code committed unchanged as `f0ebeb3`)

| # | Command | Result |
|---|---|---|
| A1 | `npm run check` (typecheck app + db → lint → Prettier → `jest --coverage --ci`) | **Pass** — exit 0; 92 suites, **1,560 passed, 0 failed, 0 skipped** |
| A2 | Coverage | 99.42 % lines, 92.38 % branches overall; `src/lib/` 100 % lines; `src/db/` and `src/features/transactions/services/` 100 % lines; `app/(tabs)/index.tsx`, `MonthSwitcher.tsx`, `useMonthSwipe.ts`, `useDashboard.ts`, `swipe.ts` 100 % lines |
| A3 | `npx expo-doctor`, `npx expo export` | **Not run** for task 1 (no package or configuration changed) |

No package was added: the swipe uses React Native's built-in `PanResponder`.

## Manual test cases on the phone

Start with `npm start -- --clear`. **No result is recorded until the student reports it.** Use data in at least three months (e.g. the 1,000 Diagnostics test transactions, which span many months).

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| P8-01 | Open Home | The month card shows this month with "This month"; › is disabled; the balance reads "Available balance" and equals the balance before this change | **Pass** — reported by the student on 17 November 2026. |
| P8-02 | Tap ‹ several times, then › | Each month's income and expenses match the Transactions tab filtered to that month; the balance reads "Balance at end of …"; the list is "Latest in …" with only that month's transactions | **Pass** — reported by the student on 17 November 2026. |
| P8-03 | Swipe right across the cards, then left; also start a swipe on a transaction row | Right = previous month, left = next; no transaction opens during a swipe; vertical scrolling and pull to refresh still work | **Pass** — reported by the student on 17 November 2026. |
| P8-04 | In a past month: "Back to this month"; then add a transaction with + while a past month is shown | Returns to this month; after saving, the figures of the month shown update | **Pass** — reported by the student on 17 November 2026. |
| P8-05 | Go back to a month with no transactions, and to one with no budget | "No transactions in …" and zeros; "No monthly budget — None was set for …", no button | **Pass** — reported by the student on 17 November 2026. |
| P8-06 | Light and dark theme, largest font size, TalkBack on the month card | Readable, nothing cut off; TalkBack reads "Previous month" / "Next month" buttons, the month as a header and "Back to this month" | **Pass** — reported by the student on 17 November 2026. |
| P8-07 | Diagnostics → Run database self-tests | 29/29 (task 1 changes no schema) | **Pass** — reported by the student on 17 November 2026. |

## Task 2 — Sync groundwork: migration 2 (D-101)

Executed on the PC, 17 November 2026, on an uncommitted working tree on `e977b07`.

| # | Check | Result |
|---|---|---|
| T2-0 | Risk 1: the SQLite UUID expression — 100,000 generated values on Node's SQLite 3.53.1: 0 invalid, all distinct, version digit `4`, variant `8` 25,412 · `9` 24,859 · `a` 24,981 · `b` 24,748 | **Pass** |
| T2-0b | Risk 2: `VACUUM INTO ?` with a bound path on Node's SQLite 3.53.1 (a WAL file database): copy written and readable; an existing target is refused ("output file already exists", handled as *kept*); not allowed inside a transaction (the runner calls it before) | **Pass** on Node; verified on the phone by DEV-17 (P8-09, 31/31, 18 November 2026) |
| T2-1 | `migration002.test.ts` DBT-MIG-04: a populated version-1 database (1,006 transactions incl. Urdu, emoji, quotes, line breaks, formulas and the maximum amount; renamed and archived defaults; custom categories; budget history with a removal marker; changed settings) upgrades with **every version-1 column of every row unchanged**, the same totals per type and month, `integrity_check` ok, no foreign-key problems; every row has a unique UUID v4, the defaults their fixed ids (also on a fresh install), `deleted_at` NULL, `change_rev` 1, `synced_rev` 0 | **Pass** |
| T2-2 | DBT-MIG-03 for migration 2: a failure injected after every step of migration 2 leaves version 1, the schema (every `sqlite_schema` row) and all data exactly as before | **Pass** |
| T2-3 | DBT-MIG-07: `hisaab-backup-v1.db` written next to the file database and holding the version-1 data; an existing copy is kept; an in-memory database (no file) is refused with nothing migrated; any other copy failure is passed on; `migrate.test.ts`: the hook runs once with the old version, not for fresh or up-to-date databases, and a failing hook stops every migration | **Pass** |
| T2-4 | Triggers: id filled in on insert and kept when given; changing an id → `UID_IMMUTABLE`; duplicate id → `UNIQUE`; `change_rev` +1 per change on all three tables, not for `synced_rev` alone; migration-1 triggers still fire | **Pass** |
| T2-5 | `softDelete.test.ts` (DBT-DEL-01): every repository read and the loaders (Home, history, reports, budgets, CSV) return the same on a database with and without rows marked deleted (33 reads; the deleted rows are confirmed present by raw counts); a mutation check — removing two of the filters — made 6 of these tests fail | **Pass** |
| T2-6 | Deletion rule: never-synced transaction / category removed for good; synced ones marked and waiting to upload; a category still referenced by a deleted transaction is marked (no foreign-key break); a deleted category's name can be reused; defaults cannot be marked; Reset removes or marks and leaves 13 live defaults; setting a budget again brings back a marked record | **Pass** |
| T2-7 | App start (`DatabaseProvider.test.tsx`): an existing version-1 file database is copied to `hisaab-backup-v1.db`, then migrated; an in-memory one shows the database error view and stays at version 1. Reset (`settings-reset.test.tsx`) also deletes `hisaab-backup-v1.db`; `deleteMigrationBackups` is quiet when there is no copy and logs other failures in development | **Pass** |
| T2-8 | Diagnostics: DEV-17 and DEV-18 added; all 31 checks pass on Node's SQLite (`selfTests.test.ts`) and in the Diagnostics route test ("31/31 passed") | **Pass** |
| T2-9 | `schema.test.ts`: the code's migration 2 SQL equals the SQL documented in DATABASE_DESIGN.md §8.3 | **Pass** |

| # | Command | Result |
|---|---|---|
| A4 | `npm run check` after task 2 | **Pass** — exit 0; typecheck, lint and Prettier clean; 95 suites, **1,628 passed, 0 failed, 0 skipped**; 99.44 % lines, 92.38 % branches; `src/db/` (incl. `migrationBackup.ts`, `migrationBackupFiles.ts`, `migrations/002_sync_groundwork.ts`) 100 % lines; every threshold met |

No package was added.

### Task 2 — manual tests on the phone

**Before installing this build, keep the evidence:** note the figures below and take a CSV export (Settings → Export CSV) on the current build.

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| P8-08 | Before updating: note Home's balance for this month and two past months, Budgets for this month, Reports Month totals, the number of transactions (Transactions summary line), and export a CSV. Then start the new build | The app opens normally (no error screen); every figure is identical; a new CSV export is identical to the old one | **Pass** — reported by the student on 18 November 2026. Figures noted and CSV exported before the update; after it the app opened normally and every figure and the new CSV export were identical. |
| P8-09 | Diagnostics → Run database self-tests | **31/31**, including DEV-17 (fixed ids and the copy step on expo-sqlite) and DEV-18; the user's data is unchanged afterwards | **Pass** — reported by the student on 18 November 2026. Diagnostics 31/31, including DEV-17 and DEV-18; the user's data was unchanged afterwards. |
| P8-10 | Delete a transaction; delete an unused custom category; then Reset all data | Each disappears as before; Reset leaves the 13 defaults, keeps the theme, Welcome not shown | **Pass** — reported by the student on 18 November 2026. Transaction `P8 Temporary Test` deleted; unused custom category `P8 Delete Test` showed Delete and was deleted; Reset left the 13 defaults, kept the theme, Welcome not shown. Category `P8 Test` offered only Archive with "Has budget history — archive it instead.", as designed (D-53). |
| P8-11 | Close the app, reopen; force-stop and reopen | Opens straight to Home, no error, data intact (no second migration) | **Pass** — reported by the student on 18 November 2026. After closing and reopening, and after a force-stop, the app opened straight to Home with no error and the data intact. |

## Task 3 — NFR-17 performance targets and measurement (D-102, D-103)

Executed on the PC, 18 November 2026, on an uncommitted working tree on `329e657`.

| # | Check | Result |
|---|---|---|
| T3-1 | `screenTiming.test.ts` (real SQLite, fake clock): all 8 items timed 3 times, the slowest run counts; exactly 300 ms is within the target, 301 ms over; with 1,000 test transactions the data (count, total, `[dev-timing]` rows) is unchanged afterwards and no timing row is left, not even marked deleted; when timing fails after a save, the save is still deleted; refused with every category archived and in a release build, without writing | **Pass** |
| T3-2 | `diagnostics.test.tsx`: **Time screen loads** shows "N of 8 within 300 ms (3 runs each)" and one "label: N ms — within/over 300 ms" line per item, and leaves the user's own transaction as the only row; with every category archived it shows "No active categories to use." and no results | **Pass** |
| T3-3 | `reloads.test.tsx` (PERF-3, TC-NFR-07): with all four data tabs open, an add, an edit, a delete and a return to the foreground each call `loadDashboard`, `loadHistory`, `loadBudgetMonth` and `loadReport` exactly once more; closing Add Transaction without saving calls none. Mutation check: a second data-version increase after a timer tick on save made the test fail (Home 3 calls instead of 2); two increases in the same tick do not reload twice, because React renders once | **Pass** |
| T3-4 | `queryPlans.test.ts` (PERF-4, TC-NFR-08): every read of the PERF-1 loaders and five filtered history views on 1,000 test transactions; every query limited by a date range or a category uses `SEARCH … USING INDEX` (`ix_transactions_date` or `ix_transactions_type_date`) and no `SCAN` of `transactions`; all-time reads come only from the exempt screens and the `EXISTS` check (D-103). Mutation check: with `ix_transactions_date` and `ix_transactions_type_date` dropped, the index test fails | **Pass** |
| A5 | `npm run check` after task 3 | **Pass** — exit 0; typecheck, lint and Prettier clean; 98 suites, **1,646 passed, 0 failed, 0 skipped**; 98.73 % statements, 92.21 % branches, 99.45 % lines; `screenTiming.ts` 100 % lines; every threshold met |

No package was added; no schema change. Observation (no action, PERF-4 passes): a category filter without a date range is answered by `ix_transactions_type_date` on the type only, not by `ix_transactions_category_date`.

### Task 3 — manual tests on the phone

Start with `npm start -- --clear`. Conditions (D-102): the Samsung Galaxy A04s in Expo Go, your data plus the 1,000 test transactions. **No result is recorded until the student reports it.**

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| P8-12 | Diagnostics → **Seed 1,000 test transactions** | "Test transactions: 1,000" | **Pass** — reported by the student on 18 November 2026: 1,000 test transactions seeded. |
| P8-13 | **Time screen loads** (TC-NFR-05, TC-NFR-09); note every line | "8 of 8 within 300 ms (3 runs each)"; every line "— within 300 ms" | **Pass** — reported by the student on 18 November 2026: all 8 items within 300 ms — Home (this month) 15 ms, Home (last month) 13 ms, Transactions 15 ms, Budgets (this month) 23 ms, Reports (Month) 12 ms, Reports (Week) 13 ms, Manage Categories 9 ms, Saving a transaction 22 ms (slowest 23 ms). |
| P8-14 | Open each tab; change month on Home, Budgets and Reports; switch Reports Week/Month (TC-NFR-06) | The real figures replace the placeholders within about 1 second; no freeze | **Pass** — reported by the student on 18 November 2026: Home, Transactions, Budgets and Reports loaded correctly; changing month on Home, Budgets and Reports and switching Reports Week/Month worked without freezing. |
| P8-15 | Repeat P4-PERF-2 (fling Transactions top ↔ bottom 3 times, date and amount order) and P4-PERF-3 (**Time history queries**) (TC-NFR-10) | No visible stutter or blank gaps; slowest history query ≤ 500 ms | **Pass** — reported by the student on 18 November 2026: date-order and amount-order scrolling, three repetitions each, without visible stutter or blank spaces; Time history queries: slowest 19 ms (18 runs). |
| P8-16 | **Remove test transactions** → Remove; check Transactions for a Rs 1 `[dev-timing]` row | "Test transactions: 0"; your own transactions and Home figures as before; no `[dev-timing]` row | **Pass** — reported by the student on 18 November 2026: the test transaction count was already 0 and **Remove test transactions** was correctly disabled, so Remove was not pressed in this step; no `[dev-timing]` transaction was visible; the original transactions remained intact. |

## Task 4A — Supabase authentication foundation (D-104)

Executed on the PC, 18 November 2026, on an uncommitted working tree on `57690a7`. No screen uses this code yet, so there are no device tests in this task.

| # | Check | Result |
|---|---|---|
| T4A-1 | `src/validation/auth.test.ts`: email trimmed and lower-cased, invalid addresses refused; sign-up password ≥ 8 characters and ≤ 72 UTF-8 bytes (a 48-character Urdu password of 73 bytes is refused); spaces kept; sign-in accepts any non-empty password | **Pass** |
| T4A-2 | `supabaseConfig.test.ts`: missing values, the `.env.example` placeholders (read from the file) and blank values count as not configured; only `https` URLs; a `sb_secret_…` key and a service-role JWT are refused; the key never appears in a refusal | **Pass** |
| T4A-3 | `secureSessionStorage.test.ts`: round trip; values split into chunks ≤ 1,800 characters; shorter values remove old chunks; a missing chunk, a wrong length, an unreadable index, an interrupted write and an unreadable Keystore all give "signed out" (never a damaged session); failed writes are passed on; nothing is logged | **Pass** |
| T4A-4 | `supabaseClient.test.ts`: the client gets the SecureStore adapter, its own storage key, `persistSession`, `autoRefreshToken`, `detectSessionInUrl: false`; `getSupabase` creates no client without valid settings or with a secret key, and one client on first use; `connectAutoRefresh` refreshes only while the app is active | **Pass** |
| T4A-5 | `authService.test.ts` (mocked Supabase): sign-up (confirmation needed or not), sign-in, sign-out of this phone only; invalid input is never sent; each Supabase error, a network failure and thrown errors map to fixed messages; without settings "Accounts are not available"; across all failures no password, email, token or server text reaches a result or the log — only `Sign-up failed (UNKNOWN).` style lines in development | **Pass** |
| T4A-6 | `authSession.test.ts` (the **real** supabase-js 2.118.0, in-memory SecureStore, fake network): sign-in stores the session only in secure storage, in several chunks; a new client on the same storage is still signed in without network; sign-out **without internet** removes the session from the phone; wrong credentials and no network store nothing and give the right message; no token or password is logged | **Pass** |
| A6 | `npm run check` after task 4A | **Pass** — exit 0; typecheck, lint and Prettier clean; 104 suites, **1,729 passed, 0 failed, 0 skipped**; 99.36 % lines, 92.59 % branches; `src/features/auth/services/` 97.65 % lines (new threshold 85 %) |
| A7 | `npx expo export --platform android` | **Pass** — 1,618 modules. No screen imports the auth code yet, so this confirms the app is unaffected (including the kept `expo-secure-store` config plugin), not that supabase-js runs on the phone |
| A8 | `npx expo install --check`, `npx expo-doctor@1.21.8`, `npm audit` | Five packages behind the latest SDK 58 patch releases (not caused by this task; not updated); audit 81 findings, unchanged by this install — details in TECH_STACK_AND_LIBRARIES.md §7.6 |

**Not verified yet (next task, on the phone):** supabase-js on Hermes in Expo Go (React Native 0.88's `URL` is expected to be enough — no polyfill), SecureStore on the Galaxy A04s, and a real Supabase project (sign-up email, sign-in, sign-out, airplane mode).

## Task 4B — Account screens (D-105)

Executed on the PC, 18 November 2026, on an uncommitted working tree on `1830dda`.

| # | Check | Result |
|---|---|---|
| T4B-1 | `authService.test.ts` (6 new): `isAvailable`; `getAccount` returns only the email, `null` when signed out or when the session cannot be read; `onAccountChange` reports each change and unsubscribes; `connectRefresh` starts and stops token refresh; without settings none of them does anything | **Pass** |
| T4B-2 | `AuthProvider.test.tsx` (11): unavailable without settings and nothing called; signed in from a saved session, signed out without one; follows auth events; sign-in, a failed sign-in, sign-up with and without confirmation, sign-out; listening and refresh stop on unmount | **Pass** |
| T4B-3 | `inputs.test.tsx` (3 new): `TextField` with `secureTextEntry`, `autoComplete` and a labelled trailing button ("Show password" / "Hide password") in light and dark; 48 dp button, no extra right padding | **Pass** |
| T4B-4 | `account.test.tsx` (18, whole app, fake auth service): the Account group is hidden without settings and first in Settings otherwise, with the caption; signed in shows the email and Sign out; Sign out asks, Cancel keeps it, Sign out shows "Signed out" and leaves every transaction and category row unchanged; Account opens on Sign in with the privacy line and autofill hints; show/hide password; field messages and nothing sent for invalid input; sign-in → "Signed in" → Settings with the email; failures in a banner with the typed values kept; two presses sign in once; Create account helper, `new-password` and the 8-character rule; "Check your email" then Sign in with the email kept and the password cleared; "Account created" → Settings; a failed sign-up stays on Create account; switching mode clears the banner; Back returns to Settings; `/account` without accounts goes to Settings | **Pass** |
| T4B-5 | `navigation.test.tsx` (1 new): `/account` without Supabase settings goes to Settings; every existing route unchanged | **Pass** |
| A9 | `npm run check` after task 4B | **Pass** — exit 0; typecheck, lint and Prettier clean; 106 suites, **1,770 passed, 0 failed, 0 skipped**; 99.35 % lines, 92.53 % branches; `account.tsx`, `AccountForm.tsx`, `AuthProvider.tsx`, `TextField.tsx` 100 % lines; `src/features/auth/services/` 97.9 % lines; every threshold met |
| A10 | `npx expo export --platform android` | **Pass** — 1,671 modules (task 4A: 1,618), Hermes bundle 5.0 MB; supabase-js is now part of the app bundle and builds with Metro |

### Task 4B — manual tests on the phone

Needs a Supabase project and a `.env` with its URL and public key (TECH_STACK_AND_LIBRARIES.md §7.6; Supabase setup in the task 4A notes). Start with `npx expo start --clear`. **No result is recorded until the student reports it.** These also verify on the phone what task 4A could not: supabase-js on Hermes in Expo Go and SecureStore on the Galaxy A04s.

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| TC-AUTH-01 | Settings → Sign in or create account → Create account (real email, 8+ characters) | "Check your email" card naming the address; mode switches to Sign in; the email arrives | **Pass** — reported by the student on 18 November 2026: "Check your email" card shown and the confirmation email arrived; the mode switched to Sign in with the email kept and the password cleared. |
| TC-AUTH-02 | Sign in before confirming | "Confirm your email address first, using the link we sent you." | **Pass** — reported by the student on 18 November 2026: the confirm-email banner was shown; stayed on Account. |
| TC-AUTH-03 | Confirm with the link, then sign in | Toast "Signed in"; Settings shows "Signed in as" with the email | **Pass** — reported by the student on 18 November 2026: after confirming, toast "Signed in"; Settings showed the email under "Signed in as". |
| TC-AUTH-04 | Close and reopen; force-stop and reopen | Still signed in; no error | **Pass** — reported by the student on 18 November 2026: still signed in after closing and reopening, and after a force-stop. |
| TC-AUTH-05 | Wrong password; invalid email; empty password | "Incorrect email address or password."; field messages | **Pass** — reported by the student on 18 November 2026: all three messages shown (wrong password, invalid email, empty password). |
| TC-AUTH-06 | Airplane mode: sign in; use the rest of the app; sign out | "Couldn't connect. …"; everything else works; sign-out works | **Pass** — reported by the student on 18 November 2026: offline sign-in showed "Couldn't connect…"; the rest of the app worked offline; sign-out worked offline. |
| TC-AUTH-07 | Sign out → Cancel; then Sign out → Sign out | Cancel changes nothing; "Signed out"; all transactions, budgets and categories unchanged | **Pass** — reported by the student on 18 November 2026: Cancel kept the user signed in; Sign out showed "Signed out" and the signed-out row and caption; data unchanged before and after signing out. |
| TC-AUTH-08 | Light/dark, largest font, TalkBack on the Account screen | Readable; "Show password" / "Hide password" read out; errors announced | **Pass** — reported by the student on 18 November 2026: readable in light and dark and at the largest font; TalkBack correct. |
| TC-AUTH-09 | Without `.env` | No Account group; the app as before | **Pass** — reported by the student on 18 November 2026: no Account group without `.env`. |

TC-AUTH-01, 03 and 04 confirm on the phone what task 4A could not: supabase-js runs on Hermes in Expo Go without a URL polyfill, and SecureStore saves and restores the session on the Galaxy A04s.

## Task 4C — not delivered (D-106, D-107; superseded by D-108)

Email confirmation and password reset on Supabase — first with 6-digit codes (D-106), then with PKCE email links (D-107) — were partly implemented in the working tree but **never committed, never device-tested, and `npm run check` did not pass on them** (28 type errors in the test files, one Prettier failure; 62 failing Jest tests, 19 November 2026). Device tests TC-AUTH-10 … 18 were **not run**. When Firebase replaced Supabase (D-108), the work was copied outside the repository (`hisaab-safety-copies/2026-11-19-task4c-before-F0`, next to the project folder) and removed in roadmap task F1. Email verification and password reset (FR-AUTH-04) are planned on Firebase in task F4.

## Roadmap F1 — Clean-up of the unfinished Task 4C work (D-108)

| # | Check | Result |
|---|---|---|
| F1-1 | The Task 4C changes to the auth service, provider, Account screen, validation, limits and their tests, and the Task 4C text in TESTING_STRATEGY.md, UI_UX_AND_BRANDING.md and this report, returned to the committed Task 4B version (`git restore --source=HEAD`) | Done — identical in content to commit `1f67932` |
| F1-2 | `authLinks.ts`, `PasswordField.tsx` and `useCooldown.ts` (never committed) removed from the working tree | Done — kept in the safety copy; `PasswordField` and `useCooldown` may be brought back in F4 |
| F1-3 | App scheme `com.hadiahassan.hisaab` in `app.json` kept (D-107 (4), carried into D-108) | Kept |

### Roadmap F1 — automated checks (executed on the PC, 19 November 2026)

| # | Command | Result |
|---|---|---|
| F1-A1 | `npm run check` (typecheck, lint, Prettier, Jest with coverage) | **Pass** — 106 of 106 suites, 1,770 of 1,770 tests; coverage thresholds met (`src/lib` 100 % lines, `src/db` 100 %, `src/features/auth/services` 97.9 %) |

No separate device test is planned for F1: the app's code is the device-tested Task 4B version (TC-AUTH-01 … 09), and only the scheme in `app.json` differs from it — the scheme matters only for links into a development or release build. The F2 device tests run on top of this code.

## Roadmap F2 — Email accounts on Firebase (D-108, D-109)

Implemented in steps, each committed after `npm run check` passed: `2dc7473` (`firebase` 13.1.0), `4161d80` (Jest mapping and type declaration), `925609d` (settings), `e21a129` (SecureStore keys), `1a2e4ed` (client), `ebe16b6` (auth service, provider and Account screen), `48a760d` (Supabase client and settings removed).

### Roadmap F2 — automated checks (executed on the PC, 19 November 2026)

| # | Check | Result |
|---|---|---|
| F2-A1 | Baseline after installing `firebase` 13.1.0 (D-1): `npm run check`; `npm audit --package-lock-only` on the new and the committed lockfile; `npx expo install --check` | **Pass** — 106 suites, 1,770 tests. Audit 27 moderate before, 27 moderate + 4 high after: the 4 are two `@grpc/grpc-js` advisories, used only by Firestore's Node builds (not fixed — npm's only fix is `firebase` 9.14.0; TECH_STACK_AND_LIBRARIES.md §7.7). `expo install --check`: the same five SDK 58 patch updates as before the install |
| F2-A2 | `firebaseSdk.test.ts`: Jest loads the React Native build of `firebase/auth` (with `getReactNativePersistence`) and `firebase/app` | **Pass** (2). The first mapping (`firebase/auth` → `@firebase/auth`) **failed**: Jest loaded the Node build; corrected to the React Native build file (D-109 (7)) |
| F2-A3 | Type check of `getReactNativePersistence` without and with `firebaseReactNative.d.ts` | Without: `TS2305 … has no exported member 'getReactNativePersistence'`; with: passes |
| F2-A4 | `firebaseConfig.test.ts`: placeholders and empty values are "not configured", wrong shapes refused, service-account values refused even alone, no value in a refusal | **Pass** (29); `firebaseConfig.ts` 100 % |
| F2-A5 | `firebaseSessionStorage.test.ts`: Firebase's key names become SecureStore-safe keys (chunk names too), no two collide, a long session round-trips; the real Firebase persistence uses only safe keys and sends nothing while signed out | **Pass** (9); 100 % |
| F2-A6 | `firebaseClient.test.ts`: created once, on first use, only with valid settings; storage is the SecureStore adapter; the old Supabase session is removed on first use and nothing else is touched (E2) | **Pass** (8); 100 % |
| F2-A7 | `authService.test.ts`: every Firebase error code to its fixed message, invalid input never sent, unavailable without settings, nothing secret in a result or the log | **Pass** (37) |
| F2-A8 | `authSession.test.ts` (the **real** Firebase React Native build, in-memory SecureStore, fake Identity Toolkit; E5): sign-up saves the session only in SecureStore, in chunks; restart keeps the user signed in offline; the listener sees sign-in and sign-out; sign-in; offline sign-out removes the session; wrong password, existing address and no network give their messages and store nothing | **Pass** (8) |
| F2-A9 | `AuthProvider.test.tsx`, `__tests__/account.test.tsx` (privacy line names Firebase (Google)), `__tests__/navigation.test.tsx` | **Pass** |
| F2-A10 | `npm run check` after removing the Supabase client and settings | **Pass** — 108 suites, 1,803 tests; `src/features/auth/services` 100 % |
| F2-A11 | `npx expo export --platform android --source-maps --clear` and the bundle's source map | **Pass** — Hermes bundle 4.1 MB, 1,609 modules: Firebase's React Native auth build, `@firebase/app`, `component`, `logger`, `util`, `idb`; **no** Firestore, gRPC, analytics, messaging or Supabase code |
| F2-A12 | After `npm uninstall @supabase/supabase-js` (step 12): `npm ls --offline`, `npm run check`, Android export, `npm audit --package-lock-only` | **Pass** — 8 packages removed (Supabase's 7 and `iceberg-js`), nothing else changed; 108 suites, 1,803 tests; the same bundle (`entry-4ba3a47b…`, 4.1 MB); audit unchanged (31: 27 moderate, 4 high) |

### Roadmap F2 — manual tests on the phone

Need the student's Firebase project (a **Web app**; Authentication → Sign-in method → Email/Password on; Authentication → Settings → email enumeration protection on) and a `.env` with its four `EXPO_PUBLIC_FIREBASE_*` values (`.env.example`). Start with `npx expo start --clear` so the new `.env` is read. Cases: TESTING_STRATEGY.md §7.12.

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| P8-F2-01 | Create account with a real email | Toast "Account created"; "Signed in as" the email; the account in Firebase console → Users | **Pass** — reported by the student on 20 November 2026: account created with the student's email address; toast "Account created", back on Settings with "Signed in as" the address; the account listed in Firebase console → Authentication → Users. No confirmation email, as expected until F4. |
| P8-F2-02 | Sign out, sign in again | Toast "Signed in" | **Pass** — reported by the student on 20 November 2026: signed out (toast "Signed out"; Settings showed "Sign in or create account"), then signed in with the same account (toast "Signed in"; back on Settings with "Signed in as" the student's email address). |
| P8-F2-03 | Close/reopen; force-stop; restart the phone | Still signed in | **Pass** — reported by the student on 20 November 2026: still signed in ("Signed in as" the student's email address, no error) after closing and reopening Expo Go, after Force stop (Android Settings → Apps → Expo Go) and after restarting the phone. First phone-restart check on the device (TC-AUTH-04 covered close and force-stop only). |
| P8-F2-04 | Wrong password; invalid email; empty password | The fixed messages | **Pass** — reported by the student on 20 November 2026: wrong password → banner "Incorrect email address or password."; invalid email → "Enter a valid email address." under Email; empty password → "Enter your password." under Password. Nothing is sent for invalid input: shown by the code (the form's Zod check stops `signIn`), not observable in Expo Go. |
| P8-F2-05 | Create account with an address that already has one | "Couldn't create an account with this email. If you already have one, sign in." | **Pass** — reported by the student on 20 November 2026: Create account with the address from P8-F2-01 showed the banner "Couldn't create an account with this email. If you already have one, sign in."; stayed on Create account with the email kept. |
| P8-F2-06 | Airplane mode: sign in; the rest of the app; sign out | "Couldn't connect…"; the rest works; sign-out works | **Pass** — reported by the student on 20 November 2026: in airplane mode (Wi-Fi and mobile data off) Home, Transactions (adding a transaction), Budgets and Reports worked and Settings still showed "Signed in as"; sign-out worked offline (toast "Signed out"); offline sign-in showed "Couldn't connect. Check your internet connection and try again." with the fields kept; back online, sign-in succeeded. The app ran from memory: Expo Go cannot reach Metro while offline, so it was not reloaded. |
| P8-F2-07 | Sign out → Cancel; Sign out → Sign out | Data unchanged; "Signed out" | **Pass** — reported by the student on 20 November 2026: Cancel kept the user signed in; Sign out → Sign out signed out; the data on the phone was unchanged after signing out. Budgets are compared on the phone only (the automated test, `__tests__/account.test.tsx`, compares transactions and categories). |
| P8-F2-08 | Light/dark, largest font, TalkBack on Account | Readable; announced; privacy line names Firebase (Google) | **Pass** — reported by the student on 20 November 2026: readable in the Light and Dark themes (including field messages and the error banner) and at the largest font, nothing cut off; TalkBack read the header, the tabs with their selected state, the fields, "Show password" / "Hide password", the privacy line naming Firebase (Google) and the button, and announced field messages and the banner. Dark theme on this screen is checked on the phone only (`__tests__/darkTheme.test.tsx` does not render it). |
| P8-F2-09 | No `.env` | No Account group; no network call | **Pass** — reported by the student on 20 November 2026. Metro started with `EXPO_NO_DOTENV=1` and `--clear` (`.env` not moved or edited): no Account group in Settings; Account group back after restarting with `.env`. No network call: shown by the code and `firebaseClient.test.ts` (Firebase not started without settings), not observable in Expo Go. |
| P8-F2-10 | Phone signed in on Supabase earlier → this version with the Firebase `.env` | No error; signed out | **Pass** — reported by the student on 20 November 2026: on the phone used for TC-AUTH-01 … 09, Settings showed "Sign in or create account" (signed out) with no error, also after closing and reopening. Limitation: whether a Supabase session was still stored was not reported (TC-AUTH-07 ended signed out), and the removal first ran during P8-F2-09's restart with `.env`; it is not observable in Expo Go and is shown by `firebaseClient.test.ts` (E2). |

## Roadmap F3 — Password limit and one error message (D-110)

Decision `bafa512`; code and tests `4879af9` (sign-in passwords over 72 bytes), `ca8b166` (password-policy error), `e3c7fde` (Account tests). Create account keeps the 72-byte limit; Sign in has none; `auth/password-does-not-meet-requirements` → "Choose a stronger password.". The disabled-account message and the email-confirmation code are unchanged (D-110 point 3).

### Roadmap F3 — automated checks (executed on the PC, 20 November 2026)

| # | Check | Result |
|---|---|---|
| F3-A1 | `validation/auth.test.ts`: Sign in accepts 73 bytes and 200 multi-byte bytes; Create account still refuses 73 bytes | **Pass** |
| F3-A2 | `authService.test.ts`: a 200-character sign-in password reaches Firebase unchanged; `auth/password-does-not-meet-requirements` → `WEAK_PASSWORD` | **Pass** |
| F3-A3 | `__tests__/account.test.tsx`: the Account screen in the Dark theme (privacy line and label `textSecondary`, field error `error`, banner text `textPrimary`); the email kept after a failed sign-up | **Pass** |
| F3-A4 | `npm run check` before `4879af9`, and with `ca8b166` and `e3c7fde` | **Pass** — 108 suites, 1,805 tests; then 108 suites, 1,807 tests; `src/features/auth/services` 100 % |

### Roadmap F3 — manual test on the phone

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| P8-F3-01 | Sign out and in; wrong password, invalid email, empty password; existing address on Create account; a wrong password of 80+ characters on Sign in and on Create account | As P8-F2-02, 04, 05; the long password: "Incorrect email address or password." on Sign in, "Password is too long." on Create account | **Pass** — reported by the student on 20 November 2026: all steps as expected, including the long-password step. |

## Roadmap F4 — Email verification and password reset (D-111)

Decision `df91992`; code and tests `82977c5` (`ListRow` disabled), `be9fca7` (auth service, `useCooldown`, provider; the Supabase-era confirmation code removed), `1d081df` (Settings rows, Forgot password?). Firebase's own emails and web page; no deep links; Expo Go; no new package. Firebase console set by the student before the device tests: password policy minimum 8, sender name "Hisaab", English templates, email enumeration protection on.

### Roadmap F4 — automated checks (executed on the PC, 20 November 2026)

| # | Check | Result |
|---|---|---|
| F4-A1 | `authService.test.ts`: sign-up sends the verification email (the account is kept if it fails); resend, check and reset each map their errors; nothing sent for an invalid email; an unknown address gets the same answer; nothing secret logged | **Pass** |
| F4-A2 | `authSession.test.ts`, the real Firebase React Native build on the fake Identity Toolkit (`accounts:sendOobCode`): verification email after sign-up and on resend; verified after asking again, and still verified after a restart offline; offline → network message; reset request while signed out stores nothing and is the same for every address | **Pass** |
| F4-A3 | `useCooldown.test.ts` (counts down, restarts, stops its timer), `ListRow.test.tsx` (disabled), `AuthProvider.test.tsx`, `validation/auth.test.ts` (`passwordResetSchema`) | **Pass** |
| F4-A4 | `__tests__/account.test.tsx`: Settings rows, resend and its wait, the check both ways and offline; Forgot password? on Sign in only, email-only check, the card and the wait, the banner; both in the Dark theme | **Pass** |
| F4-A5 | `npm run check` before each code commit | **Pass** — 108 suites, 1,808 tests (`82977c5`); 109 suites, 1,837 tests (`be9fca7`); 109 suites, **1,853 tests** (`1d081df`); `src/features/auth/services` and `hooks` 100 % lines |

### Roadmap F4 — manual tests on the phone

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| P8-F4-01 | Signed in, unverified: Resend verification email | Not verified, rows, caption; toast; email arrives; 60 s wait | **Pass** — reported by the student on 20 November 2026 |
| P8-F4-02 | I've verified before and after opening the link; restart | "Not verified yet…"; "Email verified", rows gone; still verified | **Pass** — reported by the student on 20 November 2026 |
| P8-F4-03 | Create account with a "+" address | Account created; Not verified; email arrives on its own | **Pass** — reported by the student on 20 November 2026 |
| P8-F4-04 | Forgot password?; new password on Firebase's page; sign in with new and old | Card; 60 s wait; new signs in; old refused | **Pass** — reported by the student on 20 November 2026 |
| P8-F4-05 | Forgot password? for an address without an account; an invalid email | Same card, no email; field message | **Pass** — reported by the student on 20 November 2026 |
| P8-F4-06 | Airplane mode: Resend, I've verified, Forgot password? | "Couldn't connect…" | **Pass** — reported by the student on 20 November 2026 |
| P8-F4-07 | Light/dark, largest font, TalkBack on the new rows, caption, button, card | Readable; disabled row and card announced | **Pass** — reported by the student on 20 November 2026 |

## Roadmap F5–F13 — Cloud sync, account deletion, JSON export (D-112 … D-119)

Implemented on 20 November 2026 in commits `ed2c29f` (decisions), `533f5da` (rules), `fb31a78` (migration 3), `969b304` (sync engine), `869c833` (Firestore adapter), `7912364` (auth deletion calls), `9bb2b8a` (SyncProvider), `96c8cde` (account deletion), `5d0baa2` (JSON export), `283054f` (Settings); each was checked on its own (full `npm run check` for `fb31a78`, `7912364` and `283054f`: 1,854, 1,929 and 1,984 tests). F5: `firestore.rules` and the cloud layout (DATABASE_DESIGN.md §8.4); location `me-central1` (Doha) decided (D-112) — the database was **created by the student on 20 November 2026** and the Rules Playground ownership cases passed; location `me-central1` (Doha) confirmed, rules published and the test document removed [D-125, 24 Nov 2026: the location is actually `nam5`, United States (Central) — multi-region; `me-central1` was recorded in error] — reported by the student. F6: migration 3 and the sync repository. F7: the sync engine (D-113). F8: Sync now and the sync status, logout and Reset rules (D-114, D-115). F9: account deletion (D-114). F10: Export JSON; backup and restore through the cloud copy (D-116). F11 Google and F12 Apple sign-in: **not implemented** (D-117, D-118). FR-UIX-01: in part (D-119). No package was added or changed (`firebase` 13.1.0; `package-lock.json` unchanged); Jest maps `firebase/firestore` to Firestore's CommonJS build.

### Roadmap F5–F13 — automated checks (executed on the PC, 20 November 2026)

| # | Check | Result |
|---|---|---|
| F5-A1 | `firestore.rules` written (owner-only, verified email for writes, exact fields, next version, server time; default categories by fixed id) | Written; **not yet run on Firebase**. The Rules Playground can check ownership only (P8-F5-01 … 05, 14); the field-validation refusals **cannot be tested until the emulator tests** (Phase 9), because every simulated write is refused for its server time (TESTING_STRATEGY.md §7.13) |
| F6-A1 | Migration 3: every existing migration, schema, self-test and DB test updated for version 3 (5 tables); `schema.test.ts` checks the migration 3 SQL against DATABASE_DESIGN.md §8.5; a populated version-2 database upgrades with every row unchanged; the archived-category triggers still stop the app | **Pass** |
| F7-A1 | `__tests__/db/sync.test.ts` (real SQLite, two phones, a fake cloud with the rules' version check): first upload in the documented layout and never twice; a fresh phone and a reinstall get everything, defaults matched; first sign-in merges; edits and deletions travel; two edits — the later wins, counted; an edit beats a deletion; duplicate category names renamed alike; one budget per month; archived categories; a category deleted while in use comes back; Reset all data; invalid and waiting documents; offline and a lost reply; 1,000 transactions; the account claim; detaching | **Pass** — a bug found and fixed on the way: a phone's own new budget lost to the cloud's older one; the "cloud wins over an untouched row" rule now applies to seeded default categories only |
| F7-A2 | `firestoreCloudStore.test.ts`, `firestoreClient.test.ts`, `SyncProvider.test.tsx`, `syncStatusText.test.ts`, `validation/sync.test.ts`; `authSession.test.ts` (verification needs a fresh token: the fake Identity Toolkit gained the token endpoint) | **Pass** |
| F9-A1 | `__tests__/db/accountDeletion.test.ts`; `authService.test.ts` and `authSession.test.ts` (re-authentication and deletion on the real Firebase React Native build); route tests in `__tests__/account.test.tsx` (password, dialog, Cancel, success, wrong password, no cloud) | **Pass** — a bug found and fixed: after a successful deletion the screen went back twice (to Home); it now returns to Settings once |
| F10-A1 | `__tests__/db/jsonExport.test.ts` (format, empty data, special characters, deleted rows left out, 1,000 transactions, CSV unchanged); `__tests__/settings-export.test.tsx` | **Pass** |
| F13-A1 | `npm run check` | **Pass** — 117 suites, **1,984 tests**, 0 failed; coverage thresholds met (new `src/features/sync/services` ≥ 85 % lines: 94.97 %) |
| F13-A2 | `npx expo export --platform android --clear` (output outside the repository) | **Pass** — Hermes bundle 6.5 MB (4.1 MB after F2; Firestore's React Native build added) |
| F13-A3 | No Supabase package or code (only the documented removal of the old Supabase session, D-109 E2); `.env` Git-ignored and untracked; `.env.example` has placeholders only | **Pass** |

### Roadmap F5–F13 — console steps and manual tests on the phone

Cases: TESTING_STRATEGY.md §7.13 (Rules Playground) and §7.14 (phone). Results are recorded only as the student reported them; every case below was reported Pass on 20 November 2026.

| ID | What | Result |
|---|---|---|
| F5 console | Create the database (Standard, `(default)`, `me-central1`, production mode), paste `firestore.rules`, run P8-F5-01 … 05 and 14, publish | **Database created; P8-F5-01 … 05 and 14 Pass** — reported by the student on 20 November 2026. The student also reported: location `me-central1` (Doha), rules **published**, test document removed. **Correction (D-125, 24 Nov 2026):** the console shows location `nam5`, United States (Central) — multi-region, not `me-central1` — reported by the student. |
| P8-F6-01 | Migration 3 on the phone with data | **Pass** — reported by the student on 20 November 2026: the new version opened on the phone with data; Home, Transactions, Budgets and Reports figures unchanged; Diagnostics all passed. |
| P8-F7-01 | First sync: Sync now; the console holds the records | **Pass** — reported by the student on 20 November 2026: the app synced and the Firebase console shows the data. Not reported: the document counts per collection, the field comparison, and whether `version` stayed at 1 after a second Sync now. This is the first evidence that the published rules accept the app's writes. |
| P8-F7-02 | Add, edit, delete a transaction; the console follows | **Pass** — reported by the student on 20 November 2026: the transaction's cloud document had `version` 1 after adding, 2 after editing and 3 after deleting. Not reported: the `deletedAt` value, and whether each upload was automatic or by Sync now. |
| P8-F7-03 | Reinstall: Expo Go's storage cleared, then sign in with the main account | **Pass** — reported by the student on 20 November 2026: after the restore the phone had 15 categories, 42 transactions and 3 budgets, equal to the counts checked before the test (JSON export and console). Not reported: whether the defaults, the month's figures and the console's `version` values matched, and whether a second Sync now was needed. The phone is claimed by the main account again. |
| P8-F7-04 | Conflict: the same record edited on two phones | **Pass** — reported by the student on 20 November 2026 (two-device synchronisation and conflict handling). Details (devices, timings, screenshots, individual observations) were not recorded. |
| P8-F7-05 | Airplane mode: add a transaction, Sync now; then online again | **Pass** — reported by the student on 20 November 2026. The individual observations (the row and toast texts offline, the number of Sync now taps back online, the console document's `version`) were not reported separately. The app retries on Sync now, on returning to the foreground or after another change, not by itself when the connection returns. |
| P8-F7-06 | Unverified account | **Pass** — reported by the student on 20 November 2026: with a new, unverified test account the Sync now row was disabled, and the Firebase console had no data for that account. Not reported: the row's exact text, and whether sync resumed for the main account afterwards. |
| P8-F8-01 | Sign out | **Pass** — reported by the student on 20 November 2026: after signing out the data stayed on the phone and the Firebase console's copy was unchanged. Not reported: the optional check that a transaction added while signed out uploads at the next sign-in. |
| P8-F8-02 | Another account on the phone that belongs to the main account | **Pass** — reported by the student on 20 November 2026: the Sync now row showed "Off for this account". Not reported: whether the row was disabled, the caption, the console check for the test account's UID, and whether sync resumed for the main account. |
| P8-F8-03 | Reset all data while signed in | **Pass** — reported by the student on 20 November 2026, using the agreed procedure that keeps the real data safe: the main account fully synced and checked (JSON export and console, live records: 15 categories, 42 transactions, 3 budgets — equal), JSON and CSV exports saved off the phone, signed out, Expo Go's storage cleared, then the reset tested with the verified test account on the fresh phone. After the test the main account's cloud counts were unchanged. Not reported separately: the dialog text and the `deletedAt` / `version` values of the test account's documents; the reset behaviour and the restored default state were confirmed by the student in the final test report of 20 November 2026. The phone was then claimed by the test account (D-114); after P8-F9 (deleting it) and P8-F7-03 (signing in again) the main account's data was restored. |
| P8-F9-01 … 03 | Delete a **test** account: wrong password, offline, success | **Pass** — reported by the student on 20 November 2026, with the verified "+" test account (the account is now deleted). The individual observations (banners, toast, console checks, the main account's counts afterwards) were not reported separately. The phone is no longer claimed by any account. |
| P8-F10-01 | Export JSON; Export CSV still works | **Pass** — reported by the student on 20 November 2026: the JSON file held 15 categories, 42 transactions and 3 budgets, equal to the phone's data. Not reported separately: the file name, the header fields, the single-transaction comparison, the absence of account information, and the CSV check. |
| P8-F10-02 | Light/dark, largest font, TalkBack on the new rows and the Delete account screen | **Pass** — reported by the student on 20 November 2026 (light theme, dark theme, largest font size, TalkBack). Details (devices, timings, screenshots, individual observations) were not recorded. |


## D-120 — Rebrand to Penny-Pilot and information corrections

Name "Penny-Pilot" through `APP_NAME`, Android package and scheme `com.ziaships.pennypilot`, the confirmed palette (light-theme "on light" tones where the supplied colours fail contrast), the supplied logo as icon, adaptive icon, splash and favicon, and long category names hyphenated in the grid (PROJECT_CONTEXT.md D-120). The slug, database and backup file names, SecureStore prefixes and export formats are unchanged on purpose. No Firebase setting changed.

### D-120 — automated checks (21 November 2026)

| Check | Result |
|---|---|
| Tests changed or added | `src/theme/contrast.test.ts` (the documented contrast ratios re-measured for the new palette), `src/theme/colors.test.ts`, `src/components/common/common.test.tsx` (a long category name hyphenates instead of splitting mid-word), and the route tests that show the app name (`darkTheme`, `fonts`, `navigation`, `database-startup`, `settings-categories`, `account`, `welcome`) |
| `npm run check` | **Pass** — 117 suites, 1,985 tests (as recorded in the Decision Log, D-120; the full output was not kept) |

### D-120 — manual tests on the phone

Run by the student on one Android phone (Expo Go) on 24 November 2026: the personal account only signed in to look and to compare; test accounts A and B (a plus address) for everything else. All results were reported by the student.

| ID | Steps | Expected | Result |
|---|---|---|---|
| P8-D120-01 | Open Home, Settings, About, Account, Delete account (test account) and, after Log out, Welcome | "Penny-Pilot" wherever the app's name appears; "Hisaab" in none of the app's texts | **Pass** |
| P8-D120-02 | Light and Dark theme: Home, Transactions, Budgets, Reports, Settings, a dialog and a toast | The navy and amber palette; amounts, buttons, chips and captions readable; nothing faint | **Pass** |
| P8-D120-03 | Manage Categories and the Add Transaction category grid, with a long name (e.g. "Transportation"), at the default and the largest font size | A long name breaks with a hyphen or fits; never split mid-word without one | **Pass** |
| P8-D120-04 | After installing this build over the previous one: the data, the theme, the signed-in account; Export CSV and Export JSON | Data, theme and sign-in unchanged (the slug is kept, so Expo Go keeps the data); file names `penny-pilot-transactions-*.csv` and `penny-pilot-data-*.json` (renamed by D-124; the contents are unchanged) | **Pass**, current state only: the upgrade itself (23 Nov 2026) was not observed as a test; the file names passed in P8-D124-01. *Note (26 Nov 2026): the "slug is kept" expectation is superseded by D-128 (slug `pennypilot`); this result stays as recorded* |
| P8-D120-05 | **Development or release build only (Phase 10):** launcher icon, adaptive icon, splash in both themes, the installed package | The supplied coin logo; splash on navy `#0A1230` in both themes; package `com.ziaships.pennypilot` | **Not run**: needs a development or release build (Phase 10) |

## D-121 — Welcome with accounts, guest mode and Log out

Welcome offers Log in, Create account and Continue without account; a restored session opens Home; Settings has Log in / Create account for the guest and **Log out** for an account, after which Welcome shows again (PROJECT_CONTEXT.md D-121). The `onboarding_complete` setting records the choice: no new setting for this, no migration.

### D-121 — automated checks (21 November 2026)

| Check | Result |
|---|---|
| Tests changed or added | `__tests__/account.test.tsx` "Welcome and the account (D-121)": the logo, name, tagline and three choices; only Continue without account without Firebase settings; Log in and Create account open Account and then Home with nothing to go back to; Back from Account returns to Welcome; a restored session opens Home; Continue without account keeps the phone's data and offers the account in Settings; a failed log out keeps the account in Settings. `__tests__/welcome.test.tsx`, `__tests__/navigation.test.tsx`, `src/features/settings/services/settingsService.test.ts` (`restartOnboarding` shows Welcome again) |
| `npm run check` | **Pass** — 117 suites, 1,993 tests (as recorded in the Decision Log, D-121; the full output was not kept) |

### D-121 — manual tests on the phone

Run by the student on one Android phone (Expo Go) on 24 November 2026: the personal account only signed in to look and to compare; test accounts A and B (a plus address) for everything else. All results were reported by the student.

| ID | Steps | Expected | Result |
|---|---|---|---|
| P8-D121-01 | Signed out, with `.env`: close and reopen the app | Welcome: logo, "Penny-Pilot", "Every rupee, accounted for.", **Log in**, **Create account**, **Continue without account**, caption "Without an account, your data stays on this phone. You can log in or create an account later in Settings." | **Pass** |
| P8-D121-02 | Welcome → Log in → sign in with a verified test account | Account opens on Sign in; after signing in Home opens; Back does not return to Account or Welcome | **Pass**, on the separate Log in screen of D-124 (the plan still says "Sign in") |
| P8-D121-03 | Welcome → Create account with a new test address | Account opens on Create account; after creating it Home opens | **Pass**, on the separate Create account screen of D-124 |
| P8-D121-04 | Welcome → Continue without account; open Settings | Home; Settings shows **Log in** and **Create account**; no data deleted | **Pass** |
| P8-D121-05 | Signed in: close and reopen; force-stop and reopen | Home directly, no Welcome | **Pass** |
| P8-D121-06 | Settings → Log out → Cancel; then Log out → Log out | Cancel changes nothing; dialog "Log out?" · "Your data stays on this phone."; the row reads "Logging out…"; toast "Logged out"; Welcome shows | **Pass** |
| P8-D121-07 | Guest: Settings → Log in → sign in | Back on Settings, signed in (not Home) | **Pass** |
| P8-D121-08 | Start Metro with `EXPO_NO_DOTENV=1` (`.env` not moved or edited) and log out first | Welcome offers only **Continue without account**, caption "Your data stays on this phone." | **Pass** |
| P8-D121-09 | Light and Dark, the largest font, TalkBack on Welcome | Readable, nothing cut off; the logo is skipped by TalkBack; the name is read as a header; the three buttons are labelled | **Pass** |

## D-122 — Guest data protection and profile isolation

One SQLite file per profile (`hisaab.db`, `hisaab-guest.db`, `hisaab-account-<uid>.db`), `ProfileDatabaseProvider` and the switching order, migration 4 (`local_only`, held records, `LOCAL_ONLY_KEPT`), the held-record texts, the deletion markers and per-file pre-migration copies (PROJECT_CONTEXT.md D-122; DATABASE_DESIGN.md §8.6; UI_UX_AND_BRANDING.md §5.12a). Answers Q-P8-03 (keep local). No Firebase rule, configuration, region, cloud record or dependency changed.

### D-122 — automated checks

| Check | Result |
|---|---|
| New test files | `__tests__/db/migration004.test.ts` (10: a new database holds nothing; an existing one without an account holds nothing and changes no value; one owned by an account holds exactly the rows waiting to upload, including a renamed default and a deletion marker; `hisaab-backup-v3.db` first; a held row is never released; no other source file sets `local_only`), `src/db/profileDatabase.test.ts` (which file for which profile; refused uids; `checkProfile`), `src/db/trackedClient.test.ts` (4: waits for running calls before closing), `src/components/common/ProfileStatusView.test.tsx` (7: loading and recovery views, Back while loading), `__tests__/db/heldRecords.test.ts` (10: held rows and their deletion markers never upload; downloads never change a held row; a clashing incoming category is renamed; exports list held records in the unchanged formats), `__tests__/heldRecords.test.tsx` (9: captions, "this phone only" deletes, the Settings count and Reset text, both themes), `__tests__/profiles.test.tsx` (isolation between the guest and accounts, device settings kept across a switch, the switching lifecycle — queries and a running sync finish before the old file closes, refused and unreadable files show the recovery view), `__tests__/profileQueue.test.tsx` (3: recovery of the switch queue), `__tests__/db/lintRules.test.ts` (3: the device-database lint rule) |
| Changed tests | `schema.test.ts` (migration 4 SQL equals DATABASE_DESIGN.md §8.6), `migrate.test.ts`, `selfTests.test.ts` (DEV-19), `sync.test.ts`, `accountDeletion.test.ts`, `DatabaseProvider.test.tsx`, `SyncProvider.test.tsx`, `settingsService.test.ts` and `validation/settings.test.ts` (the one-time Welcome note), and route tests that now open a profile database |
| `npm run check` (22 Nov 2026, on the working tree just before D-123 started: D-120, D-121 and D-122 together) | **Exit 0** — typecheck, lint, Prettier pass; **126 suites, 2,120 tests passed**; 98.28 % lines overall; `src/db/` 100 % lines (`profileDatabase.ts`, `trackedClient.ts`, `004_local_only.ts` 100 %); `src/features/sync/services/` 90.52 %; `ProfileDatabaseProvider.tsx` 93.18 %; Jest's usual "worker process failed to exit gracefully" note. This is the "Before" run of the D-123 section below |

### D-122 — manual tests on the phone

Run by the student on one Android phone (Expo Go) on 24 November 2026: the personal account only signed in to look and to compare; test accounts A and B (a plus address) for everything else. All results were reported by the student.

| ID | Steps | Expected | Result |
|---|---|---|---|
| P8-D122-01 | Main account signed in: Settings → Log out | Welcome shows the note "Data from your account stays with that account. Log in to see it." | **Not confirmed**: the note didn't show at this logout. It shows only once, and it was most likely shown at the first logout after D-122 (during D-123 setup, 24 Nov 2026), which was not observed. The guest opening empty in its own file (02) shows that the note's condition was met. **Passed on 25 Nov 2026 as the one-phone variant** (old build `22ec447`, temporary slug; see its section) |
| P8-D122-02 | Continue without account; look at Home and Transactions; then Log in from Settings with the main account and Log out again | The guest starts empty (13 default categories, no transactions); none of the main account's records; the Welcome note does not show again | **Pass** |
| P8-D122-03 | As the guest add a transaction; then log in with test account A and Sync now | A sees none of the guest's records (it starts with the defaults and fills by download); console: the guest's transaction is not under A's `users/<uid>` | **Pass** |
| P8-D122-04 | Log out of A; log in with the main account | The main account's records equal the counts exported before the test; neither the guest's nor A's records appear | **Pass**: the exports matched the reference exports (compared by the student) |
| P8-D122-05 | Switch profiles from Settings (log in, log out) and from Welcome | "Opening your data…" with a spinner while it switches; Back does nothing meanwhile; lands on Settings (logged in from Settings), Home (from Welcome), Welcome (after Log out) | **Pass** |
| P8-D122-06 | Change the theme, then log in and out | The theme stays the same in every profile | **Pass** |
| P8-D122-07 | As the guest: Reset all data; then log in with the main account | Only the guest's data is reset; the main account's records are unchanged | **Pass**: only the guest was reset; personal records unchanged |
| P8-D122-08 | **Only if the phone held records at the upgrade** (Settings shows "N records stay on this phone only."): open one; delete one that was uploaded before | The caption "This record stays on this phone only. Changes aren't synced."; the delete dialog says "This deletes it on this phone only. A copy may remain in your cloud copy and on your other phones."; toast "Deleted on this phone only". If nothing is held: not applicable (covered by the automated held-record tests) | **Not applicable**: no held records (covered by the automated held-record tests). **Passed in part on 25 Nov 2026 in the P8-D122-01 one-phone variant** (one held record, never uploaded: the Settings count and the caption; the dialog-text result was withdrawn, see the correction in that section). **Passed on 25 Nov 2026 with the second one-phone variant** (an uploaded-then-edited held record and a never-uploaded one, with a console check; see its section) |
| P8-D122-09 | Diagnostics → Run database self-tests | All pass, including DEV-19 | **Pass**: all self-tests passed, including DEV-19 (the total wasn't reported) |
| P8-D122-10 | Repeat P8-F7-01 … 06, P8-F8-01 … 03, P8-F9-01 … 03 and P8-F10-01 … 02 (§7.14) with test account B | As in §7.14, except where D-122 supersedes D-114: another account has its own file, so P8-F8-02's "Off for this account" no longer applies | **Pass** for F6-01 (current state only), F7-01, 02, 05, 06, F8-01, 03, F9-01, 02, 03, F10-01, 02, with test account B. **F7-03 not run** (a reinstall would erase all local data on the only phone; **passed on 25 Nov 2026 as the one-phone variant**, see its section). **F7-04 not run** (needs a second phone). F8-02 not applicable since D-122. F9-02's "the phone's data is still there" is superseded by D-122: the file is kept but never opened |
| P8-D122-11 | Light and Dark, the largest font, TalkBack on the loading view, the Welcome note and (if any) the held-record caption and Settings count | Readable; the loading view is announced as progress; nothing cut off | **Pass** for Welcome and the loading view (announced as progress). The note is **not confirmed** (see 01). The held-record texts are not applicable. **The note passed on 25 Nov 2026** (largest font, TalkBack) in the P8-D122-01 one-phone variant; the held-record caption and Settings count were not checked with the largest font or TalkBack. **Held-record part passed on 25 Nov 2026** in the second P8-D122-08 variant (see its section) |

## D-123 — Account deletion recovery

Sync gate, deletion order transactions → budgets → categories, persistent deletion stages, the Settings notice (Try again / Keep my account), the metadata-preserving cloud restore and the rule for documents deleted and created again (PROJECT_CONTEXT.md D-123). `forgetCloudCopy` and `cancelAccountDeletion` were removed after their replacement passed. No dependency, Firebase rule, configuration, region or cloud record was changed.

### D-123 — automated checks (executed on the PC, 22 November 2026)

| Check | Before (same working tree, 22 Nov 2026) | After |
|---|---|---|
| `npm run check` | Exit 0 — typecheck, lint, Prettier pass; 126 suites, 2,120 tests passed | **Exit 0** — typecheck, lint, Prettier pass; **127 suites, 2,195 tests passed** |
| Line coverage `src/features/sync/services/` (threshold 85 %) | 90.52 % | 97.77 % |
| Line coverage `src/features/sync/hooks/` | — | 91.89 % |

Both runs printed Jest's existing note that a worker process "failed to exit gracefully"; it was there before these changes. In one parallel run of the route suites, `home-month` and `transactions-empty` timed out once; run on their own they passed (9/9), and both passed in the full check above. After the full check one line was added to the Settings notice (the message when accounts are unavailable); typecheck, lint, Prettier and the notice's route tests (7/7) passed again.

New and changed tests: `__tests__/db/accountDeletion.test.ts` (rewritten for the new service: 43 cases — every stop point with the database file opened again, recent sign-in, another phone during the deletion and the restore, resurrection cases, isolation), `__tests__/db/sync.test.ts` (`decide` and two-phone cases for recreated documents; the D-122 test of the removed reset replaced by one that checks nothing is reset), `src/features/sync/services/syncGate.test.ts`, `src/providers/SyncProvider.test.tsx` (the `pause` test replaced by gate tests, remount, paused while a stage is set), `src/db/profileDatabase.test.ts` (`deletionStageOf`), `src/features/sync/services/firestoreCloudStore.test.ts` (deletion order), `__tests__/account.test.tsx` (the Settings notice, Try again, Keep my account, failures, dark theme; a deletion now reads the cloud twice), `__tests__/profiles.test.tsx` (the marker is kept after sign-in — D-122 (5) changed by D-123). With the recreated-document rule switched off on purpose, 10 of the new sync tests failed; with it on, all passed.

### D-123 — fix: deletion and restore at the same time (23 November 2026)

Recorded as the **D-123 amendment of 23 November 2026** (PROJECT_CONTEXT.md §5.2c), not as a new decision.

Found by the read-only audit of 23 November 2026: the sync gate kept syncs away from account deletion and the restore, but not those two from each other, and Delete account does not block Android Back. After Try again → Delete, Back to Settings and Keep my account could start the restore while the deletion was still deleting documents; a quick second tap could also start a second run (and, on Delete account, cancel the first one's profile switch). Fix: `SyncGate.tryExclusive()` — deletion and restore claim the gate synchronously first, and a second one is refused ("Your account deletion or restore is still running. Wait for it to finish.") before the password is checked or anything is written; `keepAccount` does nothing when the stage is already gone; both screens guard against a second tap with a ref. No Firebase rule, configuration, region, cloud record or dependency changed.

| Check | Result |
|---|---|
| New tests | `accountDeletion.test.ts` (5: Keep while a deletion runs; a deletion while the restore runs, refused before the password; two restores at once; Keep after a finished deletion; the gate free again after a refusal), `syncGate.test.ts` (1: `tryExclusive`), `__tests__/account.test.tsx` (1: Back from Try again, then Keep my account) — **Pass** |
| Mutation check | With `tryExclusive` never refusing: 4 of the deletion/gate tests and the route test **failed**; restored, all pass |
| `npm run check` (23 Nov 2026) | First run: Prettier refused the new test file (exit 1); after `prettier --write` on that file only: **exit 0** — typecheck, lint, Prettier pass; **127 suites, 2,202 tests passed** (before the fix: 2,195); 98.85 % lines overall; `src/features/sync/services/` 97.83 %; `syncGate.ts` 100 %; Jest's usual "worker process failed to exit gracefully" note. **Final run** after the D-123 amendment was recorded (documentation only changed since): **exit 0**; 127 suites, **2,202 tests passed**; **98.9 % lines** overall (91.19 % branches, 97.68 % statements, 97.9 % functions); `src/features/sync/services/` **98.37 %**; `src/features/sync/hooks/` 91.89 %; `syncGate.ts` 100 %, `accountDeletion.ts` 96.22 %, `AccountDeletionNotice.tsx` 87.5 %, `DeleteAccountForm.tsx` 89.79 %. The two runs differ on the same code because a few timing-dependent lines are reached in one run and not the other |

### D-123 — manual tests on the phone

Run by the student on one Android phone (Expo Go) with a dedicated test account only: the same email created three times, each a new Firebase account, verified, with 1,000 seeded test transactions synced before each deletion. The student's personal account was logged out first, and it was reported intact in the console afterwards. All results were reported by the student on 24 November 2026.

| ID | Steps | Expected | Result |
|---|---|---|---|
| P8-D123-01 | Delete account → password → Delete, uninterrupted | "Account deleted"; console: no `users/<uid>` documents, no user | **Pass**: account deleted, console empty; the personal account intact |
| P8-D123-02 | Airplane mode on while "Deleting your account…" shows | Offline message; the card; Sync now "Paused" | **Pass**: card shown, Sync now reads "Paused" |
| P8-D123-03 | After a stop as in 02: Try again (password and dialog again) | "Account deleted"; console empty | **Pass**: account deleted, console empty |
| P8-D123-04 | After 02: Keep my account → Keep account | Progress dialog, Back does nothing, "Account kept…", every record back, Sync works | **Pass**: records back in the console |
| P8-D123-05 | Force-stop from Recent apps during the deletion; reopen | Signed in, the card, nothing synced, no record missing | **Pass**: card shown, still 1,000 test transactions on the phone |
| P8-D123-06 | Two phones: B edits while A runs Keep my account | Both show the later edit | **Not run**: needs a second phone. The one-phone variant was attempted on 25 November 2026 and **stopped without a result** (see its section) |
| P8-D123-07 | A phone offline during the deletion, opened online | Signed out; the account's file not opened | **Not run**: needs a second phone; D-123 (8) (Firebase's own sign-out of a deleted user) remains unchecked on a device. **Passed on 25 Nov 2026 as the one-phone variant** (Firebase console; see its section) |
| P8-D123-08 | Light/dark, largest font, TalkBack on the card, its dialogs and the Delete account texts | Readable; header announced; buttons labelled; nothing cut off | **Pass**: both themes, largest font size and TalkBack. The "Restoring your cloud copy…" dialog was not reported separately |
| P8-D123-09 | Stage set; Try again → Delete; Back; Keep my account → Keep account | The busy message; no dialog stays open; "Account deleted", console empty | **Pass**: busy message shown, account deleted, console empty |

## D-124 — Post-device-testing fixes (23 November 2026)

After the student's first device test of the D-120 … D-123 build (PROJECT_CONTEXT.md D-124): export file names, the largest font size, the account-data wording, separate Log in and Create account screens, the Resend message and the Settings account card. The password reset was investigated and needs no code change. No Firebase setting, rule, region, template or dependency changed.

| Issue | Cause found | Change |
|---|---|---|
| Export names still "hisaab" | Kept on purpose by D-120 (5) | `penny-pilot-transactions-<date>.csv`, `penny-pilot-data-<date>.json`; contents unchanged |
| Tab bar cut off at the largest font | The navigator's tab bar height is fixed (49 dp + the bottom inset) | Height grows with the font scale; labels capped at 1.5× |
| Category names cut off | The Add Transaction grid always had 4 columns and 2 lines; list rows clamped names to 1 line | 4 / 3 / 2 columns by font scale, 3 lines; list names wrap |
| Account-data wording | About said "if you sign in" (the sync needs a verified email); sign-in and storage were not named apart | One text on About and both account screens |
| Log in and Create account looked the same | One screen with a Sign in \| Create account switch (D-105) | Two screens, each with its own form and a link to the other; "Log in" throughout |
| Reset email did not arrive | No code defect: Firebase accepted the request (the card is shown only then); with enumeration protection Firebase also accepts an address without an account and sends nothing | None; console checks below |
| Sync now disabled after Resend | Not caused by Resend: an unverified account never syncs (D-113 (7)) | Clearer toast naming the address, inbox and spam |
| Account card unbalanced | `ListRow`'s value could not shrink, so "*email* · Not verified" squeezed "Signed in as" into a narrow column | Email on a detail line, "Not verified" as the value; values at most half the row, under the label from font scale 1.3; Delete account set apart |

### D-124 — automated checks (executed on the PC, 23 November 2026)

| Check | Result |
|---|---|
| New tests | `src/lib/fontScale.test.ts` (tab label scale, tab bar height, grid columns, list-row stacking), `__tests__/largeFont.test.tsx` (5: font scale 1 and 2), `src/components/ui/ListRow.test.tsx` (3: value width, detail line, value under the label), `__tests__/db/jsonExport.test.ts` (the format id unchanged) |
| Changed tests | `__tests__/account.test.tsx` (separate screens and links, "Log in", the privacy text, the card, the Resend toast, the reset card), `__tests__/profiles.test.tsx` ("Log in" button), `__tests__/settings-categories.test.tsx` (About), the export file-name tests |
| A regression found and fixed | Making the tab label a component removed the tabs' "Home, tab, 1 of 5" names on iOS (`navigation.test.tsx` failed); the same names are now given explicitly. Android's TalkBack reads the label as before |
| Note | React Native's Jest setup reports a font scale of 2, so route tests run at the largest size unless a test sets it; the new tests set 1 or 2 on purpose |
| `npm run check` | First run: 7 tests failed in `profiles.test.tsx` (the old "Sign in" button); after updating them: **exit 0** — typecheck, lint, Prettier pass; **129 suites, 2,229 tests passed**; 98.91 % lines overall; `src/lib/` 100 % (`fontScale.ts` 100 %); `ListRow.tsx` 100 % |

### D-124 — manual tests on the phone and in the console

Cases P8-D124-01 … 10 (TESTING_STRATEGY.md §7.19): **all passed** — reported by the student on 24 November 2026. P8-D124-05 and P8-D124-10 (the console, `nam5`) are recorded under D-125 below.

| ID | Steps | Expected | Result |
|---|---|---|---|
| P8-D124-01 | Settings → Export CSV, then Export JSON | `penny-pilot-transactions-<date>.csv` and `penny-pilot-data-<date>.json`; contents as before (the CSV header row; the JSON's `format` `hisaab-export`) | **Pass** — reported by the student on 24 November 2026 |
| P8-D124-02 | Largest font, Light and Dark: look at the tab bar on every tab; tap each tab | The whole bar is visible above the system bar; all five labels readable, none cut off at the bottom; every tab opens | **Pass** — reported by the student on 24 November 2026 |
| P8-D124-03 | Largest font: Add Transaction (Expense and Income); then Transactions, Budgets and Reports with long category names ("Education", "Bills & Utilities", "Transportation") | The grid has two columns; every name readable in full (a long word may break with a hyphen); names in the lists wrap instead of ending in "…" | **Pass** — reported by the student on 24 November 2026 |
| P8-D124-04 | Largest font: Settings (Theme, Sync now, Version, the account card) | Each value sits under its label; no label squeezed into a narrow column; nothing cut off | **Pass** — reported by the student on 24 November 2026 |
| P8-D124-06 | Welcome (or Settings, signed out) → Log in; tap "Don't have an account? Create account"; tap "Already have an account? Log in"; then Welcome → Create account; Back | Log in: title and button "Log in", Forgot password?, no Create account form; Create account: title and button "Create account", the 8-character helper, no Forgot password?; the links switch between them; Back returns to Welcome or Settings | **Pass** — reported by the student on 24 November 2026 |
| P8-D124-07 | New unverified **test** account: Settings → Resend verification email; open the email's link; I've verified my email | Card: "Signed in as" with the email under it and "Not verified"; Sync now disabled ("Verify your email to sync"); toast "Verification email sent to *email*. Check your inbox and spam folder."; the email arrives (inbox or spam); after the link, "Email verified", the rows go and Sync now works | **Pass** — reported by the student on 24 November 2026 |
| P8-D124-08 | Log in → enter the **test** account's address → Forgot password?; check inbox and spam; then an address with no account | The same card both times; for the test account the reset email arrives; for the other address none (enumeration protection) | **Pass** — reported by the student on 24 November 2026 |
| P8-D124-09 | Signed in with the **test** account: look at Delete account; open it; Back without entering the password | Set apart from the other rows, in red; the screen asks for the password; Back deletes nothing | **Pass** — reported by the student on 24 November 2026 |

For the reset email (P8-D124-08), the console checks were (nothing to change unless one of them is wrong): Authentication → Users lists the address used; the email is not in spam; Authentication → Templates → Password reset is enabled with the default action URL; Authentication → Settings → Authorized domains includes `<project>.firebaseapp.com`. The emails' sender name is still "Hisaab" (set in F4); renaming it is a console change for the student to decide.

## D-125 — Firestore location correction (24 November 2026)

The student found in the Firebase console that the `(default)` database of `penny-pilot-bc69e` is in `nam5` (United States (Central) — multi-region), not `me-central1` (Doha) as recorded since F5 (PROJECT_CONTEXT.md D-125). The student accepts `nam5`. Changed: the account-data text (`CLOUD_DATA_TEXT`: About, Log in, Create account), the current-state documents and the location comment in `firestore.rules`; earlier records are kept with a D-125 note. Nothing in Firebase was changed.

### D-125 — automated checks (executed on the PC, 24 November 2026)

| Check | Result |
|---|---|
| New tests | `src/constants/app.test.ts` (4: names `nam5`; does not name `me-central1`, Doha or Qatar) |
| Changed tests | `__tests__/account.test.tsx` (privacy line), `__tests__/settings-categories.test.tsx` (About) |
| `npm run check` | **exit 0** — typecheck, lint, Prettier pass; **130 suites, 2,233 tests passed** |

### D-125 — manual tests on the phone and in the console

| ID | Steps | Expected | Result |
|---|---|---|---|
| P8-D125-01 | Read Settings → About, then the Log in and Create account screens, at the default and the largest font size | The same sentence on all three, ending "…stored in Cloud Firestore, in the nam5 multi-region (United States — Central)."; nothing cut off; no mention of Doha or Qatar | **Pass** — reported by the student on 24 November 2026 |
| P8-D124-05 | Read Settings → About, then the Log in and Create account screens | The same account-data sentence on all three, naming Firebase Authentication for the email and password and Cloud Firestore, nam5 multi-region (United States — Central), for the records | **Pass** — reported by the student on 24 November 2026, on the strength of P8-D125-01 (the same screens and text) |
| P8-D124-10 | **Firebase console:** Firestore Database → the `(default)` database → its location | Reads `nam5` | **Pass** — reported by the student on 24 November 2026: the console shows `nam5` |

## Phase 8 close-out checks (24 November 2026)

Automated checks and a review of the release configuration, on the PC; no device was involved and **no device result is recorded here**. No application code, Firebase setting, rule, cloud record or dependency changed; `firestore.rules`, `app.json` and `package.json` are unchanged.

### Close-out: test reliability

| Finding | Evidence | Change |
|---|---|---|
| The expo-sqlite stand-in's temporary folder disappeared during one full run (24 Nov 2026): 2 tests in `reloads.test.tsx` failed in `resetDatabaseFiles` with ENOENT | A traced run of the whole `app` project: one folder per test file, and **none removed** by Jest or the tests. So it was removed from outside the test run. The cause is **not identified**; a `%TEMP%` cleaner is the likely candidate | The stand-in creates its folder again when it is missing (`__tests__/db/expoSqliteMock.ts`) |
| The folders were never removed: the stand-in's `process.on('exit')` handler is registered on Jest's sandboxed `process`, which never emits `exit` | One traced run created 36 folders and removed 0; 221 were left in `%TEMP%` from runs since 17 Nov 2026 | An `afterAll` hook closes the stand-in's connections and removes its folder after each test file. A full run then left no new folder (329 before and after) |
| Route suites `home-month` and `transactions-empty` timed out once in a parallel run (22 Nov 2026) | Not reproduced; both already allow 30 s per test | None: timeouts are not raised without evidence |

Regression test: `__tests__/db/expoSqliteMock.test.ts` (2 cases). With the old stand-in, the folder-removed case **failed with the same ENOENT** (`scandir …hisaab-expo-sqlite-…`); with the fix both pass. The folders left by earlier runs (329, in `%TEMP%`, outside the repository) were not deleted.

### Close-out: rules and accounts (automated only)

| Test | What it shows | What it does not show |
|---|---|---|
| `__tests__/db/firestoreRulesConsistency.test.ts` (5 cases) | The real sync's uploads (categories, transactions, budgets and a deletion marker) have exactly the fields of each rule's `hasExactly` list, plus `syncedAt` added by the adapter; defaults use the fixed ids of the rules' `defaultCategoryUids()`; budgets use the ids the rules expect; the rules' colours, name and note limits and amount range match the app's | Whether Firestore **enforces** the rules: the test reads `firestore.rules` as text. Refusal of bad data stays **untested until the emulator tests**, which are prepared but not set up (TESTING_STRATEGY.md §7.13) |
| Mutation check of the field-list case | An extra field added to the uploaded transaction made the test fail; the file was restored unchanged | — |
| `authSession.test.ts` (2 new cases): an account deleted elsewhere while the phone was closed | With the real Firebase React Native SDK and a fake Identity Toolkit: opened **offline**, the phone stays signed in; opened **online**, Firebase's account lookup gets `USER_NOT_FOUND`, clears the session from SecureStore and reports signed out. D-123 (8) was previously read from the SDK source only | That Google's servers answer this way, and the app on a phone: P8-D123-07 is **not run** (passed on 25 Nov 2026 as the one-phone variant) |

### Close-out: full checks

| Check | Result |
|---|---|
| `npm run check`, first run of this check | **Exit 2**: `tsc` refused `node:fs` in `__tests__/expoSqliteMock.test.ts`, because the app project has no Node types. The two new cases were moved to the `db` project (`__tests__/db/expoSqliteMock.test.ts`), and the app-project file is unchanged from its committed version |
| `npm run check` | **Exit 0**: typecheck, lint and Prettier pass; **132 suites, 2,242 tests passed** (before: 130 suites, 2,233 tests); 98.91 % lines overall; `src/lib/` 100 %, `src/db/` 100 %, `src/features/sync/services/` 98.37 %, `src/features/auth/services/` 100 %. Jest printed its usual "worker process failed to exit gracefully" note. Targeted runs: db project 4 suites, 99 tests; app project 6 suites, 119 tests; all passed |
| `npx expo-doctor` | 19 of 20 checks pass. The one failure: 5 packages are one patch release behind (`expo`, `expo-file-system`, `expo-router`, `expo-sqlite`, `jest-expo`). **Not upgraded**; that needs approval. **Updated by D-127 (25 Nov 2026):** 20/20 |
| `npx expo export --platform android --clear` | Exit 0; 1,677 modules; Hermes bundle 6.3 MB; **no Supabase code**. `@firebase/analytics`, `messaging`, `performance` and `grpc` occur only as names in Firebase's library-name table and in a Firestore settings message, not as modules |
| Secrets in tracked files | None. The matches are the made-up fixtures of the service-account refusal tests, the warning in `.env.example` and Decision Log text; `.env` is git-ignored |
| Code rules (CLAUDE.md §5) | No `console.log`; every `console.error` behind `__DEV__`; no `fontWeight` on text, bare `Text`, `any` or `@ts-ignore` in app code; Diagnostics redirects to Home outside `__DEV__` |
| Legacy identifiers and branding | Kept: slug `hisaab`, `hisaab.db`, `hisaab-guest.db`, the format `hisaab-export` with `app.name` "Hisaab"; exports are named `penny-pilot-…`; no other "Hisaab" in user-facing code. *Note (26 Nov 2026): the slug is `pennypilot` since D-128; the other kept names are unchanged* |

### Close-out: release configuration (review only; nothing changed)

| Item | Found | Status |
|---|---|---|
| Name, package, scheme | `Penny-Pilot`, `com.ziaships.pennypilot` | As D-120 |
| Icon, adaptive icon, splash | Configured (`assets/images/…`, navy `#0A1230` in both themes) | Not seen on a device: P8-D120-05 needs a build |
| Version | `0.1.0`, no `versionCode` | `1.0.0` is a Phase 10 task |
| Android permissions (computed with `npx expo config --type introspect`) | `INTERNET` (needed for Firebase), `SYSTEM_ALERT_WINDOW`, `VIBRATE`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`. The last four come from defaults; no app code uses them | **Decision needed.** Restricting them changes `app.json`, which was not changed. **Decided by D-126 (25 Nov 2026):** the four are blocked |
| Android Auto Backup | `allowBackup` true, with backup rules from the SecureStore plugin; whether they cover the SQLite files was **not checked** | **To check** (Phase 10): PROJECT_CONTEXT.md §6 says Android's own backup is not relied upon. **Decided by D-126 (25 Nov 2026):** checked in the audit of 25 Nov 2026 (the rules include only SharedPreferences, so the SQLite files were already left out); `allowBackup` is now false |
| Build | No `eas.json`, Android SDK, JDK or Expo account link on this PC | Blocked: TESTING_STRATEGY.md §7.16 lists what a build needs |

### Close-out: device tests still open (none was run in this check)

| Test | Status | Needs |
|---|---|---|
| P8-D123-06 | Not run: **blocked, needs a second phone**; the one-phone variant was stopped without a result on 25 November 2026 | A second Android phone. Its logic is covered by `accountDeletion.test.ts` ("phone B edits while the restore runs…"), which is not device coverage |
| P8-D123-07 | Not run: **blocked, needs a second phone**. A one-phone variant through the Firebase console is **proposed, not approved, not run** (TESTING_STRATEGY.md §7.15). **Passed on 25 Nov 2026 as the amended one-phone variant** (see its section) | Done |
| P8-F7-04 | Not run: **blocked, needs a second phone** | A second phone. Its logic is covered by `sync.test.ts` ("two edits of the same record…") |
| P8-F7-03 | Not run: possible on **one phone but destructive locally** (clearing Expo Go's storage erases all local data). **Passed on 25 Nov 2026 as the one-phone variant** (temporary slug, nothing erased; see its section) | Done |
| P8-D120-05 | Not run: **needs a development or release build** (a preview APK exists since 29 Nov 2026; not run on it) | TESTING_STRATEGY.md §7.16 |
| P8-D122-01; 08; parts of 11 | Not confirmed; not applicable: they **need data from before D-122** (migration 4), which can't be recreated on the current build. **Run on 25 Nov 2026 as a one-phone variant** that recreates such data with the old build `22ec447`: 01 passed, 08 in part, 11's note part passed (see its section); 08 and 11's held-record part then passed with a second variant | Done |
| Firestore rules: refusal of bad data | **Not performed**: the emulator tests are not set up | A JDK, `firebase-tools` and `@firebase/rules-unit-testing` (TESTING_STRATEGY.md §7.13) |

## Known limitations and open items

- **Roadmap F2:** device tests P8-F2-01 … 10 passed on 20 November 2026 (P8-F2-10 with the limitation in its row). A disabled Firebase account gets "Something went wrong. Please try again." (no specific message was approved). The four high `npm audit` findings are in `@grpc/grpc-js`, which the app bundle does not contain.
- **Reset all data while signed out (found 20 Nov 2026, not fixed):** uploaded rows become deletion markers, so the next sign-in of the same account clears the cloud copy too, but the signed-out Reset dialog does not say so. Until decided, Reset should not be used while signed out on a phone that has synced. **Resolved by D-122** (noted 24 Nov 2026): signing out now opens the guest's own file, which is never synced and never given to an account, so a signed-out Reset changes neither an account's file nor a cloud copy (`resetAllData` works on the open profile only); confirmed on the phone by P8-D122-07 (24 Nov 2026).
- **Roadmap F5–F13:** the Firestore database exists and the first sync succeeded (P8-F7-01, 20 Nov 2026); the rules on Firebase: the Playground checked ownership, the first sync showed that the app's writes are accepted, and **the refusals of bad data stay untested until the emulator tests** (Phase 9; the student chose not to bring them forward, 20 Nov 2026). Google and Apple sign-in are not implemented (D-117, D-118). The broader UI/UX redesign is not done (D-119). A conflict keeps the later edit; the other edit of the same record is replaced (counted and reported). A second account on the same phone does not sync the phone's data (D-114). Account deletion deletes documents from the app, so a very large cloud copy takes several batches.
- **A deletion stopped between deleting the account and recording it (D-123; found by the audit of 23 Nov 2026):** if the app stops after Firebase deleted the account but before the phone wrote `account_deleted_at`, the file keeps the stage `cloud_deleted` and is never marked deleted (the account cannot sign in again; an Auth error is never taken as proof, D-123 (8)). Nothing is lost or uploaded — the cloud copy was already empty and the file keeps every row, unreachable in the app. Intended and covered by `accountDeletion.test.ts` ("after Firebase deleted the account, before the phone recorded it"); not a defect. PROJECT_CONTEXT.md §6.
- **Roadmap F4:** a password reset ends the sessions on other phones (they are signed out quietly, within about an hour); Firebase's emails may land in spam. **The supervisor has not confirmed that both verification and reset are required (Q-P8-09)**; they follow the student's stated project direction (D-111).

- **Task 2 device verification:** `VACUUM INTO ?` and the UUID expression are verified on Node's SQLite and, by DEV-17 in P8-09 (31/31, 18 November 2026), on the phone.
- The pre-migration copy `hisaab-backup-v1.db` is not encrypted, like the database; Reset deletes it.
- **Q-P8-07 is answered provisionally** by D-100 (end-of-month balance for past months); supervisor confirmation is pending.
- "See all" opens Transactions without a month filter (the existing link from Reports needs a category, D-89).
- After a month change Home briefly shows its placeholders while that month loads, by design (no other month's numbers under the label).
- A swipe that starts at the very edge of the screen may be taken by Android's back gesture (gesture navigation); the ‹ › buttons always work.
- **Android permissions and Auto Backup (found 24 Nov 2026, not changed):** the build would request four permissions the app does not use, and whether Android's own backup includes the database is not checked (see the close-out release review). Both wait for the student's decision. **Decided by D-126 (25 Nov 2026):** see the D-126 section; its device tests need a build.

## D-126 — Android backup and permissions (25 November 2026)

The audit of 25 November 2026 (on the PC, read-only; `npx expo config --type introspect`) found `allowBackup` true. The SecureStore plugin's rules (cloud backup, device transfer, Android 11 and lower) include only SharedPreferences and exclude `SecureStore`, so the SQLite files and the session were already left out. Four permissions the app does not use came from Expo's defaults. The student approved D-126 (PROJECT_CONTEXT.md): `allowBackup: false` and the four permissions blocked in `app.json`, with the SecureStore plugin kept for device transfer. No app code, Firebase setting, rule, cloud record or dependency changed.

### D-126 — automated checks (executed on the PC, 25 November 2026)

| Check | Result |
|---|---|
| Computed manifest (`npx expo config --type introspect`, after the change) | `android:allowBackup="false"`; `fullBackupContent` and `dataExtractionRules` still point to the SecureStore rules; `INTERNET` requested; `SYSTEM_ALERT_WINDOW`, `VIBRATE`, `READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE` marked `tools:node="remove"` |
| New tests | `__tests__/appConfig.test.ts` (5: backup off, blocked permissions, plugin kept, the plugin's rules for Android 12+ and for Android 11 and lower) |
| `npm run check`, first run | **Exit 1**: typecheck, lint and Prettier pass; 1 test failed: `__tests__/largeFont.test.tsx` "tab labels grow up to 1.5×…" exceeded Jest's default 5 s timeout (132 of 133 suites, 2,246 of 2,247 tests passed). Alone it timed out once more, then passed twice in a row with the D-126 `app.json`. Seen as a slow first render, not caused by D-126; the timeout was not raised (as in the close-out of 24 Nov 2026) |
| `npm run check`, second run | **Exit 0**: typecheck, lint and Prettier pass; **133 suites, 2,247 tests passed** (before: 132 suites, 2,242 tests); 98.91 % lines overall. Jest printed its usual "worker process failed to exit gracefully" note |

### D-126 — device tests

P8-D126-01 … 05 (TESTING_STRATEGY.md §7.21) **not run**: they need a development or release build (Phase 10). Expo Go uses its own manifest, so testing in Expo Go cannot show them.

## D-127 — SDK 58 patch updates (25 November 2026)

CI on PR #15 failed only in its `expo-doctor` step (19/20): five packages one patch release behind, as found in the close-out. The student approved D-127 (PROJECT_CONTEXT.md): `npx expo install --fix` on the Phase 8 branch. Details and the lockfile changes: TECH_STACK_AND_LIBRARIES.md §7.8. No app code, Firebase setting, rule or cloud record changed.

### D-127 — automated checks (executed on the PC, 25 November 2026)

| Check | Result |
|---|---|
| `npm audit --package-lock-only`, before | 31 findings (27 moderate, 4 high) |
| `npx expo install --fix`, attempts 1 and 2 | **Failed**: npm network error `ECONNRESET` while downloading `expo`; npm's rollback hit `EPERM` on files under `node_modules/expo/node_modules/@expo/cli` and `ws-tunnel` (likely held by VS Code). `package.json` restored; `@expo/cli` 58.1.20 and `@expo/ws-tunnel` 2.0.1 matched the lockfile; `npm ls` passed; `npm run check` passed on the restored tree (133 suites, 2,247 tests) |
| `npx expo install --fix`, attempt 3 (`npm_config_fetch_retries=5`) | **Exit 0**: the five packages at 58.0.26 · 58.0.14 · 58.0.32 · 58.0.18 · 58.0.15; 26 lockfile entries changed version, none added or removed, all from `registry.npmjs.org`. The `"expo-sqlite"` plugin entry it added to `app.json` was removed (the student's decision) |
| `npx expo install --check` | *Dependencies are up to date* |
| `npx expo-doctor@1.21.6` (the CI version) | **20/20 checks passed**, with and without the plugin entry |
| `npm run check` | **Exit 0** on the first run: typecheck, lint and Prettier pass; **133 suites, 2,247 tests passed**, including PERF-3 (`reloads.test.tsx`) after the `expo-router` render change; 98.91 % lines |
| `npx expo export --platform android --clear` | Exit 0; **1,677 modules** (unchanged); Hermes bundle 6.25 MB (6.3 MB before); no `@supabase/*` or `@grpc/*` code ("supabase" occurs only in the app's clean-up of the old session key, `firebaseClient.ts`) |
| `npm audit --package-lock-only`, after | 31 findings (27 moderate, 4 high), **the same as before** |

### D-127 — device checks

Run by the student in Expo Go after the update (TESTING_STRATEGY.md §7.22). *Note (26 Nov 2026): reported by the student; not supported by the PC's Expo logs — see "25 November 2026 results and the Expo logs". The results below are kept as reported; they are superseded by the rerun of 26 November 2026 (next section).*

| ID | Steps | Expected | Result |
|---|---|---|---|
| P8-D127-01 | Settings → Diagnostics → Run self-tests | Every check passes, the same number as before the update | **Pass** — reported by the student on 25 November 2026 (the number of checks was not reported) |
| P8-D127-02 | Settings → Export CSV, then Export JSON; share each | Both files are shared through the share sheet; no error | **Pass** — reported by the student on 25 November 2026 |
| P8-D127-03 | Welcome → Continue without account → Home; all five tabs; Add Transaction and Android Back; a transaction, a category and Log in, Back from each; Home month buttons and swipe | Each screen opens; Back always returns within the app; tabs and month switching as before | **Pass** — reported by the student on 25 November 2026 |
| P8-D127-04 | Log in with the **test** account; Settings → Sync now | The sync status reaches "Synced"; no error | **Pass** — reported by the student on 25 November 2026 |

### D-127 — device checks rerun (26 November 2026, verified Expo load)

Run by the student in Expo Go on the guest profile of the new `pennypilot` data area (D-128). Evidence on the PC (Expo event log `17436-mwxgkv8v-mktxou`; times local): `expo start --clear` from `D:\Penny-Pilot\penny-pilot` at 16:17:52; the server's manifest checked by Claude at 16:18:52 (`"slug":"pennypilot"`); the phone (`10.159.57.167`) loaded the app at 16:24:36 and the Android bundle finished at 16:25:30 (1,834 modules); a reload from the same server at 16:42:50 (manifest and bundle). No app error or warning in the log. What the phone showed is the student's report.

| ID | Steps | Expected | Result |
|---|---|---|---|
| P8-D127-01 | Settings → Diagnostics → Run self-tests | Every check passes, the same number as before the update | **Pass** — reported by the student: 32/32, the number of the current self-tests (DEV-01 … DEV-19 with AC-01 … AC-13). The 25 November 2026 run did not note a number |
| P8-D127-02 | Settings → Export CSV, then Export JSON; share each | Both files are shared through the share sheet; no error | **Pass**. JSON (on the verified load) — reported by the student: Export JSON shared, no error; Export CSV first showed "No transactions to export." (correct for a profile without transactions, D-94). CSV — reported by the student from separate physical Android phone testing on 26 November 2026, not matched to an Expo run in the PC's logs (student-reported device evidence, not PC-log-verified): the file `penny-pilot-transactions-2026-11-26.csv` was exported (an earlier "transcation" in the student's message was a typing mistake; the file name was correct), the transaction was in it with the correct amount, and sharing succeeded |
| P8-D127-03 | See the parts below | Each screen opens; Back always returns within the app | **Pass** — see below |
| P8-D127-04 | Log in with the **test** account; Settings → Sync now | "Synced"; no error | **Pass** — reported by the student from separate physical Android phone testing on 26 November 2026, not matched to an Expo run in the PC's logs (student-reported device evidence, not PC-log-verified): logged in with the test account; the automatic sync ran; Sync now ran; the "Synced" status was shown |

| Part of P8-D127-03 | Result |
|---|---|
| Welcome → Continue without account → Home | **Pass** — reported by the student |
| All five tabs open | **Pass** — reported by the student |
| The Add button opens Add Transaction; Android Back returns to Home | **Pass** — reported by the student |
| A category opens (one category's own screen); Back returns | **Pass** — reported by the student |
| A transaction opens; Back returns | **Pass** — reported by the student, who added a transaction in this guest profile first (it had none when Export CSV was tried earlier in this run: "No transactions to export.") |
| Log in opens; Back returns to Settings | **Pass** — reported by the student (about 16:50, on the app loaded at 16:42:50; the phone was not connected to the server then, so the log could not show errors) |
| Home: month buttons in both directions, and swiping left and right | **Pass** — reported by the student |

**Result of P8-D127-03: Pass.** **Rerun:** P8-D127-01 and 03 Pass on the verified load; P8-D127-02 Pass (JSON on the verified load; CSV reported by the student from separate testing); P8-D127-04 Pass (reported by the student from separate testing). The separately reported parts are student-reported device evidence, not matched to an Expo run in the PC's logs. The 25 November 2026 results above stay as recorded.

## P8-F7-03 — reinstall restore, one-phone variant (25 November 2026)

P8-F7-03 had not been repeated on the D-122 code: on the only phone, clearing Expo Go's storage would erase all local data. The student approved the one-phone variant (TESTING_STRATEGY.md §7.14, `135a4cd`): a temporary slug gives the app an empty Expo Go data area, the state after a reinstall, while the real data stays under `hisaab`. The test account was used; the main account's cloud copy was not involved. On the empty area the account opens a new `hisaab-account-<uid>.db`, filled by download (D-122). Requirements: FR-SYNC-03, FR-SYNC-04 (reinstall part), FR-BAK-01.

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Normal app: the test account's data prepared (renamed default, custom category, transactions in two months, a budget, a deleted transaction); Sync now; Export JSON kept off the phone; Home's figures noted; log out | "Synced"; the reference export | **Done** — reported by the student |
| 2 | `"slug": "hisaab-f7-03"` set in `app.json` (Claude; not committed) | — | Done; only that line changed |
| 3 | `npx expo start --clear`; open the app | Welcome (empty data area) | **Pass** — reported by the student |
| 4 | Log in with the test account; automatic sync; Sync now again | "Synced"; no error | **Pass** — reported by the student |
| 5 | Compare with step 1: Export JSON, the renamed default, the deleted transaction, the budget, Home's figures | All equal; deleted transaction absent; nothing duplicated | **Pass** — reported by the student; **the counts were not noted** (the 20 Nov run recorded 15 categories, 42 transactions, 3 budgets for the main account). *Note (27 Nov 2026):* the student reported this run's figures as balance Rs. 9,830, income Rs. 10,000, expenses Rs. 170 and 4 transactions — **reported by the student on 27 November 2026**, not in the earlier record, not independently verified; the run's status is unchanged (not supported by the PC's Expo logs; rerun pending) |
| 6 | Log out (no Reset all data) | Welcome | **Pass** — reported by the student |
| 7 | `git checkout -- app.json` (Claude) | Slug `hisaab`; `git status` clean | Done |
| 8 | `npx expo start --clear`; open the app | The normal app as before: same profile, data and theme | **Pass** — reported by the student on 25 November 2026 |

**Result: Pass** (one-phone variant, temporary slug), reported by the student on 25 November 2026. *Note (26 Nov 2026): not supported by the PC's Expo logs; rerun pending — see "25 November 2026 results and the Expo logs".* Limits: Expo Go itself was not reinstalled, only the app's data area was new; whether that area was also empty of SecureStore data is shown only by step 3 (Welcome, signed out). A copy of the test account's data stays in Expo Go's storage under `hisaab-f7-03` until Expo Go's storage is cleared. **P8-F7-04 (two phones) is still not run.**

## Flaky test fixed: SyncProvider remount (25 November 2026)

| Item | Detail |
|---|---|
| Found | CI on PR #15 at `765e2f2` (a documentation commit): `npm run check` failed one test — `SyncProvider › a sync still running after the provider mounts again keeps the new one waiting`: `syncNow` expected 1 call, received 2 (`SyncProvider.test.tsx:281`); 132 of 133 suites, 2,246 of 2,247 tests passed. The same code had passed CI on `7883202` and `7bb32af` |
| Cause (from the code) | The second provider starts its sign-in sync from a 0 ms timer (`SyncProvider.tsx`). The test assumed that timer runs while the first sync holds the gate (refused as busy); on a slow runner it can run after the first sync has finished and start a legitimate second sync. The two syncs cannot overlap — `tryBegin()` refuses while one runs and the gate is released only in `run`'s `finally` — so the one-sync-at-a-time rule (D-123) is not affected: the defect is in the test's timing |
| Reproduction on the PC | **Inconclusive.** The test alone passed 15 of 15 times. A first batch of 5 runs under CPU load reported 3 failures in `SyncProvider.test.tsx`, but which test failed was not captured; the next 14 loaded runs all passed |
| Fix | The test lets the new provider's 0 ms timer run, and asserts it was refused, before the first sync finishes. Node runs 0 ms timers in the order they were scheduled, and the provider's is scheduled at mount, before the test's, so the order no longer depends on the runner's speed. No app code changed |
| After the fix | The test alone 15 of 15; 10 of 10 loaded runs; `npm run check` **exit 0**, 133 suites, 2,247 tests. A demonstration that the old test fails when the timer runs late was **not** done: that timing cannot be forced without rewriting the test around fake timers |

## P8-D123-07 — account deleted elsewhere, one-phone variant (25 November 2026)

D-123 (8): an account deleted elsewhere while the phone was closed — the phone stays signed in offline and is signed out by Firebase's own account lookup online, and the account's file is not opened. A second phone is not available, so the Firebase console stood in for it (TESTING_STRATEGY.md §7.15, procedure approved as amended in `190307c`). The student confirmed the test account and approved running the test on 25 November 2026; every step was done by the student. Claude made no change in Firebase. The test account and its cloud data were deleted permanently, as the procedure states. Requirements: FR-AUTH-06, D-123 (8).

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | Test account with records; Sync now; no change from here until step 7; console: the UID checked against the test address | "Synced"; UID matched | **Pass** — reported by the student |
| 2 | App swiped away; Airplane mode on | — | **Done** — reported by the student |
| 3 | Console: `transactions`, `budgets`, `categories` deleted under `users/<test uid>`; then the test user deleted in Authentication | All gone in the console | **Pass** — reported by the student |
| 4 | Offline: the app opened, look only | Still signed in; every record there; no error | **Pass** — reported by the student |
| 5 | App swiped away; Airplane mode off; app opened | — | **Done** — reported by the student |
| 6 | About a minute online (reopened once if needed) | Signed out by Firebase; none of the test account's records shown; no error | **Pass** — reported by the student |
| 7 | Console: `users/<test uid>` | Empty: nothing uploaded | **Pass** — reported by the student |
| 8 | Log in with the test account | Refused; the guest's data unchanged | **Pass** — reported by the student |

**Result: Pass** (one-phone variant, Firebase console), reported by the student on 25 November 2026. *Note (26 Nov 2026): not supported by the PC's Expo logs; rerun pending — see "25 November 2026 results and the Expo logs".* Not reported: the times of the steps, and whether step 6 needed the second opening. Not checked, because the app cannot show it: that the deleted account's file is still on the phone and unmarked — expected by design (an Auth error is never taken as proof of a deletion, D-123 (8)), covered by `authSession.test.ts` and `accountDeletion.test.ts`. Limits: the deletion was made in the console, not by the app on another phone; the server state the phone saw is the same. **P8-D123-06 (two phones editing during a restore) is still not run.**

## P8-D122-01 — the one-time Welcome note, one-phone variant (25 November 2026)

The note needs `hisaab.db` to belong to an account, which on the current code happens only with data synced before D-122; on the student's own app it had already been shown, unobserved. The variant (TESTING_STRATEGY.md §7.18, `b03d0ef`) recreated such data in a fresh Expo Go data area: the last commit before D-122, `22ec447`, ran from a `git worktree` outside the project folder (`D:\Penny-Pilot\pp-pre-d122`) with the slug `hisaab-d122-01`, then the current build opened the same slug, so migration 4 ran on real old data. A **new** test account was used, created in the old build; the main account was not involved. Requirements: D-122 (1), (3), (4); NFR-10, NFR-11 for the note.

**Deviation from the procedure:** in step 0b the student's two copies of `.env` did not reach the worktree (the file was not there), so **Claude copied it on the student's instruction** (`Copy-Item`, the file not opened or printed; checked by hash against the project's copy and ignored by git there). It was deleted with the worktree in step 10.

| # | Step | Expected | Result |
|---|---|---|---|
| 0a | Worktree at `22ec447`; `npm ci` (Claude) | Installed | Done: migrations 1–3; `expo` 58.0.25, `expo-router` 58.0.31, `expo-sqlite` 58.0.17, `firebase` 13.1.0; `npm ls` clean; `@firebase/util`'s generated files identical to the project's |
| 0b | `.env` into the worktree | Present | Done by Claude on the student's instruction (see above) |
| 0c | Worktree `app.json`: slug `hisaab-d122-01` (Claude) | — | Done; the only change in the worktree |
| 1 | Old build opened | Old first-launch screen, empty | **Pass** — reported by the student |
| 2 | Get started; Create account (new test address); verified; 2–3 transactions; Sync now | "Synced" | **Pass** — reported by the student |
| 3 | Airplane mode on; one transaction added; app swiped away | One change waiting | **Done** — reported by the student |
| 4 | Project `app.json`: slug `hisaab-d122-01` (Claude; not committed) | — | Done; the only change in the project |
| 5 | Current build opened on the same slug | Still signed in as the test account with its records (migration 4 ran) | **Pass** — reported by the student |
| 6 | Settings; the held transaction opened; its delete dialog opened and cancelled; Airplane mode off; Sync now | "1 record stays on this phone only."; the caption; the dialog text; the held record does not upload | **Pass** — reported by the student, **except the dialog text (withdrawn, see the correction below)** |
| 7 | Log out; the screen at the largest font and with TalkBack | **The note** on Welcome; readable; one item | **Pass** — reported by the student |
| 8 | Continue without account | Guest Home, empty | **Pass** — reported by the student |
| 9 | Log in with the test account; Log out again | The account's data back; no note this time | **Pass** — reported by the student |
| 10 | Project `app.json` restored; worktree removed (Claude) | Repository as before | Done: slug `hisaab`, `git status` clean at `b03d0ef`; the worktree folder, its `node_modules` and the `.env` copy deleted; `git worktree list` shows only the project |
| 11 | Normal app opened | As before | **Pass** — reported by the student on 25 November 2026 |

**Results:** **P8-D122-01: Pass** (one-phone variant, old build `22ec447`, temporary slug). *Note (26 Nov 2026): this section's results, reported by the student, are not supported by the PC's Expo logs; rerun pending — see "25 November 2026 results and the Expo logs".* **D-122 upgrade (migration 4) on a device: Pass** (step 5; earlier covered by automated tests only). **P8-D122-11, the note part: Pass** (step 7). **P8-D122-08: Pass in part** — the Settings count and the record's caption; the dialog was **cancelled**, so the toast "Deleted on this phone only" and deleting a held record that had been uploaded before were **not** checked (this held record was never uploaded); how "does not upload" was confirmed (for example in the console) was not reported. All reported by the student on 25 November 2026.

**Correction (25 November 2026, found by Claude while preparing the rest of P8-D122-08):** the special delete dialog ("This deletes it on this phone only. A copy may remain…") and the toast "Deleted on this phone only" appear only for a held record that **also has a cloud copy** (`deletesOnPhoneOnly`: held **and** `synced_rev > 0 OR cloud_version > 0`; `TransactionForm.tsx`, `syncRepository.ts`). This held record was added offline and never uploaded, so its dialog should have said "This can't be undone." Claude's instruction for step 6 gave the wrong expected text for it. **The reported Pass for the dialog text is withdrawn**; what the dialog showed is not known (the student does not remember). The Settings count and the caption need only the record to be held, so those results stand. TESTING_STRATEGY.md §7.18 is corrected, and the rest of P8-D122-08 has its own variant there.

**Limits:** the old build synced the new test account with its pre-D-122 behaviour (only the defaults to merge in a fresh area); the test account keeps one held record that never syncs, as intended; Expo Go keeps the `hisaab-d122-01` data area until its storage is cleared; the switch also brought D-120 and D-121, as on the student's own upgrade of 23 Nov 2026.

## P8-D122-08 — held records, second one-phone variant (25 November 2026)

The first variant checked a held record that was never uploaded, so the special delete dialog and toast — which need a held record **with a cloud copy** — were not covered (see the correction above). This variant (TESTING_STRATEGY.md §7.18, `1837427`) used the same method with a new data area (slug `hisaab-d122-08`): the old build `22ec447` in a temporary worktree uploaded **T-up** and then saw it edited offline, and added **T-new** offline; the current build then opened the same slug, so migration 4 held both. The test account of P8-D122-01 was used; the main account was not involved. `.env` was copied into the worktree by Claude on the student's instruction (`Copy-Item`, not opened or printed; checked by hash; ignored by git; deleted with the worktree). Requirements: D-122 (3), (4); NFR-10, NFR-11 for the held-record texts.

| # | Step | Expected | Result |
|---|---|---|---|
| 0 | Worktree at `22ec447`; `npm ci`; `.env`; worktree slug `hisaab-d122-08` (Claude) | As in the first variant | Done: migrations 1–3; `expo` 58.0.25, `expo-router` 58.0.31, `expo-sqlite` 58.0.17, `firebase` 13.1.0; `npm ls` clean; `@firebase/util`'s generated files identical to the project's; the slug the only tracked change |
| 1 | Old build opened | Old first-launch screen, empty | **Pass** — reported by the student |
| 2 | Signed in with the test account; Sync now; **T-up** added and synced | "Synced" | **Pass** — reported by the student |
| 3 | Airplane mode on; T-up's amount changed; **T-new** added; app swiped away | Two changes waiting | **Done** — reported by the student |
| 4 | Project `app.json`: slug `hisaab-d122-08` (Claude; not committed) | — | Done; the only change in the project |
| 5 | Current build opened, offline | Signed in; "2 records stay on this phone only." | **Pass** — reported by the student |
| 6 | T-up: caption; Delete; dialog; confirm | The held caption; "This deletes it on this phone only. A copy may remain in your cloud copy and on your other phones."; toast "Deleted on this phone only" | **Pass** — reported by the student |
| 7 | T-new: caption; Delete; dialog; confirm | The same caption; "This can't be undone."; toast "Transaction deleted" | **Pass** — reported by the student |
| 8 | The Settings count and a held caption at the largest font and with TalkBack | Readable; nothing cut off; one item each | **Pass** — reported by the student |
| 9 | Online; Sync now; console `users/<test uid>/transactions` | T-up's document with its first amount, not marked deleted; no "T-new" document | **Pass** — reported by the student |
| 10 | Project `app.json` restored; worktree removed after checking it held only the slug change, `.env` and `node_modules` (Claude) | Repository as before | Done: slug `hisaab`, `git status` clean at `1837427`; the worktree folder, its `node_modules` and the `.env` copy deleted; `git worktree list` shows only the project |
| 11 | Normal app opened | As before | **Pass** — reported by the student on 25 November 2026 |

*Note (26 Nov 2026): this section's results, reported by the student, are not supported by the PC's Expo logs; rerun pending — see "25 November 2026 results and the Expo logs".*

**Results:** **P8-D122-08: Pass** (second one-phone variant, old build `22ec447`, temporary slug `hisaab-d122-08`): the Settings count, the caption, both delete dialogs and both toasts, and in the console that neither the edit nor the deletion of a held record uploaded and that a never-uploaded held record never reached the cloud. **P8-D122-11, the held-record part: Pass** (step 8). All reported by the student on 25 November 2026; **the exact dialog and toast texts seen were not reported**, only that each matched the expected text given in the steps.

**Limits:** the console check found T-up and T-new by their notes; T-up's older copy stays in the test account's cloud copy, as the dialog says; Expo Go keeps the `hisaab-d122-08` data area until its storage is cleared.

## 25 November 2026 results and the Expo logs (note, 26 November 2026)

On 26 November 2026 Claude compared the device results the student reported for 25 November 2026 with Expo CLI's event log on the PC (`%LOCALAPPDATA%\Temp\event-log`), which records every Expo command with its start time and folder (19–26 Nov 2026: 104 entries from every folder used, including CLI 58.1.20, the version the worktree used, which logged in the project folder on 19–25 Nov 2026), and with the Claude Code session transcript. The log has **no `expo start` on 25 November 2026 before 15:09:42** (P8-D123-06 step 2) and none from the worktree `D:\Penny-Pilot\pp-pre-d122` at any time; the `expo start` before that was on 24 November 2026 at 10:50, its last app load at 14:20. Each test below needs the app running from an Expo server. Times are local (UTC+5).

| Test | Reported passed | Expo runs | Other evidence on the PC |
|---|---|---|---|
| P8-D127-01 … 04 | 12:58:59 | None after the update (12:34–12:49) | — |
| P8-F7-03, one-phone variant | step 1 13:07:53; steps 3–6 13:08:15; step 8 13:08:34 | None | Steps 3–6 reported 22 s after the slug change |
| P8-D123-07, one-phone variant | all 8 steps 14:04:39 | None | Reported 22 s after the run was approved (14:04:17) |
| P8-D122-01 (and 08 in part, 11's note part) | steps 1–3 14:26:24; steps 5–9 14:26:46; step 11 14:28:34 | None, from either folder | No node process at 14:26:33 and 14:26:56 (Claude's checks either side of steps 5–9) |
| P8-D122-08 (and 11's held-record part) | steps 1–3 14:48:38; steps 5–9 14:49:17; step 11 14:51:51 | None | No node process at 14:48:52 and 14:49:39 |

**Status: reported by the student; not supported by the PC's Expo logs.** The results reported by the student are kept as recorded. **P8-D127-01 … 04:** rerun on 26 November 2026 (see "D-127 — device checks rerun"). **P8-F7-03, P8-D123-07, P8-D122-01 and P8-D122-08: rerun pending** — no rerun result has been reported. Not visible to these logs: a run on another computer or through a tool that does not use Expo CLI (the D-122 variants needed this PC's worktree), the Firebase console steps, and what the phone showed. A rerun follows the checks of 26 November 2026: confirm the slug the running server serves (its manifest), then the phone's app load in the log, before each step is reported.

## P8-D123-06 — one-phone variant, stopped without a result (25 November 2026)

The procedure (TESTING_STRATEGY.md §7.15, two temporary slugs standing in for phones A and B) was approved by the student and started on 25 November 2026. It was stopped after step 2 because the data area each step used cannot be established; the record below comes from the Claude Code session transcript, `app.json`'s file history and Expo CLI's event log on the PC (times local, UTC+5). **Not run:** steps 3–10 — no account deletion was started, and there is no result.

| # | Step | Evidence | Outcome |
|---|---|---|---|
| 1 | Slug `hisaab-d123-06a` (Claude, 15:05:38); Create account, two transactions, Sync now (student) | Reported done at 15:05:58, 20 seconds later. No Expo server was running when Claude checked at 15:05:42 and 15:06:06, and Expo's event log has no `expo start` on 25 November 2026 before 15:09:42 | **Not established** which data area, if any, step 1 used |
| 2 | Slug `hisaab-d123-06b` (Claude, 15:06:02); Log in, Sync now (student) | At 15:07:10 `app.json` was rewritten to `"slug": "pennyplot-d123-06b"` — not by Claude; who changed it is not recorded. The only Expo run started at 15:09:42 (`expo start --clear`) and served one manifest at 15:11:14, while `app.json` held `pennyplot-d123-06b`; the manifest's slug is not logged. Reported done at 15:19:40 ("Both transactions appeared, including X. Expo stopped."), but the server was still running and logged app messages until 15:22:22 | The slug was **most likely** `pennyplot-d123-06b`; **not established** |
| 3–10 | Interrupted deletion, Keep my account, the edit from B, console check, restore | — | **Not run** |

**Result: none** — stopped without a result. A step can only count when the data area it used is known; for step 1 it is unknown, and for step 2 it is not recorded. P8-D123-06 stays open: it needs two phones, or a rerun of the variant.

**Left over:** the test account created for this run, with whatever data it synced; Expo Go may hold data areas under `hisaab-d123-06a`, `hisaab-d123-06b` and `pennyplot-d123-06b` (none checked) until its storage is cleared. The temporary slug was never committed; `app.json` was set back on 26 November 2026 (since D-128 the normal slug is `pennypilot`). No real data (the main account or guest) was involved.

**For a rerun:** two new slugs and a new test account; stop Expo before each slug change; before each scan, confirm the slug the running server serves (its manifest) and afterwards the app load in Expo's log (`%LOCALAPPDATA%\Temp\event-log`); report each step only after it has finished.

## D-128 — Expo slug `pennypilot` (26 November 2026)

The student approved changing the permanent Expo slug from `hisaab` to `pennypilot` (PROJECT_CONTEXT.md D-128), superseding D-120 (5) for the slug only. Only `"slug"` in `app.json` changed; the SQLite file names, the other legacy identifiers, the Android package, the Firebase configuration and the rest of `app.json` are unchanged. No app data was migrated, copied, cleared or deleted. The old `hisaab` Expo Go data area stays separate; only an account's synced records can come back through Firebase, and guest data, held records and unsynced changes must not be assumed recoverable that way. Earlier results that mention the slug `hisaab` stay as recorded.

### D-128 — automated checks (executed on the PC, 26 November 2026)

| Check | Result |
|---|---|
| `npm run check` | **Exit 0**: typecheck, lint and Prettier pass; **133 suites, 2,247 tests passed** (unchanged; no code changed); 98.91 % lines |

### D-128 — device checks

P8-D128-01 was run by the student on 26 November 2026 in Expo Go, on the verified load described in "D-127 — device checks rerun" (the server's manifest `"slug":"pennypilot"`, `"scopeKey":"@anonymous/pennypilot-770ff423-…"` at 16:18:52; the phone's load at 16:24:36; the Android bundle at 16:25:30). Expo Go was force-stopped before connecting, so no earlier copy of the app was in use. P8-D128-02 was reported by the student from separate physical phone testing on the same day, not matched to an Expo run in the PC's logs (see its row).

| ID | Steps | Expected | Result |
|---|---|---|---|
| P8-D128-01 | Before opening, the slug the server serves is `pennypilot`; open the app in Expo Go | Welcome (a new, empty data area), the system theme, no signed-in account | **Pass** — reported by the student: Welcome first; Settings shows Log in / Create account; Theme shows "System" |
| P8-D128-02 | Welcome → Log in with the **test** account; wait for the automatic sync; Sync now | "Synced"; the test account's synced records appear; nothing from the `hisaab` area's guest data or held records | **Pass** — reported by the student from separate physical Android phone testing on 26 November 2026, not matched to an Expo run in the PC's logs (student-reported device evidence, not PC-log-verified): the app was in the Penny-Pilot (`pennypilot`) area; the records synced earlier were restored; the guest-data and local-only (held-record) behaviour were both checked, as expected |

## P8-F7-03 — reinstall restore rerun, one-phone variant, stopped without a result (27 November 2026)

The rerun of the one-phone variant (TESTING_STRATEGY.md §7.14, slug `hisaab-f7-03`) was approved by the student on 27 November 2026 (option A: the documented slug, with step 3 checking that the area is empty) and started following the checks of 26 November 2026 (see "25 November 2026 results and the Expo logs"). It was stopped at step 3 because no Expo server for the temporary slug could be found on the PC; the record below comes from the Claude Code session and Expo CLI's event log (`%LOCALAPPDATA%\Temp\event-log`; times local, UTC+5). **Not run:** steps 3–6 and 8 — the phone did not open the `hisaab-f7-03` area, and there is no result.

| # | Step | Evidence | Outcome |
|---|---|---|---|
| 0 | Before starting (Claude): `git status` clean; `npx expo config --type public` → `slug: 'pennypilot'`; no Node process | Session checks | Done |
| 1 | Normal app (`pennypilot`): test account's data prepared, Sync now, Export JSON kept off the phone, Home's figures noted, log out; Expo stopped (student) | One `expo start --lan` in the project folder at 10:58:33; manifest served to Expo Go three times, 11:11:50–11:12:45, with three Android bundles; server stopped 11:21:26. `app.json` held `pennypilot` throughout; the log does not record the manifest's slug | **Done** — reported by the student; the counts and Home's figures were not reported |
| 2 | Slug `hisaab-f7-03` set in `app.json` (Claude; not committed) | No Node process before the change; only line 4 changed; `npx expo config --type public` → `slug: 'hisaab-f7-03'` at 11:24:59 | Done |
| 3 | `npx expo start --clear`; check the served manifest before opening the app | Reported started four times (11:25 … 11:27). At 11:25:25, 11:26:21, 11:26:54 and 11:27:37 Claude found no `node.exe`, nothing listening on ports 8080–8090 and no answer from `http://localhost:8081`; the last check was repeated outside Claude Code's sandbox at 11:27:48 with the same result. The event log has no `expo start` after 10:58:33 — the only newer entries are Claude's `expo config` checks at 11:24:08 and 11:24:52 | **Stopped** — no server serving `hisaab-f7-03` was found; the phone was asked not to open the app |
| 4–6 | Log in, sync, compare, log out | — | **Not run** |
| 7 | `git checkout -- app.json` (Claude, 11:28:15) | `git status` clean; `app.json:4` and `npx expo config --type public` → `pennypilot` | Done |
| 8 | Open the normal app | Not needed: no server ran while the temporary slug was set | **Not run** |

**Result: none** — stopped without a result. P8-F7-03 on the current code stays **rerun pending**; the 25 November 2026 entry stays as recorded.

**Left over:** nothing new. The temporary slug was never committed and no server served it, so today's run created no `hisaab-f7-03` data on the phone; whatever that area held before (see the 25 November 2026 entry) is unchanged. No Firebase or cloud records were changed by Claude.

**For a rerun:** start Expo in the project folder on this PC (`D:\Penny-Pilot\penny-pilot`) and share the terminal's folder line and "Metro waiting on …" address; open the app only after the served manifest shows `hisaab-f7-03`.

**Second attempt, stopped at step 1b without a result (27 November 2026, afternoon).** The student approved a revised procedure (Claude starts and stops the server; the app is opened with "Enter URL manually" after force-stopping Expo Go; step 1 redone with its reference numbers written down). Step 0 (13:00:44): `git status` clean at `243831c`, slug `pennypilot`. Step 1a: Claude started `npx expo start --clear --lan` in the project folder; the manifest at 13:01:13 (Claude's check) had `"slug":"pennypilot"`, `"scopeKey":"@anonymous/pennypilot-770ff423-…"`. Step 1b was reported done twice (13:03 and 13:06), but the server served no manifest to Expo Go and built no Android bundle (checked 13:03:34 and 13:06:56), and the reference numbers were not reported; the phone had loaded from the same address at 12:52:23 (trend chart check), so the network was not the cause. **Not counted:** step 1b. **Not run:** steps 1c–8; the slug was never changed. Server stopped by Claude at 13:07; `git status` clean. P8-F7-03 stays **rerun pending**.

**Third attempt, stopped at step 1b without a result (27 November 2026, 13:55–13:58).** Same revised procedure. Step 0 (13:55:01): branch `phase-8/supabase-auth-cloud-sync`, `git status` clean at `d81f313`, slug `pennypilot` (`app.json` and `npx expo config`), no Node process. Step 1a: Claude started `npx expo start --clear --lan` in the project folder; the manifest at 13:55:36 (Claude's check) had `"slug":"pennypilot"` and `"scopeKey":"@anonymous/pennypilot-770ff423-…"`. The student reported "connected; app is open", but the server served no manifest to Expo Go and built no Android bundle (checked at 13:56:04 and again after a 90-second wait, 13:57:59). **Stopped at step 1b**; nothing on the phone or in the cloud was touched; the slug was never changed. Server stopped by Claude at 13:58; `git status` clean. P8-F7-03 stays **rerun pending** (three attempts on 27 November 2026, none past step 1b with a verified load).

**Fourth attempt, stopped at step 1b without a result (27 November 2026, 14:11–14:15).** Same revised procedure. Step 0 (14:11:35): branch `phase-8/supabase-auth-cloud-sync`, `git status` clean at `9e9fcd0`, slug `pennypilot` (`app.json` and `npx expo config`), no Expo server running. Step 1a: Claude started `npx expo start --clear --lan` in the project folder; the manifest at 14:12:59 (Claude's check) had `"slug":"pennypilot"` and `"scopeKey":"@anonymous/pennypilot-770ff423-…"`. The student reported "connected; app is open" (about 14:14), but the server served no manifest to Expo Go and built no Android bundle (checked at 14:14:13 and again after a 60-second wait, 14:15:32). **Stopped at step 1b**; server stopped by Claude at 14:15; slug never changed; `git status` clean.

**Fifth attempt, over a tunnel, stopped at step 1b without a result (27 November 2026, 14:16–14:19).** At the student's request the server was started with `npx expo start --clear --tunnel` (Expo's bundled `@expo/ws-tunnel`; nothing installed). Step 0 (14:16:32): clean at `9e9fcd0`, slug `pennypilot`, no Node process. The manifest at 14:17:10 (Claude's check) had `"slug":"pennypilot"`, the same scopeKey and the tunnel address as `hostUri`; the tunnel answered from the internet (`/status` HTTP 200). The student was given `exps://…on.expo.app` and reported "connected; app is open" (about 14:18), but the server served no manifest to Expo Go and built no Android bundle (checked at 14:18:18 and after a 60-second wait, 14:19:36). **Stopped at step 1b**; server and tunnel stopped by Claude at 14:19; slug never changed; `git status` clean.

**Summary of 27 November 2026 (written after the fifth; a sixth followed, below):** five P8-F7-03 rerun attempts, none past step 1b with a verified phone load (stopped at step 3 in the first, at step 1b in the other four, one of them over a tunnel). The same phone did load from this PC on the same day (12:20:22, 12:52:23 and 13:42:34, each with a fresh bundle), so a network problem alone does not explain the missing loads; what the phone showed in these attempts is not known. P8-F7-03 stays **rerun pending**. Before the next attempt, what Expo Go shows after Connect (a loading bar, an error, or the app at once) and its "Recently opened" entry are to be checked.

**Sixth attempt, stopped at step 1b at the student's request (27 November 2026, 14:27–14:33).** Step 0 (14:27:05): clean at `7d3592c`, slug `pennypilot`, no Node process. Step 1a: `npx expo start --clear --lan` by Claude; the manifest at 14:27:39 (Claude's check) had `"slug":"pennypilot"` and the usual scopeKey. Up to 14:30:07 the server served no manifest to Expo Go and built no Android bundle. At about 14:33 the student asked to stop the attempt; no phone result was reported. Server stopped by Claude at 14:33; slug never changed; `git status` clean.

## Student confirmation of mobile testing (27 November 2026)

On 27 November 2026, after stopping the sixth P8-F7-03 attempt, the student confirmed: *"I have personally completed all required mobile tests and all tests passed"*, and asked that mobile testing be treated as complete and P8-F7-03 not be claimed passed unless its restore and second-sync steps were verified. The confirmation is recorded as **student-reported**: no step results, times or exports were given with it, and none of it is matched to an Expo load in the PC's logs. It cannot cover tests that need equipment the student does not have.

| Test | Status recorded |
|---|---|
| P8-D123-07, P8-D122-01, P8-D122-08 (reruns pending since 26 Nov 2026) | **Pass — student's confirmation of 27 November 2026.** No step results given; not matched to an Expo load (the 25 November results remain "not supported by the PC's Expo logs") |
| P8-F7-03 (reinstall restore, one-phone variant) | **Not verified.** The student's confirmation is recorded, but in six attempts on 27 November 2026 none passed step 1b with a phone load in the log, so the restore and second-sync steps (3–8) were never verified; the 25 November result is not supported by the logs. FR-SYNC-03, FR-SYNC-04 and FR-BAK-01 on the current code rest on student-reported evidence only |
| P8-F7-04, P8-D123-06 | **Not run** — need a second phone (one Android phone available); not covered by the confirmation |
| P8-D120-05, P8-D126-01 … 05 | **Not run** — need a development or release build (Phase 10); they cannot run in Expo Go; not covered by the confirmation |

## D-129 — SDK 58 updates, including `expo` 58.1 (27 November 2026)

The PR #15 CI run on `593e4ec` (27 November 2026) failed at `expo-doctor@1.21.6` (19/20): Expo had published newer SDK 58 versions on 26 November 2026, after the passing run on `20de97a`. The student approved D-129 (PROJECT_CONTEXT.md) and the procedure; Expo's changelogs were read first (TECH_STACK_AND_LIBRARIES.md §7.9). `npx expo install --fix` updated `expo` 58.1.0, `expo-file-system` 58.0.15, `expo-router` 58.0.33, `expo-sharing` 58.0.24, `expo-splash-screen` 58.0.15 and `jest-expo` 58.0.16; only `package.json` and `package-lock.json` changed (the added `"expo-sharing"` plugin entry in `app.json` was undone). Committed as `3db7fc9`.

### D-129 — automated checks (executed on the PC, 27 November 2026)

| Check | Result |
|---|---|
| `npx expo install --check` | *Dependencies are up to date* (exit 0) |
| `npx --yes expo-doctor@1.21.6` | **20/20 checks passed** (exit 0) |
| `npm run check` | **Exit 0**: typecheck, lint and Prettier pass; **133 suites, 2,247 tests passed** (unchanged); coverage 97.69 % statements, 91.12 % branches, 97.92 % functions, 98.91 % lines (unchanged) |
| `npx expo export --platform android --clear` | Exit 0; 1,676 modules (1,677 for D-127; the difference is not identified); Hermes bundle 6,568,234 bytes (6.26 MiB; the CLI prints "6.6MB"); no `@supabase/` or `@grpc/` code |
| `npm audit --package-lock-only` | 31 findings (27 moderate, 4 high, 0 critical) — the same as before the update; the 4 high are the `@grpc/grpc-js` chain (`firebase`, `@firebase/firestore`, `@firebase/firestore-compat`, `@grpc/grpc-js`); no `audit fix` |
| GitHub Actions on PR #15 (after the push of `3db7fc9` and `ce03bfb`) | **Pass** — run `45959716795` (workflow "Checks", attempt 1) on `ce03bfb`, 12:37:16–12:40:07: `npm ci`, `npm run check` and `npx --yes expo-doctor@1.21.6` all succeeded (the run on `593e4ec` that morning had failed at `expo-doctor`, 19/20) |

*Corrections to the proposal of 27 November 2026:* `expo-modules-cli` 0.5.0 was already in the lockfile, so **no package was added**; one was removed, `@react-native-masked-view/masked-view` 0.3.2 (unused). The lockfile has 22 changed entries (TECH_STACK_AND_LIBRARIES.md §7.9).

### D-129 — device checks (27 November 2026)

Expo server started by Claude in the project folder (`npx expo start --clear --lan`, 12:16:29; ready 12:16:51); the served Android manifest at 12:17:04 had `"slug":"pennypilot"` and `"scopeKey":"@anonymous/pennypilot-770ff423-…"` (the same data area as the verified load of 26 November 2026), `sdkVersion` 58.0.0. The student was given the plain address `exp://10.159.57.47:8081` (Expo CLI 58.1.22 adds `__expo_disable_*` options when it detects an AI tool; see D-129 (6)). Phone loads in Expo's log: manifest at **12:20:22** (Android bundle, 1,833 modules, at 12:21:17), **12:24:50** and **12:27:21** (each with a cached bundle). The server was stopped by Claude at 12:33. The results below were reported by the student; the log shows the three loads, not which check each belongs to. Times local (UTC+5).

| ID | Expected | Result |
|---|---|---|
| P8-D129-01 | The app opens with no error; Diagnostics all pass (32/32) | **Pass** — reported by the student: Diagnostics 32/32 |
| P8-D129-02 | Export CSV and Export JSON open the share sheet; no error | **Pass** — reported by the student: both exports successful |
| P8-D129-03 | After closing Expo Go fully and reopening: splash, then the app; no blank or stuck screen | **Pass** — reported by the student: the app relaunched normally |
| P8-D129-04 | Tabs, Add and Back, edit screens, month switching; Welcome → guest → Welcome; the right screen after each reopen; no loop, no blank or stuck screen | **Completed with an issue — not a clean pass.** Reported by the student: the category change and the guest navigation were completed; **the Welcome screen was once stuck showing only "Penny-Pilot"**; the app recovered after it was reopened through Expo Go. Not reported: which step led to it and whether it happens again. Expo's log has no error for it (the only error is the one below) |
| P8-D129-05 | Test account: Sync now → "Synced"; no error | **Pass** — reported by the student: Firebase sync successful |

**P8-D129-04 follow-up (27 November 2026):** the student clarified that the screen showing only "Penny-Pilot" appeared after logging in through Settings and then logging out, and was followed by the full Welcome screen (navy background, coin logo, tagline, Log in, Create account, Continue without account). Logging out does not reload the app in Expo Go, so Expo Go's loading screen is not involved. Jest regression cases were added (`__tests__/account.test.tsx`, commit `a4ef28b`): after Log out, both with the Welcome flag set and without it, Welcome and "Logged out" show, the path is `/welcome`, and Home does not mount in between (Home's data hook is not called; the same spy does see Home after Continue without account). Both pass on the current code; `npm run check` passes (133 suites, 2,249 tests). The issue is **not reproduced in Jest** — which does not run the native screen stack, animations or Android drawing — and **stays open**; a screen recording on the phone during Settings → Log in → Log out is proposed to identify the screen.

**P8-D129-04 recorded check (27 November 2026, approved by the student).** Expo server started by Claude in the project folder (`npx expo start --clear --lan`; `git status` clean at `d81f313`); the manifest at 13:36:46 (Claude's check) had `"slug":"pennypilot"`, `"scopeKey":"@anonymous/pennypilot-770ff423-…"`. **Phone load verified:** manifest to Expo Go at 13:42:34, fresh Android bundle (1,833 modules) at 13:43:38; no further load until the server was stopped (about 13:54), so all three attempts ran on this load. Each attempt: Continue without account → Settings → Log in with the test account → screen recording → Log out → the full Welcome for about 3 seconds.

| Attempt | "Penny-Pilot only" screen between Log out and the full Welcome | Source |
|---|---|---|
| 1 (about 13:45) | **Not seen**; the full Welcome (Log in, Create account, Continue without account) followed Log out and stayed until an option was chosen | Screen recording, reported by the student |
| 2 | **Not seen** (time not reported) | Screen recording, reported by the student |
| 3 | **Not seen** | Screen recording, reported by the student |

Server log, 13:42–13:54: **no app warning or error**. **Result:** the brief "Penny-Pilot only" screen was **not reproduced** (0 of 3 recorded attempts on a verified load; also not in Jest). **No defect is established; no code was changed.** The single earlier observation stays recorded, cause unknown; whether to close P8-D129-04's issue as "not reproduced" is the student's decision.

**Defect found during the checks (open; not assessed):** between the loads at 12:24:50 and 12:27:21 the server logged, from the Reports tab's spending trend chart:

```
WARN  [Error: There was an error during concurrent rendering but React was able to recover by instead synchronously rendering the entire root.]
ERROR [TypeError: Cannot add new property 'isActiveClone']
  clone (node_modules\gifted-charts-core\dist\utils\index.js:830:30)  — four levels deep
  getInterpolatedData / getSanitisedData / useLineChart (gifted-charts-core)
  LineChart (react-native-gifted-charts)
  TrendLineChart (src\features\reports\components\TrendLineChart.tsx:52:11)
  ReportContent (app\(tabs)\reports.tsx:156:11)
```

`gifted-charts-core` 0.1.83 copies the chart data by writing a marker property onto each object; the `data` from `TrendLineChart.tsx` holds `labelTextStyle` (`typography.caption` and a `{ color }` object), and at the fourth level an object that does not accept new properties makes it throw. The app's code freezes nothing; `react-native-gifted-charts` 1.4.81 and `gifted-charts-core` were not changed by D-129; Jest does not reproduce it. **Not established:** what the Reports tab showed on the phone, and whether D-129 introduced the error or it existed with the D-127 versions. Not fixed; no app code was changed.

**Result:** automated checks pass, and CI on PR #15 passes; P8-D129-01, 02, 03 and 05 passed (reported by the student); **P8-D129-04 completed with an issue**; one open defect (the trend chart error). One phone only; no second-device testing. D-129 is implemented (commit `3db7fc9`).

## Trend chart error — check on D-129 (27 November 2026)

The rollback test for the Reports trend chart error found during the D-129 device checks (see "D-129") was approved by the student. Step A repeats the steps on the D-129 versions; if the error does not appear, A3 applies: the D-127 rollback (steps B and C) is not done. Times local (UTC+5).

| # | Step | Evidence | Outcome |
|---|---|---|---|
| A1 | Claude: `git status` clean at `9a009db`; D-129 versions installed (`expo` 58.1.0 … `jest-expo` 58.0.16; `react-native-gifted-charts` 1.4.81, `gifted-charts-core` 0.1.83 unchanged); `npx expo start --clear --lan` in the project folder, 12:47 | Manifest at 12:47:48 (Claude's check): `"slug":"pennypilot"`, `"scopeKey":"@anonymous/pennypilot-770ff423-…"`, `sdkVersion` 58.0.0 | Done |
| A2 | Student: force-stop Expo Go; open `exp://10.159.57.47:8081`; Reports → spending trend; switch month and back | A first report (about 12:49) had no phone connection on this server (checked 12:50:02), so it does not count. The phone's load: manifest at **12:52:23**, fresh Android bundle (1,833 modules) at 12:52:55. Server log until 12:54:09: the React warning "There was an error during concurrent rendering but React was able to recover by instead synchronously rendering the entire root." **twice** (from 12:53:22); **no `ERROR`, no `isActiveClone`, no `TrendLineChart` entry** | **Pass** — reported by the student: the chart displayed normally, also after switching month and back; no blank card, error box or red screen |
| A3 | Error not reproduced → no rollback | `package.json` and `package-lock.json` not touched; `git status` clean; server stopped by Claude at 12:54 | Done |

**Result:** the trend chart error was **not reproduced on D-129 during this device check**. This is **not a confirmed fix**: the cause is unknown, whether D-129 introduced it is not established (the D-127 comparison was not run), and the same React warning that came before the error in the first occurrence was logged twice, without saying which component recovered. The defect stays **open (not reproduced)**; the trend card is watched in later device tests, and if the error appears again the rollback test continues with step B.

## D-130 … D-132 — Google sign-in, Apple sign-in deferred, supervisor testing (27 November 2026)

The student decided to include Google sign-in and defer Apple sign-in, after the supervisor asked for the complete app to be prepared and tested by the supervisor before publication (reported by the student; PROJECT_CONTEXT.md D-130 … D-132). Committed as `e0fcfe1` (packages) and `50b9eb5` (code and tests).

### D-130 — automated checks (executed on the PC, 27 November 2026)

| Check | Result |
|---|---|
| `npx expo install @react-native-google-signin/google-signin@17.0.0 expo-dev-client` | Exit 0; 8 packages added, none changed or removed (TECH_STACK_AND_LIBRARIES.md §7.10); the added config plugin entry in `app.json` undone (`app.json` unchanged) |
| `npx expo install --check` | Dependencies are up to date |
| `npx --yes expo-doctor@1.21.6` | 20/20 |
| `npm run check` (15:44–15:50, after the review) | **Exit 0**: typecheck, lint and Prettier pass; **134 suites, 2,291 tests passed** (2,249 before; new: `googleSignIn.test.ts`, Google cases in `authService.test.ts`, `authSession.test.ts` (the real Firebase build: Google credential through `signInWithIdp`, a closed picker, re-authentication and deletion, a different Google account refused), `AuthProvider.test.tsx`, `__tests__/account.test.tsx` and `__tests__/db/accountDeletion.test.ts`); coverage 97.55 % statements, 91.09 % branches, 97.79 % functions, 98.78 % lines |
| `npx expo export --platform android --clear` | Exit 0; 1,688 modules (1,676 before); Hermes bundle 6,591,992 bytes; no `@supabase/` or `@grpc/` code |

**Review findings acted on:** (1) a Google-only account has no password, so D-114's password confirmation could not delete it; it now confirms in Google's account picker (D-130 (5)). (2) If Firebase ever returned a Google user without an email, the failure left that session on the phone; it is now signed out (regression test in `authService.test.ts`). **Checked in review:** a closed picker, a picker error and every Firebase error return a failure — never a sign-in — and the screens cancel the profile switch (`AccountForm`: no toast, no landing; a closed picker shows no banner). Email sign-up, sign-in, sign-out, password reset, guest mode, session persistence and profile isolation are unchanged; their existing automated tests pass unchanged.

### D-130 — device tests

**Preview APK on the phone (29 November 2026, reported by the student).** Device: Samsung Galaxy A04s, Android 14. Build: the EAS `preview` profile (stand-alone APK; EAS project linked in `70e9707`), **not** the `development` build named in TESTING_STRATEGY.md §7.25 — build `d549c169-6651-4cb2-bab2-3275299591f7`, from `70e9707` with a clean working tree, finished 29 November 2026 08:21 UTC (`eas build:list`, read on 29 November 2026; the commits after `70e9707` change documentation only). A `development` build (`11b63b60-6843-4d26-baf6-33ca73a3b9f8`, 28 November 2026, same commit) also exists; no result is recorded for it. No Metro server is used, so there is no Expo log for these results; all are **student-reported**.

| ID | Result |
|---|---|
| — (stand-alone start) | **Pass** — reported by the student: the APK opens without Metro or a development server |
| P8-D130-02 | **Pass** (preview APK) — reported by the student: Continue with Google opens the Google account picker, signs in and opens Home. Not reported: the "Logged in" toast, the Google email in Settings, the absence of the "Verify email" row |
| P8-D130-03 … 06 | **Pass — student-reported** ("Google Sign-In device testing passed"); no step results given |
| P8-D130-01 | Not part of this check (Expo Go); unchanged by the APK |

The preview build also confirms D-130 (2): Android autolinking is enough without the Google package's config plugin or `google-services.json`.

### D-132 — supervisor testing

The `preview` APK (build `d549c169-6651-4cb2-bab2-3275299591f7`, commit `70e9707`) is built and was checked by the student on their own phone on 29 November 2026 (see "D-130 — device tests"). The test notes for the supervisor are [SUPERVISOR_TEST_SHEET.md](../SUPERVISOR_TEST_SHEET.md) (D-132 (2)); not sent yet. **Supervisor testing not started:** the gate of D-132 (1) stays closed until the supervisor has tested the APK and accepted it.

## D-133 — UI/UX consistency fixes (27 November 2026)

A code-level audit of 63 screen and component files found no design-system rule breaks and four small inconsistencies (PROJECT_CONTEXT.md D-133): leftover "sign in" wording (D-124 says "Log in"), no pressed feedback on the date fields, budget rows without a guaranteed 48 dp height, and one toast with a full stop. All four were fixed at the student's request. **Automated (executed on the PC):** `npm run check` exit 0 — 134 suites, **2,294 tests** (new: the pressed state of the Add Transaction and Filter date fields, the budget row's `MIN_TOUCH_TARGET`; the tests of the changed texts updated); coverage 98.84 % lines. **Not covered by the audit:** how the screens look on the phone and at the largest font size. Committed as `49ccd5c`.

## Preview APK verification (29 November 2026)

The student reported that the stand-alone `preview` APK opens without a development server and that Google sign-in passed on it (see "D-130 — device tests"), and repeated that all earlier physical Android tests were completed and passed (recorded on 27 November 2026, see "Student confirmation of mobile testing"; not repeated). Unchanged by this check:

- **P8-F7-03 — Not verified** (the restore and second-sync steps were never verified; see its sections).
- **P8-F7-04, P8-D123-06 — Not run** (need a second phone).
- **P8-D120-05, P8-D126-01 … 05 — Not run.** They need a development or release build; the preview APK now makes them possible, but they were not run.
- **P8-D129-04's issue and the Reports trend chart error** stay open (not reproduced).
- **D-132:** the supervisor has not tested the APK yet.

**CI on PR #15 (29 November 2026):** **Pass** — GitHub Actions run `46247453858` (workflow "Checks", `pull_request`) on `0fd45a9`, the documentation commit that recorded this check, 09:26:55–09:30:22 UTC: `npm ci`, `npm run check` and `npx --yes expo-doctor@1.21.6` all succeeded. The run summary does not give test counts; the last recorded local count is 134 suites, 2,294 tests (D-133).

## D-134 — sync keeps the cloud's `createdAt` (30 November 2026)

**Found on the device (reported by the student):** on the preview APK, after Google sign-in, Sync now showed "Couldn't sync" (P8-F7-03). adb logcat showed Firestore `permission-denied` for a `Commit` with updates to `users/{uid}/budgets/overall_2026-11` and `users/{uid}/budgets/626409fb-058c-4d1c-88c9-b81f33ec21e2_2026-11`. **Likely cause (code analysis, PROJECT_CONTEXT.md D-134):** the update changed `createdAt`, which the rules forbid. **Not yet done:** comparing the request's `createdAt` with the cloud documents' in the Firebase console.

**Automated (executed on the PC, 30 November 2026):** `npm run check` passes (134 suites, 2,300 tests). New tests: `__tests__/db/sync.test.ts` "the cloud's createdAt is kept (D-134)" (overall and default-category budgets set on two phones; a row that already differs is repaired and not uploaded twice; taking the cloud's `createdAt` is not a change, while a change made meanwhile still waits; a default category renamed before its first sync) and `firestoreCloudStore.test.ts` (an update keeps the cloud's `createdAt` and reports it). Four of the five sync tests failed against the previous engine. The fake cloud now refuses a commit that changes a protected field.

**CI on PR #15 (30 November 2026):** **Pass** — GitHub Actions run `46366616187` (workflow "Checks", `pull_request`) on `aa2db10`, the D-134 fix commit, 06:28:52–06:31:57 UTC: `npm ci`, `npm run check` and `npx --yes expo-doctor@1.21.6` all succeeded. The run summary does not give test counts; the local count before the commit is 134 suites, 2,300 tests.

**CI on PR #15 (30 November 2026, §7.26 update):** **Pass** — GitHub Actions run `46379471985` (workflow "Checks", `pull_request`) on `12522bb`, the documentation commit that added gates G1 and G2 and the new build to `TESTING_STRATEGY.md` §7.26, 08:10:50–08:14:35 UTC: `npm ci`, `npm run check` and `npx --yes expo-doctor@1.21.6` all succeeded. The run summary does not give test counts.

**Device check — Not run.** It needs a new preview APK. Planned: P8-D134-01 — on the new APK, sign in with the same account, tap Sync now; expected toast "Synced", and no `permission-denied` in adb logcat; the two budgets keep their amounts. Then rerun P8-F7-03.

**New preview APK (30 November 2026):** EAS build `6a3df2f7-c5c4-400e-bf58-e654d160891b`, profile `preview`, from `703c933` (the D-134 fix `aa2db10` plus one documentation commit) with a clean working tree; version 0.1.0, versionCode 1; started 06:37:37 UTC, finished 06:58:55 UTC (`eas build:view`). It replaces build `d549c169-6651-4cb2-bab2-3275299591f7` for the device checks and for the supervisor (SUPERVISOR_TEST_SHEET.md).

**CI on PR #15 (30 November 2026, after the CI record):** **Pass** — GitHub Actions run `46380149984` (workflow "Checks", `pull_request`) on `bd4d37d`, the documentation commit that recorded run `46379471985`, 08:15:38–08:18:46 UTC: every step succeeded. Run `46367183669` on `703c933` (06:33:31–06:36:28 UTC) also passed.

**CI on PR #15 (30 November 2026, final documentation):** **Pass** — GitHub Actions run `46385597388` (workflow "Checks", `pull_request`) on `8d89e17`, the commit that finalized the Phase 8 records and added `PHASE_8_SUPERVISOR_REVIEW.md`, 08:53:42–08:57:32 UTC: `npm ci`, `npm run check` and `npx --yes expo-doctor@1.21.6` all succeeded. The run summary does not give test counts.

**CI on PR #15 (30 November 2026, CI record):** **Pass** — GitHub Actions run `46386287618` (workflow "Checks", `pull_request`) on `95d0709`, the documentation commit that recorded run `46385597388`, 08:58:36–09:01:21 UTC: every step succeeded, including `npm ci`, `npm run check` and `npx --yes expo-doctor@1.21.6`. The run summary does not give test counts.

**CI on PR #15 (30 November 2026, two more documentation commits):** **Pass** — GitHub Actions runs (workflow "Checks", `pull_request`) `46387117013` on `60e2dee` (recorded run `46386287618`), 09:04:14–09:08:06 UTC, and `46388071750` on `a54fede` (PR #15 recorded as ready for review), 09:10:35–09:14:19 UTC: every step succeeded in both, including `npm ci`, `npm run check` and `npx --yes expo-doctor@1.21.6`. The run summaries do not give test counts.

**CI on PR #15 (30 November 2026, supervisor's name):** **Pass** — GitHub Actions run `46389782925` (workflow "Checks", `pull_request`) on `031106d`, the documentation commit that added the supervisor's name and recorded runs `46387117013` and `46388071750`, 09:21:43–09:25:26 UTC: every step succeeded, including `npm ci`, `npm run check` and `npx --yes expo-doctor@1.21.6`. The run summary does not give test counts.

**Device check P8-D134-01 (30 November 2026) — Pass in part, on export evidence.** The new APK was installed over the old one and gate G1 of TESTING_STRATEGY.md §7.26 was done by the student; G1's toast was not reported. **Log:** the file `p8-d134-01-logcat.txt` (Desktop, 91 bytes, 13:06 local time) holds two lines — the log header and one `Running "main"` line at 12:58:37 — and no sync output, so it is **no evidence either way**; no log of the sync was captured. **Export evidence (verified by Claude from the files, see the next section):** the two budgets that were refused before (Overall and Food & Groceries `626409fb…`, 2026-11) are in `G1-before.json` with Rs 20,000 and Rs 1,000, and after the uninstall they came back from the cloud with the same amounts. A category, a budget and two transactions created on the phone at 08:22–08:23 UTC, after the new APK was installed, also came back from the cloud after the reinstall, so the new APK's uploads were accepted. The sync uploads budgets before transactions and stops at a refused commit (`syncService.ts`, `upload`, `uploadAll`), so the sync that uploaded those transactions had no refused budget commit. **Not established:** the "Synced" toast and the absence of `permission-denied` in a log; the cloud documents' `createdAt` were not compared in the Firebase console.

## P8-F7-03 — APK reinstall variant, partial result (30 November 2026)

Procedure: `TESTING_STRATEGY.md` §7.26 on the stand-alone `preview` APK (build `6a3df2f7-c5c4-400e-bf58-e654d160891b`, commit `703c933`, with D-134); one phone. The phone steps (uninstall, reinstall, log in, sync, export) were done by the student; the step-by-step outcomes, toasts and screenshots were not reported. The export comparison (C3) was **verified by Claude from the files**: the four exports, saved by the student in Downloads as `G1-before.json.json`, `before.json.json`, `after.json.json` and `after2.json.json`, were copied into an empty scratchpad folder outside the repository and compared there with a script; categories and transactions matched by `id`, budgets by category (or Overall) and month.

| File | `exportedAt` (UTC) | Categories | Transactions | Budgets |
|---|---|---|---|---|
| `G1-before.json` | 2026-11-30 08:17:19 | 13 | 5 | 2 |
| `before.json` (A3) | 2026-11-30 08:26:05 | 14 | 7 | 3 |
| `after.json` (C2) | 2026-11-30 08:34:58 | 14 | 7 | 3 |
| `after2.json` (C2) | 2026-11-30 08:36:59 | 14 | 7 | 3 |

| Check (§7.26 "Pass") | Evidence | Outcome |
|---|---|---|
| Records restored | `before.json` → `after.json`: 0 missing, 0 extra, 0 changed records — 14 categories (13 defaults and the custom "Default"), 7 transactions (six in 2026-11, one in 2026-10), 3 budgets for 2026-11 (Overall, Food & Groceries, Default) | **Pass** |
| No duplicates after a second sync | `after2.json` = `after.json` in every record; no duplicate keys in any collection; the files differ only in `exportedAt` | **Pass** |
| The renamed default keeps its new name | All 13 defaults have their standard names (`src/constants/categories.ts`) in `before.json`: no default was renamed before the uninstall (setup step A2 not completed). "Default" is a custom category (`isDefault: false`) | **Not verified** |
| No transaction with the note `F7-03 deleted` | The transaction (`94dd3d4b…`) is live in `before.json`, with `updatedAt` equal to `createdAt`; the export leaves deleted rows out (`exportRepository.ts`, `deleted_at IS NULL`), so it was not deleted before the uninstall (setup step A2 not completed). It is restored as a live record in `after.json` and `after2.json`, as expected for a live record | **Not verified** |
| No transaction with the note `D126-05 guest` | Absent from all four files | **Pass** |
| Home in C1 equals Home in A2 | The A2 and C1 screenshots were not provided. For reference only, November 2026 computed from the exports is the same in `before`, `after` and `after2`: income Rs 10,000, expenses Rs 1,270, balance Rs 8,730 | **Not verified** |

**Time fields (listed; they do not fail the test):** between `before.json`, `after.json` and `after2.json`, no `createdAt` or `updatedAt` differs; only `exportedAt` changes. Between `G1-before.json` and `before.json`, the default category Personal Care's `updatedAt` changed (2026-11-23 09:01:21 → 2026-11-30 08:22:08) with its name, icon and colour unchanged.

**Observation:** every record in `G1-before.json` is also in `before.json`, so G1 and A1 appear to have used the same account; which account was used was not reported. The two budgets refused in D-134 (Overall and Food & Groceries `626409fb…`, 2026-11) are in `G1-before.json`, and their amounts are unchanged in every later file. This is not a P8-D134-01 result: G1's toast and log were not reported.

**Result: partial.** Cloud restore itself: **Pass** on the export comparison — 14 categories, 7 transactions and 3 budgets restored with no difference and no duplicate. The deleted-transaction and renamed-default cases and the Home comparison are **not verified**, so P8-F7-03 as a whole is **not passed** and stays open. Not recorded here: the other §7.26 checks (P8-D126-04, P8-D126-05, P8-D120-05, A4, A5), because their outcomes were not reported. Limits: one phone; P8-F7-04 and P8-D123-06 stay open. No source code, Firebase data, rules or configuration was changed.

**Final status (30 November 2026, recorded at the student's request for the supervisor review).** The student reports that the APK reinstall and the cloud restore were performed and that the app's restore and phone testing completed successfully (student-reported; no step results, toasts or screenshots given). The student decided not to repeat the reinstall to cover the missing cases. Recorded:

| Part | Status |
|---|---|
| APK uninstalled and reinstalled; logged in again with the same account | Performed — student-reported; the exports before and after are consistent with it |
| **Cloud restore** (FR-SYNC-03, FR-BAK-01): 14 categories, 7 transactions and 3 budgets returned; `before.json` = `after.json` with 0 missing, 0 extra, 0 changed records | **Pass** — verified by Claude from the exports |
| Second sync: `after2.json` = `after.json`, no duplicates | **Pass** — verified by Claude from the exports |
| Guest record not given to the account (`D126-05 guest`) | **Pass** — verified by Claude from the exports |
| A renamed default category keeps its name | **Not established** — no default was renamed before the uninstall |
| A deleted transaction does not return | **Not established** — the `F7-03 deleted` transaction was not deleted before the uninstall |
| Home in C1 equals Home in A2 | **Not established** — no screenshots; the figures computed from the exports are equal |
| P8-D126-04, P8-D126-05, P8-D120-05, A4, A5 of §7.26 | **No result recorded** — no outcome was reported for them (they are not covered by the general report) |

**P8-F7-03 (APK reinstall variant): restore Pass; three of its checks not established.** It is not recorded as a full pass of every §7.26 criterion. The renamed-default and deleted-record cases are covered by automated tests only (`__tests__/db/sync.test.ts`: a reinstall gets every record with defaults matched; deletion markers; D-134's renamed default).

## Conclusion

**Final review for the supervisor (30 November 2026): Phase 8 not complete — blocked on the supervisor.** All Phase 8 features are implemented on `phase-8/supabase-auth-cloud-sync` (PR #15; a draft until 30 November 2026, then marked ready for review at the student's request; not merged — merging waits for the supervisor, D-132). Since the review of 27 November 2026: D-133 (UI/UX consistency fixes) and D-134 (sync fix for the `createdAt` refusal found on the preview APK); a new preview APK `6a3df2f7-c5c4-400e-bf58-e654d160891b` from `703c933`; P8-F7-03 run as a real APK reinstall — **restore passed** on exports compared on the PC, with three checks not established (see above); P8-D134-01 passed in part on the same exports. Automated: `npm run check` passes (see "Final automated check" below); CI on PR #15 passes (latest recorded run `46380149984` on `bd4d37d`). The supervisor-review package is [PHASE_8_SUPERVISOR_REVIEW.md](../PHASE_8_SUPERVISOR_REVIEW.md).

| Acceptance criterion (DEVELOPMENT_PHASES.md, Phase 8) | Status on 30 November 2026 |
|---|---|
| Every Phase 8 requirement implemented as decided, or its exclusion approved by the supervisor | **Not met** — awaits the supervisor: Apple sign-in deferred (D-131) and FR-UIX-01 in part (D-119), exclusions not approved (Q-P8-09, Q-P8-10); the supervisor's testing of the APK (D-132) not started; D-112 … D-134 and the open questions await the supervisor |
| No data loss in migration, sync, restore, logout or account deletion tests | Met in the tests that ran; the APK reinstall restore lost nothing (exports compared) |
| `npm run check` passes; device tests pass and are recorded here | `npm run check` passes. Device tests: recorded in this report; **not run:** P8-F7-04 and P8-D123-06 (need a second phone — deferred), P8-D126-01 … 03 (need `adb` checks on a build), P8-D120-05, P8-D126-04 and 05 (no result reported from the APK session); **open:** P8-D129-04's issue and the trend chart error (not reproduced); Firestore rules emulator tests not set up |

**Final automated check (executed on the PC, 30 November 2026, at `bd4d37d`; application code unchanged since `703c933`):** `npm run check` **exit 0** — typecheck, lint and Prettier pass; **134 suites, 2,300 tests passed**; coverage 97.6 % statements, 91.13 % branches, 97.8 % functions, 98.84 % lines. Jest printed one warning ("A worker process has failed to exit gracefully and has been force exited"); no test failed.

The earlier reviews below are kept as they were written.

**Phase 8 close-out review (26 November 2026): not complete — blocked.** Automated checks pass (`npm run check`: 133 suites, 2,247 tests; `npx expo-doctor@1.21.6`: 20/20; GitHub Actions on PR #15). **Re-checked on 27 November 2026 (after D-129), still not complete — blocked:** `npm run check` exit 0 (133 suites, 2,249 tests; 98.91 % lines), `npx expo install --check` up to date, `npx --yes expo-doctor@1.21.6` 20/20, all on `d81f313`; GitHub Actions on PR #15 pass (run `45966226308` on `d81f313`); slug `pennypilot`, package `com.ziaships.pennypilot`; `firebase` 13.1.0 is the only backend package (no `@supabase/*` in `package.json` or the lockfile; the remaining mentions in `src/` are comments and the removal of an old Supabase session, F2). The acceptance criteria (DEVELOPMENT_PHASES.md, Phase 8):

| Criterion | Status |
|---|---|
| Every Phase 8 requirement implemented as decided, or its exclusion approved by the supervisor | **Not met.** Google sign-in (FR-AUTH-02) is implemented since 27 Nov 2026 (D-130) and was checked on the stand-alone preview APK on 29 Nov 2026 (student-reported; see "D-130 — device tests"); Apple sign-in (FR-AUTH-03) is deferred (D-131) and FR-UIX-01 is done in part (D-119); neither exclusion is approved by the supervisor (Q-P8-09, Q-P8-10). The supervisor tests the app before publication (D-132). Other decisions awaiting the supervisor: Q-P8-02, 04 … 06, 08, 11; confirmation of Q-P8-01, 03, 07; D-112 … D-133 |
| No data loss in migration, sync, restore, logout or account deletion tests | Met in the tests that ran (automated tests; device tests reported by the student) |
| `npm run check` passes; device tests pass and are recorded here | `npm run check` passes. Device tests: the student confirmed on 27 Nov 2026 that all required mobile tests were completed and passed (**student-reported**; see "Student confirmation of mobile testing"). **Not verified by PC evidence:** P8-F7-03 (six rerun attempts on 27 Nov 2026, none past step 1b with a phone load in the log — once over a tunnel) and the P8-D123-07, P8-D122-01 and P8-D122-08 reruns (no step results given); D-129 (27 Nov 2026): P8-D129-04 completed with an issue (a stuck Welcome screen, seen once; not reproduced in 3 recorded attempts on a verified load or in Jest) and the Reports trend chart error is open (not reproduced on D-129 in a later device check of 27 Nov 2026; cause not established); P8-F7-04 and P8-D123-06 not run (a second phone); P8-D120-05 and P8-D126-01 … 05 not run (a development or release build, Phase 10) |

The tag `phase-8-complete` is not created and PR #15 is not merged until these are settled and the student confirms (CLAUDE.md §10, §11).

**Earlier summary (23 November 2026):** D-120 … D-123 (rebrand, Welcome and guest mode, profile isolation, account deletion recovery and its amendment of 23 November 2026) are implemented (commits `92ae83f`, `3d9e233`, `22997ab`, 23 November 2026) and their automated checks pass — the final `npm run check` of 23 November 2026: 127 suites, 2,202 tests, 98.9 % lines — D-123's device tests P8-D123-01 … 05, 08 and 09 passed on 24 November 2026 (06 and 07 not run: they need a second phone); D-120 … D-122's device tests were run on 24 November 2026: all passed except P8-D120-05 (needs a development or release build) and, in the repeated sync tests (P8-D122-10), P8-F7-03 and F7-04 (not run); P8-D122-01 is not confirmed and P8-D122-08 not applicable (TESTING_STRATEGY.md §7.16 … §7.18); none of them is supervisor-approved. Roadmap F6–F10 (migration 3, sync, sync status, account deletion, JSON export; D-113 … D-116) are implemented, their automated checks pass, and their device tests P8-F6-01, P8-F7-01 … 06, P8-F8-01 … 03, P8-F9-01 … 03 and P8-F10-01 … 02 were reported Pass by the student on 20 November 2026; F5's database is created and the Playground ownership cases passed (location `me-central1` (Doha) confirmed, rules published and the test document removed [D-125, 24 Nov 2026: the location is actually `nam5`, United States (Central) — multi-region; `me-central1` was recorded in error] — reported by the student); F11 and F12 are not implemented. Roadmap F4 (email verification and password reset, D-111) is complete: implemented, its automated checks pass, and device tests P8-F4-01 to P8-F4-07 were reported Pass by the student on 20 November 2026. Roadmap F3 (password limit and one error message, D-110) is complete: implemented, its automated checks pass, and device test P8-F3-01 was reported Pass by the student on 20 November 2026. Roadmap F2 (email accounts on Firebase, D-109) is complete: implemented, its automated checks pass, including the real Firebase React Native build in Jest and the Android bundle check, and device tests P8-F2-01 to P8-F2-10 were reported Pass by the student on 20 November 2026. Roadmap F1 (clean-up of the unfinished Task 4C work) is complete. Task 4B (account screens, D-105) is complete: implemented, its automated checks pass, and device tests TC-AUTH-01 to TC-AUTH-09 were reported Pass by the student on 18 November 2026. Task 4A (Supabase authentication foundation, D-104 — provisional, supervisor confirmation pending) is complete: its automated checks pass, and it is verified on the phone through the task 4B device tests. Task 3 (NFR-17, D-102, D-103) is complete: implemented, its automated checks pass (including PERF-3 and PERF-4), and device tests P8-12 to P8-16 were reported Pass by the student on 18 November 2026 — every timed screen load and the save within 300 ms (slowest 23 ms), slowest history query 19 ms. Task 2 is complete: implemented, its automated checks pass, and device tests P8-08 to P8-11 (including Diagnostics 31/31) were reported Pass by the student on 18 November 2026. Task 1 is complete: implemented, its automated checks pass, and device tests P8-01 to P8-07 (including Diagnostics 29/29) were reported Pass by the student on 17 November 2026. Phase 8 is in progress; Q-P8-07 still awaits supervisor confirmation (D-100).
