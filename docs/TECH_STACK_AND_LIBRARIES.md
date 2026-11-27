# Technology Stack and Libraries

> **Project:** Hisaab — *Every rupee, accounted for.*
> **Document status:** Phase 0 — Draft for supervisor review
> **Research date:** 9 November 2026. **All versions and compatibility must be re-verified at the start of Phase 1 and before each new library is installed** (decision D-29).

---

## 1. Selection principles

1. **Expo Go first.** Every Version 1 library must run inside Expo Go on the test phone, so no native build tools are needed during development.
2. **Fewer dependencies.** A library is added only if writing the feature ourselves would be clearly worse. Each library below states *why it is needed*.
3. **Maintained and documented.** Prefer Expo's own packages and widely used, actively maintained libraries.
4. **Install through Expo.** Packages are installed with `npx expo install`, which selects versions compatible with the project's Expo SDK. Exact installed versions are recorded in §7 during implementation — **no version numbers are invented in advance**.

## 2. Platform and tooling

| Item | Choice | Notes |
|---|---|---|
| Framework | **React Native** via **Expo** (managed workflow, Continuous Native Generation) | No `android/` folder is committed; it is generated when needed. |
| Expo SDK | **SDK 58** (target — **not** an unconditional decision) | Released 15 Oct 2026. Expo's SDK table lists React Native **0.88** and React **19.3.0** for SDK 58. The SDK is selected only after the Phase 1 gate in §6 passes on the student's phone. |
| React | **19.3** (as bundled with SDK 58) | Determines the matching `test-renderer` line (§4.1). Re-checked if the selected SDK changes. |
| Language | **TypeScript** with `"strict": true` **explicitly set** in `tsconfig.json` | Strict type checking is a project requirement and must be written in `tsconfig.json`; it is **not** assumed from any template or React Native default. Note: React Native 0.87+ makes its *Strict TypeScript API* the default — this concerns how React Native's own types are exposed (e.g. no deep imports) and is **not** the same as the compiler's `strict` option. Both apply. |
| JavaScript engine | Hermes (Expo default) | — |
| Node.js | **24 LTS** (24.3 or newer) | Expo SDK 58 tooling requires Node 22.13+ (22.x), 24.3+ (24.x) or 26+; odd-numbered versions are unsupported. Node 24 also provides `node:sqlite` for database tests (§4). |
| Package manager | npm (bundled with Node) | One tool, no extra installation. |
| Editor | VS Code with ESLint, Prettier, and Expo Tools extensions | — |
| Linting/formatting | ESLint via `npx expo lint` (Expo's config) + Prettier | Configured in Phase 1. |
| Device runtime | **Expo Go** (Android) | Release APK planned with **EAS Build** in Phase 10 (D-98). Free-plan availability and quotas must be re-checked at that time (§6.1). |

## 3. Libraries

### 3.1 Selected for Version 1

| Need | Library | In Expo Go? | Why it is needed | Phase |
|---|---|---|---|---|
| Navigation | **expo-router** | Yes | File-based routing (each screen is a file), typed routes, built on React Navigation. Included in the default template. | 1 |
| Safe areas, screens, gestures, animation runtime | Template dependencies (`react-native-safe-area-context`, `react-native-screens`, `react-native-gesture-handler`, `react-native-reanimated`) | Yes | Required by Expo Router / the template. **No custom animation or gesture code** is written with them in Version 1. | 1 |
| Splash screen | **expo-splash-screen** | Yes | Native splash configuration; hide when ready. | 1 |
| Icons | **@expo/vector-icons** (Ionicons) | Yes | Included with Expo; consistent outline/filled icon set. | 2 |
| Fonts | **expo-font** + **@expo-google-fonts/inter** | Yes | Loads Inter; licensed under SIL OFL. | 2 |
| Database | **expo-sqlite** | Yes | Persistent relational database with SQL, constraints, triggers, transactions, and a React provider (`SQLiteProvider`; the app uses its own `DatabaseProvider` instead, D-57). | 3 |
| Validation | **zod** (v4) | Yes (pure JS) | One schema per entity, reused by forms and the repository layer; produces TypeScript types. | 3 |
| Forms | **react-hook-form** + **@hookform/resolvers** (v5.1+ for Zod 4) | Yes (pure JS) | Form state, errors, and submission without re-rendering every keystroke; connects to Zod via `zodResolver`. | 3 |
| Dates | **date-fns** (v4) | Yes (pure JS) | Correct week (Monday start) and month boundaries, formatting, parsing; tree-shakeable. | 3 |
| Date picker | **@react-native-community/datetimepicker** | Expected yes — **verify in Phase 3** | Native Android date dialog with a maximum date (blocks future dates). | 3 |
| Charts | **react-native-gifted-charts** + **react-native-svg** + **expo-linear-gradient** | Yes | Bar, donut and line charts with simple props; actively maintained; SVG-based so it runs in Expo Go. | 6 |
| Unit/component tests | **jest-expo** + **jest** + **@testing-library/react-native** (v14) + **test-renderer** | n/a (runs on PC) | Expo's recommended Jest preset; RNTL v14 renders through `test-renderer`, the replacement for the deprecated `react-test-renderer`. Versions in §4.1. | 1 |
| DB tests on PC | **`node:sqlite`** (built into Node 24) | n/a | Runs the app's real SQL against real SQLite during Jest tests with **no extra package**. Still an evolving Node API — isolated in the test adapter (§4.2). | 3 |

### 3.2 Stretch (Phase 7, only if time allows)

| Need | Library | In Expo Go? | Why |
|---|---|---|---|
| Write CSV file | **expo-file-system** | Yes | Create the export file in the app's cache. |
| Share file | **expo-sharing** | Yes | Open the Android share sheet. |

### 3.3 Built in-house instead of adding a library

| Need | Approach | Reason |
|---|---|---|
| Bottom sheets (filters, set budget) | React Native `Modal` + styled container | Avoids an extra dependency for two simple sheets. |
| Toasts | Small custom component + context | ~50 lines; full control over design. |
| Theme | React Context + design tokens + `useColorScheme` | Simple and teaches how theming works. |
| App state | React Context + hooks; SQLite is the source of truth | No global store needed at this size. |
| Money formatting/parsing | Custom pure functions on integer paisa | Exact, deterministic, unit-testable (D-27). |

### 3.4 Evaluated and not selected

| Option | Decision | Reason |
|---|---|---|
| React Navigation (directly) | Not selected | Expo Router already uses it; using it directly means more manual setup. |
| Victory Native XL | Not selected | Excellent performance, but depends on Skia, Reanimated and Gesture Handler and needs a development build rather than Expo Go according to its setup guides; unnecessary for our data sizes. |
| react-native-chart-kit | Not selected | Fewer chart types and less active maintenance than Gifted Charts. |
| AsyncStorage | Not selected | Key-value only; cannot filter, aggregate, or enforce relationships. Settings are stored in SQLite instead. |
| Drizzle ORM / other ORMs | Not selected | Hides the SQL that the project is meant to demonstrate; adds migration tooling. |
| Realm / WatermelonDB | Not selected | Heavier; require development builds or extra native setup. |
| Redux / Zustand | Not selected | No complex shared client state. |
| NativeWind / Tailwind | Not selected | Adds build configuration; tokens + `StyleSheet` are enough and show design-system skills. |
| React Native Paper / UI kits | Not selected | The project builds its own design system (learning objective LO-4). |
| @gorhom/bottom-sheet | Not selected | Extra dependency for two sheets (see §3.3). |
| Framer Motion | Not selected | Designed for the web DOM; not used. Reanimated is available if native animation is ever needed. |
| expo-sqlite with SQLCipher | Future | Encryption is configured through a config plugin, which requires a development build instead of Expo Go. |
| Detox / Maestro (end-to-end) | Not selected for V1 | Require emulators or extra tooling; replaced by a structured manual device checklist. |

## 4. Testing tools in detail

| Tool | Runs where | Tests |
|---|---|---|
| Jest + jest-expo | PC (Node) | Pure functions, hooks, components |
| React Native Testing Library + `test-renderer` | PC | Component behaviour (render, press, type, assert) |
| Jest + `node:sqlite` | PC (Node test environment) | Real migrations, constraints, triggers, repository queries against an in-memory or temporary-file SQLite database |
| Diagnostics screen (`expo-sqlite`) | Phone (development mode) | Same database checks on the real device and real `expo-sqlite` — **mandatory** |
| Manual checklist | Phone | UI, persistence, end-to-end flows |

### 4.1 Testing dependencies for Expo SDK 58

Researched 9 November 2026 for Expo SDK 58 / React Native 0.88 / React 19.3. **Exact versions are re-verified in Phase 1** (`npx expo install --check` and `npx expo-doctor`) before installation, and recorded in §7.

| Package | Expected line for SDK 58 | Notes |
|---|---|---|
| `jest-expo` | `~58.x` (matches the Expo SDK major) | Installed with `npx expo install`, which picks the SDK-matched version. |
| `jest` | **30.x** | jest-expo 58 is built on Jest 30. Projects upgrading to SDK 58 report moving from Jest 29 to 30, with `expo-doctor` expecting Jest 30. `@types/jest` (or `@jest/globals`) must be on the same major. Mixing Jest 29 and 30 packages is not allowed. |
| `@react-native/jest-preset` | Version matching React Native 0.88 | Reported as a peer dependency of jest-expo 58; added only if `npx expo install --check` or the installer asks for it. |
| `@testing-library/react-native` | **14.1 or newer** | v14.1.0 added support for React 19.3 and React Native 0.88. Its peer dependencies are React ≥ 19.0, React Native ≥ 0.78, and `test-renderer` 1.x. |
| `test-renderer` | **1.3.x** (for React 19.3) | Required peer of RNTL v14. The project uses the line that matches the React minor version: React 19.3 → `test-renderer@1.3`. A newer line can cause npm peer-dependency errors; an older one may not support React 19.3 features. If the selected SDK uses a different React minor, the matching line is chosen instead. |
| `react-test-renderer` | **Not added** | Deprecated. RNTL v14 no longer uses it, so it is not a direct dependency (jest-expo may still use it internally, which is fine). |

**What this means for writing tests (RNTL v14):** `render()`, `renderHook()`, `fireEvent()` and `act()` are **asynchronous** and must be awaited; queries return host (native) elements only. Test examples and templates in this project follow the v14 style from the start.

### 4.2 `node:sqlite` — use, limits, and fallback

- **Status:** `node:sqlite` is built into Node.js but is still an **actively developing API** whose stability level is below fully stable (it is marked experimental or release candidate depending on the Node version) and may print a warning when loaded. Its behaviour or API can change between Node releases.
- **Isolation:** it is used **only** inside the `NodeDbClient` test adapter (in the test folder). No app code, repository, or service imports it, so changes to it can affect only that one adapter.
- **It does not replace device testing.** Real testing with `expo-sqlite` on the Android phone — through the development-only Diagnostics self-tests and the manual persistence tests — **remains mandatory** in every phase that touches the database, whatever the PC tests show.
- **Phase 3 verification (do not assume):** it loads in the chosen Jest test environment on Node 24; its SQLite version supports `STRICT` tables, partial indexes, and triggers (SQLite ≥ 3.37); the adapter contract tests in [APP_ARCHITECTURE.md §4.2](APP_ARCHITECTURE.md#42-adapter-compatibility-expodbclient-and-nodedbclient) pass.
- **If compatibility problems occur**, an alternative is evaluated before continuing, for example: (a) a maintained SQLite package for Node as the adapter's engine, chosen using the selection principles in §1; or (b) relying on the on-device Diagnostics self-tests for real-database coverage while the PC tests use the adapter contract only. The chosen alternative is recorded as a decision with its impact.

## 5. Architecture fit

The repository layer depends on a small `DbClient` interface (run, get-one, get-all, exec, transaction). Two adapters implement it:

- `ExpoDbClient` — wraps `expo-sqlite` in the app.
- `NodeDbClient` — wraps `node:sqlite` in tests (the only place `node:sqlite` is used; §4.2).

Both run **the same migration SQL and queries**, so tests exercise the real database code. See [APP_ARCHITECTURE.md §4](APP_ARCHITECTURE.md#4-database-access-design).

## 6. Expo Go and SDK compatibility policy

**Background:** the Expo Go app from the Play Store supports one Expo SDK version at a time. When SDK 58 was released (15 Oct 2026), Expo announced that the Play Store Expo Go for SDK 58 would follow within a few weeks and would support only SDK 58.

**SDK 58 is the target, not a fixed decision.** The SDK is selected only after the gate below passes on the student's actual phone. If the phone's Expo Go supports a different SDK, that SDK is evaluated instead and the change is recorded as a decision (with any library version changes).

**Phase 1 gate (must pass before the SDK is selected and before any project code is written):**

1. Install or update Expo Go from the Play Store on the student's Android phone. Record the **installed Expo Go version** and the **SDK version it supports**, as shown in the Expo Go app itself — not as reported online.
2. In a temporary folder outside the repository, create a **blank template** project for that same SDK version.
3. Start it and open it on the phone through Expo Go. The gate passes only if the blank template **loads and runs successfully** on the phone.
4. Only then select the SDK, and create the real project in the repository with that SDK. Delete the temporary blank project.
5. Run `npx expo-doctor` on the real project and resolve any reported issues.
6. Record the phone model, Android version, Expo Go version, SDK, Node version, and all installed package versions in §7.

If step 3 fails, no SDK is selected; the cause is investigated and the options are discussed before continuing.

**If Expo Go later updates to a newer SDK during development:**

| Option | When to use |
|---|---|
| **A. Controlled SDK upgrade (default)** | Create branch `chore/upgrade-sdk-NN`, follow Expo's upgrade guide, run `npx expo install --fix` and `npx expo-doctor`, run all automated tests and the device regression checklist, then merge. Recorded as a decision with its impact. |
| B. Use a matching Expo Go build | Expo provides ways to install a specific Expo Go version on Android devices; the exact method is checked at that time. Temporary measure only. |
| C. Development build (EAS) | Only if A and B are not possible; requires an Expo account and a cloud build. |

**Libraries requiring a development build:** none in Version 1. Any future library that requires one must be approved as a change (impact: build time, Expo account, installation of a custom app on the phone). *Phase 8 (planned, D-108):* Google sign-in (FR-AUTH-02) needs a native Google sign-in module and therefore a development build (roadmap task F11); Apple sign-in on Android (FR-AUTH-03) would also need one (F12). Whether a development build is acceptable is still **pending** (Q-P8-09); nothing that needs one is installed.

### 6.1 EAS Build for the final APK

EAS Build is the **planned** way to produce the release APK in Phase 10 (D-98), because it builds in the cloud and needs no Android Studio on Windows. Expo's documentation currently describes the Free plan as including a limited number of lower-priority builds that reset monthly; queue times can be long. These terms can change. Therefore:

- At the **start of Phase 10**, re-check on Expo's official pricing and billing pages: whether the Free plan is still available, how many Android builds it includes, and typical queue times. Record the result in the Phase 10 test report.
- Keep a margin: avoid spending the monthly quota on trial builds; plan at least one spare build for fixes.
- If EAS Build is not available on suitable terms, the alternatives (for example a local Android build using Android Studio on Windows) are evaluated and approved as a change before Phase 10 continues. No paid service is used without approval (constraint CON-5).

## 7. Installation plan and version record

Packages are installed **phase by phase**, not all at once. Exact commands are provided when each phase begins.

| Phase | Packages to install | Installed version (recorded during implementation) |
|---|---|---|
| 1 | Project template (Expo SDK as confirmed by the §6 gate), `jest-expo`, `jest` (30.x for SDK 58), `@types/jest` (same major), `@testing-library/react-native` (14.1+), `test-renderer` (line matching React, 1.3.x for React 19.3), `@react-native/jest-preset` (only if required), ESLint (via `npx expo lint`), Prettier. Set `"strict": true` in `tsconfig.json`. | Recorded 10 Nov 2026 — see §7.1 |
| 2 | `@expo-google-fonts/inter` (`expo-font` from template) | Recorded 11 Nov 2026 — see §7.2 |
| 3 | `expo-sqlite`, `zod`, `react-hook-form`, `@hookform/resolvers`, `date-fns`, `@react-native-community/datetimepicker` | Recorded 12 Nov 2026 — see §7.3 (`date-fns` not installed yet, D-59) |
| 6 | `react-native-gifted-charts`, `react-native-svg`, `expo-linear-gradient` | Recorded 14 Nov 2026 — see §7.4 (`date-fns` not installed, D-85) |
| 7 (stretch) | `expo-file-system`, `expo-sharing` | Recorded 16 Nov 2026 — see §7.5 (D-94) |
| 8 | Installed: `expo-secure-store` (task 4A, D-104; `@supabase/supabase-js` was installed with it and is uninstalled since 19 Nov 2026); `firebase` 13.1.0 (Firebase JavaScript SDK: Authentication and Cloud Firestore; runs in Expo Go) — roadmap task F2, installed 19 Nov 2026, see §7.7. Later, only if approved when their task starts: a native Google sign-in module and `expo-dev-client` (F11, development build); packages for Apple sign-in (F12, only if Q-P8-09 keeps it); `expo-document-picker` (only if restoring from a file is required, Q-P8-06); `@firebase/rules-unit-testing` as a dev dependency (F5, optional). | Recorded 18 Nov 2026 — see §7.6. `@supabase/supabase-js` is **superseded by D-108** and was uninstalled in F2 (19 Nov 2026, §7.7); `expo-secure-store` is kept. `firebase` recorded 19 Nov 2026 — see §7.7; later packages: _versions chosen, checked and approved at install time (§1, CLAUDE.md §3)_ |
| 9 | `eas-cli` (run with `npx`) — only after the EAS Free-plan re-check in §6.1 | _to be recorded_ |

Before each installation: check the library's current documentation, latest release date, open critical issues, and Expo SDK compatibility; note the result in the phase's commit or pull request description.

### 7.1 Phase 1 installed versions (10 November 2026)

Environment: Windows 10 · Node.js 24.18.0 · npm 11.16.0 · Expo CLI 58.1.19. Test phone (§6 step 6, reported by the student on 11 November 2026): Samsung Galaxy A04s (SM-A047F/DS), Android 14, Expo Go 58.0.5. Template: `create-expo-app --template default@sdk-58`, trimmed to the packages below. `npx expo install --check`: *Dependencies are up to date*. `npx expo-doctor`: *20/20 checks passed*.

| Package | Installed | How |
|---|---|---|
| expo | 58.0.23 (SDK 58.0.0) | template |
| react / react-dom | 19.3.0 / 19.3.0 | template |
| react-native | 0.88.1 | template |
| react-native-web | 0.21.4 | template (for `npm run web`) |
| expo-router | 58.0.30 | template |
| expo-constants · expo-linking · expo-font · expo-splash-screen · expo-status-bar · expo-system-ui | 58.0.15 · 58.0.16 · 58.0.11 · 58.0.13 · 58.0.4 · 58.0.7 | template |
| react-native-screens · react-native-safe-area-context | 4.30.1 · 5.11.1 | template |
| react-native-gesture-handler · react-native-reanimated · react-native-worklets | 3.3.0 · 4.7.1 · 0.13.0 | template (Expo Router requirements; no custom animation code) |
| @expo/vector-icons (Ionicons) | 15.1.1 | `npx expo install` (moved forward from Phase 2 — the tab bar needs icons) |
| typescript · @types/react | 6.0.3 · 19.3.0 | template |
| jest · jest-expo · @types/jest | 30.5.2 · 58.0.14 · 30.0.0 | `npx expo install` |
| @react-native/jest-preset | 0.88.1 | pulled in as jest-expo's peer; no direct install needed |
| @testing-library/react-native · test-renderer | 14.1.0 · 1.3.1 | `npm install -D` (line matching React 19.3, §4.1) |
| eslint · eslint-config-expo | 9.39.5 · 58.0.4 | `npx expo install` |
| prettier · eslint-config-prettier | 3.9.10 · 10.1.8 | `npm install -D` |

Removed from the template as unused: `@expo/ui`, `expo-device`, `expo-glass-effect`, `expo-image`, `expo-symbols`, `expo-web-browser`, and the template's example screens, components and images.

**Not installed yet (by plan, D-34):** `expo-sqlite`, `zod`, `react-hook-form`, `@hookform/resolvers`, `date-fns`, `@react-native-community/datetimepicker` (Phase 3); `react-native-gifted-charts`, `react-native-svg`, `expo-linear-gradient` (Phase 6).

### 7.2 Phase 2 installed versions (11 November 2026)

| Package | Installed | How |
|---|---|---|
| @expo-google-fonts/inter | 0.4.2 (licence MIT AND OFL-1.1; latest release on npm) | `npx expo install` — no other package added or changed in `package-lock.json`; uses the template's `expo-font` 58.0.11 |
| expo · expo-constants · expo-font · expo-linking · expo-router · expo-splash-screen · expo-status-bar | 58.0.24 · 58.0.16 · 58.0.12 · 58.0.17 · 58.0.31 · 58.0.14 · 58.0.5 (12 November 2026; from 58.0.23 · 58.0.15 · 58.0.11 · 58.0.16 · 58.0.30 · 58.0.13 · 58.0.4) | `npx expo install --fix` — SDK 58 patch releases that `expo-doctor` reported as expected. The lockfile changed only Expo's own SDK 58 packages (no new third-party package). The `expo-status-bar` config plugin that the command added to `app.json` was not kept: Expo Go ignores config plugins, and the native build is Phase 9. |

Only the four weights in UI_UX_AND_BRANDING.md §2.2 (400, 500, 600, 700) are imported, from the package's per-weight entry points, so the other 14 Inter files are not bundled. `npx expo install --check` and `npx expo-doctor` results for Phase 2 are recorded in `docs/test-reports/phase-2.md`.

### 7.3 Phase 3 installed versions (12 November 2026)

| Package | Installed | How |
|---|---|---|
| expo-sqlite | 58.0.16 (licence MIT; maintained by Expo; latest release 11 November 2026) | `npx expo install expo-sqlite` — the version Expo's SDK 58 list (`bundledNativeModules.json`) expects; included in Expo Go. It adds one dependency, `await-lock` 2.2.2. Bundles SQLite **3.53.3** (`vendor/sqlite3/sqlite3.h`), above the 3.37 needed for `STRICT` tables. The `"expo-sqlite"` plugin entry the command added to `app.json` was not kept: with no options it changes nothing (the plugin only writes the optional build properties `customBuildFlags`, `enableFTS`, `useSQLCipher` and `withSQLiteVecExtension`, none of which Hisaab uses — the database is not encrypted), Expo Go ignores config plugins, and the native module is linked automatically without it. It is needed only if a native build must set one of those options. |
| zod | 4.6.7 (licence MIT; latest release, 12 October 2026) | `npx expo install zod` (pure JS, not pinned by Expo) — first used for the settings schemas in task 5 (D-58). It was already in the lockfile as a dependency of `eslint-plugin-react-hooks`, so no package was downloaded; it is now a direct dependency. The Android bundle grew from 2.7 MB to 3.4 MB (1,261 → 1,360 modules). The lighter `zod/mini` entry point ships in the same package; whether to use it is evaluated in task 7 together with `@hookform/resolvers`. |
| @types/node (dev) | 24.19.2 (licence MIT) | `npm install -D` — types for `node:sqlite`, matching the PC's Node 24.18.0 (D-54). It replaces the transitive 26.6.6 copy at the top level of the lockfile (`undici-types` 8.9.0 → 7.24.6). Used only by `__tests__/db/tsconfig.json`; app code is type-checked without Node types. Not in the original Phase 3 list. |
| react-hook-form | 7.91.0 (licence MIT; released 23 Oct 2026) | `npx expo install react-hook-form@7.91.0` — the newest release more than two weeks old (7.92.0 was one day old). Pure JS. |
| @hookform/resolvers | 5.9.2 (licence MIT; released 17 Oct 2026) | `npx expo install @hookform/resolvers@5.9.2` — the documented v5 line with Zod 4 support (`zodResolver`); the new majors 6 (19 Oct) and 7 (31 Oct, five patch releases in nine days) were under four weeks old. Adds `@standard-schema/utils` 0.3.0. |
| @react-native-community/datetimepicker | 9.2.1 (licence MIT; released 7 Sep 2026) | `npx expo install` — the version Expo SDK 58 expects, included in Expo Go. Its config plugin entry in `app.json` was not kept: it only applies custom dialog colours given as options (D-59). |
| date-fns | **Not installed** | Phase 3 needs only day and month helpers, written in `src/lib/dates.ts` (D-59). Re-evaluated in Phase 6 for the Monday–Sunday week calculations. |
| expo · expo-sqlite (updated, not added) | 58.0.25 · 58.0.17 (13 November 2026; from 58.0.24 · 58.0.16, both published 12 November 2026) | `npx expo install expo@~58.0.25 expo-sqlite@~58.0.17` — SDK 58 patch releases that `expo-doctor` in CI on PR #4 reported as expected (19/20). Only these two packages changed in `package-lock.json` (no package added or removed). expo-sqlite 58.0.17 changes native code only (statement reset after `SQLITE_BUSY`); its JavaScript is unchanged and it still bundles SQLite **3.53.3**. expo 58.0.25 changes the `fetch` response code, which Hisaab does not use, and its SDK module list. The `"expo-sqlite"` plugin entry the command added to `app.json` again was not kept (see the expo-sqlite row above, D-59). Phase 3 device tests ran on 58.0.24 · 58.0.16; Expo Go runs the same JavaScript with either version. |

### 7.4 Phase 6 installed versions (14 November 2026)

| Package | Installed | How |
|---|---|---|
| react-native-gifted-charts | 1.4.81 (licence MIT; latest release, 5 October 2026; regular releases from 1.4.74 in February 2026) | `npm install react-native-gifted-charts@1.4.81 --save-exact` (pure JS over SVG, not pinned by Expo; pinned exactly like `react-hook-form`). Adds `gifted-charts-core` 0.1.83 (MIT, pure JS). Declares `expo-linear-gradient` and `react-native-linear-gradient` as optional peers; the latter is a native module not in Expo Go and is not installed. |
| react-native-svg | 15.16.0 (licence MIT; released 15 October 2026) | `npx expo install react-native-svg` — the version Expo SDK 58 expects (`bundledNativeModules.json`); included in Expo Go. Adds small CSS-parsing helpers (`css-select`, `css-tree`, `domutils` and their dependencies). |
| expo-linear-gradient | 58.0.4 (licence MIT; maintained by Expo; released 11 November 2026) | `npx expo install expo-linear-gradient` — the version Expo SDK 58 expects; included in Expo Go. **Required although Hisaab draws no gradients:** the chart library's bar chart loads a gradient module when it is imported (`dist/Components/common/LinearGradient.js`) and throws "Gradient package was not found" without one. An SDK 58 patch release three days old at install time, accepted like the Phase 3 Expo patch updates. |
| date-fns | **Not installed** (D-85) | Re-evaluated as planned (D-59): the Monday–Sunday week ranges and period labels Reports needs are small pure helpers in `src/lib/dates.ts`, with unit tests. |

`npx expo install` added no config plugin to `app.json`. Checks after installing: `npx expo install --check` — *Dependencies are up to date*; `npx expo-doctor@1.21.6` — *20/20 checks passed* (both needed a second run after network errors reaching the Expo API); `npm audit` — the same 28 findings as before (1 low, 27 moderate, all in Expo, Jest and ESLint tooling; none in the new packages; no automatic fix applied). Android bundle with a chart on screen: 1,405 → 1,573 modules, 3.9 → 4.5 MB. Device check P6-01 (a temporary bar chart and donut in Diagnostics, removed before the commit) reported Pass by the student on 14 November 2026.

### 7.5 Phase 7 installed versions (16 November 2026)

| Package | Installed | How |
|---|---|---|
| expo-file-system | 58.0.13 (licence MIT; maintained by Expo; released 28 October 2026) | `npx expo install expo-file-system` — the version Expo SDK 58 expects (`bundledNativeModules.json`); included in Expo Go. It was already in `node_modules` as a dependency of `expo`; it is now a direct dependency because the app imports it. Uses the SDK 58 `File` / `Directory` / `Paths` API (no legacy API). |
| expo-sharing | 58.0.23 (licence MIT; maintained by Expo; released 11 November 2026) | `npx expo install expo-sharing` — the version Expo SDK 58 expects; included in Expo Go. An SDK 58 patch release five days old at install time, accepted like `expo-linear-gradient` in §7.4. |

`npx expo install` added the `"expo-sharing"` config plugin to `app.json`; it was **not kept** (as for `expo-sqlite`, D-59): without options it only sets up receiving shares from other apps, which is disabled by default and not used. Checks after installing: `npx expo install --check` — *Dependencies are up to date*; the installer's `npm audit` summary — the same 28 findings as before (1 low, 27 moderate; no automatic fix applied); `npx expo-doctor@1.21.8` — *20/20 checks passed*. Device check P7-05 (export and share on the phone) is to be run by the student.

**TypeScript 6 note:** TypeScript 6 defaults `compilerOptions.types` to `[]`, so `"types": ["jest"]` is set explicitly in `tsconfig.json` for the Jest globals.

### 7.6 Phase 8 installed versions (18 November 2026, task 4A, D-104)

> **Superseded provider (19 November 2026):** Firebase replaces Supabase (D-108). This record is kept as history. `@supabase/supabase-js` was uninstalled in roadmap task F2 (19 November 2026, §7.7); `expo-secure-store` and its config plugin stay, because the Firebase session is to be kept in SecureStore as well.

| Package | Installed | How |
|---|---|---|
| @supabase/supabase-js | 2.118.0, exact (licence MIT; maintained by Supabase; released 15 October 2026) | `npx expo install @supabase/supabase-js@2.118.0 -- --save-exact`. Not an Expo package, so not in `bundledNativeModules.json`; pure JavaScript, no native code, works in Expo Go. Chosen over `latest` (2.119.0, 4 November 2026) to use a release over a month old. Requires Node ≥ 22 (the project uses 24.18). Its dependencies — `@supabase/auth-js`, `postgrest-js`, `realtime-js`, `storage-js`, `functions-js` (all 2.118.0), `@supabase/phoenix`, `iceberg-js`, `tslib` — load only `tslib` and `iceberg-js`, nothing Node-only. Its one peer dependency, `@opentelemetry/api`, is optional and not installed; the main entry does not load it. |
| expo-secure-store | 58.0.3 (licence MIT; maintained by Expo; released 11 November 2026) | `npx expo install expo-secure-store` — the version Expo SDK 58 expects; included in Expo Go; Android Keystore-backed encrypted storage. Keys may contain only letters, digits, `.`, `-` and `_`. This version does not check value size; earlier versions warned that values over 2,048 bytes may fail, so the session adapter splits values into chunks of at most 1,800 characters (D-104). |

**No URL polyfill:** React Native 0.88's own `URL` and `URLSearchParams` implement what supabase-js uses (`searchParams`, `hostname`, `origin`, …), so `react-native-url-polyfill` is not needed. Not installed either: `@react-native-async-storage/async-storage` — the session is never kept outside SecureStore (D-104).

`npx expo install` added the `"expo-secure-store"` config plugin to `app.json`, and it **is kept**: with its default `configureAndroidBackup: true` it excludes SecureStore data from Android Auto Backup in development and release builds, so a restored phone never receives a session it cannot decrypt. It has no effect in Expo Go. Since D-126 (`allowBackup: false`) it is kept for its device-transfer rules: on Android 12 and higher a phone-to-phone transfer ignores `allowBackup`, and these rules include only SharedPreferences, so the SQLite files and the session are not transferred (`__tests__/appConfig.test.ts`).

Checks after installing (18 November 2026): `npm audit` — 81 findings (10 moderate, 71 high), **the same as the committed lockfile before this install** (checked with `npm audit --package-lock-only` on both); none in the new packages; no automatic fix applied (see the Phase 1 test report). `npx expo install --check` and `npx expo-doctor@1.21.8` (1 check failed) report five packages behind the latest SDK 58 patch releases — `expo` 58.0.25 → 58.0.26, `expo-file-system` 58.0.13 → 58.0.14, `expo-router` 58.0.31 → 58.0.32, `expo-sqlite` 58.0.17 → 58.0.18, `jest-expo` 58.0.14 → 58.0.15 — none caused by this install; not updated in this task (updated on 25 November 2026, §7.8, D-127).

### 7.7 Phase 8 installed versions (19 November 2026, roadmap task F2, D-108)

| Package | Installed | How |
|---|---|---|
| firebase | 13.1.0, exact (licence Apache-2.0; maintained by Google; released 21 October 2026) | Installed by the student on 19 November 2026 (`package.json` and `package-lock.json` written 14:58–15:00), exact version as approved; three earlier attempts on a slow connection failed with npm network errors (`ETIMEDOUT`, `ECONNRESET`, `EIDLETIMEOUT`) and changed nothing but the one `package.json` line, which was restored each time. Not an Expo package, so not in `bundledNativeModules.json`; pure JavaScript, works in Expo Go. Chosen over `latest` (13.4.0, 16 November 2026) to use a release about four weeks old. It brings `@firebase/auth` 1.13.8, `@firebase/app` 0.16.4 and `@firebase/firestore` 4.19.0. |

**What the install added:** 66 lockfile entries (45 Firebase packages and 21 of their dependencies, such as `@grpc/grpc-js`, `protobufjs`, `idb`, `web-vitals`), all from `registry.npmjs.org` with integrity hashes; no existing entry changed version or was removed. Licences: Apache-2.0 52, BSD-3-Clause 10, MIT 3, ISC 1. `@react-native-async-storage/async-storage` (an optional peer dependency of `@firebase/auth`) is **not** installed: the session is kept in SecureStore (D-104 (3), D-108). Analytics, messaging and the other Firebase modules come with the package but are not imported by the app (NFR-08).

**Install scripts:** two new packages ran a `postinstall` script (`ignore-scripts` is false). Both were read: `@firebase/util` looks for a `FIREBASE_WEBAPP_CONFIG` environment variable (not set, so its generated file only returns `undefined`); `protobufjs` only checks how it is listed as a dependency and may print a warning. Neither writes a secret.

**React Native entry and types (checked on the installed files):** `firebase/auth` is only `export * from '@firebase/auth'`, and its export map has no `react-native` condition; `@firebase/auth`'s `react-native` condition points to `dist/rn/index.js`, which exports `getReactNativePersistence`. Metro (Expo SDK 58) has package exports on and uses the `react-native` condition on Android, so the app gets that build. TypeScript, with the project's `moduleResolution: bundler` and `customConditions: ["react-native"]`, resolves the public types (`dist/auth-public.d.ts`), which do **not** declare `getReactNativePersistence` (TS2305) — F2 adds a type-only declaration for it. In Jest (conditions `require`, `react-native`), `firebase/auth` resolves to an untransformed ES module, so F2 maps `firebase/app` and `firebase/auth` to `@firebase/app` and `@firebase/auth` for tests.

**Checks after installing (19 November 2026, D-1):** `npm run check` passes (106 suites, 1,770 tests; Firebase not imported yet). `npm audit --package-lock-only` — **31 findings (27 moderate, 4 high)**, against **27 moderate** for the committed lockfile before this install (`HEAD:package-lock.json`, checked the same way, the same day); the 27 moderate are unchanged. The 4 new high findings are two advisories in `@grpc/grpc-js` 1.9.16 — GHSA-m9gg-hp2v-232j (high: "getAuthContext can return unauthorized certificates as though they were authorized") and GHSA-f596-whhp-79r4 (low: error messages sent to the client) — reported again through `@firebase/firestore`, `@firebase/firestore-compat` and `firebase`. `@grpc/grpc-js` is required only by `@firebase/firestore`, and only its Node builds (`index.node.cjs.js`, `common-…node.cjs.js`, `pipelines.node.cjs.js`) use it; Firestore's React Native entry (`dist/index.rn.js`) does not mention it, the advisories concern a gRPC server, and the app does not import Firestore yet. **Not fixed:** npm's only suggestion is `firebase` 9.14.0, a downgrade by four major versions (see the Phase 1 test report). To be re-checked in F2's Android bundle check (no `grpc` in the bundle) and when Firestore is first used (F5). `npx expo install --check` reports the same five packages behind the latest SDK 58 patch releases as on 18 November (§7.6) — none caused by this install; not updated in F2. (The 18 November audit of the same committed lockfile reported 81 findings; the lockfile did not change, so the difference is presumably in npm's advisory data — not verified.)

**Android bundle after F2 (19 November 2026, step 10):** `npx expo export --platform android --source-maps --clear` passes; Hermes bundle 4.1 MB (5.3 MB earlier the same day, when the Supabase client was still bundled). Its source map lists 1,609 modules: Firebase's React Native auth build (`@firebase/auth/dist/rn/index.js` and its chunk), `@firebase/app`, `@firebase/component`, `@firebase/logger`, `@firebase/util` and `idb` (used by `@firebase/app` only when IndexedDB exists, which it does not on the phone) — and **no** `@firebase/firestore`, `@grpc/*` (so the four high audit findings above do not reach the app), analytics, messaging, installations, performance, remote-config or `@supabase/*`.

**Firestore in use (F6–F7, 20 November 2026, D-113):** no package added or changed — Cloud Firestore comes with `firebase` 13.1.0 (`@firebase/firestore` 4.19.0); `package-lock.json` unchanged. `npx expo export --platform android --source-maps` passes: Hermes bundle 6.5 MB, 1,634 modules, with Firestore's React Native build (`@firebase/firestore/dist/index.rn.js` and its chunk) and **no** `@grpc/*` (the four high audit findings still do not reach the app), `@supabase/*`, analytics or messaging. Jest maps `firebase/firestore` to Firestore's CommonJS browser build (`dist/index.cjs.js`), because its React Native build is an ES module Jest does not transform. Google sign-in (F11) would need a native module and a development build; it is not installed (D-117).

**`@supabase/supabase-js` uninstalled (19 November 2026, F2 step 12):** `npm uninstall @supabase/supabase-js --no-audit --no-fund` (the flags only skip npm's own audit and funding reports) removed 8 packages — `@supabase/supabase-js`, `auth-js`, `functions-js`, `phoenix`, `postgrest-js`, `realtime-js`, `storage-js` and `iceberg-js`; no other lockfile entry changed version and none was added. Afterwards `npm ls --offline` passes, `npm run check` passes (108 suites, 1,803 tests), the Android bundle keeps the same content hash in its name (`entry-4ba3a47b…`, 4.1 MB — Supabase was not in it), and `npm audit --package-lock-only` reports the same 31 findings as before (27 moderate, 4 high). npm printed an `allow-scripts` notice: `@firebase/util`, `@parcel/watcher` (a Jest dependency through `jest-haste-map`) and `protobufjs` have install scripts "not yet covered by allowScripts". It is a notice about npm's new script policy, not a failure; no script was needed for the uninstall, and `npm approve-scripts` was not run.

### 7.8 Phase 8 SDK 58 patch updates (25 November 2026, D-127)

| Package | Installed | How |
|---|---|---|
| expo · expo-file-system · expo-router · expo-sqlite · jest-expo (updated, not added) | 58.0.26 · 58.0.14 · 58.0.32 · 58.0.18 · 58.0.15 (from 58.0.25 · 58.0.13 · 58.0.31 · 58.0.17 · 58.0.14; all published 17 November 2026, eight days before the update) | `npx expo install --fix` — the versions SDK 58 expects, which `expo-doctor` in CI on PR #15 reported as missing (19/20). `package.json` ranges change for `expo`, `expo-router`, `expo-sqlite` and `jest-expo`; `expo-file-system` stays `~58.0.13`, which 58.0.14 satisfies (the lockfile has 58.0.14). Two earlier attempts the same day failed on npm network errors (`ECONNRESET`) and were undone (`package.json` restored; `node_modules` checked against the lockfile and `npm run check` passed). The third, with `npm_config_fetch_retries=5` for that run only, passed. |

**What changed in `package-lock.json`:** 26 entries changed version; none added or removed; all from `registry.npmjs.org`. Besides the five: Expo's tooling (`@expo/cli` 58.1.20 → 58.1.21, `@expo/router-server`, `@expo/metro-config` 58.0.22 → 58.0.23, `babel-preset-expo` 58.0.25 → 58.0.26, `@expo/ws-tunnel` 2.0.1 → 2.1.0) and small dependencies (`noxcturnal` 0.1.12 → 0.1.14 and its platform builds, Expo's own transform runtime used by `@expo/metro-config`, MIT, no install script; `ws`, `node-forge`, `postcss`, `source-map-js`, `fetch-nodeshim`, `multitars`, `@babel/plugin-transform-export-namespace-from`). **What the patches change (Expo's changelogs, `sdk-58` branch):** `expo-file-system`: Android `File.copy` / `File.upload` fixes for `content://` sources (the exports use neither); `expo-router`: NativeTabs and iOS fixes (not used), a fix for redirects to group tabs, and screens no longer render again when navigated to with the same params; `expo-sqlite`: web only; `jest-expo`: `@expo/ui` mocks; `expo`: an iOS development-server fix and the tooling above.

`npx expo install --fix` added the `"expo-sqlite"` config plugin to `app.json` again; it was **not kept** (as in §7.3, D-59): without options it changes nothing. Checks after updating: `npx expo install --check` — *Dependencies are up to date*; `npx expo-doctor@1.21.6` (the CI version) — *20/20 checks passed*, also without the plugin entry; `npm run check` — 133 suites, 2,247 tests passed, first run (including PERF-3 reload counts, `reloads.test.tsx`); Android bundle (`npx expo export --platform android --clear`) — 1,677 modules (unchanged), Hermes bundle 6.25 MB (6.3 MB before), no `@supabase/*` or `@grpc/*` code; `npm audit --package-lock-only` — 31 findings (27 moderate, 4 high), **the same as before the update** (the 4 high are still the `@grpc/grpc-js` chain of §7.7). npm printed the same `allow-scripts` notice as in §7.7 for packages the update did not touch; `npm approve-scripts` was not run. Device checks P8-D127-01 … 04 (TESTING_STRATEGY.md §7.22) passed in Expo Go on 25 November 2026 (reported by the student).

### 7.9 Phase 8 SDK 58 updates, including `expo` 58.1 (27 November 2026, D-129)

| Package | Installed | How |
|---|---|---|
| expo · expo-file-system · expo-router · expo-sharing · expo-splash-screen · jest-expo (updated, not added) | 58.1.0 · 58.0.15 · 58.0.33 · 58.0.24 · 58.0.15 · 58.0.16 (from 58.0.26 · 58.0.14 · 58.0.32 · 58.0.23 · 58.0.14 · 58.0.15; all published 26 November 2026, one day before the update) | `npx expo install --fix` (11:49:41–12:02:37, exit 0, first attempt) — the versions SDK 58 expects, which `expo-doctor` in CI on PR #15 reported as missing (19/20, run on `593e4ec`). `package.json` ranges change for `expo`, `expo-router`, `expo-sharing`, `expo-splash-screen` and `jest-expo`; `expo-file-system` stays `~58.0.13`, which 58.0.15 satisfies. During the run a second `expo install --fix` process (12:01:07) and an `npm install` (12:02:04) were seen, with a second pass in the output ("Added config plugin: expo-sharing", "changed 1 package"); most likely Expo CLI running itself again after the update — its parent process was not confirmed. All had ended by 12:03:00. |

**What changed in `package-lock.json`:** 22 entries changed version; **none added**; one removed; all from `registry.npmjs.org`. Besides the six: `expo-modules-core` 58.1.0 → 58.2.0, `expo-modules-jsi` 58.0.23 → 58.0.24, `expo-glass-effect` 58.0.5 → 58.0.6, Expo's tooling (`@expo/cli` 58.1.21 → 58.1.22, `@expo/router-server` 58.0.23 → 58.0.24, `@expo/metro-config` 58.0.23 → 58.0.24, `babel-preset-expo` 58.0.26 → 58.0.27, `@expo/config` 58.0.12 → 58.0.13, `@expo/config-plugins` 58.0.13 → 58.0.14, `@expo/fingerprint` 0.21.10 → 0.22.0, `@expo/inline-modules`, `@expo/local-build-cache-provider`, `@expo/metro-file-map`, `@expo/prebuild-config`, `@expo/ws-tunnel` 2.1.0 → 2.1.1) and `agent-cli-detector` 0.1.7 → 0.1.8. **Removed:** `@react-native-masked-view/masked-view` 0.3.2 — `expo-router` 58.0.33 made it an optional peer dependency, needed only for the iOS JS stack's masked back label; nothing in the app uses it. *Correction to the proposal of 27 November 2026:* `expo-modules-cli` 0.5.0 is **not** a new package — it was already in the lockfile before the update.

**What the updates change (Expo's changelogs, `sdk-58` branch, read before installing):** `expo` 58.1.0: the minor change is iOS-only (SwiftPM worklets headers); patches for `expo/fetch` (not used by the app) and split-chunk loading. `expo-modules-core` 58.2.0: iOS prebuild and Android Modules API 2.0 additions, and an Android fix for a shared object wrongly reported as released (`expo-sqlite` and `expo-file-system` use shared objects). `expo-file-system`: `copy()` / `move()` with `overwrite: true` now throw instead of deleting the source, and iOS fixes (the app uses only `Directory`, `File`, `write()` and `delete()` in the cache folder). `expo-router`: several `Stack.Protected` fixes (the app's root stack uses `Stack.Protected` with `redirectTo="/welcome"`), `router` after an Android Activity relaunch, `router.navigate()` with several dynamic segments, `PlatformPressable` exposing its disabled state; NativeTabs, Toolbar, Link and web items are not used. `expo-sharing`: an iPad fix. `expo-splash-screen`: newer config plugins only. `jest-expo`: an `ExpoObserve` mock. Tooling: dev-server, source-map and Metro fixes; Metro's `useWatchman` default becomes `false`; `@expo/cli` names more AI tools in its own CLI telemetry and, when it detects one started it, adds `__expo_disable_fab`, `__expo_disable_auto_launch` and `__expo_disable_onboarding` to the `exp://` address (PC and Expo Go development only).

`npx expo install --fix` added the `"expo-sharing"` config plugin to `app.json`; it was **not kept** (as in §7.3 and §7.8, D-59) — `git checkout -- app.json` after checking it was the only change. Checks after updating (27 November 2026): `npx expo install --check` — *Dependencies are up to date*; `npx --yes expo-doctor@1.21.6` (the CI version) — *20/20 checks passed*, without the plugin entry; `npm run check` — exit 0: typecheck, lint and Prettier pass, 133 suites, 2,247 tests passed, coverage 97.69 % statements, 91.12 % branches, 97.92 % functions, 98.91 % lines (unchanged); Android bundle (`npx expo export --platform android --clear`, exit 0) — 1,676 modules (1,677 for D-127; the one-module difference is not identified), Hermes bundle 6,568,234 bytes (6.26 MiB; the CLI prints "6.6MB"), no `@supabase/` or `@grpc/` code; `npm audit --package-lock-only` — 31 findings (27 moderate, 4 high, 0 critical), **the same as before the update** (the 4 high are still the `@grpc/grpc-js` chain of §7.7). npm printed the same `allow-scripts` notice as in §7.7 and §7.8 (`@firebase/util`, `@parcel/watcher`, `protobufjs`, none touched by the update); `npm approve-scripts` was not run. Device checks P8-D129-01 … 05 (TESTING_STRATEGY.md §7.24): see `docs/test-reports/phase-8.md`, "D-129".

### 7.10 Phase 8 Google sign-in packages (27 November 2026, D-130)

| Package | Installed | How | Notes |
|---|---|---|---|
| `@react-native-google-signin/google-signin` | 17.0.0 (exact) | `npx expo install @react-native-google-signin/google-signin@17.0.0` | MIT; the free "original" edition (a paid "Universal Sign In" edition exists and is not used); released 29 October 2026 (four weeks before); peer `expo >= 52.0.40`; Android uses `play-services-auth` 21.4.0; has an Expo config plugin, **not added to `app.json`** (without options it needs `google-services.json`); not listed in Expo's `bundledNativeModules.json`, so its SDK 58 compatibility is checked by the development build |
| `expo-dev-client` | ~58.0.22 | `npx expo install expo-dev-client` | MIT; Expo's own; the version SDK 58 expects; needed because Expo Go cannot load a new native module |

**What changed in `package-lock.json`:** 8 packages added — the two above and `expo-dev-launcher` 58.1.0, `expo-dev-menu` 58.0.13, `expo-dev-menu-interface` 58.0.2, `expo-json-utils` 58.0.1, `expo-manifests` 58.0.1, `expo-updates-interface` 58.0.1 (all MIT, Expo's own); none changed or removed; all from `registry.npmjs.org`. `npm audit` count unchanged (31: 27 moderate, 4 high); the same `allow-scripts` notice as in §7.7 for packages not touched. Checks after installing: `npx expo install --check` up to date; `npx --yes expo-doctor@1.21.6` 20/20; `npm run check` 134 suites, 2,291 tests; Android export 1,688 modules, Hermes bundle 6,591,992 bytes, no `@supabase/` or `@grpc/` code. **Build tools** (not packages of the project): EAS CLI (`npm install -g eas-cli`) and a free Expo account for cloud builds; this PC has no Java or Android SDK, so local builds (`npx expo run:android`) are not set up.

## 8. Sources (checked 9 November 2026)

- Expo SDK 58 changelog — https://expo.dev/changelog/sdk-58
- How to upgrade to SDK 58 — https://expo.dev/blog/how-to-upgrade-to-sdk-58
- Expo SQLite (SDK 58) — https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/
- Expo Router — https://docs.expo.dev/versions/latest/sdk/router/
- Unit testing with Jest (Expo) — https://docs.expo.dev/develop/unit-testing/
- react-native-gifted-charts — https://github.com/Abhinandan-Kushwaha/react-native-gifted-charts
- React Hook Form resolvers — https://www.npmjs.com/package/@hookform/resolvers
- Node.js SQLite module — https://nodejs.org/api/sqlite.html
- Expo SDK reference (SDK ↔ React Native ↔ React versions) — https://docs.expo.dev/versions/latest/
- React Native Testing Library v14 migration guide — https://oss.callstack.com/react-native-testing-library/docs/start/migration-v14
- React Native Testing Library releases (v14.1.0: React 19.3 + test-renderer 1.3) — https://github.com/callstack/react-native-testing-library/releases
- Expo plans and billing — https://docs.expo.dev/billing/plans/
