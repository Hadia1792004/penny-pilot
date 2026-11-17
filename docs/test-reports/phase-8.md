# Test Report — Phase 8

Date: 17 November 2026 | Tester: Claude Code (automated checks); the student (device tests, 17 November 2026) | Branch: `phase-8/supabase-auth-cloud-sync` | Commit: `f0ebeb3` (task 1 code and tests); report `7a75521` | App version: 0.1.0
Device: Samsung Galaxy A04s (SM-A047F/DS), Android 14 (reported by the student: same phone as earlier phases) | Expo Go / SDK: 58.0.5 / SDK 58

Scope: Phase 8 — accounts, cloud sync, backup and Home improvements ([DEVELOPMENT_PHASES.md — Phase 8](../DEVELOPMENT_PHASES.md), D-97, D-98). This report grows task by task. Done so far: **task 1 — Home month navigation and selected-month figures** (FR-DSH-08, FR-DSH-09, NFR-17 in part; D-100). Not started: every other Phase 8 requirement.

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

## Known limitations and open items

- **Q-P8-07 is answered provisionally** by D-100 (end-of-month balance for past months); supervisor confirmation is pending.
- "See all" opens Transactions without a month filter (the existing link from Reports needs a category, D-89).
- After a month change Home briefly shows its placeholders while that month loads, by design (no other month's numbers under the label).
- A swipe that starts at the very edge of the screen may be taken by Android's back gesture (gesture navigation); the ‹ › buttons always work.

## Conclusion

Task 1 is complete: implemented, its automated checks pass, and device tests P8-01 to P8-07 (including Diagnostics 29/29) were reported Pass by the student on 17 November 2026. Phase 8 is in progress; Q-P8-07 still awaits supervisor confirmation (D-100).
