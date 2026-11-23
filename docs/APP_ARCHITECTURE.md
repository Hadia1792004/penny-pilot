# Application Architecture

> **Project:** Hisaab — *Every rupee, accounted for.*
> **Document status:** Phase 0 — Draft for supervisor review

---

## 1. Overview

Hisaab is a single, offline mobile application. There is no server. The app is organised in **layers**, and each layer talks only to the layer directly below it. This keeps business rules testable without a phone and keeps screens simple.

```mermaid
flowchart TD
    UI["Screens and components<br/>(app/, src/components/)"] --> Hooks["Feature hooks<br/>(src/features/*/hooks)"]
    Hooks --> Services["Services: business logic<br/>(src/features/*/services, src/lib/)"]
    Services --> Repos["Repositories: SQL<br/>(src/db/repositories/)"]
    Repos --> Client["DbClient interface<br/>(src/db/client.ts)"]
    Client --> Expo["ExpoDbClient → expo-sqlite<br/>(app on phone)"]
    Client --> Node["NodeDbClient → node:sqlite<br/>(Jest tests on PC)"]
    UI -.-> Theme["ThemeProvider and tokens<br/>(src/theme/)<br/>UI only: colours, type, spacing"]
    Hooks -.-> Validation["Zod schemas<br/>(src/validation/)<br/>shared input rules"]
    Services -.-> Validation
```

Dotted arrows show **cross-cutting helpers** used by a layer; they are not extra layers and do not change the layered flow above.

| Helper | Used by | Responsibility | Must not |
|---|---|---|---|
| **ThemeProvider and tokens** (`src/theme/`) | Screens and components | Resolve the active theme (Light / Dark / System) from the saved setting and the phone's colour scheme; provide semantic colours, typography, spacing, and radius tokens through `useTheme()`; keep the status bar and navigation colours in step with the theme | Read or write transactions, categories, or budgets; contain business rules. (Saving the theme choice goes through the normal hook → service → repository path for settings.) |
| **Zod schemas** (`src/validation/`) | Hooks (form validation through `zodResolver`) and services (re-validation before any write) | Define the input rules for each entity once — required fields, formats, lengths, amount and date limits — and the TypeScript types inferred from them; produce field-level error messages | Query the database. Rules that need stored data (category exists, is active, has the matching type) are checked by **services**; the database constraints are the final safeguard (§6). |

| Layer | Responsibility | Must not |
|---|---|---|
| **Screens** (`app/`) | Layout a screen, connect components to hooks, handle navigation | Contain SQL or money arithmetic |
| **Components** (`src/components/`) | Reusable, mostly presentational UI | Access the database |
| **Hooks** | Load data for a screen, expose actions (`addTransaction`), loading/error state, refresh after changes | Build SQL strings |
| **Services** | Business rules: balance, budget status, report aggregation, validation orchestration | Import React or UI code |
| **Repositories** | Parameterised SQL for one table/aggregate; map rows to typed objects | Contain UI text or business decisions |
| **DbClient** | Minimal async database API (run, getFirst, getAll, exec, withTransaction) | Know about tables |
| **lib/** | Pure helpers: money parse/format, date ranges, ids | Have side effects |

## 2. Folder structure (planned)

```
hisaab-expense-tracker/
├── app/                          # Expo Router screens (see UI_UX_AND_BRANDING.md §4.3)
├── assets/                       # App icon, adaptive icon, splash image
├── src/
│   ├── components/
│   │   ├── ui/                   # Button, Card, TextField, AmountInput, SegmentedControl,
│   │   │                         # Chip, ProgressBar, EmptyState, ErrorBanner, Toast, Sheet, Dialog
│   │   └── common/               # TransactionRow, CategoryTile, BudgetRow, SectionHeader
│   ├── features/
│   │   ├── transactions/         # components/, hooks/, services/
│   │   ├── categories/
│   │   ├── budgets/
│   │   ├── reports/
│   │   └── settings/
│   ├── db/
│   │   ├── client.ts             # DbClient interface
│   │   ├── expoClient.ts         # expo-sqlite adapter
│   │   ├── migrations/           # 001_initial.ts, index.ts (ordered list)
│   │   ├── migrate.ts            # migration runner
│   │   ├── seed.ts               # default categories and settings
│   │   ├── errors.ts             # database error → user message mapping
│   │   └── repositories/         # transactionRepository.ts, categoryRepository.ts, ...
│   ├── lib/
│   │   ├── money.ts              # parseAmountToMinor, formatMinor
│   │   ├── dates.ts              # today, month/week ranges, display labels
│   │   └── budgetStatus.ts       # status from spent/limit
│   ├── validation/               # Zod schemas: transaction, category, budget, settings
│   ├── theme/                    # colors.ts, tokens.ts, fonts.ts, useTheme.ts, ThemeProvider.tsx, navigationTheme.ts
│   ├── providers/                # AppProviders, DataVersionProvider, ToastProvider
│   ├── constants/                # default categories, icon list, limits, Phase 2 sample data
│   ├── dev/                      # Diagnostics self-tests (development only)
│   ├── test/                     # Test helpers (root providers, touch events); used only by tests
│   └── types/                    # Shared TypeScript types
├── __tests__/                    # Or co-located *.test.ts(x) files (decided in Phase 1)
│   └── db/                       # Real-SQLite tests (node:sqlite adapter lives here)
├── docs/                         # Project documentation
├── app.json                      # Expo configuration
├── package.json
├── tsconfig.json
└── README.md
```

Naming: components and screens `PascalCase.tsx`; hooks `useSomething.ts`; other files `camelCase.ts`; constants `UPPER_SNAKE_CASE`; database columns `snake_case` mapped to `camelCase` in TypeScript.

## 3. Key flows

### 3.1 App start

```mermaid
sequenceDiagram
    participant OS as Android
    participant Root as Root layout
    participant DB as Database (DatabaseProvider)
    participant Nav as Router
    OS->>Root: Launch (native splash visible)
    Root->>Root: Load Inter fonts
    Root->>DB: Open hisaab.db, set PRAGMAs, run pending migrations
    DB-->>Root: Ready (or error)
    Root->>DB: Read settings (theme, onboarding_complete)
    Root->>Nav: Route to Welcome or Home
    Root->>OS: Hide splash
```

If opening or migrating fails, the root shows a full-screen database error view with **Try again** instead of the normal navigation.

**Implementation (Phase 3, D-57):** `DatabaseProvider` (inside `ThemeProvider` in `app/_layout.tsx`) opens `hisaab.db` with `openDatabaseAsync`, runs `openExpoDb` (PRAGMAs) and `runMigrations`, then renders the app. While it opens, it renders nothing, so the splash stays. On failure it closes the connection, logs the details with `console.error` in development only, and renders `DatabaseErrorView` (UI_UX_AND_BRANDING.md §5.1); **Try again** opens it again, with a spinner on the button. The root layout hides the splash when the database is ready or has failed. A database written by a newer app version (`SchemaVersionError`) shows the same view. `SQLiteProvider` is not used: it reports errors while rendering, has no retry, leaves the connection open when initialisation fails, and would expose the raw database. Then `ThemeSettingProvider` reads and applies the saved theme (Phase 7, D-91; a missing, invalid or unreadable value means System), `OnboardingProvider` reads `onboarding_complete`, and the root stack's `Stack.Protected` guards show Welcome or the app; the splash hides only after that (D-58). A failed read shows the same error view. **Since D-122** the theme and onboarding are read from the device database, and `ProfileDatabaseProvider` (inside `AuthProvider` and `ToastProvider`) waits for the saved session, opens the profile's file (§4) and only then mounts `SyncProvider` and the root stack.

### 3.2 Add a transaction

1. Form (React Hook Form + Zod) validates input; `amount` is parsed to paisa.
2. Hook calls `transactionService.create(input)`.
3. Service checks business rules (date not in future; category exists, is active, and has the same type).
4. Repository runs a parameterised `INSERT`.
5. Database constraints and triggers check again.
6. On success the hook bumps a **data version** counter in `DataVersionProvider`; screens that display data reload when the version changes (FR-DSH-07).
7. UI shows a toast and closes the modal. On failure, a mapped, friendly error is shown and input is kept.

### 3.3 Change a budget

1. User edits the budget for the **current month** only.
2. `budgetService.setBudget(categoryId | null, amountMinor)` upserts a record with `effective_month = currentMonth`.
3. Budgets screen re-reads limits with the "latest record ≤ month" query and spending totals for that month, then computes status with `budgetStatus()`.

## 4. Database access design

```ts
// Finalised in Phase 3 (D-55) — src/db/client.ts
type SqlValue = string | number | null;
type SqlParams = readonly SqlValue[]; // positional `?` only

interface DbClient {
  run(sql: string, params?: SqlParams): Promise<{ changes: number; lastInsertRowId: number }>;
  getFirst<T>(sql: string, params?: SqlParams): Promise<T | null>;
  getAll<T>(sql: string, params?: SqlParams): Promise<T[]>;
  exec(sql: string): Promise<void>;
  withTransaction<T>(work: (tx: DbClient) => Promise<T>): Promise<T>;
}
```

- **One database file per profile (D-122):** `hisaab.db` is the device database (theme, onboarding, never renamed); its records belong to the account in its `sync_state.account_uid`, or to the guest when there is none. When it belongs to an account, the guest uses `hisaab-guest.db`; every other account uses its own `hisaab-account-<uid>.db`, created empty. The rules are pure functions in `src/db/profileDatabase.ts`. Nothing is copied between files, so the guest and each account only ever see and sync their own records. The Diagnostics screen uses a separate `hisaab_selftest.db` that is deleted after each run. *(Until D-122: one file, `hisaab.db`.)*
- **Two connections at most.** `DatabaseProvider` (`src/providers/DatabaseProvider.tsx`, D-57) opens `hisaab.db` and gives it only to the settings providers (`useDeviceSettings()`: theme, onboarding, the profile notice) and to `ProfileDatabaseProvider`. `ProfileDatabaseProvider` (D-122) opens the profile's file — or reuses the device connection when the profile is `hisaab.db` — and provides it as `useDb()`, the only database screens, hooks, exports, Reset all data and the sync receive. A lint rule (`eslint.config.js`) allows the device database's internals only there. Repositories receive the `DbClient` (dependency injection), which is what allows the same repository code to run against `node:sqlite` in tests.
- **Switching profiles (sign-in, sign-out, account deletion):** a blocking loading view replaces every screen → wait for any hold (account deletion, and a running sync for its whole run, network included) and for every query still running (`trackClient`) → close the old connection → open the new file, check its owner and deletion markers **before** migrating (a refused file is not changed) → migrate with its own pre-migration copy → mount the screens again and land where the action asked (Settings, Home or Welcome). A file that cannot be opened or may not be shown gets a recovery view (**Try again**, **Log out**); the old profile's screens are already gone. The sync runs only for an account on its own file.
- **Sync gate (D-123):** every opened profile database has one `SyncGate` (`src/features/sync/services/syncGate.ts`), made with the connection in `ProfileDatabaseProvider` and passed out as `useProfile().syncGate`; it outlives `SyncProvider`, which mounts again on every switch. `SyncProvider.run()` starts only with `tryBegin()` (one sync at a time) and stops at once while the database has an unfinished account deletion (`getAccountDeletionStage`, status `deletionPending`). Account deletion (`finishAccountDeletion`) and the restore (`keepAccount`) first claim the gate with `tryExclusive()` — one of them at a time; a second one (another tap, or Keep my account after leaving Delete account with Back while it runs) is refused with "Your account deletion or restore is still running. Wait for it to finish.", before the password is checked, and changes nothing — then call `blockAndDrain()` — wait for a running sync, refuse new ones — and then take the profile hold; the restore does nothing when the stage is already gone (the deletion finished meanwhile); the switch that `deleteUser` causes waits for that hold only, never for the gate, so it cannot deadlock.
- **Transactions** wrap multi-step operations: reset, archive + end budget, migrations.
- **Parameter binding only** — no user input is concatenated into SQL.
- **Typed rows:** each repository maps `snake_case` rows to TypeScript types.

### 4.1 Transaction rules

A multi-step operation must either succeed completely or change nothing (NFR-05). To guarantee this:

1. **One connection, one transaction context.** `withTransaction(work)` passes a transaction-scoped client (`tx`) to `work`. Every repository call that belongs to the operation receives **that `tx`** and uses it. Repositories never reach for the app-wide client, a new connection, or `SQLiteProvider` directly while a transaction is running.
2. **Services take the client as a parameter.** Service functions that write data accept a `DbClient` argument, so one service can call another inside the same transaction by passing `tx` along (e.g. *archive category* → *write budget removal marker*).
3. **No accidental nested transactions.** Calling `withTransaction()` on a `tx` that is already inside a transaction **joins** the existing transaction: it runs `work` with the same `tx` and does not issue a second `BEGIN`. Only the outermost call commits or rolls back. Nested calls never open an independent transaction.
4. **Errors roll back everything.** Any error thrown inside `work` — from validation, a repository, or a database constraint — rolls back the whole operation and is re-thrown to the caller, which shows the mapped error message.
5. **No unrelated queries inside a transaction.** Screen reads are not started from inside `work`. `expo-sqlite`'s standard transaction helper is not exclusive, so queries started elsewhere while it is open could run inside it. Its exclusive helper (`withExclusiveTransactionAsync`, expo-sqlite 58.0.16) was checked in Phase 3 and is **not used**: it opens a second connection and issues `BEGIN` before the work runs, so `PRAGMA foreign_keys` (per connection, and a no-op inside a transaction) would be off. Instead `createDbClient` (`src/db/client.ts`) **serialises all calls on the single connection** with a queue: `withTransaction` runs `BEGIN IMMEDIATE … COMMIT/ROLLBACK`, and any query started meanwhile waits until the transaction ends (D-55). Consequence: code inside `work` must use `tx` — a call on the app-wide client from inside `work` would wait for the transaction and never finish (rule 1). A `tx` used after its transaction ended is rejected.
6. **Covered by tests:** a forced failure in the second step of a multi-step operation leaves no changes (TESTING_STRATEGY DEV-13), and a nested `withTransaction()` call is shown to reuse the outer transaction.

### 4.2 Adapter compatibility (`ExpoDbClient` and `NodeDbClient`)

Both adapters implement the **same `DbClient` interface with the same observable behaviour**, so a repository cannot tell which one it is using. The contract:

| Area | Required behaviour (both adapters) |
|---|---|
| Parameter binding | One documented parameter style is used throughout the project: **positional `?` with an array** (D-55). Each adapter converts it to its library's format if needed. Values bind as: number → INTEGER, string → TEXT, `null` → NULL. `undefined`, `boolean`, `NaN` and `Infinity` are rejected with code `INVALID_PARAM` (booleans are passed as 0/1). |
| Results | Rows are plain objects keyed by column name; SQL NULL becomes `null`; INTEGER values are returned as JavaScript `number` and checked with `Number.isSafeInteger` (no `bigint` leaks into app code). `getFirst` returns `null` when there is no row. `run` returns `changes` and `lastInsertRowId` as numbers. |
| Errors | Library errors are converted into one app error type (`DbError`) with a stable `code`: trigger codes (e.g. `CATEGORY_TYPE_MISMATCH`), `UNIQUE`, `FOREIGN_KEY`, `CHECK`, `NOT_NULL`, `INVALID_PARAM`, or `UNKNOWN`, plus the original message for development logs. Codes are read from the **message text**, because the numeric codes differ (expo-sqlite reports `Error code 19: …`, node:sqlite errcode 787). `src/db/errors.ts` maps these codes to user messages (§7). |
| Transactions | Same semantics as §4.1: commit on success, roll back on any error, nested calls join the outer transaction. |
| Connection setup | Both run the same start-up PRAGMAs (`foreign_keys = ON`, `journal_mode = WAL`) and the same migration runner. |

**Verification:** a shared **adapter contract test suite** checks binding, result shapes, error codes, and transaction behaviour. The same test definitions run:
- against `NodeDbClient` in Jest on the PC, and
- against `ExpoDbClient` on the phone through the development-only Diagnostics screen,

together with the repository tests where practical. Any difference found between the two adapters is fixed in the adapter, never worked around in repositories.

**Implementation (Phase 3, D-55):** one shared core, `createDbClient(driver)` in `src/db/client.ts`, implements every rule above; each library is wrapped by a thin `DbDriver` — `src/db/expoClient.ts` (expo-sqlite) and `__tests__/db/nodeClient.ts` (node:sqlite). The contract cases AC-01 … AC-13 are framework-free, in `src/dev/adapterContract.ts`, so Jest (`__tests__/db/adapterContract.test.ts`) and the Diagnostics screen run the same definitions. Differences found and fixed in the Node adapter: node:sqlite returns rows with a null prototype (copied to plain objects, AC-03), and it enables foreign keys by default (opened with them off, like standard SQLite and expo-sqlite, so the start-up PRAGMA is what turns them on — AC-12, AC-13).

## 5. State management

| State | Where it lives |
|---|---|
| Persistent data (transactions, categories, budgets, settings) | SQLite — the single source of truth |
| Screen data (lists, totals) | Feature hooks (`useState` + effect), reloaded on data-version change or screen focus |
| Theme | `ThemeProvider` (reads setting, listens to system scheme when `system`) |
| Form state | React Hook Form |
| Transient UI (toasts, open sheets, filter selections) | Local component state / small contexts |

No global state library is used (see [TECH_STACK_AND_LIBRARIES.md §3.4](TECH_STACK_AND_LIBRARIES.md#34-evaluated-and-not-selected)).

### 5.1 Data refresh rules

Screens must never show figures that are out of date after a change.

**After a successful write.** When one of the following operations **commits successfully**, the hook that performed it increments the data version in `DataVersionProvider` (once per operation, after the commit). Failed or rolled-back operations do not change the version.

| Operation | Screens that must show updated data |
|---|---|
| Create, edit, or delete a transaction | Home, Transactions, Budgets, Reports |
| Set, change, or remove a budget | Home (budget snapshot), Budgets |
| Create, edit, archive, restore, or delete a category | Add/Edit Transaction (category picker), Manage Categories, Transactions (names, icons, filters), Budgets, Reports, Home (recent transactions) |
| Reset all data | Every data screen |
| Theme change | Not a data change — applied immediately by `ThemeProvider` |

To keep the design simple and safe, every data screen reacts to **any** version change; the table shows which screens are expected to change, and is used for testing.

**How screens reload:**
- A screen that is visible when the version changes reloads immediately.
- A screen that is not visible (another tab, or behind a modal) records the version it last loaded; when it gains focus again (`useFocusEffect`), it reloads if the version has changed.
- While reloading, the screen keeps showing its previous data with a subtle loading indicator instead of a blank screen; if the reload fails, the error banner with **Try again** appears (§7).

**When the app returns to the foreground.** The root layout listens to React Native's `AppState`. When the app becomes `active` again:
1. It recalculates the device's local "today", current week (Monday–Sunday), and current month.
2. If the date has changed since the app was last active — for example after midnight or at the start of a new month — it increments the data version so that Home's monthly totals, "Today/Yesterday" labels, the default transaction date, the Budgets current month, and the Reports default period all move to the new date.
3. If the date has not changed, it still increments the data version once, so any screen left open for a long time reloads its data. Reloads are cheap because totals are calculated in SQL (§9).

Covered by tests: refresh after each operation type, refresh on focus, and the foreground date-change case (using a controllable clock in tests).

**Implementation (Phase 3):** `src/providers/DataVersionProvider.tsx` holds the counter and bumps it when `AppState` returns to `active`; `useTransactionActions` bumps it once after each committed create, edit or delete. Data hooks use `useAsyncData` (`src/features/transactions/hooks/useTransactionData.ts`), which keys each load by data version and local date and, for Home, keeps the previous figures while reloading. Tab screens stay mounted, so a version change reloads Home immediately when a modal closes.

## 6. Validation strategy

| Layer | What it checks | Tool |
|---|---|---|
| Form | Required fields, formats, lengths, amount rules, no future dates — instant feedback | Zod via `zodResolver` |
| Service | Business rules needing data: category exists, active, matching type; budget only for current month | TypeScript + repository look-ups |
| Database | Types (`STRICT`), ranges (`CHECK`), relationships (FK), uniqueness, type-match and other triggers | SQLite |

Schemas live in `src/validation/` and are the single definition of each rule; the database constraints mirror them.

### 6.1 Validation consistency tests

Because the same rule is enforced in more than one layer, the layers must agree. If Zod accepted a value that SQLite rejects, the user would see a confusing error; if Zod rejected a value that SQLite allows, the database would no longer be a reliable safeguard.

- **Shared limits:** numeric limits (maximum amount 9,999,999,999 paisa, note length 200, category-name length 30, earliest date `2000-01-01`) are defined once in `src/constants/` and used by the Zod schemas and the tests. A test checks that the SQL in migration 1 contains the same values.
- **Paired boundary tests:** for each important business rule, automated tests feed the **same boundary values** to (1) the Zod schema or service and (2) the real SQLite database (through `NodeDbClient`), and assert that both accept or both reject each value:

| Rule | Boundary values tested in both layers |
|---|---|
| Amount range | 0, 1, 9,999,999,999, 10,000,000,000; decimal (non-integer) value |
| Transaction date | `1999-12-31`, `2000-01-01`, `2024-02-29`, `2026-02-30`, wrong formats |
| Note | `null`, empty string, 200 characters, 201 characters, leading/trailing spaces |
| Category name | empty, 30 characters, 31 characters, case-only duplicate within a type, same name in the other type |
| Transaction type = category type | Matching and mismatching pairs, on create and on edit |
| Archived category | New transaction with an archived category; editing an existing one that keeps it |
| Category type change, default deletion, used-category deletion | Rejected by service and by database |
| Budget rules | Budget on an income category; duplicate month; `effective_month` formats; amount boundaries |

- **Rules checked only in the app** — "date not in the future" and "budgets only for the current month" depend on the current date, which SQLite `CHECK` constraints cannot use. These are tested at the service level with a controllable clock, and the gap is documented in [DATABASE_DESIGN.md](DATABASE_DESIGN.md).
- These tests run in every phase from Phase 3 onward and block a phase from closing if they fail.

## 7. Error handling

| Situation | Handling |
|---|---|
| Validation error | Inline field messages; form keeps values |
| Known database error (trigger code, UNIQUE, FK) | Mapped to a friendly message by `src/db/errors.ts` |
| Unknown database error | Generic message "Something went wrong. Please try again."; details logged with `console.error` in development only |
| Data load failure on a screen | Error banner with **Try again**; no misleading numbers shown |
| Database cannot open / migration fails | Full-screen error view at startup |
| Unexpected render error | Root error boundary (Expo Router's `ErrorBoundary` export) with a restart prompt |

The app never shows raw SQL errors or stack traces to the user.

**Implementation (Phase 3, task 11):** `src/db/errors.ts` — `userMessage(error, fallback)` maps the codes of `DbError` and of the services (which use the same names for the same causes) to the DATABASE_DESIGN.md §11 messages and otherwise returns the screen's fallback; `logError` writes the code and library detail with `console.error` in development builds only.

## 8. Theming

- `src/theme/tokens.ts` defines spacing, radius, typography, icon sizes, and the minimum touch target.
- `src/theme/colors.ts` defines both semantic colour sets (`lightColors`, `darkColors`) from [UI_UX_AND_BRANDING.md §2.1](UI_UX_AND_BRANDING.md#21-colour--light-and-dark-themes) in one file (D-37), together with the category colours (§3.4, `lightCategoryColors`, `darkCategoryColors`), which also have a light and a dark value. Category colours are kept apart from the text colour tokens because they are never used for text (D-38).
- `src/theme/navigationTheme.ts` maps the tokens onto the navigation library's theme.
- `ThemeProvider` (root layout) resolves the active theme and `useTheme()` reads it; `useTheme()` throws if used outside the provider. It holds the `system | light | dark` preference (Phase 7, D-91): System follows the phone's colour scheme, Light and Dark override it, and `useThemePreference()` applies a new choice. The saved setting is read by `ThemeSettingProvider` and saved by the settings feature (`useThemeSetting`), so `src/theme/` itself never touches the database.
- Components read colours only from `useTheme()`; the status bar and navigation theme follow the active theme.

## 9. Performance considerations

- Transaction history uses a virtualised `SectionList` (or `FlatList`) with stable keys and memoised rows.
- Totals and groupings are calculated in SQL (`SUM`, `GROUP BY`) rather than loading all rows into JavaScript.
- Indexes on `date`, `(category_id, date)` and `(type, date)` support the main queries.
- Search is debounced (~300 ms).
- Verified in Phase 9 (D-98) with 1,000+ seeded transactions (NFR-03).

## 10. Security and privacy

- No network requests, analytics, or third-party SDKs that send data.
- No secrets exist in Version 1; `.env` files are ignored by Git in case any are added later.
- Parameterised SQL; validated input; database not described as encrypted (see [DATABASE_DESIGN.md §10](DATABASE_DESIGN.md#10-data-protection-persistence-and-limitations)).
- Diagnostics code is only reachable when `__DEV__` is true.

## 11. Build and runtime environments

| Environment | How it runs | Used for |
|---|---|---|
| Development | `npx expo start` → Expo Go on the phone | Daily development and manual testing |
| Test | `npm test` (Jest) on the PC | Automated unit, component, and database tests |
| Release | EAS Build → signed APK installed on the phone | Final acceptance testing and delivery |
