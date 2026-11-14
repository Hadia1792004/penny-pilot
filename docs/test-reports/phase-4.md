# Test Report — Phase 4

Date: 13 November 2026 | Tester: Claude Code (automated checks); Hadia Hassan (device tests, 13–14 November 2026) | Branch: `phase-4/categories-history` | Commit: `bead771` | App version: 0.1.0
Device: Samsung Galaxy A04s (SM-A047F/DS), Android 14 | Expo Go: 58.0.5 / SDK 58

Scope: categories and transaction history — [DEVELOPMENT_PHASES.md — Phase 4](../DEVELOPMENT_PHASES.md#phase-4--categories-and-transaction-history), tasks 1–6 in order. Decisions: D-60 (24 category icons), D-61 (TC-CAT-12 → Phase 5), D-62 (performance data), D-63 (category schema and service), D-64 (category screens), D-65 (history query), D-66 (Transactions screen), D-67 (performance data details and device procedure).

## Task 1 — Category schema and service

| # | Check | Result |
|---|---|---|
| T1-1 | The 24 icons of D-60: 13 default-category icons in default order, then the 11 added; all different; all in the installed Ionicons (`src/constants/categories.test.ts`) | **Pass** |
| T1-2 | Schemas (`src/validation/category.test.ts`): name trimmed, 1–30 characters with the §5.10 messages (TC-CAT-05); only the 24 icons and 12 colour tokens; the edit schema rejects a type (TC-CAT-06); D-63 messages | **Pass** |
| T1-3 | Repository writes on real SQLite (`__tests__/db/categoryRepository.test.ts`): insert after all existing categories, update keeps type and creation time, archive/restore, delete, case-insensitive name lookup that agrees with the unique index (`Café` / `CAFÉ`), usage counts, bound parameters | **Pass** |
| T1-4 | Service on real SQLite (`__tests__/db/categoryService.test.ts`): TC-CAT-02, 03, 04, 05, 06 (schema and database), 07, 08, 09, 10, 11 (service and database), 13 (D-53); invalid input writes nothing | **Pass** |
| T1-5 | Zod and SQLite agree on category names (`__tests__/db/validationConsistency.test.ts`) | **Pass** |

## Tasks 2–3 — Manage Categories, category form, archive confirmation

| # | Check | Result |
|---|---|---|
| T2-1 | Manage Categories on the real database (`__tests__/settings-categories.test.tsx`): 9 + 4 defaults with the Default tag (TC-CAT-01), custom categories after the defaults, "Show archived" and "No archived categories", load error with Try again, rows open `/categories/<id>` | **Pass** |
| T2-2 | Add Category: 24 icons and 12 colours, live preview, saves an income category with a trimmed name (TC-CAT-02, 04, 05), §5.10 name messages, duplicate of the same type (TC-CAT-03) and of an archived category (D-63), save failure keeps the entry | **Pass** |
| T2-3 | Edit Category: type read-only and no Delete for a default (TC-CAT-06, 11), edits saved, restore (TC-CAT-08), delete after confirmation (TC-CAT-09), Cancel keeps it, no Delete and the reason for a used category (TC-CAT-10) and for budget history (TC-CAT-13), a transaction added while the form is open blocks the delete, "not found" | **Pass** |
| T3-1 | Archive asks first with the D-64 wording; only the dialog's Archive archives (TC-CAT-07); Cancel and Android Back keep the category; a failed archive shows a toast and stays on the form | **Pass** |

## Tasks 4–5 — History query and Transactions screen

| # | Check | Result |
|---|---|---|
| T4-1 | Date ranges (`query.test.ts`): this month, last month across a year end, last 3 months (D-65), 31 March → February 2024, custom ranges including both ends; invalid custom ranges | **Pass** |
| T4-2 | History on real SQLite (`__tests__/db/transactionHistory.test.ts`), nine hand-placed rows: TC-HIS-02, 03, 04, 05, 06, 08 (equal amounts newest first), 09; `%`, `_`, `\` matched literally; SQL in the search treated as text; archived categories still found; summary and daily nets worked by hand; "no transactions at all" told apart from "no matches" | **Pass** |
| T5-1 | Helpers (`query.test.ts`): filter chips and what each removes, labels, dropping other-type categories, date sections and the single amount-sorted list (D-66); `formatShortDate`; the filter badge in both themes; `Screen` with and without scrolling | **Pass** |
| T5-2 | Transactions screen on the real database (`__tests__/transactions.test.tsx`, `transactions-empty.test.tsx`): TC-HIS-01, 02, 03, 04 (chip and badge, chip removed), 05, 06, 07 (Apply disabled), a valid custom range as a chip, 08 (one list, date on each row), 09, 10, 11 (both empty states), unselect and Reset in the sheet, archived marker, load error with Try again, tapping a row opens Edit Transaction | **Pass** |

## Task 6 — 1,000-transaction performance data (development only)

| # | Check | Result |
|---|---|---|
| T6-1 | Seed on real SQLite (`__tests__/db/historySeed.test.ts`): exactly 1,000 rows with both markers, valid in every constraint, last 12 months, 100–200 income rows, amounts in range, identical on every run, second seed refused, archived categories skipped, refused with no active category, refused in a release build | **Pass** — 13 tests |
| T6-2 | Remove deletes only rows with **both** markers: a real row with only the note prefix and a real row with only the marker time are kept | **Pass** |
| T6-3 | Diagnostics (`__tests__/diagnostics.test.tsx`): seed → "1,000", second seed refused, timer result, Remove with confirmation → "0" and only the user's own transaction left, Cancel removes nothing, "No active categories to use." | **Pass** |

## Automated checks (executed on the PC, 13 November 2026, commit `bead771`)

| # | Command | Result |
|---|---|---|
| A1 | `npm run check` (typecheck app + db → lint → Prettier → `jest --coverage --ci`) | **Pass** — 67 suites, **1,048 passed, 0 failed, 0 skipped**; exit 0. Each task commit was checked with the full run before committing (951 → 965 → 967 → 1,006 → 1,032 → 1,048). Re-run on 14 November 2026 after the DEF-4-01 fix (`d6f79bf`): 67 suites, **1,050 passed, 0 failed, 0 skipped**; exit 0; coverage unchanged (A2). |
| A2 | Coverage | 98.75 % lines, 91.06 % branches overall; `src/lib/` 100 % lines (≥ 95 %); `src/db/` 100 % lines (≥ 85 %); `src/features/categories/services/` 100 % and `src/features/transactions/services/` 100 % lines (≥ 85 %, thresholds added by D-63 and D-65) |
| A3 | `npx expo install --check` | **Pass** — "Dependencies are up to date" |
| A4 | `npx expo-doctor@1.21.6` | **Pass** — 20/20 checks |
| A5 | `npx expo export --platform android` | **Pass** — 1,400 modules, 3.9 MB Hermes bundle |

No libraries were added in Phase 4.

## On-device database self-tests (Diagnostics)

| ID | Test | Result |
|---|---|---|
| P4-01 | Diagnostics → **Run database self-tests**: 28/28 passed (unchanged from Phase 3; repeated to confirm Phase 4 did not affect the schema) | **Pass** — reported by the student on 13 November 2026: 28/28 passed. |

## Manual test cases on the phone

Device: Samsung Galaxy A04s (SM-A047F/DS), Android 14, Expo Go 58.0.5. Start with `npm start -- --clear`. Scope per DEVELOPMENT_PHASES.md Phase 4, D-52 (deferred cases) and D-61. **No result is recorded until the student reports it.**

### Categories (TC-CAT)

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| TC-CAT-01 | Settings → Manage categories; switch Expense / Income | 9 expense and 4 income defaults in FEATURES.md §3 order, each with "Default" | **Pass** — reported by the student on 13 November 2026: 9 expense and 4 income defaults shown. Confirmed later the same day: expense order Food & Groceries, Transportation, Shopping, Education, Bills & Utilities, Healthcare, Entertainment, Personal Care, Other Expense; income order Salary, Freelancing, Allowance, Other Income — both exactly as FEATURES.md §3 and `src/constants/categories.ts`; all 13 show "Default". (The first instructions for this check listed a wrong order and names, written by Claude Code from memory; the student's observations were checked against FEATURES.md §3 instead.) |
| TC-CAT-02 | Add category → name "Gym", Expense, any icon and colour → Save | Toast "Category added"; Gym in the list and in Add Transaction's expense categories | **Pass** — reported by the student on 13 November 2026: Gym added and shown in the pickers. |
| TC-CAT-03 | Add category → "gym" (Expense) → Save | "You already have an expense category called 'Gym'." under Name; not saved | **Pass** — reported by the student on 13 November 2026: duplicate message shown, not saved. |
| TC-CAT-04 | Add category → "Gym", **Income** → Save | Saved; appears under Income | **Pass** — reported by the student on 13 November 2026: income Gym saved and shown. |
| TC-CAT-05 | Add category → Save with an empty name; type 31 characters; save "  Yoga  " | "Enter a name."; typing stops at 30; saved as "Yoga" | **Pass** — reported by the student on 13 November 2026: empty-name message shown, typing stops at 30, saved as "Yoga". |
| TC-CAT-06 | Open Gym | Type shown as read-only text, no Expense/Income switch | **Pass** — reported by the student on 13 November 2026: type shown as read-only text. |
| TC-CAT-07 | Add an expense in Gym → open Gym → Archive → confirm | "Archive 'Gym'?" dialog; toast "Category archived"; Gym not offered in Add Transaction; the old transaction still shows "Gym" in Transactions | **Pass** — reported by the student on 13 November 2026: archived, hidden from the picker, the transaction still shows Gym. Confirmed on 14 November 2026: the archive confirmation dialog showed the correct title and message, and after tapping Archive the toast "Category archived" appeared. |
| TC-CAT-08 | Manage categories → Show archived → Gym → Restore | Toast "Category restored"; Gym offered again | **Pass** — reported by the student on 13 November 2026: Gym restored and shown in the picker. |
| TC-CAT-09 | Add an unused category "Test" → open → Delete → Delete | "Delete 'Test'? This can't be undone."; toast "Category deleted"; gone from the list | **Pass** — reported by the student on 13 November 2026: Test deleted after confirmation. |
| TC-CAT-10 | Open Gym (has a transaction) | No Delete; "Used by 1 transaction — archive it instead." | **Pass** — reported by the student on 13 November 2026: no Delete, used-by message shown. |
| TC-CAT-11 | Open a default category, e.g. Shopping | No Delete; "Default categories can't be deleted, but you can archive them." | **Pass** — reported by the student on 13 November 2026: no Delete, default message shown. |
| TC-CAT-12 | Archive a category with an active budget | Moved to Phase 5 (D-61) | Deferred |
| TC-CAT-13 | Budget history blocks deletion | Automated only (A) — budgets cannot be created on the phone until Phase 5 (D-61) — **Pass** (T1-4, T2-3) | Automated |

### History (TC-HIS)

Before TC-HIS-01 to 11, add a few transactions with notes "Uber to campus", "uber eats lunch", "Lunch at office", one income, and one expense in Education, spread over today, yesterday and last month.

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| TC-HIS-01 | Open Transactions | Date sections ("Today", "Yesterday", …) newest first, each with its net; summary line with count and totals | **Pass** — reported by the student on 13 November 2026: date sections and nets correct. Confirmed on 14 November 2026: the summary line showed "10 transactions · Income Rs 5,500 · Expenses Rs 1,046", matching the transaction data. |
| TC-HIS-02 | Type "uber" in search | After a short pause only the two Uber rows | **Pass** — reported by the student on 13 November 2026: only the two Uber rows shown. |
| TC-HIS-03 | Search "Educ" | The Education transactions, also without a note | **Pass** — reported by the student on 13 November 2026: Education transaction shown. |
| TC-HIS-04 | Filter → Type Income → Apply | Only income; chip "Income"; badge "1" on the filter icon | **Pass** — reported by the student on 13 November 2026: only income shown, chip and badge shown. |
| TC-HIS-05 | Filter → Food & Groceries + Transportation → Apply | Only those two categories; two chips | **Pass** — reported by the student on 13 November 2026: only Food & Groceries and Transportation shown, badge "2". |
| TC-HIS-06 | Filter → Last month → Apply | Only last calendar month | **Pass** — reported by the student on 13 November 2026: only last month's Education transaction shown. |
| TC-HIS-07 | Filter → Custom → set End date before Start date | "Start date must be before end date"; Apply disabled | **Pass** — reported by the student on 13 November 2026: error shown and Apply disabled. |
| TC-HIS-08 | Filter → Highest amount → Apply | One list, largest first, the date on each row; no date sections | **Pass** — reported by the student on 13 November 2026: one list, largest first, date on each row. |
| TC-HIS-09 | Expense + Food & Groceries + This month + search "lunch" + Oldest | Exactly the matching rows, oldest first | **Pass** — reported by the student on 13 November 2026: exactly the two lunch rows, oldest first. |
| TC-HIS-10 | With filters and a search, tap Clear all | Default view, search empty, no chips, no badge | **Pass** — reported by the student on 13 November 2026: default view restored, no chips or badge. Confirmed on 14 November 2026: after entering a search and applying a filter, Clear all cleared both the search field and every filter. |
| TC-HIS-11 | Search "zzz"; separately, a fresh install (Expo Go storage cleared, Get Started) → Transactions | "No transactions match your search or filters" with Clear filters; "No transactions yet" with Add transaction | **Part 1 Pass** — reported by the student on 13 November 2026: no-matches state shown, Clear filters works. **Part 2 Pass** — reported by the student on 14 November 2026: after clearing Expo Go's data and reopening Hisaab, the Transactions tab showed the title "No transactions yet", the message "Your income and expenses will be listed here, grouped by date." and the button "Add transaction". (The student's first report the same day named the Home screen with an "Add transaction" button; Home's empty state has no button, so the student was asked which screen it was, then opened the Transactions tab and reported the result above. The Welcome screen after clearing the data was not reported individually.) |
| TC-HIS-12 | Performance procedure P4-PERF-1 … 4 below | See P4-PERF rows | **Pass** — P4-PERF-1 to 4 all pass (below). |
| — | Tap a row | Edit Transaction opens; after saving, the list shows the change | **Pass** — reported by the student on 13 November 2026: Edit Transaction opened with the correct existing details; the amount was changed from Rs 450 to Rs 475 and saved; the updated amount appeared in the history and the Today expense total increased by Rs 25. |

### Performance (TC-HIS-12, procedure from D-67)

| ID | Steps on the phone | Pass when | Result |
|---|---|---|---|
| P4-PERF-1 | Settings → Developer → Diagnostics → **Seed 1,000 test transactions** | Counter "Test transactions: 1,000"; 1,000 more rows in Transactions | **Pass** — reported by the student on 13 November 2026: counter "Test transactions: 1,000"; no error banner; the Transactions count went from 7 to 1,007; "[dev-seed]" entries visible. |
| P4-PERF-2 | Transactions: fling top ↔ bottom 3 times in the default view, then with Highest amount (optional: note the lowest FPS in the Expo performance monitor) | No visible stutter and no blank gaps | **Pass** (after fixing DEF-4-01) — retest reported by the student on 13 November 2026: date-section view and amount-sorted view both scroll fast and smoothly, with no blank spaces during fast scrolling and no visible stutter or freezing. Performance monitor: not used. First run, same day, before the fix: Part A (date sections) showed brief blank spaces during fast scrolling that filled in immediately — failed "no blank gaps"; Part B had none. |
| P4-PERF-3 | Diagnostics → **Time history queries**; then apply Income, Last month, Highest amount, remove a chip, Clear all | Slowest query ≤ 500 ms **and** each filter change looks immediate (search's 300 ms pause not counted) | **Pass** — reported by the student on 13 November 2026: Time history queries showed a slowest query of 25 ms (18 runs), no error; every filter change (Income, Last month, Highest amount, removing a chip, Clear all) updated the list immediately, with no noticeable delay or freeze. |
| P4-PERF-4 | Diagnostics → **Remove test transactions** → Remove | Counter 0; your own transactions and the Home figures as before seeding | **Pass** — reported by the student on 13 November 2026: counter "Test transactions: 0"; 7 transactions; this month's income Rs 5,000 and expenses Rs 736, the same as the figures the student noted before seeding. |

### Deferred from Phase 3 (D-52)

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| TC-TXN-06 | Archive the category of an existing transaction → open that transaction from Transactions → change the amount → Save | The archived category is shown selected; save succeeds | **Pass** — reported by the student on 13 November 2026: Gym (archived) shown selected; saved as Rs 600. Run during TC-CAT-07, while Gym was archived. |
| TC-PER-01 (category step) | Create a category and a transaction in it → swipe the app away → reopen | Category and transaction present and identical | **Pass** — reported by the student on 13 November 2026: Gym and the Rs 600 transaction still there. |
| TC-PER-02 (category step) | Same → Android Settings → Force stop → reopen | Present | **Pass** — reported by the student on 13 November 2026: Gym and the Rs 600 transaction still there. |
| TC-PER-03 (category step) | Same → restart the phone → reopen | Present | **Pass** — reported by the student on 13 November 2026: Gym and the Rs 600 transaction still there. |

The budget steps of TC-PER-01 to 03 remain in Phase 5 (D-52); TC-PER-06 (release APK) in Phase 9.

## Defects found

| # | Severity | Description | Status |
|---|---|---|---|
| DEF-4-01 | Medium | P4-PERF-2 Part A (date sections, 1,000 test transactions, Expo Go): brief blank spaces during fast flings that fill in immediately — fails "no blank gaps" (D-67). Cause: the list built rows in batches of 10 and kept 21 screens ready, and each of the ~365 day headers is also a list item rebuilt on every render. Fix in `app/(tabs)/transactions.tsx`: batches of 20, 20 rows at first, 31 screens ready, a memoised day header and stable render functions. Regression tests in `__tests__/transactions.test.tsx`: 20 list items built at once (19 rows + the day header; fails with the old value), and the day headers return after sorting by amount and back. | Fixed and verified — P4-PERF-2 retest passed on the phone (student, 13 November 2026) |

Problems caught while writing the code were fixed before the commits and are not counted as defects.

## Known limitations (by design in Phase 4)

- Budgets and Reports still show Phase 2 sample data (Phases 5–6); Home's budget snapshot shows its prompt.
- Archiving does not yet end a category's budget (FR-CAT-07, TC-CAT-12 → Phase 5, D-61).
- Expo Go draws its own floating developer-tools button (a gear icon, top right) over every screen; it can cover header actions such as Delete on Edit Transaction. It is not part of the app — confirmed by the student on 13 November 2026 (tapping it opens Expo Go's menu; it can be dragged away) — and is absent from release builds. No app change.
- Performance is measured in Expo Go, which is slower than the release build; the release-build checks (NFR-02, TC-PER-06) are in Phases 8–9.

## Conclusion

Acceptance criteria met: **Yes** (14 November 2026, recorded from the student's reports) — automated checks pass (A1–A5, T1–T6); every Phase 4 device test passed on the Samsung Galaxy A04s (SM-A047F/DS), Android 14, Expo Go 58.0.5, except TC-CAT-12, moved to Phase 5 by D-61, and the automated-only TC-CAT-13, which passes. DEF-4-01 (Medium) is fixed and verified; no defects are open.

- [x] All TC-CAT and TC-HIS cases pass (TC-CAT-12 moved to Phase 5 by D-61; TC-CAT-13 automated only).
- [x] Combined filters return exactly the expected rows in automated tests (T4-2, T5-2: TC-HIS-09 and five more combinations).
- [x] History scrolls smoothly with 1,000 transactions on the phone (P4-PERF-1 … 4; P4-PERF-2 after the DEF-4-01 fix).

PR #6 was merged into `main` on 14 November 2026 (merge commit `32b4351`) after CI passed on `87daa62`. The post-merge smoke test (TESTING_STRATEGY.md §8) was reported Pass by the student on 14 November 2026: the app launched, an expense and an income were added and Home's totals updated, a transaction was edited and saved, all five tabs loaded, and the saved transactions were still present after closing and reopening the app; no errors occurred. Deleting a transaction (§8 step 3) was not reported individually. Tagged `phase-4-complete` on the reviewed merge commit `32b4351` on 14 November 2026, with the student's confirmation.
