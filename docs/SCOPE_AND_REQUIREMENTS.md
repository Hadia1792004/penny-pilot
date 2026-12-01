# Scope and Requirements

> **Project:** Hisaab — *Every rupee, accounted for.*
> **Document status:** Phase 0 — Draft for supervisor review

Requirement priority uses **MoSCoW**: **Must** (required for Version 1), **Should** (important, planned for Version 1), **Could** (stretch goal), **Won't** (explicitly excluded from Version 1).

Each requirement has an ID that is referenced by test cases in [TESTING_STRATEGY.md](TESTING_STRATEGY.md).

---

## 1. Definitions

| Term | Meaning |
|---|---|
| Transaction | One income or expense record. |
| Type | `income` or `expense`. |
| Category | A label for transactions. Every category has exactly one type. |
| Archived category | A category hidden from pickers for new transactions but kept for history. |
| Available balance | Sum of all income minus sum of all expenses, across all time. |
| Overall budget | A monthly spending limit across all expense categories. |
| Category budget | A monthly spending limit for one expense category. |
| Effective month | The month (`YYYY-MM`) from which a budget value applies. |
| Paisa | 1/100 of a rupee. All amounts are stored as whole paisa. |
| Today | The current date in the device's local time zone. |

## 2. Scope

### 2.1 In scope (Version 1)

- Android application built with React Native, Expo, and TypeScript.
- First-launch Welcome screen.
- Dashboard (Home) with balance, monthly summary, budget snapshot, and recent transactions.
- Create, view, edit, and delete income and expense transactions.
- Default and custom categories (create, edit, archive, restore; delete when unused).
- Transaction history with search, filters, and sorting.
- Overall and per-category monthly repeating budgets, with history preserved.
- Reports: income vs. expense, category breakdown, weekly and monthly summaries.
- Settings: theme (Light/Dark/System), manage categories, reset all data, About.
- Local, offline storage in SQLite.
- Automated tests and manual testing on a physical Android phone.
- **Added by D-97 (Phase 8):** user accounts (email, Google and Apple sign-in, logout, account deletion), cloud-backed storage and synchronisation across reinstalls and devices, backup and restore, Home month navigation, a UI/UX refresh and performance-conscious loading (§3.9 – §3.12).
- **Added by D-135 (1 Dec 2026):** publication on Google Play, approved by the supervisor (reported by the student).

### 2.2 Stretch (only if time allows after all Must/Should items pass)

- Export transactions to CSV and share the file.
- Spending trend line chart.

### 2.3 Out of scope (Version 1)

App lock / biometrics · database encryption · multiple currencies or currency conversion · recurring or scheduled transactions · future-dated transactions · push or local notifications · PDF export · iOS testing and release · Urdu or other languages · shared/household budgets · receipt photos · bank/SMS import. *(Play Store publication was listed here until D-135, 1 Dec 2026.)*

### 2.4 Constraints

| ID | Constraint |
|---|---|
| CON-1 | Development on Windows 10 with VS Code; no Android emulator assumed. |
| CON-2 | Testing on a physical Android phone, using Expo Go wherever possible. |
| CON-3 | Only libraries compatible with the selected Expo SDK and Expo Go are used, unless a change is approved. |
| CON-4 | Individual student project with a fixed academic timeline. |
| CON-5 | No paid services are required. (EAS Build free tier is used for the final APK.) |

### 2.5 Assumptions

- The phone runs a version of Android supported by the selected Expo SDK (verified in Phase 1).
- The phone and development PC can connect over the same network, a mobile hotspot, or an Expo tunnel.
- A user tracks only their own personal finances, in PKR.

---

## 3. Functional requirements

### 3.1 Onboarding (ONB)

| ID | Requirement | Priority |
|---|---|---|
| FR-ONB-01 | On first launch, the app shows a Welcome screen with the app name, tagline, three short value points, and a **Get Started** button. | Must |
| FR-ONB-02 | After **Get Started**, the Welcome screen is never shown again (including after Reset all data). | Must |
| FR-ONB-03 | On first launch, the database is created and default categories are seeded before any screen that needs data is shown. | Must |

### 3.2 Dashboard (DSH)

| ID | Requirement | Priority |
|---|---|---|
| FR-DSH-01 | Show the **available balance** (all-time income − all-time expenses). A negative balance is shown with the minus sign `−` (U+2212), e.g. `−Rs 500`, in the Balance card's readable `onPrimary` text colour (D-47; the expense colour is unreadable on the card). | Must |
| FR-DSH-02 | Show **total income** and **total expenses** for the current calendar month. | Must |
| FR-DSH-03 | Show the **5 most recent** transactions (by date, then creation time), each tappable to edit. | Must |
| FR-DSH-04 | Show an **overall budget snapshot** for the current month (spent, limit, progress, status) when an overall budget is set; otherwise show a prompt to set one. | Must |
| FR-DSH-05 | Provide a floating **Add** button that opens Add Transaction. | Must |
| FR-DSH-06 | When there are no transactions, show an empty state explaining how to add the first one, including recording existing money as income. | Must |
| FR-DSH-07 | Dashboard figures update immediately after any transaction, category, or budget change. | Must |

### 3.3 Transactions (TXN)

| ID | Requirement | Priority |
|---|---|---|
| FR-TXN-01 | Add a transaction with: type (income/expense), amount, category, date, optional note. | Must |
| FR-TXN-02 | The type defaults to **expense**; the date defaults to **today**. | Must |
| FR-TXN-03 | The category picker shows only **active** categories of the selected type. Changing the type clears the selected category. | Must |
| FR-TXN-04 | Amount must be greater than Rs 0 and at most Rs 99,999,999.99, with at most two decimal places. | Must |
| FR-TXN-05 | Date must be a valid date between 1 January 2000 and today (no future dates). | Must |
| FR-TXN-06 | Note is optional, trimmed, and at most 200 characters; an empty note is stored as no note. | Must |
| FR-TXN-07 | Edit any field of an existing transaction, with the same validation. If the transaction's category is archived, it stays selectable for that transaction. | Must |
| FR-TXN-08 | Delete a transaction only after a confirmation dialog. | Must |
| FR-TXN-09 | A transaction's type must always equal its category's type. This is enforced in validation, in the repository layer, and by the database. | Must |
| FR-TXN-10 | Show clear, field-level error messages; the Save button does not save invalid data. | Must |
| FR-TXN-11 | After a successful save or delete, show brief confirmation feedback and return to the previous screen. | Should |

### 3.4 Categories (CAT)

| ID | Requirement | Priority |
|---|---|---|
| FR-CAT-01 | Seed default categories on first launch (list in [FEATURES.md §3](FEATURES.md#3-default-categories)). | Must |
| FR-CAT-02 | Create a custom category with name, type, icon (from a curated set), and colour (from a curated palette). | Must |
| FR-CAT-03 | Category names are 1–30 characters after trimming and unique per type, ignoring letter case (archived categories included). | Must |
| FR-CAT-04 | Edit a category's name, icon, and colour. The **type cannot be changed** after creation. | Must |
| FR-CAT-05 | Archive and restore categories. Archived categories are hidden from pickers for new transactions but remain visible in history and reports. | Must |
| FR-CAT-06 | Delete a custom category only if no transaction and no budget record uses it (D-53). Default categories cannot be deleted. | Must |
| FR-CAT-07 | Archiving a category with an active budget asks for confirmation and ends that budget from the current month. | Must |

### 3.5 Transaction history (HIS)

| ID | Requirement | Priority |
|---|---|---|
| FR-HIS-01 | List all transactions grouped by date, newest first by default, with a daily net total per group. | Must |
| FR-HIS-02 | Search by note text and category name (case-insensitive, partial match). | Must |
| FR-HIS-03 | Filter by type: All / Income / Expense. | Must |
| FR-HIS-04 | Filter by one or more categories. | Must |
| FR-HIS-05 | Filter by date range: This month, Last month, Last 3 months, All time, Custom range. | Must |
| FR-HIS-06 | Sort by date (newest/oldest) or amount (highest/lowest). | Must |
| FR-HIS-07 | Search, filters, and sort can be combined; active filters are visible and can be cleared in one action. | Must |
| FR-HIS-08 | Show a distinct empty state for "no transactions yet" and "no results for these filters". | Must |
| FR-HIS-09 | The list stays smooth with at least 1,000 transactions. | Should |

### 3.6 Budgets (BUD)

| ID | Requirement | Priority |
|---|---|---|
| FR-BUD-01 | Set, change, or remove a monthly **overall** budget. | Must |
| FR-BUD-02 | Set, change, or remove a monthly budget for any active **expense** category. Income categories cannot have budgets. | Must |
| FR-BUD-03 | A budget repeats every month until it is changed or removed. | Must |
| FR-BUD-04 | Changing or removing a budget takes effect from the **current month**; budget figures for earlier months are not changed. | Must |
| FR-BUD-05 | For each budget, show spent amount, limit, remaining amount (or amount over), and a progress bar for the selected month. | Must |
| FR-BUD-06 | Status: **On track** below 80 %; **Warning** from 80 % up to below 100 %; **Limit reached** at exactly 100 %; **Over budget** above 100 %. Each status has a distinct colour and text label (not colour alone). | Must |
| FR-BUD-07 | Overall budget spending includes all expense transactions in the month, including categories with no category budget. | Must |
| FR-BUD-08 | View budgets for previous months (read-only) using month navigation. | Should |
| FR-BUD-09 | If category budgets total more than the overall budget, show an informational notice (not an error). | Should |
| FR-BUD-10 | Budget amounts follow the same rules as transaction amounts (FR-TXN-04). | Must |

### 3.7 Reports (REP)

| ID | Requirement | Priority |
|---|---|---|
| FR-REP-01 | Toggle between **Week** (Monday–Sunday) and **Month** (calendar month) periods, and move to previous periods; the current period is the latest available. The default selected period is the **current calendar week** (Week view) or **current calendar month** (Month view), determined from the device's local date — even when no transactions exist in that period. | Must |
| FR-REP-02 | Show totals for the selected period: income, expenses, net (income − expenses). | Must |
| FR-REP-03 | Month view: grouped bar chart of income vs. expenses for the selected month and the 5 months before it. | Must |
| FR-REP-04 | Week view: bar chart of daily expenses for the 7 days of the selected week. | Must |
| FR-REP-05 | Category breakdown for the selected period: donut chart plus a ranked list with amount and percentage of total expenses. | Must |
| FR-REP-06 | Chart and list totals exactly equal the corresponding database totals. | Must |
| FR-REP-07 | Show an empty state when the selected period has no data. | Must |
| FR-REP-08 | Spending trend line for the last 6 months. | Could |

### 3.8 Settings (SET)

| ID | Requirement | Priority |
|---|---|---|
| FR-SET-01 | Choose theme: Light, Dark, or System (default System). The choice applies immediately and persists. | Must |
| FR-SET-02 | Open Manage Categories. | Must |
| FR-SET-03 | **Reset all data**: after two confirmations, delete all transactions, budgets, and custom categories and restore default categories to their original state; theme is kept. | Must |
| FR-SET-04 | About screen: app name, version, purpose, technology summary, developer acknowledgement, data-storage notice (not encrypted; uninstalling can delete data). *(The supervisor acknowledgement was removed by D-96, pending supervisor review.)* | Must |
| FR-SET-05 | Export all transactions to a CSV file and open the Android share sheet. Also meets D-97 requirement 11 (user-accessible data export) unless the supervisor asks for more (Q-P8-08). Since D-116 also **Export JSON**: every live category, transaction and budget (device test P8-F10-01 passed, 20 Nov 2026). | Could |

### 3.9 Accounts and authentication (AUTH) — added by D-97

Requirements as given by the supervisor. The provider is **Firebase** — Firebase Authentication and Cloud Firestore (D-108, answering Q-P8-01; it supersedes Supabase, D-104). How each requirement is met still depends on the open decisions Q-P8-02, 05 and 09 ([PROJECT_CONTEXT.md §5.2c](PROJECT_CONTEXT.md#52c-phase-8-scope-17-november-2026)). **Status (20 Nov 2026):** FR-AUTH-01, 04 and 05 are implemented and device-tested on Firebase (D-109 … D-111); FR-AUTH-06 and FR-SYNC-01 … 04 / FR-BAK-01 are implemented with automated tests (D-113 … D-116) — on the Firestore database of D-112 (location `nam5`, United States — Central multi-region, D-125), created on 20 November 2026; their device tests passed the same day; FR-AUTH-02 and 03 are not implemented (D-117, D-118).

| ID | Requirement | Priority |
|---|---|---|
| FR-AUTH-01 | Create an account and sign in with email and password. | Must |
| FR-AUTH-02 | Sign in with Google. | Must (feasibility: Q-P8-09) — **implemented** (D-130, superseding D-117): Google's account picker + Firebase; only in a development or release build, never in Expo Go; checked on the stand-alone `preview` APK on 29 Nov 2026 (P8-D130-02 … 06 passed, student-reported; P8-D130-01 is an Expo Go check, not part of it) |
| FR-AUTH-03 | Sign in with Apple. | Must (feasibility: Q-P8-09) — **deferred** (D-131): needs the paid Apple Developer Program (D-118); the exclusion needs the supervisor's approval |
| FR-AUTH-04 | Email verification and password recovery, where specified. | Must (extent: Q-P8-09) |
| FR-AUTH-05 | Log out. | Must (local data: Q-P8-05, provisionally D-114: the phone's data is kept) |
| FR-AUTH-06 | Delete the account. | Must (local and cloud data: Q-P8-05) — implemented (D-114): the cloud copy and the account are deleted, the phone's data kept; device tests P8-F9-01 … 03 passed (20 Nov 2026) |

### 3.10 Cloud storage and synchronisation (SYNC) — added by D-97

| ID | Requirement | Priority |
|---|---|---|
| FR-SYNC-01 | The user's data is stored in the cloud and kept in sync with the phone. | Must (provider: Cloud Firestore in the United States (`nam5`), D-108, D-125; offline: Q-P8-02) — implemented (D-113, D-115); device tests P8-F7-01, 02, 05, 06 passed (20 Nov 2026) |
| FR-SYNC-02 | Changes made on different phones are combined by a documented conflict rule. | Must (rule: Q-P8-04, provisionally D-113) — implemented; device test P8-F7-04 (two phones) passed (20 Nov 2026); **not repeated on the current code** since D-122 (P8-D122-10 ran without P8-F7-03 and F7-04: one phone, and a reinstall would erase all local data) |
| FR-SYNC-03 | After uninstalling and reinstalling, the user's data returns when they sign in again. | Must (existing data: Q-P8-03, provisionally D-113: merge, **superseded by D-122**: keep local — each profile in its own file, nothing merged; supervisor confirmation pending) — implemented; device test P8-F7-03 (reinstall) passed (20 Nov 2026); repeated on the current code on 25 Nov 2026 as the one-phone variant (temporary slug, test account; TESTING_STRATEGY.md §7.14) — **Pass** (reported by the student; not supported by the PC's Expo logs; rerun pending — note of 26 Nov 2026); **30 Nov 2026:** repeated as a real reinstall of the stand-alone preview APK (TESTING_STRATEGY.md §7.26) — restore **Pass** on exports compared on the PC (14 categories, 7 transactions, 3 budgets returned; nothing duplicated); the renamed-default and deleted-transaction cases and the Home comparison not established |
| FR-SYNC-04 | After signing in on another phone, the user's data is available there. | Must — implemented (D-113); device tests P8-F7-03 (reinstall) and P8-F7-04 (two phones) passed (20 Nov 2026); on the current code P8-F7-03 passed as the one-phone variant (25 Nov 2026; reported by the student; not supported by the PC's Expo logs; rerun pending); **P8-F7-04 not repeated** since D-122 (needs a second phone); 30 Nov 2026: restore after a real reinstall of the preview APK passed on exports compared on the PC (P8-F7-03, §7.26) — a second phone still not tested |

### 3.11 Backup and restore (BAK) — added by D-97

| ID | Requirement | Priority |
|---|---|---|
| FR-BAK-01 | Back up the user's data and restore it. | Must (form: Q-P8-06, provisionally D-116: the cloud copy is the backup; no restore-from-file) — implemented through sync; restore after a reinstall passed (P8-F7-03, 20 Nov 2026); repeated on the current code on 25 Nov 2026 as the one-phone variant (temporary slug, test account) — **Pass** (reported by the student; not supported by the PC's Expo logs; rerun pending — note of 26 Nov 2026); **30 Nov 2026:** restore after a real reinstall of the preview APK **Pass** on exports compared on the PC (P8-F7-03, TESTING_STRATEGY.md §7.26; two of its cases not established, see the Phase 8 test report) |

### 3.12 Home month navigation and UI/UX (DSH, UIX) — added by D-97

| ID | Requirement | Priority |
|---|---|---|
| FR-DSH-08 | Home can move between months by swiping; the same action is also available without a swipe gesture for TalkBack users (NFR-10). Implemented in Phase 8 task 1 (D-100). | Must |
| FR-DSH-09 | Home shows the available balance, income and expenses for the selected month. Implemented in Phase 8 task 1: the current month keeps the all-time balance (BR-01); a past month shows its end-of-month balance (D-100). | Must (Q-P8-07 provisionally answered by D-100) |
| FR-UIX-01 | Improve the UI/UX with an original design inspired by professional finance apps such as Spendee, without copying their name, artwork or layout. | Must (screens and criteria: Q-P8-10) — **in part** (D-119): new Phase 8 screens only; the redesign needs a specification |

---

## 4. Non-functional requirements

| ID | Category | Requirement | Verification |
|---|---|---|---|
| NFR-01 | Usability | A new transaction can be saved within 15 seconds and ≤ 5 taps after opening the app (excluding typing). | Timed manual test |
| NFR-02 | Performance | Cold start to interactive Home in ≤ 3 seconds on the test phone (release build). | Manual timing, Phase 9 (D-98) |
| NFR-03 | Performance | Screens with 1,000 seeded transactions scroll without visible stutter; filters update within 500 ms. | Manual test with seed data |
| NFR-04 | Reliability | No data loss after closing, force-stopping, or restarting the app/phone. | TC-PER-* |
| NFR-05 | Reliability | Multi-step database writes (e.g. reset, archive + end budget) run inside a transaction: all succeed or none do. | DB tests |
| NFR-06 | Accuracy | All money calculations use integer paisa; no floating-point arithmetic on amounts. | Unit tests, code review |
| NFR-07 | Offline | Every feature works with no internet connection, except creating an account, signing in and cloud sync (FR-AUTH, FR-SYNC), which need one; an account is optional (D-104, carried into D-108). | Airplane-mode test |
| NFR-08 | Privacy | No analytics, ads or crash reporting. The app makes network calls only to the approved account and sync provider (Firebase — Firebase Authentication and Cloud Firestore, D-108; it superseded Supabase, D-104), and only after the user creates an account or signs in; without an account no data leaves the device. Session tokens are kept only in Android's encrypted storage. | Code review |
| NFR-09 | Security | No secrets in the repository; database not described as encrypted. | Repository review |
| NFR-10 | Accessibility | Text contrast ≥ 4.5:1 (body) and ≥ 3:1 (large text, icons); touch targets ≥ 48 dp; status never conveyed by colour alone; screen-reader labels on icon-only buttons. | Design checklist |
| NFR-11 | Accessibility | Layouts remain usable with Android font size set to the largest standard step. | Manual test |
| NFR-12 | Consistency | All colours, spacing, radii, and type sizes come from design tokens. | Code review |
| NFR-13 | Maintainability | TypeScript strict mode; ESLint passes with no errors; layered architecture as in [APP_ARCHITECTURE.md](APP_ARCHITECTURE.md). | CI/local checks |
| NFR-14 | Testability | Business logic (money, dates, budgets, aggregation) lives in pure functions with unit tests. | Coverage report |
| NFR-15 | Compatibility | Runs on the student's Android phone via Expo Go during development and as a release APK at delivery. | Device testing |
| NFR-16 | Error handling | Database errors show a friendly message and never crash the app; technical details are logged in development only. | Fault-injection tests |
| NFR-17 | Performance | Data is loaded in a performance-conscious way (D-97 requirement 15). Measurable targets are proposed in Phase 8 and approved before they are verified. | Diagnostics timing, manual test; targets PERF-1 … PERF-6 in D-102 |

---

## 5. Business rules

| ID | Rule |
|---|---|
| BR-01 | Available balance = Σ income − Σ expenses (all time). It may be negative. It represents the net total of all **recorded** income and expenses. If a user enters money they already have as an income transaction, that amount is included in the income totals for the month of the transaction's recorded date. |
| BR-02 | Monthly totals include transactions whose date falls in that calendar month. |
| BR-03 | Budget spent (month M) = Σ expenses dated in M (overall), or Σ expenses dated in M for that category (category budget). |
| BR-04 | Budget limit for month M = the most recent budget record with effective month ≤ M; if that record is a "removed" marker, or no record exists, there is no budget for M. |
| BR-05 | Budget percentage and status are calculated with integers using the threshold formula in [DATABASE_DESIGN.md §6.4](DATABASE_DESIGN.md#64-calculations): warning when `spent ≥ floor((4 × limit + 4) / 5)`, limit reached when `spent = limit`, over budget when `spent > limit`. (Corrected by D-44; the earlier `spent × 100` against `limit × 80` form is superseded.) |
| BR-06 | Only budgets for the current month can be changed. Changes are stored with effective month = current month. |
| BR-07 | A category's type never changes; a transaction's type always equals its category's type. |
| BR-08 | Categories used by a transaction or with budget history cannot be deleted (D-53); default categories cannot be deleted. |
| BR-09 | Transactions cannot be dated in the future or before 1 January 2000. |

## 6. Traceability

Each functional requirement maps to at least one test case in [TESTING_STRATEGY.md §7](TESTING_STRATEGY.md#7-test-cases), and to the phase that delivers it in [DEVELOPMENT_PHASES.md](DEVELOPMENT_PHASES.md).

| Requirement group | Delivered in phase | Test case group |
|---|---|---|
| FR-ONB | 2 (Welcome screen UI), 3 (seeding and first-launch logic) | TC-ONB |
| FR-DSH | 3, completed in 5 (budget snapshot) | TC-DSH |
| FR-TXN | 3 | TC-TXN, TC-VAL |
| FR-CAT | 4 | TC-CAT |
| FR-HIS | 4 | TC-HIS |
| FR-BUD | 5 | TC-BUD |
| FR-REP | 6 | TC-REP |
| FR-SET | 7 | TC-SET |
| FR-AUTH, FR-SYNC, FR-BAK, FR-DSH-08/09, FR-UIX | 8 (D-97, D-98) | To be added to TESTING_STRATEGY.md §7 in Phase 8 |
| NFR | 9 (verified, D-98), throughout (followed) | TC-NFR, TC-PER, TC-UI |
