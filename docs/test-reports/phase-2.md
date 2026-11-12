# Test Report — Phase 2

Date: 11 November 2026 (A1 re-run 12 November 2026) | Tester: Claude Code (automated checks); Hadia Hassan (device tests — **P2-01 to P2-13 reported Pass**) | Branch: `phase-2/design-system` (automated checks run on commit `659b200`; A1 re-run after adding the TransactionForm branch tests) | App version: 0.1.0
Device: Samsung Galaxy A04s (SM-A047F/DS), Android 14 | Expo Go: 58.0.5 (reported by the student on 11 November 2026)

Scope: design system, reusable components and static screens with sample data — [DEVELOPMENT_PHASES.md — Phase 2](../DEVELOPMENT_PHASES.md#phase-2--design-system-reusable-components-main-ui-screens), task order 1 → 2 → 5 → 3 → 4 → 6 → 7 → 8 (D-45). No database, saving, validation, date picker, onboarding flag, theme selection, charts, filtering or diagnostics (Phase 3 onward).

## Environment

| Item | Value |
|---|---|
| OS | Windows 10 Education 10.0.19045 |
| Node.js / npm | 24.18.0 / 11.16.0 |
| Expo SDK | 58.0.0 (`expo` 58.0.24 since 12 November 2026; 58.0.23 before), React Native 0.88.1, React 19.3.0 |
| New dependency | `@expo-google-fonts/inter` 0.4.2 — the only package added in Phase 2 ([TECH_STACK_AND_LIBRARIES.md §7.2](../TECH_STACK_AND_LIBRARIES.md#72-phase-2-installed-versions-11-november-2026)) |
| SDK patch update | 12 November 2026: CI's `expo-doctor` failed because seven Expo packages were one patch release behind SDK 58's expected versions. Updated with `npx expo install --fix` (versions in TECH_STACK_AND_LIBRARIES.md §7.2). P2-01 and P2-08 were run on the earlier versions; the remaining device tests run on the updated ones. |

## Automated checks (executed on the PC)

| # | Command | Result |
|---|---|---|
| A1 | `npm run check` (typecheck → lint → Prettier → `jest --coverage --ci`) | **Pass** — 35 suites, **453 passed, 0 failed, 0 skipped**; exit 0 (re-run 12 November 2026; first run on `659b200`: 34 suites, 450 passed) |
| A2 | `npm run typecheck` (`tsc --noEmit`, strict) | **Pass** — 0 errors |
| A3 | `npx expo lint --max-warnings 0` | **Pass** — 0 errors, 0 warnings |
| A4 | `npm run format:check` | **Pass** — "All matched files use Prettier code style!" |
| A5 | `npx expo install --check` | **Pass** — "Dependencies are up to date" (re-run 12 November 2026 after the SDK patch update; before it, 7 packages were reported out of date) |
| A6 | `npx expo-doctor` | **Not run to completion** with the latest release (1.21.7 crashes on start: `Cannot find module '@expo/env'`, a tool defect also seen in Phase 1). `npx expo-doctor@1.21.6`: **Pass** — "20/20 checks passed. No issues detected!" (re-run 12 November 2026 after the SDK patch update; it had failed in CI with 19/20) |
| A7 | `npx expo export --platform android` | **Pass** — Hermes bundle built (1,222 modules, 2.6 MB; 1,243 modules before the SDK patch update); the bundle contains exactly the four Inter weights 400/500/600/700 |
| A8 | `npm audit --omit=dev` | 1 low, 20 moderate, **0 high, 0 critical** (12 November 2026; 1 low, 21 moderate before the SDK patch update) — the same `glob`, `minimatch` and `deepmerge` advisories in Expo CLI / Jest tooling recorded in Phase 1; none added by Phase 2. Not fixed: `npm audit fix` downgrades Expo/Jest. |

### Coverage (A1)

| Area | % Lines | % Branches |
|---|---|---|
| All files | 98.88 | 94.86 |
| `src/lib/` (threshold ≥ 95 % lines) | **100** | 97.61 |
| `src/theme/` | 100 | 100 |
| `src/components/ui/` | 100 | 98.08 |
| `src/components/common/` | 100 | 84.37 |
| `src/constants/` | 100 | 94.44 |
| `app/` (all routes) | 93.75 – 100 | 75 – 100 |

Re-run of 12 November 2026, after the temporary BigInt log was removed. Overall branches rose from 93.64 % (`659b200`) because the new tests cover the TransactionForm type-switch hint and "no active categories" branches (TransactionForm 92.3 % branches). While the log was in the working tree, overall lines read 98.72 % (its `catch` line was not covered); without it they are back to 98.88 %.

### What the automated tests cover

| Requirement (Phase 2 plan) | Tests | Result |
|---|---|---|
| Money: every example in DATABASE_DESIGN.md §6.1 and §6.3 | `src/lib/money.test.ts` | Pass |
| Money: TC-VAL-01 … TC-VAL-08 at the parsing level, and TC-VAL-16 (0.10 + 0.20 = Rs 0.30) | `src/lib/money.test.ts` | Pass |
| Money: integer paisa only; positive, negative and signed formatting; the minus sign is U+2212 (checked by code point, and no hyphen) | `src/lib/money.test.ts` | Pass |
| Category colours: all 12, light and dark values against UI_UX_AND_BRANDING.md §3.4, palette order, ≥ 3 : 1 on `surface` in both themes | `src/theme/colors.test.ts`, `src/theme/contrast.test.ts` | Pass |
| Text contrast ≥ 4.5 : 1 for every text colour on background/surface/surfaceAlt; `onPrimary` on primary and on error (D-48); toast colours | `src/theme/contrast.test.ts` | Pass |
| Icons: the 13 default-category icons only (D-46), each in the installed Ionicons; every icon name written in `app/` and `src/` (41) exists in Ionicons | `src/constants/categories.test.ts`, `__tests__/icons.test.ts` | Pass |
| Inter fonts: family per weight, no `fontWeight`, tabular digits, splash held until fonts load, fallback if loading fails | `src/theme/tokens.test.ts`, `__tests__/fonts.test.tsx` | Pass |
| Theme: ThemeProvider follows light / dark / no preference and live changes; whole app in dark mode | `src/theme/useTheme.test.tsx`, `__tests__/darkTheme.test.tsx` | Pass |
| Button: all variants, pressed, disabled (40 %, not focusable), loading (busy, spinner); IconButton 48 dp | `src/components/ui/Button.test.tsx` | Pass |
| TextField focus and error states, helper, counter, search clear; AmountInput formatting and type colour; SegmentedControl; Chip; StatusChip text and colours | `src/components/ui/inputs.test.tsx` | Pass |
| ProgressBar status colours, accessible value, clamping, animation ≤ 300 ms and "Remove animations"; EmptyState action | `src/components/ui/ProgressBar.test.tsx`, `EmptyState.test.tsx` | Pass |
| ErrorBanner, Toast (3 s, replace, announced), Sheet and Dialog (Close, Android Back) | `src/components/ui/feedback.test.tsx` | Pass |
| ListRow ≥ 64 dp (D-43) and decorative icons hidden from TalkBack (defect #10) | `src/components/ui/ListRow.test.tsx`, `Icon.test.tsx` | Pass |
| Accessible names: TransactionRow ("Expense, 1,250 rupees, …"), CategoryTile, CategoryRow, BudgetRow, StatCard, BalanceCard (negative "−Rs 500" in onPrimary, D-47) | `src/components/common/common.test.tsx` | Pass |
| Sample data: valid paisa, category types, totals, sections, shares; every budget status agrees with the §6.4 formula (D-44) | `src/constants/sampleData.test.ts` | Pass |
| Screens and navigation: Welcome → Home (Back does not return), Home (+ empty states), Add/Edit Transaction, Transactions (+ filter sheet, empty state), Budgets (+ sheet, empty state, over-allocation notice), Reports (+ week view, empty states), Settings, Manage Categories, Category form, About; every route renders | `__tests__/*.test.tsx` | Pass |
| Add Transaction type switch (TC-TXN-04): the hint names the new type ("Choose an expense category"), appears only when a chosen category is cleared, and pressing the selected type changes nothing; "No active income categories" replaces an empty grid | `__tests__/transaction-form.test.tsx`, `transaction-form-empty.test.tsx` | Pass |

## Manual test cases on the phone — all reported Pass

**A device result is recorded only after the student runs the test and reports it.** Run with `npm start` and Expo Go 58.0.5 on the Galaxy A04s. P2-01 and P2-08 were reported on 11 November 2026 and P2-02 to P2-07 and P2-09 to P2-13 on 12 November 2026; no test is pending.

| ID | Test | Result |
|---|---|---|
| P2-01 | Every screen in the **light** theme matches UI_UX_AND_BRANDING.md §5 (list below) | **Pass** — reported by the student on 11 November 2026. Recorded as reported; the student has not confirmed that every screen in the list below was checked. |
| P2-02 | Every screen in the **dark** theme (phone Settings → Display → Dark mode) | **Pass** — reported by the student on 12 November 2026: all screens in the list below pass in the dark theme. |
| P2-03 | Inter renders on all text (not the phone's default font); headings are semi-bold, not faux-bold | **Pass** — reported by the student on 12 November 2026: Inter on all screens. |
| P2-04 | Tabular digits: on Transactions and Reports, amounts in a column line up digit for digit | **Pass** — reported by the student on 12 November 2026: digits line up on all screens. |
| P2-05 | Largest system font size (Settings → Display → Font size and style): no clipped or overlapping text on any screen; buttons and tabs still usable | **Pass** — reported by the student on 12 November 2026: pass on all screens. |
| P2-06 | TalkBack on Home: rows read as "Expense, 1,250 rupees, Food & Groceries, …"; balance as "Available balance, 50,250 rupees"; no icon glyphs read | **Pass** — reported by the student on 12 November 2026. |
| P2-07 | TalkBack on Add Transaction: Close, type tabs, "Amount in rupees", each category name, Date, Note, Save | **Pass** — reported by the student on 12 November 2026. |
| P2-08 | BigInt in Hermes (D-39): temporary log in the Metro terminal reads `D-39 BigInt check: PASS` | **Pass** — reported by the student on 11 November 2026: Metro output `D-39 BigInt check: PASS (product 9007199254740991000, floor quotient 1286742750677284428)`, matching the expected values. BigInt is available in Hermes on the test phone, so `mulDiv` can use it (DATABASE_DESIGN.md §6.5). The temporary log was never committed and was removed from the working tree on 12 November 2026, after all Phase 2 device tests were reported. |
| P2-09 | Category colours: all 12 visible on their tiles in both themes (Add Category colour swatches; Transactions rows) | **Pass** — reported by the student on 12 November 2026: pass in both light and dark themes. |
| P2-10 | Welcome: open `exp://<PC IP>:8081/--/welcome` in Expo Go; Get Started → Home; Back on Home leaves the app | **Pass** — reported by the student on 12 November 2026. |
| P2-11 | Toasts appear above the tab bar and floating Add button, and disappear after about 3 seconds | **Pass** — reported by the student on 12 November 2026. |
| P2-12 | Sheets (Transactions filter, Budgets) and dialogs (Delete transaction) close with Android Back | **Pass** — reported by the student on 12 November 2026. |
| P2-13 | App icon and splash unchanged from Phase 1 (D-41) and the splash stays until the fonts load | **Pass** — reported by the student on 12 November 2026. |

Screens for P2-01/P2-02: Welcome · Home · Add Transaction · Edit Transaction (tap a row) · Transactions (+ filter sheet) · Budgets (+ Set Budget sheet) · Reports (Month and Week) · Settings · Manage Categories (+ Show archived) · Add Category · Edit Category · About.

## Defects found

| # | Severity | Description | Status |
|---|---|---|---|
| 10 | Low | (From Phase 1) ListRow icons read by TalkBack as glyphs. Icons are now hidden and rows have explicit labels; covered by tests. | Fixed (automated); TalkBack check is P2-06 |
| 12 | Medium | Welcome "Get Started" with `router.replace('/')` left two Home entries on the stack, so Back on Home showed Home again. Changed to `router.dismissTo('/')`; covered by a test (`router.canGoBack()` is false). | Fixed |
| 13 | Low | ProgressBar and ErrorBanner had accessibility roles on non-accessible views, so TalkBack would not treat them as one item. Made accessible; covered by tests. | Fixed |
| 14 | — (tooling) | `expo-doctor` 1.21.7 still crashes on start; 1.21.6 is used locally and in CI. | Worked around |

## Known limitations (by design in Phase 2)

- Sample data (`src/constants/sampleData.ts`, D-40) with fixed date labels ("Today", "Mon, 9 Nov") and a fixed sample week (9–15 Nov 2026); month labels use the real current month. Every data screen shows a "Sample data" note.
- Save, Delete, Archive, Reset, Apply filters and previous periods only show a toast naming the phase that delivers them. No input is validated yet.
- Welcome is not shown automatically on first launch (onboarding flag, Phase 3); it is reachable by link.
- Not built because they depend on later features: the "no matches" empty state (filtering, Phase 4), loading skeletons and screen error banners (data loading, Phase 3; `ErrorBanner` exists and is tested), discard-changes dialog (TC-TXN-11, Phase 3), pull to refresh, Diagnostics (Phase 3), category tap-through from Reports (Phase 6).
- About credits are placeholders until the student confirms the details (D-42).
- D-48 (destructive button text colour in the dark theme) was confirmed by the student on 11 November 2026.

## Commits on `phase-2/design-system`

`fe9be75` docs: record phase 2 scope decisions · `615575c` feat(theme): load Inter fonts and hold splash until ready · `4dca72f` docs: update README status after phase 1 merge · `4ecc9b5` feat(theme): add category colours and ThemeProvider · `e260a9d` feat(money): add amount parsing and formatting · `fc29027` feat(theme): add documented component size, elevation and motion tokens · `ee2ca75` fix(ui): make ListRow 64 dp and hide decorative icons · `8940174` feat(ui): add Button and IconButton · `4d368d6` feat(ui): add form inputs · `1823bfc` feat(ui): add ProgressBar and EmptyState action · `5a8b44e` feat(ui): add feedback components · `7e58f7c` feat(ui): add common finance components · `751e83c` feat(screens): add sample data and Welcome screen · `d5d32d0` feat(screens): build Home dashboard · `858ab98` feat(screens): build Add and Edit Transaction · `76666a2` feat(screens): build Transactions history · `5476fbd` feat(screens): build Budgets · `8fe80f3` feat(screens): build Reports · `87e33cb` feat(screens): build Settings, Manage Categories, Category form and About · `659b200` test: check every icon name in the app exists in Ionicons — plus the documentation commit that adds this report, later documentation commits recording device results, `test(transactions): cover type-switch hint and empty category list`, and `chore(deps): update Expo SDK 58 patch versions`.

## Conclusion

Acceptance criteria met: **Yes** (12 November 2026) — automated criteria met and device tests P2-01 to P2-13 reported Pass; two criteria accepted by the student with documented gaps (D-51).

- [x] All components use tokens only (no raw colours or sizes in screens) — every size, colour, radius, elevation, opacity and duration comes from `src/theme`; reviewed in code.
- [x] All listed screens match the specification in light and dark themes **on the phone** — P2-01 (light) and P2-02 (dark) reported Pass. **Accepted with a documented gap (D-51):** full screen coverage for P2-01 is not confirmed.
- [x] Money unit tests pass, including all examples in DATABASE_DESIGN.md §6.
- [x] Accessibility checklist (UI_UX_AND_BRANDING.md §6) reviewed for every screen **on the phone** — contrast, touch targets, labels and status text are covered by automated tests; largest font size passed (P2-05); TalkBack passed on Home (P2-06) and Add Transaction (P2-07). **Accepted with a documented gap (D-51):** TalkBack was checked on those two screens only, so defect #10 is not confirmed with TalkBack on Settings.

All 13 device tests have been run and reported Pass; two acceptance criteria were accepted with documented gaps (D-51). PR #2 was merged into `main` on 12 November 2026 (merge commit `60f6183`). Tagged `phase-2-complete` on the reviewed merge commit `60f6183` on 12 November 2026, with the student's confirmation.
