# Test Report — Phase 6

Date: 15 November 2026 | Tester: Claude Code (automated checks); the student (device tests, from 15 November 2026) | Branch: `phase-6/reports` | Commit: `fab055b` | App version: 0.1.0
Device: _to be filled in when the student runs the device tests_ | Expo Go / SDK: _to be filled in_ / SDK 58

Scope: reports and analytics — [DEVELOPMENT_PHASES.md — Phase 6](../DEVELOPMENT_PHASES.md#phase-6--reports-and-analytics), tasks 1–5 in order. Task 6 (trend line, FR-REP-08 *Could*, TC-REP-10) is not done in Phase 6 and remains available as Phase 7 task 6 (D-90). Decisions: D-85 (chart libraries), D-86 (report service), D-87 (chart components), D-88 (Reports screen), D-89 (category → Transactions), D-90 (scope close-out).

## Task 1 — Chart libraries (`6990db8`, D-85)

| # | Check | Result |
|---|---|---|
| T1-1 | `react-native-gifted-charts` 1.4.81 (pinned), `react-native-svg` 15.16.0 and `expo-linear-gradient` ~58.0.4 installed; versions and verification notes in TECH_STACK_AND_LIBRARIES.md §7.4; `date-fns` not installed | **Pass** — recorded at installation (14 November 2026) |
| T1-2 | `npx expo install --check`, `npx expo-doctor@1.21.6` (20/20), `npm audit` (no findings in the new packages) after installing | **Pass** — recorded at installation (TECH_STACK_AND_LIBRARIES.md §7.4) |
| T1-3 | Device check **P6-01**: a temporary bar chart and donut in Diagnostics (not committed, D-39 procedure) | **Pass** — reported by the student on 14 November 2026 (TECH_STACK_AND_LIBRARIES.md §7.4) |

The test count of the Task 1 commit was not recorded; it changed no code or tests.

## Task 2 — Report service (`e13611f`, D-86)

| # | Check | Result |
|---|---|---|
| T2-1 | Week helpers (`src/lib/dates.test.ts`): `weekStart` for every weekday, across a month end, a year end, a leap year and 1 January 2000 (→ 27 Dec 1999); `weekRange`, `weekDays`, `addWeeks`; non-Mondays and invalid dates rejected; `formatWeekRange` in the three D-86 forms | **Pass** |
| T2-2 | `mulDivRound` (`src/lib/money.test.ts`): TC-REP-05 values, 1/3 → 333, 2/3 → 667, halves up, quarters, exact beyond `MAX_SAFE_INTEGER`, the `mulDiv` guards | **Pass** |
| T2-3 | Repository queries on real SQLite (`__tests__/db/transactionRepository.test.ts`): `sumByTypeByMonth`, `sumExpensesByDay`, `listExpenseTotalsByCategory` — grouping, order, range limits, income excluded, category details, empty periods | **Pass** |
| T2-4 | `loadReport` on real SQLite (`__tests__/db/reportService.test.ts`): **TC-REP-01** (Wednesday → Monday–Sunday), **TC-REP-02** (net Rs 17,550; negative net), **TC-REP-03** (six months oldest first, zero months, equal to SQL totals; across a year end), **TC-REP-04** (seven days, four zero), **TC-REP-05** (50 / 30 / 20 %, amounts sum to the total), shares in tenths rounded half up, equal amounts in Manage Categories order, archived category kept, week range in the week view, **TC-REP-06** (empty period; income only), invalid and future periods rejected, earliest week and month accepted | **Pass** |

Full run before the commit: 75 suites, 1,343 passed, 0 failed, 0 skipped.

## Task 3 — Chart components (`cd0738a`, D-87)

| # | Check | Result |
|---|---|---|
| T3-1 | `chartSummaries.test.ts`: `formatShareTenths` (50, 30, 33.3, 100, 0.5, 0; invalid input rejected); month, daily and donut summaries in the D-87 wording, including the §5.7 example and a year end | **Pass** |
| T3-2 | `ChartBars.test.tsx` (real chart drawn, its props recorded): **FR-REP-06** — every bar value equals the input amount; 12 bars for 6 months, 7 for a week (four zero, TC-REP-04); labels; bars fill the measured width without y-axis numbers or scrolling; tap readout for a month and a day (including a zero day); flat scale for a week without expenses; **TC-REP-09** summary as one TalkBack element; light and dark colours | **Pass** |
| T3-3 | `CategoryDonut.test.tsx`: one segment per category with its amount and colour (FR-REP-05/06); total in the centre; **TC-REP-05 / TC-REP-09** summary; unknown colour falls back to `cat.slate`; dark theme colours; nothing drawn without categories | **Pass** |
| T3-4 | `formatMonthName`, `formatWeekday` (`src/lib/dates.test.ts`) | **Pass** |

A bar tap is simulated by calling the chart's `onPress`, not by a real touch; how the charts look is checked on the phone only (P6-02, P6-03). Full run before the commit: 78 suites, 1,383 passed, 0 failed, 0 skipped.

## Task 4 — Reports screen (`2f825fe`, D-88)

| # | Check | Result |
|---|---|---|
| T4-1 | Reports on a seeded real database (`__tests__/reports.test.tsx`): opens on the current month with income, expenses and net (**TC-REP-02**); ranked list with amounts and `50 %` / `30 %` / `20 %` (**TC-REP-05**); both chart summaries (**TC-REP-09**); Week shows the Monday–Sunday week and leaves out the Sunday before (**TC-REP-01**); Week/Month starts again at the current period; › disabled at the current month and week, ‹ / › move between periods (**TC-REP-07**); an empty previous month (**TC-REP-06**); load failure banner and Try again | **Pass** |
| T4-2 | `reports-empty.test.tsx`: "No transactions in this period" without data (no charts); "No expenses in this period" with income only (**TC-REP-06**) | **Pass** |
| T4-3 | `reports-earliest.test.tsx` ("today" = 5 January 2000): ‹ disabled at January 2000 and at the week of 27 Dec 1999 | **Pass** |
| T4-4 | Phase 2 sample data and `SampleDataNote` removed (D-88); navigation smoke test checks the month title on `/reports` | **Pass** |

Full run before the commit: 78 suites, 1,382 passed, 0 failed, 0 skipped (the removed sample-data tests outnumbered the new ones).

## Task 5 — Category → Transactions (`fab055b`, D-89)

| # | Check | Result |
|---|---|---|
| T5-1 | `periodDateRange` (`__tests__/db/reportService.test.ts`): past and current month and week (current ends today), leap February, a week across a month end, the week of 27 Dec 1999 (starts 1 Jan 2000), the first day of a period | **Pass** |
| T5-2 | `filtersForCategoryPeriod` (`src/features/transactions/services/query.test.ts`): category and range with other filters at the defaults; a single day; ten malformed links ignored | **Pass** |
| T5-3 | **TC-REP-08** (`__tests__/reports.test.tsx`): tapping a category opens Transactions with its category and range chips and only its rows in the period; another category from Reports replaces the filters; the week view uses the week's dates; the same category applies again after Clear all (regression test for the cleared link) | **Pass** |
| T5-4 | `transactions-report-link.test.tsx`: a valid link is applied and then cleared from the route; four malformed links change nothing | **Pass** |

Full run before the commit: 79 suites, 1,410 passed, 0 failed, 0 skipped.

## Automated checks (executed on the PC, 15 November 2026, commit `fab055b`)

| # | Command | Result |
|---|---|---|
| A1 | `npm run check` (typecheck app + db → lint → Prettier → `jest --coverage --ci`) | **Pass** — 79 suites, **1,410 passed, 0 failed, 0 skipped**; exit 0. Each task commit from Task 2 was checked with the full run before committing (1,343 → 1,383 → 1,382 → 1,410). |
| A2 | Coverage | 99.35 % lines, 92.38 % branches overall; `src/lib/` 100 % lines (≥ 95 %); `src/db/` and `src/db/repositories/` 100 % lines (≥ 85 %); `src/features/reports/services/` 100 % lines (≥ 85 %, threshold added by D-86); report components, `useReport` and `app/(tabs)/reports.tsx` 100 % lines; `chartSummaries.ts` 100 % lines |
| A3 | `npx expo install --check` | **Pass** — "Dependencies are up to date" |
| A4 | `npx expo-doctor@1.21.6` | **Pass** — 20/20 checks, "No issues detected!" |
| A5 | `npx expo export --platform android` | **Pass** — 1,579 modules, 4.5 MB Hermes bundle (JS bundle export, not an APK); Phase 5 was 1,405 modules, 3.9 MB — the increase is the chart libraries (D-85) |

Libraries added in Phase 6: see Task 1 (D-85, TECH_STACK_AND_LIBRARIES.md §7.4).

## On-device database self-tests (Diagnostics)

| ID | Test | Result |
|---|---|---|
| P6-00 | Diagnostics → **Run database self-tests**: 28/28 expected (Phase 6 changes no schema) | **Pass** — reported by the student on 15 November 2026: 28/28 passed, SQLite 3.53.3, schema version 1. Not reported: whether the "temporary self-test file could not be deleted" warning appeared, and the device details. |

## Manual test cases on the phone

Start with `npm start -- --clear` on branch `phase-6/reports`. **No result is recorded until the student reports it.**

**Preparation.** Note this month's income and expenses on Home. For TC-REP-02 and TC-REP-05, add a custom expense category if you want figures you control, or compare Reports with the totals already on Home and Transactions.

### Reports (TC-REP)

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| TC-REP-01 | Reports → **Week** | Title is this week's Monday–Sunday (e.g. "9–15 Nov 2026"); "Daily expenses" chart with Mon … Sun | **Pass** — reported by the student on 15 November 2026. |
| TC-REP-02 | Reports → **Month** | Income, Expenses and Net equal this month's figures on Home; Net = income − expenses | **Pass** — reported by the student on 15 November 2026. |
| TC-REP-03 | Month view chart | Six months, oldest first; tapping a bar shows "{Month}: income Rs …, expenses Rs …" under the chart, matching that month; months without data show no bars | **Pass** — reported by the student on 15 November 2026. |
| TC-REP-04 | Week view chart | Seven bars Mon–Sun; days without expenses have no bar but keep their label; tapping a day shows "{Weekday} Rs …" | **Pass** — reported by the student on 15 November 2026. |
| TC-REP-05 | "Spending by category" card | Donut with the total in the centre; ranked list largest first, each row with amount and `N %`; the amounts add up to the total expenses | **Pass** — reported by the student on 15 November 2026. |
| TC-REP-06 | ‹ to a month or week without transactions; a period with income only (if available) | "No transactions in this period"; with income only, the category card says "No expenses in this period" | **Pass** — reported by the student on 15 November 2026. |
| TC-REP-07 | On the current month and week, look at › | › disabled; ‹ moves back and › returns | **Pass** — reported by the student on 15 November 2026. |
| TC-REP-08 | Tap a category in the ranked list (month view, then week view); press Android Back | Transactions opens with that category's chip and a date-range chip for the period, showing only those rows; Back goes to Home and stays in the app (D-89) | **Pass** — reported by the student on 15 November 2026. |
| TC-REP-09 | TalkBack: each chart, a ranked row, the summary row | Charts read as their text summaries (e.g. "Income vs. expenses, … November: income Rs …, expenses Rs …"); a row reads "{Category}, … rupees, N percent of expenses", with the hint "Shows these transactions" | **Pass** — reported by the student on 15 November 2026. |
| TC-REP-10 | Trend line (FR-REP-08, *Could*) | Not done in Phase 6; remains available as Phase 7 task 6 (D-90) | **Not applicable** |

### Themes and accessibility (Reports)

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| P6-02 | Light and dark theme (Android display settings): Reports in both views, with data and empty | Charts, labels, readout, donut centre and ranked list readable in both themes | **Pass** — reported by the student on 15 November 2026. |
| P6-03 | Largest Android font size: Reports in both views | Nothing cut off or overlapping; summary row, chart labels and ranked rows usable; buttons reachable | **Pass** — reported by the student on 15 November 2026. |

## Defects found

| # | Severity | Description | Status |
|---|---|---|---|
| — | — | None recorded. Problems caught while writing the code (a lint error for `setState` in an effect and the global `router.setParams` changing the wrong route in task 5; test-setup mistakes with chart timers and hidden text in task 3) were fixed before the commits and are not counted as defects. | — |

## Known limitations

- **Accepted gap: bar tap targets are narrower than 48 dp** (about 17 dp per bar in the month view at phone width; §6 asks for ≥ 48 × 48 dp). Tapping a bar only shows its amounts in the readout line; every amount is also in the chart's text summary, which TalkBack reads (D-87). Accepted by the student on 15 November 2026 (D-90); to be revisited in Phase 8 if needed.
- Android Back from Transactions opened from Reports goes to Home, the existing tab behaviour, not back to Reports (D-89).
- The trend line (FR-REP-08, *Could*) is not done in Phase 6; it remains available as Phase 7 task 6 (D-90).
- The chart library draws the donut's centre twice in the same place (library behaviour, invisible on screen).
- Expo Go's floating developer-tools button can cover header actions; it is absent from release builds (see the Phase 4 report).
- Performance and cold start are measured on the release build in Phases 8–9 (NFR-02, TC-PER-06).

## Conclusion

Acceptance criteria met: **Yes** (15 November 2026, recorded from the student's reports) — the automated checks pass (A1–A5, T1–T5); P6-00 (Diagnostics 28/28), TC-REP-01 to 09, P6-02 and P6-03 were reported Pass on the phone. TC-REP-10 is not applicable (trend line not done, D-90). No defects are open; the bar tap-target width is an accepted known gap (D-90).

- [x] Every chart value and list total equals the corresponding SQL total in tests (T2-4, T3-2, T3-3).
- [x] Week view uses Monday–Sunday; month view uses calendar months (T2-1, T2-4, T4-1, T4-3; TC-REP-01, TC-REP-04 on the phone).
- [x] All TC-REP cases pass on the phone (TC-REP-01 to 09; TC-REP-10 not applicable, D-90).

Notes for review:
- TC-REP-01 to 09, P6-02 and P6-03 were reported as passed together; the individual observations (for example the TC-REP-02 figures and the TalkBack announcements in TC-REP-09) were not reported.
- The device (phone model, Android version, Expo Go version) and whether the P6-00 deletion warning appeared were not reported; the Device line above is still blank.

PR #11 was merged into `main` on 15 November 2026 (merge commit `6f79c5f`) after CI passed on `0cc4953` (79 suites, 1,410 tests; expo-doctor 20/20). The post-merge smoke test (TESTING_STRATEGY.md §8) was reported Pass by the student on 15 November 2026; the individual steps were not reported. It was run on a working copy at `0cc4953`, whose files are identical to the merge commit (same tree). Tagged `phase-6-complete` on the merge commit `6f79c5f` on 15 November 2026, with the student's confirmation.
