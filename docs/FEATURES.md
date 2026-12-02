# Features

> **Project:** Hisaab — *Every rupee, accounted for.*
> **Document status:** Phase 0 — Draft for supervisor review

This catalogue explains every proposed feature: its purpose, complexity, dependencies, and release decision. Detailed, testable requirements are in [SCOPE_AND_REQUIREMENTS.md](SCOPE_AND_REQUIREMENTS.md).

**Release key:** ✅ **MVP** (Version 1) · 🟡 **Stretch** (Version 1 only if time allows) · ⏭️ **Future** (after Version 1) · ❌ **Excluded**

**Complexity:** Low (≤ 1 day) · Medium (2–4 days) · High (≥ 1 week) — rough estimates for a student developer.

---

## 1. Feature summary

| # | Feature | Release | Complexity | Requirements |
|---|---|---|---|---|
| 1 | Welcome screen (first launch) | ✅ | Low | FR-ONB-* |
| 2 | Dashboard | ✅ | Medium | FR-DSH-* |
| 3 | Add / edit / delete transactions | ✅ | Medium | FR-TXN-* |
| 4 | Default categories | ✅ | Low | FR-CAT-01 |
| 5 | Custom categories (create, edit, archive, restore, delete unused) | ✅ | Medium | FR-CAT-02…07 |
| 6 | Transaction history with search, filters, sort | ✅ | Medium | FR-HIS-* |
| 7 | Overall and category monthly budgets with history | ✅ | Medium–High | FR-BUD-* |
| 8 | Budget progress and 80 % / 100 % warnings (in-app) | ✅ | Low | FR-BUD-05, 06 |
| 9 | Reports: income vs. expense, category breakdown, week/month summaries | ✅ | Medium | FR-REP-01…07 |
| 10 | Theme: Light / Dark / System | ✅ | Low–Medium | FR-SET-01 |
| 11 | Settings, About, Reset all data | ✅ | Low | FR-SET-02…04 |
| 12 | Development-only Diagnostics screen (database self-tests on device) | ✅ (dev builds only) | Low–Medium | Testing, D-28 |
| 13 | CSV export and share | 🟡 | Low–Medium | FR-SET-05 |
| 14 | Spending trend line chart | 🟡 | Low | FR-REP-08 |
| 15 | PDF report export | ⏭️ | Medium–High | — |
| 16 | Backup and restore | ✅ Phase 8 (D-97) | High | FR-BAK-01 |
| 17 | Recurring transactions | ⏭️ | High | — |
| 18 | App lock (PIN / biometrics) and database encryption | ⏭️ | Medium | — |
| 19 | Local notifications (budget alerts, reminders) | ⏭️ | Medium | — |
| 20 | Multiple currencies / conversion | ❌ for V1 | High | — |
| 21 | Cloud sync, accounts, backend (email, Google and Apple sign-in) | ✅ Phase 8 (D-97) | High | FR-AUTH-*, FR-SYNC-* |
| 22 | Multi-slide onboarding carousel | ❌ | Low | Replaced by #1 |
| 23 | Separate Transaction Details screen | ❌ | Low | Merged into Edit Transaction |
| 24 | Home month navigation (swipe) with the selected month's figures | ✅ Phase 8 (D-97) | Medium | FR-DSH-08, FR-DSH-09 |
| 25 | UI/UX refresh (original design inspired by professional finance apps) | ✅ Phase 8 (D-97) | To be estimated (Q-P8-10) | FR-UIX-01 |

---

## 2. MVP feature details

### 2.1 Welcome screen
- **Purpose:** First impression; explains the app's value in one screen.
- **Behaviour:** Shown once. **Get Started** sets `onboarding_complete` and opens Home.
- **Dependencies:** Settings storage (Phase 3).
- **Why not a carousel:** Three slides add build and test effort but no information the user needs.

### 2.2 Dashboard (Home tab)
- **Purpose:** Answer "Where do I stand?" in one glance.
- **Content:** Balance card · this month's income and expense cards · overall budget snapshot · 5 recent transactions · floating Add button.
- **Dependencies:** Transactions (Phase 3), Budgets (Phase 5 — the snapshot shows a "Set a budget" prompt until then).

### 2.3 Transactions
- **Purpose:** The core of the app — fast, reliable recording.
- **Fields:** type, amount, category, date, note.
- **Rules:** positive amount up to Rs 99,999,999.99 with ≤ 2 decimals; date from 1 Jan 2000 to today; note ≤ 200 characters; category type must match transaction type.
- **Edit and delete:** Tapping any transaction opens the Edit form, which also contains **Delete** (with confirmation). A separate read-only Details screen is unnecessary.
- **Dependencies:** Database, categories, validation.

### 2.4 Categories
- **Purpose:** Make spending patterns meaningful.
- **Defaults:** seeded on first launch (see §3).
- **Custom categories:** name (1–30 characters, unique per type), type (fixed after creation), icon from a curated set of 24 (listed in D-60), colour from a curated palette of 12.
- **Archive instead of delete:** categories in use are archived, not deleted, so history and reports stay complete.
- **Deletion rules:**
  - Categories used by any transaction, or with budget history (D-53), **cannot be deleted**; they can only be archived.
  - **Unused custom categories** may be deleted.
  - **Default categories can never be deleted** (they can be archived).
- **Dependencies:** Database (Phase 3); management UI (Phase 4).

### 2.5 Transaction history (Transactions tab)
- **Purpose:** Find and review any past transaction.
- **Capabilities:** grouped by date with daily totals; search; filter by type, category, and date range; sort by date or amount; combinable filters with a "Clear all" action.
- **Dependencies:** Transactions, categories.

### 2.6 Budgets (Budgets tab)
- **Purpose:** Help users spend within limits they choose.
- **Model:** monthly **repeating** limits — set once, they apply to every following month until changed. Changes take effect from the current month; past months keep the limits that applied at the time (see [DATABASE_DESIGN.md §5](DATABASE_DESIGN.md#5-budget-history-model)).
- **Display:** overall budget card; list of category budgets with progress bars; status label and colour; month navigation to view past months (read-only).
- **Warnings:** shown inside the app (status chip, colour, Home snapshot). No push notifications in Version 1.
- **Dependencies:** Transactions, categories.

### 2.7 Reports (Reports tab)
- **Purpose:** Show patterns, not just numbers.
- **Content:** Week/Month toggle with previous-period navigation; totals (income, expenses, net); income-vs-expense bar chart; daily expense bars (week view); category donut and ranked list.
- **Dependencies:** Transactions, categories, chart library.

### 2.8 Settings and About
- **Theme:** Light / Dark / System.
- **Manage Categories:** entry point to category management.
- **Reset all data:** two-step confirmation; keeps the theme.
- **About:** version, purpose, technologies, acknowledgements, and a plain-language data-storage notice.
- **Not included:** currency selection (PKR only, decision D-08), budget threshold setting (fixed thresholds, D-23).

### 2.9 Diagnostics (development only)
- **Purpose:** Run database self-tests on the real phone using the real `expo-sqlite` (migrations, constraints, triggers, budget queries) against a separate temporary database file.
- **Visibility:** reachable from Settings only in development mode (`__DEV__`); excluded from release builds. It is a testing tool, not a user feature.

---

## 3. Default categories

| Type | Name | Icon (Ionicons) | Colour token |
|---|---|---|---|
| Expense | Food & Groceries | `fast-food-outline` | `cat.orange` |
| Expense | Transportation | `car-outline` | `cat.blue` |
| Expense | Shopping | `bag-handle-outline` | `cat.pink` |
| Expense | Education | `school-outline` | `cat.indigo` |
| Expense | Bills & Utilities | `receipt-outline` | `cat.amber` |
| Expense | Healthcare | `medkit-outline` | `cat.red` |
| Expense | Entertainment | `film-outline` | `cat.purple` |
| Expense | Personal Care | `sparkles-outline` | `cat.teal` |
| Expense | Other Expense | `ellipsis-horizontal-circle-outline` | `cat.slate` |
| Income | Salary | `briefcase-outline` | `cat.green` |
| Income | Freelancing | `laptop-outline` | `cat.cyan` |
| Income | Allowance | `wallet-outline` | `cat.lime` |
| Income | Other Income | `add-circle-outline` | `cat.slate` |

Notes:
- "Other" is split into **Other Expense** and **Other Income** because every category has one type.
- **Allowance** is included because students are the primary target users.
- Icon names are checked against the installed `@expo/vector-icons` version in Phase 2; any missing name is replaced by the nearest equivalent and this table is updated.
- Colour token values are defined in [UI_UX_AND_BRANDING.md §3.4](UI_UX_AND_BRANDING.md#34-category-colours).

---

## 4. Stretch features

| Feature | Plan | Libraries |
|---|---|---|
| CSV export | Settings → Export CSV → generates `penny-pilot-transactions-YYYY-MM-DD.csv` (D-124; until then `hisaab-transactions-…`) (date, type, category, amount in rupees, note) → Android share sheet. Values are escaped to prevent spreadsheet formula injection. Implemented in Phase 7 (D-94): UTF-8 with BOM, RFC 4180, amounts as plain decimals (`1250.50`). | `expo-file-system`, `expo-sharing` (both included in Expo Go for SDK 58; phone check P7-05 in Phase 7) |
| Trend line | 6-month line of total expenses on the Reports tab. Implemented in Phase 7 (D-95): Month view, the six months ending with the selected month; not interactive. | Same chart library |

## 5. Future versions (not in Version 1)

| Feature | Why later |
|---|---|
| PDF export | Layout and generation effort is high relative to value. |
| Recurring transactions | Needs scheduling, catch-up for missed dates, and editing rules for a series. |
| App lock + encryption | Encryption (SQLCipher) requires a development build instead of Expo Go; app lock without encryption gives limited real protection. |
| Notifications | In-app warnings cover the need for Version 1. |
| Multiple currencies | Would require per-transaction currency and exchange rates to avoid misrepresenting values. |

