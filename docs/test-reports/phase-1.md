# Test Report — Phase 1

Date: 10 November 2026 | Tester: Claude Code (automated checks); Hadia Hassan (device tests) | Branch: `phase-1` (base commit `7c49ab8`) | App version: 0.1.0
Device: Samsung Galaxy A04s (SM-A047F/DS), Android 14 — reported by the student on 11 November 2026 | Expo Go: 58.0.5 — reported by the student on 11 November 2026; loads this SDK 58.0.0 project (see P1-01)

Scope: project initialisation, Expo configuration, TypeScript, folder structure, navigation skeleton, design foundation, tooling. Requirements: [DEVELOPMENT_PHASES.md — Phase 1](../DEVELOPMENT_PHASES.md#phase-1--project-setup-expo-configuration-folder-structure-navigation).

## Environment

| Item | Value |
|---|---|
| OS | Windows 10 Education 10.0.19045 |
| Node.js / npm | 24.18.0 / 11.16.0 |
| Expo CLI | 58.1.19 |
| Expo SDK | 58.0.0 (`expo` 58.0.23) |
| React Native / React | 0.88.1 / 19.3.0 |
| Full package versions | [TECH_STACK_AND_LIBRARIES.md §7.1](../TECH_STACK_AND_LIBRARIES.md#71-phase-1-installed-versions-10-november-2026) |

## Automated checks (executed on the PC)

| # | Command | Result |
|---|---|---|
| A1 | `npm install` | **Pass** — 555 packages, exit 0 (after two earlier attempts failed with `ECONNRESET` on a slow network; see Defects) |
| A2 | `npx expo install --check` | **Pass** — "Dependencies are up to date" |
| A3 | `npx expo-doctor` | **Pass** — "20/20 checks passed. No issues detected!" |
| A4 | `npm run typecheck` (`tsc --noEmit`, `strict: true`) | **Pass** — 0 errors |
| A5 | `npm run lint` (`expo lint`) | **Pass** — 33 files, 0 errors, 0 warnings |
| A6 | `npm run format:check` (Prettier) | **Pass** — "All matched files use Prettier code style!" |
| A7 | `npm test` (Jest + jest-expo) | **Pass** — 4 suites, **22 passed, 0 failed, 0 skipped**; no console warnings |
| A8 | `npx expo config --type public` | **Pass** — name Hisaab, slug hisaab, version 0.1.0, sdkVersion 58.0.0, scheme hisaab, portrait, `userInterfaceStyle: automatic`, Android package `com.hadiahassan.hisaab`, plugins `expo-router`, `expo-splash-screen` |
| A9 | `npx expo export --platform android` | **Pass** — Hermes bundle produced (2.6 MB), exit 0 |
| A10 | `npx expo start` (CI mode), then requested the manifest and the Android dev bundle over HTTP | **Pass** — `/status` = `packager-status:running`; manifest HTTP 200 (`sdkVersion` 58.0.0, name Hisaab); Android bundle HTTP 200, 1,330 modules bundled in ~21 s. Server stopped afterwards. |

### Jest test cases (A7)

| Suite | Test | Result |
|---|---|---|
| `src/theme/colors.test.ts` | Light and dark themes define the same tokens | Pass |
| | Light theme uses valid colour values | Pass |
| | Dark theme uses valid colour values | Pass |
| | Brand primary matches UI_UX_AND_BRANDING.md | Pass |
| `src/lib/dates.test.ts` | Formats a date as "Month YYYY" | Pass |
| | Handles first and last months of the year | Pass |
| `src/components/ui/EmptyState.test.tsx` | Shows title, message and footnote | Pass |
| | Omits the footnote when none is given | Pass |
| `__tests__/navigation.test.tsx` | Opens on Home with the five tabs from D-04 | Pass |
| | Renders `/transactions`, `/budgets`, `/reports`, `/settings` | Pass (4) |
| | Renders `/transaction/new`, `/transaction/42` | Pass (2) |
| | Renders `/categories`, `/categories/new`, `/categories/7` | Pass (3) |
| | Renders `/about` | Pass |
| | Floating Add button opens Add Transaction; Back returns to Home | Pass |
| | Modal opened directly by URL keeps the tabs underneath (Back → Home) | Pass |
| | Unknown route shows the not-found screen | Pass |

### D-04 navigation check

`app/(tabs)/_layout.tsx` declares exactly five tabs, in order: **Home · Transactions · Budgets · Reports · Settings**, with outline/filled Ionicons as specified in UI_UX_AND_BRANDING.md §4.1. Add Transaction is a modal (`presentation: 'modal'`) opened by the floating Add button on Home and Transactions, not a tab. Verified by reading the source and by navigation tests 1 and 13.

### Re-run after device testing started (10 November 2026)

All automated checks were executed again on the current working tree: `npm ls --depth=0` (exit 0, no missing or invalid packages; `package.json` and `package-lock.json` unchanged since `7c49ab8`), `npx expo install --check` (up to date), `npx expo-doctor` (20/20), `typecheck` (0 errors), `lint` (0 errors, 0 warnings), `format:check` (clean), `npm test` (**22/22 passed**, no warnings).

### Re-run after Phase 1 test improvements (11 November 2026)

Executed by Claude Code on the PC against the working tree based on `5e36c2b`, after adding the coverage configuration, the `test:coverage` / `check` scripts and the new tests listed below. No device tests were run in this session.

| # | Command | Result |
|---|---|---|
| R1 | `npm run typecheck` | **Pass** — 0 errors |
| R2 | `npx expo lint --max-warnings 0` | **Pass** — 0 errors, 0 warnings |
| R3 | `npm run format:check` | **Pass** — "All matched files use Prettier code style!" |
| R4 | `npm run check` (R1 + lint + R3 + `jest --coverage --ci`) | **Pass** — 10 suites, **104 passed, 0 failed, 0 skipped**; coverage 100 % statements, branches, functions and lines; `src/lib/` ≥ 95 % line threshold met |
| R5 | `npx expo install --check` | **Pass** — "Dependencies are up to date" |
| R6 | `npx expo-doctor` | **Not run to completion** — the latest release, expo-doctor 1.21.7 (published 11 November 2026), crashes with `Cannot find module '@expo/env'` before checking anything (tool defect, not a project problem). `npx expo-doctor@1.21.6`: **Pass** — "20/20 checks passed. No issues detected!" |

New automated tests (82 added; the original 22 still pass):

| Suite | Covers |
|---|---|
| `__tests__/navigation.test.tsx` (+4) | Not-found → Go to Home; pressing every tab (path and selected state); Settings → Manage categories → Add category → Back → Back (P1-06); Settings → About shows version and data notice → Back (P1-07) |
| `__tests__/darkTheme.test.tsx` (2) | Full app rendered with the phone in dark mode: Home and a stack screen use the dark palette (automated part of P1-09) |
| `src/theme/useTheme.test.tsx` (6) | `getTheme`; `useTheme` follows light, dark and no system preference; `AppText` and `Card` in dark mode |
| `src/theme/navigationTheme.test.ts` (2) | Light and dark mapping of tokens onto the navigation theme |
| `src/theme/contrast.test.ts` (62) | Every text colour on `background`, `surface`, `surfaceAlt` ≥ 4.5 : 1 in both themes; `onPrimary` on `primary`; the measured ratios recorded in UI_UX_AND_BRANDING.md §2.1 |
| `src/components/ui/ListRow.test.tsx` (3) | Read-only value row; pressable row calls `onPress`; pressed state dims and restores |
| `src/components/ui/FloatingAddButton.test.tsx` (3) | Accessible label and ≥ 48 dp size; opens `/transaction/new`; pressed colour |

## Manual test cases on the phone

Run with `npm start` (or `exp://<PC IP>:8081` entered in Expo Go) on the same network. Development server used: LAN mode on the Galaxy A04s hotspot (`exp://10.159.57.47:8081`). Server log: `Android Bundled 18666ms node_modules\expo-router\entry.js (1332 modules)`, no runtime errors or warnings logged.

| ID | Test | Result |
|---|---|---|
| P1-01 | **SDK gate** (TECH_STACK §6): Expo Go on the phone reports support for **SDK 58**; record Expo Go version, phone model, Android version | **Partially passed** — the SDK 58 project loads and runs in the phone's Expo Go, which Expo Go only does for a supported SDK. Phone model (Samsung Galaxy A04s, SM-A047F/DS), Android version (14) and **Expo Go version (58.0.5)** recorded on 11 November 2026 as reported by the student. Not recorded: the SDK version as displayed inside Expo Go (TECH_STACK §6 step 1) and a blank-template trial run (§6 steps 2–3). **Final result awaits the student's review of this evidence.** |
| P1-02 | App opens in Expo Go without a red error screen; Home shows "Hisaab", the current month, the balance card and the empty state | **Pass** — reported by the student: "The app is running successfully on my Android phone"; server bundled the app with no runtime errors |
| P1-03 | Tap each of the five tabs; each shows its title and placeholder; active tab icon is filled and teal | **Pass** — reported by the student: "all five navigation tabs are working" (icon fill/colour detail not separately reported) |
| P1-04 | Tap the floating **+** on Home → "New transaction" opens as a modal; Android Back closes it and returns to Home | **Pass** — reported by the student |
| P1-05 | Same as P1-04 from the Transactions tab | **Pass** — reported by the student |
| P1-06 | Settings → Manage categories → Add category → Back → Back returns to Settings | **Pass** — reported by the student |
| P1-07 | Settings → About Hisaab shows the icon, version 0.1.0 and the data notice; Back returns | **Pass** — reported by the student |
| P1-08 | Android Back on a tab root exits the app (or returns to Expo Go) | **Pass** — reported by the student |
| P1-09 | Switch the phone to dark mode; backgrounds, text, tab bar and headers switch to the dark palette; status bar stays readable | **Pass** — reported by the student |
| P1-10 | Largest system font size: tab labels and screen titles do not clip | **Pass** — reported by the student |
| P1-11 | Content is not hidden under the status bar or the gesture/navigation bar | **Pass** — reported by the student |

Second device session (10 November 2026): the student reported "All device tests passed" for P1-04 to P1-11. Server log for the session: `Android Bundled 3899ms node_modules\expo-router\entry.js (1332 modules)` followed by one reload (`1 module`); no runtime errors or warnings logged.

## Defects found

| # | Severity | Description | Status |
|---|---|---|---|
| 1 | — (environment) | `npm install` failed twice with `ECONNRESET` (slow network, ~50 KB/s). Resolved by retrying once with `--prefer-offline`, more retries, longer timeouts and `--maxsockets=4`. | Resolved |
| 2 | Low | `npx expo install … -- --save-dev` saved test/lint packages under `dependencies`. Moved to `devDependencies` by hand; lockfile re-synced. | Fixed |
| 3 | Medium | Typecheck: Jest globals not found — TypeScript 6 defaults `types` to `[]`. Added `"types": ["jest"]`. | Fixed |
| 4 | Low | Typecheck: tab icon colour type (`ColorValue` may be a number/null in RN 0.88). Tab icons now take their colour from theme tokens. | Fixed |
| 5 | Low | Jest resolved `@/assets/…` to `src/`. Added explicit `moduleNameMapper` with `@/assets` before `@/`. | Fixed |
| 6 | Low | First navigation test exceeded Jest's 5 s default on a cold cache. Navigation suite timeout set to 30 s. | Fixed |
| 7 | Medium | Expo Router warning: modal opened directly by URL had no screen beneath it (Back would leave the app). Added `unstable_settings.anchor = '(tabs)'`; covered by a test. | Fixed |
| 8 | Low | Prettier: 2 files needed reformatting (line wrapping only). | Fixed |
| 9 | Low | Add Transaction placeholder said "Swipe down or press Back to close"; swipe-to-dismiss is iOS behaviour, and the app is Android-first. Text changed to "Press Back to close." | Fixed |
| 10 | Low | `ListRow` icons are not hidden from accessibility, so a row's accessible name includes the icon-font glyphs (e.g. "<glyph> Manage categories <glyph>") instead of only the label. `EmptyState` already hides its icon. Found by `ListRow.test.tsx`; TalkBack behaviour on the phone not yet checked (TC-UI-04). | Open — proposed for Phase 2 component work |
| 11 | — (tooling) | `expo-doctor` 1.21.7 crashes (`Cannot find module '@expo/env'`). CI pins `expo-doctor@1.21.6`. | Worked around |

## Add Transaction flow — what Phase 1 covers

| Part | Status in Phase 1 |
|---|---|
| Floating **+** button on Home and Transactions (56 dp, teal, labelled "Add transaction") | Implemented |
| Button opens route `/transaction/new` presented as a **modal** titled "New transaction" | Implemented; automated test passes; device check is P1-04/P1-05 |
| Back closes the modal and returns to the tab it was opened from; tabs stay underneath if the modal is opened by URL | Implemented; automated tests pass |
| Placeholder content explaining the screen | Implemented |
| Expense/Income switch, amount input, category grid, date picker, note, Save, validation, saving to SQLite, toasts, Edit/Delete | **Deliberately not implemented** — Phase 3 (DEVELOPMENT_PHASES.md Phase 3, tasks 6–10), after the Phase 2 design system. No SQLite, form or validation library is installed (D-34). |

## Known issues / limitations

- `npm audit` reports moderate advisories (`glob`, `minimatch`, `deepmerge`) in **development tooling only** — Expo CLI, Jest and TypeScript-ESLint. They are not bundled into the app. npm's suggested fix downgrades to `expo@52` / `jest@29`, which breaks SDK 58 compatibility, so it was **not** applied; re-check on future SDK patch updates.
- `@parcel/watcher` install script (`node-gyp rebuild`) was left unapproved under npm 11's script policy; nothing in Phase 1 depends on it.
- The Android package name `com.hadiahassan.hisaab` was **confirmed by the student on 10 November 2026** (decision D-36). It cannot change after the app is published.
- Placeholder screens only; Inter font, full component set, welcome screen and the saved theme setting arrive in Phases 2 and 7.
- `npm run ios` is configured but iOS is not tested in Version 1 (D-02).
- In Jest, `expo-constants` does not load `app.json`, so `APP_VERSION` falls back to `0.0.0` in tests (the phone shows 0.1.0 — P1-07). Tests compare against `APP_VERSION` instead of a fixed number.

## Conclusion

Acceptance criteria met: **Partially — automated criteria met; device criteria pending.**

- [x] Project SDK matches Expo Go; app runs on the phone — the SDK 58 project runs in the phone's Expo Go (P1-02 pass). Device details recorded (Samsung Galaxy A04s SM-A047F/DS, Android 14, **Expo Go 58.0.5**, TECH_STACK §6 step 6). Open for the student's review: the SDK shown inside Expo Go and the blank-template trial (§6 steps 1–3) were not recorded.
- [x] `typecheck`, `lint`, and `test` scripts all pass
- [x] Five tabs and placeholder routes navigate correctly — automated tests pass and P1-03 to P1-08 passed on the phone
- [x] Versions recorded in TECH_STACK_AND_LIBRARIES.md §7.1

All 11 device tests have now been run: P1-02 to P1-11 passed, and P1-01 has all device details recorded (Expo Go 58.0.5) with its final result awaiting the student's review. Android package name confirmed (D-36). PR #1 was merged into `main` on 11 November 2026 (merge commit `30b1dc8`). Remaining before tagging `phase-1-complete`: the student's decision on P1-01.
