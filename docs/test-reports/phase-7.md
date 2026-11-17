# Test Report — Phase 7

Date: 16 November 2026 | Tester: Claude Code (automated checks); the student (device tests, 16 November 2026) | Branch: `phase-7/settings-themes-optional-features` | Commit: `134aefc` (code, tests and specifications; this report and the status files follow in a separate docs commit); final check on `0a3767c` (A6) | App version: 0.1.0
Device: Samsung Galaxy A04s (SM-A047F/DS), Android 14 (reported by the student: same phone as earlier phases) | Expo Go / SDK: 58.0.5 / SDK 58

Scope: settings, themes and optional features — [DEVELOPMENT_PHASES.md — Phase 7](../DEVELOPMENT_PHASES.md#phase-7--settings-themes-and-optional-features), tasks 1–6 in order, with the agreed go/no-go checkpoint after task 5 (the student gave the go-ahead for task 6 on 16 November 2026). Decisions: D-91 (theme), D-92 (reset), D-93 (TC-SET-07 deferral; tasks 3 and 4 need no code change), D-94 (CSV export), D-95 (trend line, interpretation of FR-REP-08). Not in scope: every CR-01 proposal and the additional requirements under review (D-68 … D-78 stay reserved and unapproved).

## Task 1 — Theme selection (D-91)

| # | Check | Result |
|---|---|---|
| T1-1 | `settingsService.test.ts` (real migrated test database): System on a fresh database; Light, Dark and System saved with their time and read back; invalid stored values (`Dark`, `auto`, ` light`, empty) and a missing row read as System; an invalid value is rejected and nothing is written | **Pass** |
| T1-2 | `useTheme.test.tsx`: the preference starts as System and follows the phone; Light and Dark override the phone, also after the phone's scheme changes; back to System follows the phone again; `Appearance.setColorScheme` gets `dark` / `light` / `auto`; `useThemePreference` outside the provider throws | **Pass** |
| T1-3 | `ThemeSheet.test.tsx`: three radio buttons in the order System ("Follows your phone"), Light, Dark; only the selected one is checked; choosing closes the sheet and reports the option; checked radio in `primary`, others in `textSecondary`, light and dark theme | **Pass** |
| T1-4 | `__tests__/settings-theme.test.tsx` (whole app): Theme row shows System and opens the sheet; choosing Dark applies at once and stores `dark` (**TC-SET-01**, automated part); the next start opens in Dark while the phone is light; a saved Light ignores a dark phone; System follows the phone (**TC-SET-02**, automated part); back to System; an invalid stored value and a read failure open with System; a failed save keeps the theme and shows "Couldn't save your theme. Try again."; choosing the current option saves nothing; Android Back closes the sheet without a change | **Pass** |

Full run after the task: 81 suites, 1,442 passed, 0 failed, 0 skipped. That run printed the Jest warning "A worker process has failed to exit gracefully"; `--detectOpenHandles` on the new tests found nothing and a second full run (81 suites, 1,442 passed) did not repeat it. It did not appear in any later run.

## Task 2 — Reset all data (D-92)

| # | Check | Result |
|---|---|---|
| T2-1 | `__tests__/db/resetService.test.ts` (real SQLite in memory): a database in use (both types of transactions, budget history on a custom category, archived and restyled defaults) → no transactions, no budgets, exactly the 13 defaults in their original state (**TC-SET-04**, automated part); every setting unchanged, so the theme stays `dark` and `onboarding_complete` stays `1`; defaults renamed to each other's names and archived are restored (**TC-SET-05**, automated part); ids and creation times kept, `updated_at` = reset time; works on a fresh database and twice in a row; constraints and triggers still work afterwards, foreign-key check empty | **Pass** |
| T2-2 | Rollback (NFR-05): a failure part-way through restoring the defaults, a default not found by its key, and a 14th default all leave every table and setting exactly as before | **Pass** |
| T2-3 | `__tests__/settings-reset.test.tsx` (whole app): both dialogs with the §5.8 wording; Cancel in either dialog and Android Back on either dialog delete nothing (**TC-SET-03**, automated part); confirming both shows "All data reset", leaves 0 transactions, 0 budgets and 13 categories, keeps the Dark theme and the onboarding flag, and stays on Settings without Welcome (**TC-ONB-03**, automated part); Home, open before the reset, shows "No transactions yet" afterwards (data version); a failed reset shows the banner and keeps every record; "Resetting…" while running and no second reset | **Pass** |
| T2-4 | DEV-15 added (`src/dev/selfTests.ts`): the renamed-default case, an archived default, a custom category with a transaction and budgets, then reset on the temporary self-test database; `__tests__/db/selfTests.test.ts` (all DEV-01 … DEV-16 defined and passing) and `__tests__/diagnostics.test.tsx` (**29/29 passed**, DEV-15 shown as passed) | **Pass** |

Full run after the task: 83 suites, 1,460 passed, 0 failed, 0 skipped.

## Tasks 3 and 4 — About and Diagnostics (D-93)

No code change in the Phase 7 commits. The existing tests still pass: About shows the version, the exact data-storage notice, the credit placeholders (D-42) and the licences note (`navigation.test.tsx` P1-07, `settings-categories.test.tsx`); Diagnostics is hidden in Settings and `/diagnostics` redirects to Home when `__DEV__` is false (`diagnostics.test.tsx`). TC-SET-07 (a real release build) moves to Phase 9 (D-93).

**Correction after commit `3310808` — About credits (D-96).** The credits now read "Developed by Hadia Hassan, Computer Engineering Technology, International Islamic University Islamabad", with no supervisor line (`app/about.tsx`). The About test in `settings-categories.test.tsx` checks that exact line and that no supervisor text or bracketed placeholder remains. Run on 16 November 2026: `settings-categories`, `navigation` and `darkTheme` — 3 suites, 53 passed, 0 failed; typecheck, lint and Prettier pass. Committed separately after `3310808`.

## Task 5 — CSV export (D-94)

| # | Check | Result |
|---|---|---|
| T5-1 | `expo-file-system` 58.0.13 and `expo-sharing` 58.0.23 installed with `npx expo install` (the SDK 58 versions in `bundledNativeModules.json`); the added `expo-sharing` config plugin removed from `app.json` (no options, does nothing); `npx expo install --check` up to date; `npx expo-doctor@1.21.8` 20/20; installer's audit summary unchanged at 28 findings (TECH_STACK_AND_LIBRARIES.md §7.5) | **Pass** |
| T5-2 | `src/lib/csv.test.ts`: plain text unchanged; `=`, `+`, `-`, `@` at the start get `'` (**TC-SET-09**, automated part), only the first character counts, other characters are not treated; RFC 4180 quoting of commas, quotes and line breaks; the prefix is applied before quoting; records joined by commas; BOM (U+FEFF) first and CRLF after every record | **Pass** |
| T5-3 | `formatMinorPlain` (`src/lib/money.test.ts`): 0.00, 0.05, 0.50, 1250.00, 1250.50, the maximum 99999999.99, a negative with the ASCII minus; non-integers and unsafe values rejected | **Pass** |
| T5-4 | `__tests__/db/exportService.test.ts` (real SQLite in memory): `null` without transactions; header and records newest first with ISO dates, `Expense` / `Income`, category names and plain amounts; formula-like notes prefixed and quoted; a category name starting with `-` and containing a comma and quotes; an archived category by name only; file name `hisaab-transactions-YYYY-MM-DD.csv` | **Pass** |
| T5-5 | `shareFile.test.ts` (file system and sharing replaced by fakes): writes the text to `cache/exports/<name>` and shares that file as `text/csv`; empties the folder first; writes nothing when sharing is unavailable | **Pass** |
| T5-6 | `__tests__/settings-export.test.tsx` (whole app, sharing replaced): the row sits between Manage categories and Reset all data; shares exactly the expected CSV text and file name; "No transactions to export." without data; the two failure toasts; "Exporting…" while running and no second export | **Pass** |

The first full check after the task **failed** at the type check: `csv.test.ts` used Node's `Buffer`, which app code may not use (D-54). The assertion was removed (the test still checks the U+FEFF character) and the next full run passed: 87 suites, 1,505 passed, 0 failed, 0 skipped. The editing tool had also written the BOM as an invisible character into three source files; these were replaced by `String.fromCharCode(0xfeff)` before that run, and a search confirms no invisible BOM remains in the sources or documents.

Writing the file and opening the Android share sheet are native and are **not** covered by Jest; they need P7-05 on the phone.

## Task 6 — Trend line (D-95)

| # | Check | Result |
|---|---|---|
| T6-1 | `chartSummaries.test.ts`: one month as "November Rs 32,450"; all six months oldest first in the D-95 wording; both years named across a year end | **Pass** |
| T6-2 | `TrendLineChart.test.tsx` (the real chart drawn, its props recorded): one point per month equal to its expense total (**TC-REP-10**, automated part) with the short month labels; fits the measured width (points centred in six slots) at the bar-chart height without y-axis numbers, scrolling or animation; no tap handler, focus or pointer, no buttons, touches pass through; one TalkBack element read as the summary; `expense` and `border` colours in light and dark theme; flat fixed scale when all six months are zero; nothing drawn before the width is known | **Pass** |
| T6-3 | `__tests__/reports.test.tsx` (whole app): "Spending trend" card between "Income vs. expenses" and "Spending by category"; its summary ends with last month and this month's expenses; it follows ‹ to the previous month; not shown in the Week view; hidden with the rest when the selected month has no transactions | **Pass** |

Full run after the task: 88 suites, 1,522 passed, 0 failed, 0 skipped.

## Automated checks (executed on the PC, 16 November 2026, content of commit `134aefc`)

| # | Command | Result |
|---|---|---|
| A0 | `npm run check` before any Phase 7 change (baseline) | **Pass** — 79 suites, 1,410 passed |
| A1 | `npm run check` (typecheck app + db → lint → Prettier → `jest --coverage --ci`) | **Pass** — 88 suites, **1,522 passed, 0 failed, 0 skipped**; exit 0, both after task 6 and again after the final documentation changes. One earlier run failed at the type check (task 5, see above). |
| A2 | Coverage (after task 6) | 99.4 % lines, 92.14 % branches overall; `src/lib/` 100 % lines (≥ 95 %); `src/db/` 100 % lines (≥ 85 %); `src/features/settings/services/` 100 % lines (≥ 85 %, threshold added by D-92); `TrendLineChart.tsx`, `ThemeSheet.tsx`, the settings hooks and `app/(tabs)/settings.tsx` 100 % lines; `ThemeSettingProvider.tsx` 100 % lines, 62.5 % branches (the cancelled-while-loading paths) |
| A3 | `npx expo install --check` | **Pass** — "Dependencies are up to date" (run after task 5; task 6 added no package) |
| A4 | `npx expo-doctor@1.21.8` | **Pass** — 20/20 checks (run after task 5; task 6 added no package) |
| A5 | `npx expo export --platform android` (into a temporary folder outside the project) | **Pass** — 1,611 modules, 4.6 MB Hermes bundle (4,595,827 bytes; JS bundle export, not an APK); Phase 6 was 1,579 modules, 4.5 MB |
| A6 | `npm run check` on the final Phase 7 commit `0a3767c` (after the D-96 correction), 17 November 2026 | **Pass** — exit 0; typecheck, lint and Prettier clean; 88 suites, **1,522 passed, 0 failed, 0 skipped**; 99.4 % lines, 92.14 % branches overall; every coverage threshold met (`src/lib/`, `src/db/` and every `src/features/*/services/` folder at 100 % lines) |

Libraries added in Phase 7: see Task 5 (D-94, TECH_STACK_AND_LIBRARIES.md §7.5).

## On-device database self-tests (Diagnostics)

| ID | Test | Result |
|---|---|---|
| P7-00 | Diagnostics → **Run database self-tests**: **29/29** expected (DEV-15 added, D-92) | **Pass** — reported by the student on 16 November 2026. |

## Manual test cases on the phone

Start with `npm start -- --clear`. **No result is recorded until the student reports it.**

> **Warning before the reset tests:** Reset all data deletes every transaction, budget and custom category in the app's data on the phone (inside Expo Go), including the 1,000 Diagnostics test transactions. Run TC-SET-04 and TC-SET-05 only when that data may be lost.

### Settings (TC-SET) and onboarding

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| TC-SET-01 | Settings → Theme → **Dark** → swipe the app away and reopen; then Force stop Expo Go and reopen | Dark applies at once and is still Dark after both restarts; the Theme row says Dark | **Pass** — reported by the student on 16 November 2026. |
| TC-SET-02 | Theme → **System**; change the phone's dark theme on and off | The app follows the phone each time | **Pass** — reported by the student on 16 November 2026. |
| TC-SET-03 | Reset all data → **Cancel**; again → Continue → **Cancel**; again, and press Android Back on each dialog | Nothing is deleted (Home and Transactions unchanged) | **Pass** — reported by the student on 16 November 2026. |
| TC-SET-04 | With a custom category, a budget and transactions, and the theme on Dark: Reset all data → Continue → **Reset** | Toast "All data reset"; no transactions or budgets; Manage Categories shows exactly the 13 defaults; theme still Dark; Home, Budgets and Reports show their empty states | **Pass** — reported by the student on 16 November 2026. |
| TC-SET-05 | Rename Transportation to "Commute", then Shopping to "Transportation"; archive Healthcare; change a default's icon → Reset | All 13 defaults back with their original names, icons and colours, none archived | **Pass** — reported by the student on 16 November 2026. |
| TC-SET-06 | Settings → About Hisaab | Version 0.1.0 and the data-storage notice shown; credits read "Developed by Hadia Hassan, Computer Engineering Technology, International Islamic University Islamabad", with no supervisor line (D-96) | **Pass** — reported by the student on 16 November 2026. |
| TC-SET-07 | Release build: Diagnostics entry not visible | Deferred to Phase 9 (D-93) | **Not applicable in Phase 7** |
| TC-SET-08 | Settings → Manage categories → Back | Manage Categories opens; Back returns to Settings | **Pass** — reported by the student on 16 November 2026. |
| TC-SET-09 / P7-05 | Add an expense with the note `=1+1` and one with Urdu text; Settings → **Export CSV** → save or open the file (e.g. Google Drive / Sheets, or a file manager) | The Android share sheet opens with `hisaab-transactions-YYYY-MM-DD.csv`; columns Date, Type, Category, Amount (Rs), Note; amounts like `1250.00`; the note shows as `'=1+1` (text, not 2); Urdu text readable | **Pass** — reported by the student on 16 November 2026. |
| P7-06 | Airplane mode on → Export CSV | The share sheet still opens (NFR-07) | **Pass** — reported by the student on 16 November 2026. |
| TC-ONB-03 | After TC-SET-04: swipe the app away and reopen | Home opens; Welcome is not shown | **Pass** — reported by the student on 16 November 2026. |

### Theme behaviour, Reports and accessibility

| ID | Steps on the phone | Expected | Result |
|---|---|---|---|
| P7-01 | Phone in light mode, Theme → Dark → Add transaction → open the date picker | The date picker is dark too (D-91 point 4); if not, report it — `Appearance.setColorScheme` is then removed | **Pass** — reported by the student on 16 November 2026. |
| P7-02 | Theme Dark, phone light: close and reopen the app several times | No flash of the light theme after the splash | **Pass** — reported by the student on 16 November 2026. |
| TC-REP-10 | Reports → Month: compare the "Spending trend" line with the six months' expenses (the Income vs. expenses bars); ‹ to an earlier month; Week | One point per month at that month's expenses; the line follows the selected month; no trend card in the Week view; tapping the line does nothing | **Pass** — reported by the student on 16 November 2026. |
| P7-03 | Light and dark theme, and the largest Android font size: Settings, the theme sheet, both reset dialogs, the error banner (if seen), Reports with the trend card | Everything readable, nothing cut off or overlapping, buttons reachable | **Pass** — reported by the student on 16 November 2026. |
| P7-04 | TalkBack: Theme row, the three theme options, both reset dialogs, Export CSV row, the trend chart | Theme options read as radio buttons with checked state ("System, Follows your phone"); dialogs read title, message and buttons; the trend chart reads "Spending trend, … Rs …" | **Pass** — reported by the student on 16 November 2026. |

## Defects found

| # | Severity | Description | Status |
|---|---|---|---|
| — | — | None recorded. Problems caught while writing the code (the `Buffer` type error and the invisible BOM characters in task 5, a test that still expected the Phase 7 placeholder toast, test-setup mistakes with RNTL host queries and `jest.mock` variable names) were fixed before the final run and are not counted as defects. | — |

## Known limitations and open items

- **Verified on the phone (16 November 2026):** forcing the theme on Android's own screens (P7-01) and writing and sharing the CSV file (P7-05) passed, with every other manual case above.
- **Process deviation (task 5):** the decision review recommended building CSV export only after a phone check of the packages; it was built first and P7-05 decided its acceptance. P7-05 passed, so the export and both packages are kept.
- **NFR-08 wording (D-94 point 6)** is flagged for supervisor review.
- The About credits were confirmed by the student and the supervisor line removed (D-96); because this changes FR-SET-04, supervisor review is recommended.
- The exported CSV file is not encrypted; once shared it is outside the app's control.
- The bar tap targets remain narrower than 48 dp (accepted gap, D-90); the trend line adds no touch targets.
- Expo Go's floating developer-tools button can cover header actions; it is absent from release builds.
- `npm audit`: the same 28 pre-existing findings (1 low, 27 moderate, in Expo, Jest and ESLint tooling); no automatic fix applied.

## Conclusion

Acceptance criteria met: **Yes** (recorded 17 November 2026 from the student's reports) — all six tasks are implemented; every automated check passes (A0–A6, T1–T6), including the final `npm run check` on `0a3767c`; P7-00 (Diagnostics 29/29), TC-SET-01 to 06, 08 and 09, TC-ONB-03, TC-REP-10 and P7-01 to P7-06 were reported Pass on the phone on 16 November 2026. TC-SET-07 is deferred to Phase 9 (D-93). No defects recorded.

- [x] All TC-SET cases pass (TC-SET-07 deferred to Phase 9, D-93) — automated parts and device runs pass.
- [x] Theme persists after closing and reopening the app — automated (T1-4) and TC-SET-01 on the phone pass.
- [x] Reset leaves exactly the 13 default categories and keeps the theme — automated (T2-1, T2-3, DEV-15) and TC-SET-04 on the phone pass.

PR #13 was merged into `main` on 17 November 2026 (merge commit `f48c681`, merged with `gh pr merge --merge` at the student's request) after CI passed on `bf1bcfd` (88 suites, 1,522 tests). The merge commit's files are identical to `bf1bcfd` (same tree). The smoke test (TESTING_STRATEGY.md §8) was reported Pass by the student on 17 November 2026; the individual steps and the commit it was run on were not reported. Tagged `phase-7-complete` on the merge commit `f48c681` on 17 November 2026, with the student's confirmation.
