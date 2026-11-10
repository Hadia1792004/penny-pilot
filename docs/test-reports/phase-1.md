# Test Report — Phase 1

Date: 10 November 2026 | Tester: Claude Code (automated checks); device tests pending — Hadia Hassan | Branch: `phase-1` (uncommitted at time of writing) | App version: 0.1.0
Device: _pending — to be filled in by the student_ | Expo Go version / SDK: _pending — to be filled in by the student (project uses SDK 58.0.0)_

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

## Manual test cases on the phone — NOT RUN (require the student)

These cannot be executed from the PC. Run them with `npm start`, scan the QR code in Expo Go, and record the actual result.

| ID | Test | Result |
|---|---|---|
| P1-01 | **SDK gate** (TECH_STACK §6): Expo Go on the phone reports support for **SDK 58**; record Expo Go version, phone model, Android version | Not run |
| P1-02 | App opens in Expo Go without a red error screen; Home shows "Hisaab", the current month, the balance card and the empty state | Not run |
| P1-03 | Tap each of the five tabs; each shows its title and placeholder; active tab icon is filled and teal | Not run |
| P1-04 | Tap the floating **+** on Home → "New transaction" opens as a modal; Android Back closes it and returns to Home | Not run |
| P1-05 | Same as P1-04 from the Transactions tab | Not run |
| P1-06 | Settings → Manage categories → Add category → Back → Back returns to Settings | Not run |
| P1-07 | Settings → About Hisaab shows the icon, version 0.1.0 and the data notice; Back returns | Not run |
| P1-08 | Android Back on a tab root exits the app (or returns to Expo Go) | Not run |
| P1-09 | Switch the phone to dark mode; backgrounds, text, tab bar and headers switch to the dark palette; status bar stays readable | Not run |
| P1-10 | Largest system font size: tab labels and screen titles do not clip | Not run |
| P1-11 | Content is not hidden under the status bar or the gesture/navigation bar | Not run |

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

## Known issues / limitations

- `npm audit` reports moderate advisories (`glob`, `minimatch`, `deepmerge`) in **development tooling only** — Expo CLI, Jest and TypeScript-ESLint. They are not bundled into the app. npm's suggested fix downgrades to `expo@52` / `jest@29`, which breaks SDK 58 compatibility, so it was **not** applied; re-check on future SDK patch updates.
- `@parcel/watcher` install script (`node-gyp rebuild`) was left unapproved under npm 11's script policy; nothing in Phase 1 depends on it.
- The Android package name `com.hadiahassan.hisaab` is a proposal (DEVELOPMENT_PHASES Phase 1 task 5 says "to be chosen"); confirm before the first EAS build, as it cannot change after publishing.
- Placeholder screens only; Inter font, full component set, welcome screen and the saved theme setting arrive in Phases 2 and 7.
- `npm run ios` is configured but iOS is not tested in Version 1 (D-02).

## Conclusion

Acceptance criteria met: **Partially — automated criteria met; device criteria pending.**

- [ ] Project SDK matches Expo Go; app runs on the phone — **pending P1-01, P1-02**
- [x] `typecheck`, `lint`, and `test` scripts all pass
- [x] Five tabs and placeholder routes navigate correctly — **automated tests pass**; device confirmation pending P1-03 to P1-08
- [x] Versions recorded in TECH_STACK_AND_LIBRARIES.md §7.1

Phase 1 must not be marked complete (or tagged `phase-1-complete`) until P1-01 to P1-11 are executed on the phone and recorded above.
