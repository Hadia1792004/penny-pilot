# Test Report — Phase 5

Date: 14 November 2026 | Tester: Claude Code (automated checks); Hadia Hassan (device tests, 14 November 2026) | Branch: `phase-5/budgets` | Commit: `4dafc74` | App version: 0.1.0
Device: Samsung Galaxy A04s (SM-A047F/DS), Android 14 | Expo Go: 58.0.5 / SDK 58

Scope: budget management — [DEVELOPMENT_PHASES.md — Phase 5](../DEVELOPMENT_PHASES.md#phase-5--budget-management), tasks 1–6 in order. Deferred here: TC-CAT-12 (D-61), TC-DSH-05 and the budget steps of TC-PER-01 to 03 (D-52). Decisions: D-79 (budget schema and repository), D-80 (status and percentages), D-81 (budget service), D-82 (Budgets screen and Set Budget sheet), D-83 (archiving with an active budget), D-84 (Home budget snapshot). D-68 … D-78 are reserved for the proposals in [CHANGE_REQUEST_CR-01.md](../CHANGE_REQUEST_CR-01.md) and are not part of this phase.

## Task 1 — Budget schema and repository (`ef24b11`, D-79)

| # | Check | Result |
|---|---|---|
| T1-1 | `isValidMonthKey` accepts and rejects every value in DATABASE_DESIGN.md §4.3.1 (`src/lib/dates.test.ts`) | **Pass** |
| T1-2 | Schemas (`src/validation/budget.test.ts`): amounts give the transaction messages (TC-BUD-12), "Choose a category." only for a category budget, input bounds, current month only (BR-06) | **Pass** |
| T1-3 | Repository on real SQLite (`__tests__/db/budgetRepository.test.ts`): the three verified scenarios of §5.3.1 and the §5.3 Food example month by month, year boundary, same-month upsert keeps one record (TC-BUD-07, repository level), removal marker (TC-BUD-08), overall and category budgets independent, list order, archived category in past months (§5.4), safeguards (income category — TC-BUD-03, amounts, months, missing category, uniqueness) | **Pass** |
| T1-4 | Zod and SQLite agree on budget amounts and months (`__tests__/db/validationConsistency.test.ts`) | **Pass** |

## Task 2 — Budget status and percentages (`8f81f82`, D-80)

| # | Check | Result |
|---|---|---|
| T2-1 | `budgetStatus` (`src/lib/budgetStatus.test.ts`): TC-BUD-04 values; 79 / 80 / 99 / 100 / 101 % of four limits; odd limits (3, 5, 7, 999 paisa); **every limit 1–2,000 paisa against the exact 80 % rule in BigInt — no mismatches**; largest limit | **Pass** |
| T2-2 | `percentUsed` (85 % — TC-DSH-05; floored 99 %; not capped 112 %; exact beyond the safe range), `remainingMinor` (−100000 — TC-BUD-05), `budgetProgress` (capped at 1), invalid input throws | **Pass** |
| T2-3 | `mulDiv` against a BigInt reference, including products beyond `MAX_SAFE_INTEGER`; floors; guards (`src/lib/money.test.ts`) | **Pass** |

## Task 3 — Budget service (`10b8104`, D-81)

| # | Check | Result |
|---|---|---|
| T3-1 | `loadBudgetMonth` on real SQLite (`__tests__/db/budgetService.test.ts`): TC-BUD-01, 02, 05, 06 (next month and next year), 07, 09, 11 (and not at equal totals or without an overall budget); only expenses dated in the month count (BR-03); past months read-only with their own limits (FR-BUD-08); archived category in a past month (§5.4); category picker contents; future and invalid months rejected | **Pass** |
| T3-2 | `setBudget` / `removeBudget`: current month only (BR-06); income (TC-BUD-03), missing and archived categories, six invalid inputs, an invalid clock month and a failed write **all leave the `budgets` table empty**; removing with no budget gives "This budget no longer exists." and writes nothing; set then removed in the same month keeps the marker (§5.3.1, option a) | **Pass** |
| T3-3 | `sumExpensesByCategoryInRange` (`__tests__/db/transactionRepository.test.ts`); `monthKeyRange`; the `BUDGET_NOT_FOUND` message (`src/db/errors.test.ts`) | **Pass** |

## Task 4 — Budgets screen and Set Budget sheet (`b337da0`, D-82)

| # | Check | Result |
|---|---|---|
| T4-1 | Budgets on the real database (`__tests__/budgets.test.tsx`, 18 tests): TC-BUD-01, 02, 03 (income not offered), 04 (status as text), 05 ("Rs 1,000 over"), 07 (edit; last month keeps its limit), 08 (confirm, Cancel, remove; last month keeps it), 10 (read-only past month, Next returns), 12 (messages, nothing saved); past-month empty state; save failure keeps the sheet and amount; archived-category message; remove failure banner; load failure with Try again; Android Back closes the dialog and the sheet without changes | **Pass** |
| T4-2 | First overall budget from the empty state (`budgets-empty.test.tsx`); TC-BUD-11 notice shown and saving allowed, notice gone when budgets fit (`budgets-overallocated.test.tsx`); Previous month disabled at January 2000 (`budgets-earliest.test.tsx`) | **Pass** |
| T4-3 | Set Budget sheet (`SetBudgetSheet.test.tsx`, 13 tests): targets, field messages, a double press saves once, banners keep the values, remove dialog | **Pass** |
| T4-4 | `addMonths`, `formatMonthKey`, `formatBudgetRemaining`; the budget sample data and its tests removed (D-82); navigation smoke test checks the month title on `/budgets` | **Pass** |

## Task 5 — Archiving a category with an active budget (`d32f50e`, D-83)

| # | Check | Result |
|---|---|---|
| T5-1 | `archiveCategory` on real SQLite (`__tests__/db/categoryService.test.ts`): **TC-CAT-12** — the §5.4 example (budget from February, archived in October: September keeps it, October onward none, both records kept, restore does not bring it back); same-month budget overwritten by the marker; **no active budget writes no record** and the category can still be deleted; no second marker; income category touches no budget; **rollback** keeps the category active if the marker fails; `hasActiveBudget` | **Pass** |
| T5-2 | Edit Category (`__tests__/settings-categories.test.tsx`): the §5.10 budget wording in the archive dialog; after archiving the Budgets tab shows no budget this month and last month still lists it; Cancel and Android Back archive nothing | **Pass** |

## Task 6 — Home budget snapshot (`4dafc74`, D-84)

| # | Check | Result |
|---|---|---|
| T6-1 | `loadDashboard` (`__tests__/db/transactionService.test.ts`): **TC-DSH-05** (Rs 8,500 of Rs 10,000, 85 %, Warning) with spent equal to "This month"; `null` with category budgets only or after removal; over budget (112 %); a budget set in an earlier month; income and last month ignored | **Pass** |
| T6-2 | Home (`__tests__/home.test.tsx`): the TC-DSH-05 card opens Budgets; setting a budget on Budgets shows the card on Home; the existing prompt tests unchanged | **Pass** |
| T6-3 | `BudgetSnapshotCard.test.tsx`: prompt, card, spoken label, 112 %, status colour in the light and dark themes; `budgetFigures`; the 37 Task 3 service tests pass unchanged after moving the helper | **Pass** |

## Automated checks (executed on the PC, 14 November 2026, commit `4dafc74`)

| # | Command | Result |
|---|---|---|
| A1 | `npm run check` (typecheck app + db → lint → Prettier → `jest --coverage --ci`) | **Pass** — 74 suites, **1,284 passed, 0 failed, 0 skipped**; exit 0. Each task commit was checked with the full run before committing (1,050 → 1,124 → 1,181 → 1,226 → 1,259 → 1,268 → 1,284). |
| A2 | Coverage | 99.29 % lines, 92.23 % branches overall; `src/lib/` 100 % lines (≥ 95 %); `src/db/` 100 % lines (≥ 85 %); `src/features/budgets/services/` 100 % lines (≥ 85 %, threshold added by D-81); category and transaction services 100 % lines |
| A3 | `npx expo install --check` | **Pass** — "Dependencies are up to date" |
| A4 | `npx expo-doctor@1.21.6` | **Pass** — 20/20 checks, "No issues detected!" |
| A5 | `npx expo export --platform android` | **Pass** — 1,405 modules, 3.9 MB Hermes bundle (JS bundle export, not an APK) |

No libraries were added in Phase 5.

## On-device database self-tests (Diagnostics)

| ID | Test | Result |
|---|---|---|
| P5-01 | Diagnostics → **Run database self-tests**: 28/28 expected (Phase 5 changes no schema; DEV-11 and DEV-12 already cover budget history and the budget upsert) | **Pass** — reported by the student on 14 November 2026: Diagnostics 28/28. |

## Manual test cases on the phone

Device: Samsung Galaxy A04s (SM-A047F/DS), Android 14, Expo Go 58.0.5. Start with `npm start -- --clear` on branch `phase-5/budgets`. **No result is recorded until the student reports it.**

**Preparation.** The phone cannot create budgets for earlier months, so the cases that need budget history across months (TC-BUD-06, TC-BUD-07) are automated only. To control the "spent" figures, add a custom expense category **"Budget test"** (Settings → Manage categories → Add category) and use it for TC-BUD-04 and TC-BUD-05. Note this month's **Expenses** on Home before starting.

**Run order** (later cases depend on earlier ones; TC-DSH-05 must come before TC-BUD-04/05, which add Rs 9,000 of expenses, and TC-CAT-12 archives Budget test, so it comes last): P5-01 → TC-BUD-12 → TC-BUD-01 → TC-BUD-03 → TC-BUD-02 → TC-DSH-05 → set the overall budget back to 20,000 → TC-BUD-09 → TC-BUD-04 → TC-BUD-05 → TC-BUD-11 → TC-BUD-10 → TC-BUD-08 → TC-PER-01 to 03 → P5-02 to P5-04 → TC-CAT-12.

### Budgets (TC-BUD)

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| TC-BUD-01 | Budgets → **Set overall budget** → 20,000 → Save | Toast "Budget saved"; card "Overall budget" with "Rs X of Rs 20,000" (X = this month's expenses), "Rs … remaining", progress bar and status chip | **Pass** — reported by the student on 14 November 2026. |
| TC-BUD-02 | **Add category budget** → Food & Groceries → 8,000 → Save | Row "Food & Groceries" with "Rs … of Rs 8,000", status chip and progress bar | **Pass** — reported by the student on 14 November 2026. |
| TC-BUD-03 | **Add category budget** | Only active expense categories without a budget are offered — no income categories (Salary, Freelancing, Allowance, Other Income), no Food & Groceries | **Pass** — reported by the student on 14 November 2026. |
| TC-BUD-04 | Budget test budget Rs 8,000; add Budget test expenses so its spent is Rs 6,399, then 6,400, 7,999, 8,000, 8,001 (add 6,399, then 1, 1,599, 1, 1), checking Budgets after each | On track → Warning → Warning → Limit reached → Over budget, each shown as text in the chip | **Pass** — reported by the student on 14 November 2026: all five budget thresholds. |
| TC-BUD-05 | Add more Budget test expenses so its spent is Rs 9,000 (add 999) | Row "Rs 9,000 of Rs 8,000", "Over budget"; tapping the row and closing shows nothing else changed | **Pass** — reported by the student on 14 November 2026: over-budget display and row interaction. |
| TC-BUD-06 | Budget repeats next month | Automated only (A) — needs next month's date; covered by T3-1 | Automated |
| TC-BUD-07 | Budget history across months | Automated only (A) — earlier months cannot be given a budget on the phone; covered by T1-3, T3-1, T4-1 | Automated |
| TC-BUD-08 | Tap Food & Groceries → **Remove budget** → Cancel; then Remove budget → Remove | Dialog "Remove this budget?" · "Earlier months keep their budget."; Cancel keeps it; Remove → toast "Budget removed", Food row gone, Food offered again by Add category budget | **Pass** — reported by the student on 14 November 2026: Cancel and confirmed budget removal. |
| TC-BUD-09 | With the overall budget set, compare the overall spent with Home's "Expenses" | Overall spent equals this month's expenses, including categories without a budget (Budget test, Transportation …) | **Pass** — reported by the student on 14 November 2026: overall spent matches Home expenses (Rs 9,050). |
| TC-BUD-10 | Tap **‹** (previous month), then **›** | Previous month: banner "Past months can't be edited", budgets (if any) not tappable, no Set or Add buttons, or "No budgets in {month}" · "No budget was set for this month."; › returns to this month, where › is disabled | **Pass** — reported by the student on 14 November 2026: previous/current month navigation and edit restrictions. |
| TC-BUD-11 | Overall Rs 20,000; tap Food & Groceries → 15,000 → Save (Food 15,000 + Budget test 8,000 = Rs 23,000) | Notice "Your category budgets add up to more than your overall budget."; saving is still allowed | **Pass** — reported by the student on 14 November 2026: notice shown when category budgets exceed the overall budget; saving allowed. |
| TC-BUD-12 | Set overall budget → Save with an empty amount; then 0; then 100000000; (12.345 cannot be typed — the field stops at two decimals, D-59) | "Enter an amount."; "Amount must be more than Rs 0."; "Amount can't be more than Rs 99,999,999.99."; nothing saved | **Pass** — reported by the student on 14 November 2026: empty, zero and maximum-amount validation. |

### Deferred to Phase 5

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| TC-CAT-12 | With a Budget test budget in effect: Manage categories → Budget test → **Archive** → Archive | Dialog "Archive 'Budget test'?" · "Archiving 'Budget test' will also end its monthly budget from this month. Continue?"; toast "Category archived"; Budgets no longer lists Budget test this month; Budget test not offered by Add category budget. (Past months unchanged: automated, T5-1.) | **Pass** — reported by the student on 14 November 2026: archiving a category with an active budget. Not reported individually: the dialog text and which category was used. |
| TC-DSH-05 | Home → note this month's Expenses (E; must be below Rs 8,500 — if not, report E first). Budgets → tap the overall budget → **10,000** → Save. Add one expense of Rs (8,500 − E). Open Home | Snapshot "Monthly budget" · "Rs 8,500 of Rs 10,000" · "85%" · "Warning"; tapping it opens Budgets | **Pass** — reported by the student on 14 November 2026: Home budget snapshot with "90%" (described by the student as rounded progress), Warning status, and navigation to Budgets. **Differs from the planned input:** the case specifies Rs 8,500 of Rs 10,000 (85 %); the spent and limit shown were not reported (this month's expenses were Rs 9,050 per TC-BUD-09). The app floors the percentage (D-80), so e.g. Rs 9,050 of Rs 10,000 would read 90 %. |
| TC-PER-01 (budget step) | With an overall and a category budget set → swipe the app away from Recents → reopen | Budgets and the Home snapshot unchanged | **Pass** — reported by the student on 14 November 2026: data present after closing and reopening the app. |
| TC-PER-02 (budget step) | Same → Android Settings → Apps → Expo Go → Force stop → reopen | Unchanged | **Pass** — reported by the student on 14 November 2026: data present after Force stop. |
| TC-PER-03 (budget step) | Same → restart the phone → reopen | Unchanged | **Pass** — reported by the student on 14 November 2026: data present after restarting the phone. |

### Themes and accessibility (Budgets, Set Budget sheet, Home snapshot)

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| P5-02 | Light and dark theme (Android display settings): Budgets (card, rows of every status, notice, past-month banner), the Set Budget sheet, the remove dialog, Home snapshot | Everything readable in both themes; status shown by text as well as colour | **Pass** — reported by the student on 14 November 2026: light and dark system themes. |
| P5-03 | Largest Android font size: the same screens | Nothing cut off or overlapping; buttons reachable | **Pass** — reported by the student on 14 November 2026: largest Android font size. |
| P5-04 | TalkBack: month switcher, overall card, a budget row, Add category budget, the sheet (category chips, amount, Save, Remove budget), Home snapshot | Each is announced meaningfully (e.g. "Overall budget, … remaining, On track"; "Monthly budget, … percent, Warning"); a past-month row is read as one item, not a button | **Pass** — reported by the student on 14 November 2026: TalkBack, based on the student's confirmation; the individual announcements were not reported. |

TC-PER-06 (release APK) remains in Phase 9.

## Defects found

| # | Severity | Description | Status |
|---|---|---|---|
| — | — | None recorded. Problems caught while writing the code (two test-setup mistakes and the sample-data navigation check in task 4, one wrong expected value in a task 2 test) were fixed before the commits and are not counted as defects. | — |

## Known limitations (by design in Phase 5)

- Reports still shows Phase 2 sample data (Phase 6).
- Budgets for earlier months cannot be created on the phone (BR-06), so budget history across months is verified by the automated tests only (TC-BUD-06, TC-BUD-07, the past-month part of TC-CAT-12).
- Setting and removing a budget in the same month leaves a removal marker (DATABASE_DESIGN.md §5.3.1, D-81 option a); that category then counts as having budget history and can be archived but not deleted (D-53).
- Expo Go's floating developer-tools button can cover header actions; it is absent from release builds (see the Phase 4 report).
- Performance and cold start are measured on the release build in Phases 8–9 (NFR-02, TC-PER-06).

## Conclusion

Acceptance criteria met: **Yes** (14 November 2026, recorded from the student's reports) — automated checks pass (A1–A5, T1–T6); every Phase 5 device test was reported Pass on the Samsung Galaxy A04s (SM-A047F/DS), Android 14, Expo Go 58.0.5, except TC-BUD-06 and TC-BUD-07, which are automated only and pass. TC-DSH-05 was run with different figures from the planned Rs 8,500 of Rs 10,000 (see its row). No defects are open.

- [x] Changing a budget in the current month leaves every earlier month's limit unchanged (automated: T1-3, T3-1, T4-1; manual: TC-BUD-08, TC-BUD-10).
- [x] Status thresholds are correct at every boundary (T2-1: TC-BUD-04, the five boundaries, every limit 1–2,000 paisa; TC-BUD-04 on the phone).
- [x] All TC-BUD cases and the Home budget snapshot cases pass (TC-BUD-06 and TC-BUD-07 automated only; TC-DSH-05 with different figures, see its row).

Notes for review:
- TC-DSH-05: the spent and limit shown on the snapshot were not reported; the student accepted the result as recorded, without a re-run (14 November 2026).
- TC-CAT-12 and P5-04: passed as reported; the dialog text and the individual TalkBack announcements were not reported.

PR #9 was merged into `main` on 14 November 2026 (merge commit `5eac156`) after CI passed on `f44746c`. The post-merge smoke test (TESTING_STRATEGY.md §8) was reported Pass by the student on 14 November 2026; the individual steps were not reported. Tagged `phase-5-complete` on the reviewed merge commit `5eac156` on 14 November 2026, with the student's confirmation.
