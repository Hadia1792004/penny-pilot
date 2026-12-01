# Test Report — Phase 9

Date: 1 December 2026 | Tester: Claude Code (automated checks) | Branch: `phase-8/supabase-auth-cloud-sync` (Phase 8 not merged; PR #15 open) | Commit: `f4ff92a` (fix 1, on `e7a39aa`; not pushed)
Device: none in this entry

Scope: Phase 9 — testing, bug fixing, performance improvements ([DEVELOPMENT_PHASES.md — Phase 9](../DEVELOPMENT_PHASES.md)). This report grows fix by fix; the final system test report is `phase-9-final.md`. Phase 9 has not formally started (Phase 8 is not accepted, D-132); this entry records one defect fix approved by the student on 1 December 2026.

## Fix 1 — Reports trend chart error `Cannot add new property 'isActiveClone'`

**Defect:** found during the D-129 device checks (27 November 2026, [phase-8.md — "D-129"](phase-8.md)); open, not reproduced on the phone afterwards, cause not established until this fix.

**Cause (from the code, reproduced in Jest):** `gifted-charts-core` 0.1.83 copies a line chart's `data` with `clone()` (`node_modules/gifted-charts-core/dist/utils/index.js:819-836`, called from `getInterpolatedData`, because `interpolateMissingValues` defaults to true), which writes a marker property `isActiveClone` into every nested object. `TrendLineChart` gave every data point `labelTextStyle = [typography.caption, { color }]`, so the copy reached the shared `typography.caption` token four levels deep. In development builds React Native deep-freezes a host view's `style` prop when it mounts (`ReactFabric-dev.js`, `deepFreezeAndThrowOnMutationInDev`), and `Text` passes its style array through, so any caption text on screen freezes `typography.caption`; the next copy then throws. Release builds (the preview APK) do not freeze styles, so the error is expected in development only. React's synchronous retry explains why the chart usually still appeared: the failed copy leaves the marker on the outer objects, so the retry skips them.

**Fix (approved scope):** `src/features/reports/components/TrendLineChart.tsx` — the data points hold only `value` and `label`; the same label style is passed once through the chart's `xAxisLabelTextStyle` prop, which the library uses for every point without a style of its own (`react-native-gifted-charts/dist/LineChart/index.js:1173`). The approved `labelsTextStyle` prop exists in 1.4.81 only for the secondary x-axis (`gifted-charts-core/dist/utils/types.d.ts:53`), so `xAxisLabelTextStyle` is the main axis's equivalent. Same style object (caption typography, `textSecondary` colour), data, scale, colours and behaviour; no dependency, configuration or other file changed. React Compiler unchanged.

| # | Check | Result |
|---|---|---|
| P9-F1-1 | `TrendLineChart.test.tsx` (new): the month labels are styled once through `xAxisLabelTextStyle` as `[typography.caption, { color: textSecondary }]`, and no data point has its own `labelTextStyle` — light and dark themes | **Pass** (failed before the fix) |
| P9-F1-2 | `TrendLineChart.test.tsx` (new, regression): with `typography.caption` frozen, as React Native does in development, the real `LineChart` draws (label "Nov" shown) and every data point holds only plain values | **Pass**. Before the fix it failed with `TypeError: Cannot add property isActiveClone, object is not extensible` at `clone (gifted-charts-core/dist/utils/index.js:830)`, four `clone` frames deep under `getInterpolatedData` / `useLineChart` — the stack recorded on the phone |
| P9-F1-3 | `npx jest src/features/reports/components/TrendLineChart.test.tsx` | Before the fix: 3 failed, 9 passed (12). After the fix: **12 passed** |
| P9-F1-4 | `npm run check` (typecheck, lint, Prettier, Jest with coverage), executed on the PC, 1 December 2026 | **Exit 0** — 134 suites, **2,303 tests passed** (2,300 before + 3); coverage 97.6 % statements, 91.13 % branches, 97.8 % functions, 98.84 % lines. Jest printed its usual warning "A worker process has failed to exit gracefully and has been force exited"; no test failed. (The first run stopped at Prettier on the new test's line length; the file was formatted with Prettier and the whole check run again.) |
| P9-F1-5 | Device check: Expo Go (development), Reports → spending trend, switch month and back; Expo log with a verified phone load shows no `isActiveClone` error and no "error during concurrent rendering" warning | **Not run** — device testing is done by the student |
| P9-F1-6 | Trend chart labels on the release build (preview or release APK), light and dark | **Not run** — needs a new build |

**Status:** fixed in commit `f4ff92a` (1 December 2026; the code checked by `npm run check` above, unchanged); not pushed, so CI on PR #15 has not run on it; device checks P9-F1-5 and P9-F1-6 pending. The defect stays listed as open in `phase-8.md` until the device check confirms the fix.
