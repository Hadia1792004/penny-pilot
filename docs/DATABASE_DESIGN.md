# Database Design

> **Project:** Hisaab — *Every rupee, accounted for.*
> **Document status:** Phase 0 — Draft for supervisor review

---

## 1. Why SQLite

| Need | How SQLite (via `expo-sqlite`) meets it |
|---|---|
| Works offline, data persists after restart | File-based database stored in the app's private storage |
| Filtering, sorting, totals by month/category | SQL `WHERE`, `ORDER BY`, `GROUP BY`, `SUM` with indexes |
| Data integrity (relationships, valid values) | Foreign keys, `CHECK` constraints, unique indexes, triggers |
| All-or-nothing multi-step changes | Transactions (`BEGIN … COMMIT / ROLLBACK`) |
| Runs in Expo Go | `expo-sqlite` is included in Expo Go |

**Not needed in Version 1:** a backend or cloud database. All data belongs to one user on one device (decision D-05).

**Not provided:** encryption. The database file is **not encrypted** (see §10).

---

## 2. Entity-relationship diagram

```mermaid
erDiagram
    CATEGORIES ||--o{ TRANSACTIONS : "classifies"
    CATEGORIES |o--o{ BUDGETS : "limits (NULL = overall budget)"

    CATEGORIES {
        INTEGER id PK
        TEXT name
        TEXT type "income or expense"
        TEXT icon
        TEXT color "token name"
        INTEGER is_default
        TEXT default_key "defaults only"
        INTEGER is_archived
        INTEGER sort_order
        TEXT created_at
        TEXT updated_at
    }
    TRANSACTIONS {
        INTEGER id PK
        TEXT type
        INTEGER amount_minor "paisa"
        INTEGER category_id FK
        TEXT date "YYYY-MM-DD"
        TEXT note "nullable"
        TEXT created_at
        TEXT updated_at
    }
    BUDGETS {
        INTEGER id PK
        INTEGER category_id FK "nullable"
        TEXT effective_month "YYYY-MM"
        INTEGER amount_minor "nullable = removed"
        TEXT created_at
        TEXT updated_at
    }
    SETTINGS {
        TEXT key PK
        TEXT value
        TEXT updated_at
    }
```

Relationships:
- One **category** has zero or many **transactions**. Each transaction has exactly one category.
- One **category** has zero or many **budget records** (its history). A budget record with no category is part of the **overall** budget history.
- **Settings** is a stand-alone key–value table.

---

## 3. Conventions

| Topic | Rule |
|---|---|
| Table names | Plural, `snake_case` |
| Primary keys | `id INTEGER PRIMARY KEY` (SQLite row id, auto-assigned) |
| Booleans | `INTEGER` 0/1 with `CHECK (x IN (0, 1))` |
| Money | `amount_minor INTEGER` in **paisa** (§6) |
| Calendar dates | `TEXT 'YYYY-MM-DD'` — the user's local date (§7) |
| Months | `TEXT 'YYYY-MM'` |
| Timestamps | `TEXT` ISO 8601 in UTC, e.g. `2026-11-09T07:15:30.123Z` |
| Strict typing | All tables use SQLite `STRICT` mode, so a value of the wrong type (e.g. a decimal amount) is rejected |
| Text comparison | Category-name uniqueness uses `COLLATE NOCASE` (case-insensitive for English letters A–Z) |
| Connection setup | Every connection runs `PRAGMA foreign_keys = ON` (SQLite leaves foreign keys **off** by default) and `PRAGMA journal_mode = WAL` |

---

## 4. Data dictionary

### 4.1 `categories`

| Field | Type | Key | Required | Validation / rule | Description |
|---|---|---|---|---|---|
| `id` | INTEGER | PK | Yes | Auto | Identifier |
| `name` | TEXT | Unique with `type` | Yes | 1–30 characters, no leading/trailing spaces; unique per type ignoring case | Display name |
| `type` | TEXT | — | Yes | `'income'` or `'expense'`; **cannot change after creation** | Category type |
| `icon` | TEXT | — | Yes | Must be one of the curated icon names (validated in app) | Ionicons name |
| `color` | TEXT | — | Yes | Must be a category colour token, e.g. `cat.blue` (validated in app) | Colour token |
| `is_default` | INTEGER | — | Yes | 0/1; default 0 | Seeded category |
| `default_key` | TEXT | Unique | Only for defaults | Present **if and only if** `is_default = 1` | Stable key (e.g. `food_groceries`) used to restore defaults on reset |
| `is_archived` | INTEGER | — | Yes | 0/1; default 0 | Hidden from pickers for new transactions |
| `sort_order` | INTEGER | — | Yes | Default 0 | Display order |
| `created_at` | TEXT | — | Yes | ISO UTC | Created time |
| `updated_at` | TEXT | — | Yes | ISO UTC | Last change |

### 4.2 `transactions`

| Field | Type | Key | Required | Validation / rule | Description |
|---|---|---|---|---|---|
| `id` | INTEGER | PK | Yes | Auto | Identifier |
| `type` | TEXT | — | Yes | `'income'` / `'expense'`; must equal the category's type | Transaction type |
| `amount_minor` | INTEGER | — | Yes | 1 to 9,999,999,999 (Rs 0.01 to Rs 99,999,999.99) | Amount in paisa, always positive |
| `category_id` | INTEGER | FK → `categories.id` (`ON DELETE RESTRICT`) | Yes | Category must exist; must not be archived when inserting or switching to it | Category |
| `date` | TEXT | — | Yes | Real calendar date `YYYY-MM-DD`, ≥ `2000-01-01`; **not after today** (checked in app — SQLite `CHECK` cannot use the current date) | Transaction date |
| `note` | TEXT | — | No | NULL or 1–200 characters, trimmed | Optional description |
| `created_at` | TEXT | — | Yes | ISO UTC | Created time (tie-breaker for ordering) |
| `updated_at` | TEXT | — | Yes | ISO UTC | Last change |

Income vs. expense is stored in `type`; the amount is always positive. Calculations apply the sign (§6).

### 4.3 `budgets`

| Field | Type | Key | Required | Validation / rule | Description |
|---|---|---|---|---|---|
| `id` | INTEGER | PK | Yes | Auto | Identifier |
| `category_id` | INTEGER | FK → `categories.id` (`ON DELETE RESTRICT`, D-53) | No | NULL = overall budget; otherwise must be an **expense** category | Budget scope |
| `effective_month` | TEXT | Unique with `category_id` | Yes | Exactly `YYYY-MM` (4-digit year, hyphen, 2-digit month `01`–`12`) and a valid calendar month (see §4.3.1) | First month this value applies to |
| `amount_minor` | INTEGER | — | No | NULL, or 1 to 9,999,999,999 | Monthly limit in paisa; **NULL means "budget removed from this month"** |
| `created_at` | TEXT | — | Yes | ISO UTC | Created time |
| `updated_at` | TEXT | — | Yes | ISO UTC | Last change |

Uniqueness: one record per (category, month), and one overall record per month. Because SQLite treats every NULL as distinct inside a normal `UNIQUE` constraint, two **partial** unique indexes are used (§8).

#### 4.3.1 `effective_month` format validation

`effective_month` must be **exactly** `YYYY-MM` — four-digit year, a hyphen, and a two-digit month from `01` to `12` — and must represent a real calendar month. Two layers check this:

| Layer | Rule |
|---|---|
| App (Zod) | Regular expression `^\d{4}-(0[1-9]\|1[0-2])$`, and the value must be the current month (BR-06), so it is always ≥ `2000-01` and never in the future |
| Database | `CHECK (date(effective_month \|\| '-01') IS (effective_month \|\| '-01'))` — SQLite's `date()` returns the same text only for a correctly formatted, valid date, so any other format produces a mismatch and the row is rejected |

Verified against real SQLite (9 November 2026):

| Value | Result |
|---|---|
| `2026-01`, `2026-12`, `2024-02` | Accepted |
| `2026-1`, `2026-13`, `2026-00`, `2026-01-01`, `2026/01`, `202601`, `2026-01 ` (trailing space), `+2026-01`, `12026-01`, `abcd-ef` | Rejected |

Note: the database check accepts any well-formed calendar month, including unrealistic years such as `0000-01` or `1999-12`. The app layer prevents these, because budgets can only be written for the current month. A database-level lower bound (`effective_month >= '2000-01'`) is optional and not added, to keep the approved SQL unchanged.

### 4.4 `settings`

| Key | Allowed values | Default | Meaning |
|---|---|---|---|
| `theme` | `system`, `light`, `dark` | `system` | Theme choice |
| `onboarding_complete` | `0`, `1` | `0` | Whether the Welcome screen has been completed |

Columns: `key TEXT PRIMARY KEY`, `value TEXT NOT NULL`, `updated_at TEXT NOT NULL`. Values are validated in the app with a Zod schema per key.

---

## 5. Budget history model

### 5.1 Problem

Budgets **repeat every month** (D-09), but changing a budget later must **not** change earlier months' figures (student requirement). A single "current limit" per category cannot satisfy both: editing it would silently rewrite history.

### 5.2 Options considered

| Option | Description | Verdict |
|---|---|---|
| A. One current limit per category | Simple, but changes rewrite all past months | ❌ Breaks history |
| B. One row per category per month | Accurate, but every month must be created (manually or by a background job); "repeating" becomes copying | ❌ Complex, error-prone |
| **C. Effective-dated records** | Store a row only when a value **changes**; the limit for any month is the most recent row on or before that month | ✅ **Recommended (D-16)** |

### 5.3 How option C works

- **Set or change** a budget in month *M* → insert a row with `effective_month = M` (or update the existing row for *M*, if the user already changed it this month).
- **Remove** a budget in month *M* → insert/update a row for *M* with `amount_minor = NULL` (a "removed" marker).
- **Read** the limit for month *X* → take the row with the latest `effective_month ≤ X`. If there is no such row, or it is a removed marker, there is no budget for *X*.
- Changes are allowed **only for the current month** (BR-06). Past months are read-only, so history can never be rewritten.

#### 5.3.1 Removal markers (overall and category budgets)

A removal marker is a budget record with `amount_minor = NULL`. It works the same way for **overall** budgets (`category_id IS NULL`) and **category** budgets:

- Because the limit for a month comes from the **latest** record on or before that month, a removal marker at month *M* stops any earlier budget from continuing into *M* and every later month.
- Months before *M* still resolve to the earlier record, so their history is unchanged.
- A budget can be set again later; the new record takes over from its own month.
- If a budget is set and then removed **in the same month**, the upsert overwrites that month's record with the marker. The previous month's budget still ends at *M*.
- The two read queries treat a marker differently, so the app must handle both: the overall query (§8.1) **returns** the marker row with `NULL`; the category query **excludes** markers. In both cases the app treats "row with `NULL`" exactly like "no row" — **no budget for that month**.

Verified against real SQLite (9 November 2026):

| Scenario | Months checked → expected limit | Result |
|---|---|---|
| Overall: set Rs 20,000 in Jan 2026, removed Apr, set Rs 30,000 Jul | Dec 2025 none · Jan–Mar Rs 20,000 · Apr–Jun none · Jul onward Rs 30,000 | Pass |
| Overall: set Rs 40,000 then removed, both in Sep 2026 | Aug Rs 30,000 · Sep onward none | Pass |
| Category: set Rs 8,000 Jan, removed May, set Rs 9,000 Aug | Apr Rs 8,000 · May–Jul none · Aug Rs 9,000 | Pass |

**Example** — Food & Groceries:

| Row | `effective_month` | `amount_minor` | Meaning |
|---|---|---|---|
| 1 | 2026-01 | 800000 | Rs 8,000 from January |
| 2 | 2026-06 | NULL | Budget removed from June |
| 3 | 2026-09 | 1100000 | Rs 11,000 from September |

| Month viewed | Limit |
|---|---|
| Dec 2025 | none |
| Jan–May 2026 | Rs 8,000 |
| Jun–Aug 2026 | none |
| Sep 2026 onward | Rs 11,000 |

### 5.4 Related rules

- **Archiving preserves budget history.** Archiving a category with an active budget writes a removal marker for the archive month (after confirmation; D-21) — in the same database transaction as the archive. No budget records are deleted:
  - From the archive month onward, the category's budget does **not** appear as an active category budget.
  - Past months' Budgets views and reports keep the category's historical budget (limit, spent, status) exactly as it was.
  - Restoring the category does **not** restore the budget automatically; the user sets a new one if wanted.
  - *Verified:* a category with a budget from Feb 2026, archived in Oct 2026, still shows its budget for Sep 2026, shows none for Oct 2026 and later, keeps both budget records, and shows no budget after being restored.
- **Category deletion:**
  - A category used by **any transaction** cannot be deleted — including custom categories with transaction history. The `ON DELETE RESTRICT` foreign key on `transactions.category_id` blocks it; the user can only archive it. *(Verified.)*
  - Default categories can never be deleted (trigger). *(Verified.)*
  - A custom category with **no transactions and no budget history** can be deleted. If it has **budget history**, deletion is blocked by `ON DELETE RESTRICT` on `budgets.category_id`; it can only be archived (§5.5, D-53). *(Phase 0 verified the earlier `ON DELETE CASCADE` behaviour; the blocking behaviour is verified by the Phase 3 migration tests.)*
- Income categories cannot have budgets (trigger).
- Overall spending for month *M* = all expense transactions in *M*, regardless of category budgets (FR-BUD-07).

### 5.5 Decision — deleting a category that has budget history

> **Status: decided — option B (D-53, 12 November 2026).** Chosen by the student; the supervisor approval this section asked for is not recorded. The SQL in §8 uses `ON DELETE RESTRICT`. The options are kept below for reference.

**Situation:** a custom category has never been used by a transaction, but the user once set a budget for it. Under the original design (option A), deleting the category also deleted its budget records.

**Consequences of option A (not chosen):**
- Past months' Budgets views no longer show that category's budget row. (Spending for it was always Rs 0, because it had no transactions.)
- Overall budget history, transactions, balance, and reports are **not** affected.
- The deletion cannot be undone.

| Option | Behaviour | Changes needed if chosen |
|---|---|---|
| **A. Delete with consequence shown** (original SQL; not chosen) | Deletion allowed; the confirmation dialog must state: *"This category's budget history will also be deleted. Past months will no longer show this budget. This can't be undone."* | Dialog wording in UI_UX_AND_BRANDING.md §5.10; a test case for the cascade |
| **B. Block deletion if budget history exists** (recommended; **chosen, D-53**) | Category can only be archived, exactly like a category with transactions. No history is ever deleted. | `budgets.category_id` changes from `ON DELETE CASCADE` to `ON DELETE RESTRICT`; FR-CAT-06 wording; Category form message ("Has budget history — archive it instead"); test cases |

**Recommendation: Option B.** It is consistent with the rule that historical records are never removed, it is simpler to explain ("used categories — by transactions or budgets — are archived, not deleted"), and the only cost is that an unused category with a budget must be archived instead of deleted. Whichever option is approved will be recorded in the Decision Log as a new decision, and the affected documents will be updated together.

---

## 6. Money handling

### 6.1 Storage

All amounts are **integers in paisa** (1 rupee = 100 paisa). Decimal (floating-point) numbers are never stored or used for arithmetic, because they cannot represent many decimal values exactly (`0.1 + 0.2 = 0.30000000000000004`).

| User enters | Stored `amount_minor` |
|---|---|
| `1250` | `125000` |
| `1,250.5` | `125050` |
| `0.75` | `75` |
| `99999999.99` | `9999999999` (maximum) |

### 6.2 Parsing (text → paisa)

Implemented as a pure function, `parseAmountToMinor(text)`, **without** converting through a floating-point number:

1. Remove spaces and thousands separators (`,`).
2. Accept only: digits, optionally followed by `.` and 1–2 digits. Otherwise → validation error.
3. Split into rupees and paisa parts; pad paisa to 2 digits (`"5"` → `"50"`).
4. `minor = rupees × 100 + paisa` using integer arithmetic.
5. Reject 0 and values above 9,999,999,999.

### 6.3 Formatting (paisa → text)

`formatMinor(minor)` (pure function, custom — not `Intl`, D-27):

| `amount_minor` | Output |
|---|---|
| `125000` | `Rs 1,250` |
| `125050` | `Rs 1,250.50` |
| `5` | `Rs 0.05` |
| `-125000` (e.g. negative balance) | `−Rs 1,250` |
| `1000000000` | `Rs 10,000,000` |

- Thousands are grouped in threes (`1,250,000`).
- Decimals are shown only when the paisa part is non-zero; when shown, always 2 digits.
- In lists, income is prefixed `+` and expense `−` (true minus sign U+2212).

### 6.4 Calculations

| Value | Formula (integer paisa) |
|---|---|
| Available balance | `SUM(income) − SUM(expense)` over all transactions |
| Period income / expense | `SUM(amount_minor)` filtered by type and date range |
| Net | income − expense |
| Budget remaining | `limit − spent` (negative = over budget) |
| Budget status | see table below (only the bounded `limit` is multiplied) |
| Display percentage | `floor(spent × 100 / limit)` computed with the safe `mulDiv` helper (§6.5) — display only |
| Category share (reports) | `round(categoryTotal × 1000 / total) / 10` → one decimal place, computed with `mulDiv` (§6.5) — display only |

**Budget status** — the warning threshold is derived from the limit, so the unbounded `spent` total is never multiplied:

`warningThreshold = floor((4 × limit + 4) / 5)` — the smallest whole-paisa amount that is at least 80 % of the limit.

| Status | Condition |
|---|---|
| On track | `spent < warningThreshold` |
| Warning | `spent ≥ warningThreshold` and `spent < limit` |
| Limit reached | `spent = limit` |
| Over budget | `spent > limit` |

These conditions give exactly the same results as "spent ≥ 80 % of limit" in exact arithmetic (checked during Phase 0 against 500,000 random and boundary pairs, with no differences). `4 × limit + 4` is at most 39,999,999,996, which is far inside the safe range because a budget limit is at most 9,999,999,999 paisa.

> **Correction (Phase 0 review):** an earlier draft compared `spent × 100` with `limit × 80`. Multiplying `spent` (a monthly total that is not bounded by a single maximum) could exceed JavaScript's safe range, so it was replaced with the threshold form above. The behaviour at 80 % and 100 % is unchanged.

### 6.5 Integer safety rules

JavaScript numbers represent integers exactly only up to `Number.MAX_SAFE_INTEGER` = 9,007,199,254,740,991. Every money value and every intermediate result must stay within this range.

| Rule | Detail |
|---|---|
| Single amounts are bounded | Transaction and budget amounts are 1 to 9,999,999,999 paisa (database `CHECK` + validation). |
| Totals are checked | Every total read from SQLite (`SUM`, balance) must pass `Number.isSafeInteger()`. If one ever fails, it is treated as a data error (friendly message, logged in development) and is never displayed as if it were correct. SQLite itself stores integers in 64 bits and raises an error instead of overflowing. |
| Addition and subtraction | Allowed on checked totals: two safe values with the same sign (income and expense totals are both ≥ 0) subtract safely; balance = income − expense stays in range. |
| Multiplication | Never multiply an unbounded total by a constant. Multiply only bounded values (such as `4 × limit`), or use `mulDiv`. |
| `mulDiv(a, b, c)` | Pure helper returning `floor(a × b / c)` exactly. If `a × b` is guaranteed ≤ `MAX_SAFE_INTEGER` it uses normal integer arithmetic; otherwise it uses JavaScript `BigInt` and converts the (small, display-only) result back to a number. Rounded variants are built from the same helper. BigInt support in Hermes is verified on the device in Phase 2; if unavailable, the fallback is to cap the displayed value (e.g. "999 %+") when the safe bound would be exceeded. |
| No floating-point money | Division results are used only for display percentages, never stored and never fed back into money calculations. |

**Realistic headroom:** the safe range allows roughly 900,000 transactions of the maximum single amount in one total — far beyond realistic personal use. The rules above make sure that, even in extreme cases, the app shows an error rather than a wrong number.

---

## 7. Date and time handling

| Value | Format | Source |
|---|---|---|
| Transaction date | `YYYY-MM-DD` (local date) | Date picker; default = today in the device's time zone |
| Budget month | `YYYY-MM` | Derived from local "today" |
| `created_at` / `updated_at` | ISO 8601 UTC | `new Date().toISOString()` |

- Storing the **local date as text** avoids time-zone bugs (for example, a 1 a.m. expense in Pakistan appearing on the previous day if stored as UTC midnight).
- Text dates in `YYYY-MM-DD` sort and compare correctly as strings, so range queries use `date >= :start AND date < :endExclusive`.
- **Valid range:** `2000-01-01` to today (D-17). The database checks the format, the calendar validity (e.g. rejects `2026-02-30`) and the lower bound; the app checks "not in the future".
- **Week:** Monday–Sunday (D-25), computed by `weekStart` and the other week helpers in `src/lib/dates.ts`; `date-fns` is not used (D-85). A week is identified by the date of its Monday. Day and month helpers are in the same file.
- **Display:** "Today", "Yesterday", otherwise `Tue, 3 Nov` (current year) or `3 Nov 2025` (other years).
- If the user changes the phone's date or time zone, existing transactions keep their stored dates.

---

## 8. Schema (migration 1)

The following SQL is the proposed content of migration 1. It was **executed and tested during Phase 0** against SQLite 3.53.1 (68 automated checks covering every constraint, trigger, unique index, the budget-history queries, and the reset procedure; all passed). It will be re-verified against the SQLite version bundled with `expo-sqlite` in Phase 3. One change was made after Phase 0 testing: `budgets.category_id` is `ON DELETE RESTRICT` instead of `ON DELETE CASCADE` (D-53).

```sql
-- Tables ---------------------------------------------------------------

CREATE TABLE categories (
  id           INTEGER PRIMARY KEY,
  name         TEXT    NOT NULL CHECK (length(name) BETWEEN 1 AND 30 AND name = trim(name)),
  type         TEXT    NOT NULL CHECK (type IN ('income', 'expense')),
  icon         TEXT    NOT NULL,
  color        TEXT    NOT NULL,
  is_default   INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
  default_key  TEXT    UNIQUE,
  is_archived  INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT    NOT NULL,
  updated_at   TEXT    NOT NULL,
  CHECK ((is_default = 1) = (default_key IS NOT NULL))
) STRICT;

CREATE TABLE transactions (
  id            INTEGER PRIMARY KEY,
  type          TEXT    NOT NULL CHECK (type IN ('income', 'expense')),
  amount_minor  INTEGER NOT NULL CHECK (amount_minor BETWEEN 1 AND 9999999999),
  category_id   INTEGER NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
  date          TEXT    NOT NULL CHECK (date(date) IS date AND date >= '2000-01-01'),
  note          TEXT    CHECK (note IS NULL OR (length(note) BETWEEN 1 AND 200 AND note = trim(note))),
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL
) STRICT;

CREATE TABLE budgets (
  id               INTEGER PRIMARY KEY,
  category_id      INTEGER REFERENCES categories (id) ON DELETE RESTRICT,
  effective_month  TEXT    NOT NULL CHECK (date(effective_month || '-01') IS (effective_month || '-01')),
  amount_minor     INTEGER CHECK (amount_minor IS NULL OR amount_minor BETWEEN 1 AND 9999999999),
  created_at       TEXT    NOT NULL,
  updated_at       TEXT    NOT NULL
) STRICT;

CREATE TABLE settings (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  TEXT NOT NULL
) STRICT;

-- Indexes --------------------------------------------------------------

CREATE UNIQUE INDEX ux_categories_type_name ON categories (type, name COLLATE NOCASE);

CREATE INDEX ix_transactions_date          ON transactions (date);
CREATE INDEX ix_transactions_category_date ON transactions (category_id, date);
CREATE INDEX ix_transactions_type_date     ON transactions (type, date);

CREATE UNIQUE INDEX ux_budgets_category_month ON budgets (category_id, effective_month)
  WHERE category_id IS NOT NULL;
CREATE UNIQUE INDEX ux_budgets_overall_month  ON budgets (effective_month)
  WHERE category_id IS NULL;

-- Integrity triggers ---------------------------------------------------

CREATE TRIGGER trg_transactions_type_match_insert
BEFORE INSERT ON transactions
WHEN NEW.type IS NOT (SELECT type FROM categories WHERE id = NEW.category_id)
BEGIN SELECT RAISE(ABORT, 'CATEGORY_TYPE_MISMATCH'); END;

CREATE TRIGGER trg_transactions_type_match_update
BEFORE UPDATE OF type, category_id ON transactions
WHEN NEW.type IS NOT (SELECT type FROM categories WHERE id = NEW.category_id)
BEGIN SELECT RAISE(ABORT, 'CATEGORY_TYPE_MISMATCH'); END;

CREATE TRIGGER trg_transactions_archived_category_insert
BEFORE INSERT ON transactions
WHEN (SELECT is_archived FROM categories WHERE id = NEW.category_id) = 1
BEGIN SELECT RAISE(ABORT, 'CATEGORY_ARCHIVED'); END;

CREATE TRIGGER trg_transactions_archived_category_update
BEFORE UPDATE OF category_id ON transactions
WHEN NEW.category_id IS NOT OLD.category_id
 AND (SELECT is_archived FROM categories WHERE id = NEW.category_id) = 1
BEGIN SELECT RAISE(ABORT, 'CATEGORY_ARCHIVED'); END;

CREATE TRIGGER trg_categories_type_immutable
BEFORE UPDATE OF type ON categories
WHEN NEW.type IS NOT OLD.type
BEGIN SELECT RAISE(ABORT, 'CATEGORY_TYPE_IMMUTABLE'); END;

CREATE TRIGGER trg_categories_default_not_deletable
BEFORE DELETE ON categories
WHEN OLD.is_default = 1
BEGIN SELECT RAISE(ABORT, 'DEFAULT_CATEGORY_NOT_DELETABLE'); END;

CREATE TRIGGER trg_budgets_expense_category_insert
BEFORE INSERT ON budgets
WHEN NEW.category_id IS NOT NULL
 AND (SELECT type FROM categories WHERE id = NEW.category_id) IS NOT 'expense'
BEGIN SELECT RAISE(ABORT, 'BUDGET_CATEGORY_NOT_EXPENSE'); END;

CREATE TRIGGER trg_budgets_expense_category_update
BEFORE UPDATE OF category_id ON budgets
WHEN NEW.category_id IS NOT NULL
 AND (SELECT type FROM categories WHERE id = NEW.category_id) IS NOT 'expense'
BEGIN SELECT RAISE(ABORT, 'BUDGET_CATEGORY_NOT_EXPENSE'); END;
```

**Seed data (same migration, same transaction):** the 13 default categories from [FEATURES.md §3](FEATURES.md#3-default-categories) with `is_default = 1` and a `default_key`, plus settings `theme = system` and `onboarding_complete = 0`. The seed is frozen in `src/db/seed.ts` (D-56); a test keeps it equal to the UI's `DEFAULT_CATEGORIES`. `created_at` and `updated_at` are the migration time.

| `sort_order` | `default_key` | Name | `sort_order` | `default_key` | Name |
|---|---|---|---|---|---|
| 1 | `food_groceries` | Food & Groceries | 8 | `personal_care` | Personal Care |
| 2 | `transportation` | Transportation | 9 | `other_expense` | Other Expense |
| 3 | `shopping` | Shopping | 10 | `salary` | Salary |
| 4 | `education` | Education | 11 | `freelancing` | Freelancing |
| 5 | `bills_utilities` | Bills & Utilities | 12 | `allowance` | Allowance |
| 6 | `healthcare` | Healthcare | 13 | `other_income` | Other Income |
| 7 | `entertainment` | Entertainment | | | |

The `default_key` values are permanent once data exists: reset (§8.2) finds each default by its key.

### 8.1 Key queries (verified in Phase 0)

```sql
-- Overall budget limit for a month (:month = 'YYYY-MM'); NULL/no row = no budget
SELECT amount_minor FROM budgets
WHERE category_id IS NULL AND effective_month <= :month
ORDER BY effective_month DESC LIMIT 1;

-- Category budget limits in effect for a month (removed markers excluded)
SELECT b.category_id, b.amount_minor
FROM budgets b
WHERE b.category_id IS NOT NULL
  AND b.effective_month = (SELECT MAX(b2.effective_month) FROM budgets b2
                           WHERE b2.category_id = b.category_id
                             AND b2.effective_month <= :month)
  AND b.amount_minor IS NOT NULL;

-- Set/change a category budget for the current month (upsert on the partial index)
INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at)
VALUES (:categoryId, :month, :amountMinor, :now, :now)
ON CONFLICT (category_id, effective_month) WHERE category_id IS NOT NULL
DO UPDATE SET amount_minor = excluded.amount_minor, updated_at = excluded.updated_at;

-- Expense total per category in a date range
SELECT category_id, SUM(amount_minor) AS total
FROM transactions
WHERE type = 'expense' AND date >= :start AND date < :endExclusive
GROUP BY category_id;
```

### 8.2 Reset procedure (one transaction)

1. `DELETE FROM transactions;`
2. `DELETE FROM budgets;`
3. `DELETE FROM categories WHERE is_default = 0;`
4. Rename every default category to a temporary unique name (`'__reset_' || id`). *This step prevents a unique-name conflict if the user had renamed one default category to another default's original name — a case found while testing.*
5. For each default (matched by `default_key`): restore original name, icon, colour, sort order; set `is_archived = 0`.
6. Settings are not changed.

If any step fails, the whole transaction is rolled back and no data is lost (NFR-05).

**Implementation (Phase 7, D-92):** `resetAllData` in `src/features/settings/services/resetService.ts`, using the repository functions `deleteAllTransactions`, `deleteAllBudgets`, `deleteCustomCategories`, `moveDefaultNamesAside` and `restoreDefaultCategory`. As an extra safeguard it fails (and rolls back) if a default is not found by its key or if any number other than 13 categories would remain. Tested on real SQLite in `__tests__/db/resetService.test.ts` and on the phone by DEV-15.

---

### 8.3 Migration 2 — sync groundwork (D-101)

Migration 2 prepares the local database for cloud sync (Phase 8, FR-SYNC) **without rebuilding a table**: it only adds columns, indexes and triggers, so every existing column of every row keeps its value (DBT-MIG-04). It runs in one transaction with its version bump, like every migration (§9), after the pre-migration copy (§9).

| Column (on `categories`, `transactions`, `budgets`) | Type | Rule | Meaning |
|---|---|---|---|
| `uid` | TEXT | Unique; filled in on insert when not given; never changes (`UID_IMMUTABLE`) | Global id (UUID v4 text), the same on every phone and in the cloud. The 13 defaults get fixed ids by `default_key` (`DEFAULT_CATEGORY_UIDS`), so they match across devices. |
| `deleted_at` | TEXT | NULL = live; ISO UTC time otherwise | Deletion marker for rows already in the cloud |
| `change_rev` | INTEGER | ≥ 1, default 1; raised by 1 on every change of the row (trigger) | Local revision |
| `synced_rev` | INTEGER | ≥ 0, default 0 | The `change_rev` last confirmed by the cloud; 0 = never uploaded. A row needs uploading when `change_rev > synced_rev` — no device clock involved. |

**Deleting (D-101).** A row with `synced_rev = 0` is removed for good, exactly as before migration 2; a synced row is marked (`deleted_at`, which raises `change_rev`) so the deletion can be uploaded. A category is removed for good only if, in addition, no row refers to it (not even one marked deleted), so a foreign key never points to a missing category. Defaults can be neither deleted nor marked (`trg_categories_default_not_deletable_marker`). Every read in the repositories returns live rows only (`deleted_at IS NULL`; checked by `__tests__/db/softDelete.test.ts`). The category name index counts live rows only, so a deleted category's name can be used again; setting a budget for a month brings back a record that Reset marked deleted. Until sync exists no row is ever uploaded, so nothing is marked and the app behaves as before.

`settings` is not changed: theme and onboarding stay per phone (Q-P8-02). `uuid_v4()` below stands for this SQLite expression (`UUID_V4_SQL`), which makes a random UUID with version 4 and variant 8–b (checked on 100,000 values):

```text
(lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
  substr(lower(hex(randomblob(2))), 2) || '-' ||
  substr('89ab', 1 + (abs(random()) % 4), 1) || substr(lower(hex(randomblob(2))), 2) || '-' ||
  lower(hex(randomblob(6))))
```

Step 1 — the columns (existing rows get NULL, NULL, 1, 0):

```sql
ALTER TABLE categories ADD COLUMN uid TEXT;
ALTER TABLE categories ADD COLUMN deleted_at TEXT
  CHECK (deleted_at IS NULL OR datetime(deleted_at) IS NOT NULL);
ALTER TABLE categories ADD COLUMN change_rev INTEGER NOT NULL DEFAULT 1 CHECK (change_rev >= 1);
ALTER TABLE categories ADD COLUMN synced_rev INTEGER NOT NULL DEFAULT 0 CHECK (synced_rev >= 0);

ALTER TABLE transactions ADD COLUMN uid TEXT;
ALTER TABLE transactions ADD COLUMN deleted_at TEXT
  CHECK (deleted_at IS NULL OR datetime(deleted_at) IS NOT NULL);
ALTER TABLE transactions ADD COLUMN change_rev INTEGER NOT NULL DEFAULT 1 CHECK (change_rev >= 1);
ALTER TABLE transactions ADD COLUMN synced_rev INTEGER NOT NULL DEFAULT 0 CHECK (synced_rev >= 0);

ALTER TABLE budgets ADD COLUMN uid TEXT;
ALTER TABLE budgets ADD COLUMN deleted_at TEXT
  CHECK (deleted_at IS NULL OR datetime(deleted_at) IS NOT NULL);
ALTER TABLE budgets ADD COLUMN change_rev INTEGER NOT NULL DEFAULT 1 CHECK (change_rev >= 1);
ALTER TABLE budgets ADD COLUMN synced_rev INTEGER NOT NULL DEFAULT 0 CHECK (synced_rev >= 0);
```

Step 2 — `UPDATE categories SET uid = ? WHERE default_key = ?` for each of the 13 fixed default ids.

Step 3 — ids for every other row, then the indexes and triggers (created last, so the backfill counts as no change):

```sql
-- Ids for existing rows ------------------------------------------------

UPDATE categories   SET uid = uuid_v4() WHERE uid IS NULL;
UPDATE transactions SET uid = uuid_v4() WHERE uid IS NULL;
UPDATE budgets      SET uid = uuid_v4() WHERE uid IS NULL;

-- Indexes --------------------------------------------------------------

CREATE UNIQUE INDEX ux_categories_uid   ON categories (uid);
CREATE UNIQUE INDEX ux_transactions_uid ON transactions (uid);
CREATE UNIQUE INDEX ux_budgets_uid      ON budgets (uid);

CREATE INDEX ix_categories_unsynced   ON categories (id)   WHERE change_rev > synced_rev;
CREATE INDEX ix_transactions_unsynced ON transactions (id) WHERE change_rev > synced_rev;
CREATE INDEX ix_budgets_unsynced      ON budgets (id)      WHERE change_rev > synced_rev;

-- A deleted category's name can be used again.
DROP INDEX ux_categories_type_name;
CREATE UNIQUE INDEX ux_categories_type_name ON categories (type, name COLLATE NOCASE)
  WHERE deleted_at IS NULL;

-- Ids: filled in on insert, never changed ------------------------------

CREATE TRIGGER trg_categories_uid_insert
AFTER INSERT ON categories WHEN NEW.uid IS NULL
BEGIN UPDATE categories SET uid = uuid_v4() WHERE id = NEW.id; END;

CREATE TRIGGER trg_transactions_uid_insert
AFTER INSERT ON transactions WHEN NEW.uid IS NULL
BEGIN UPDATE transactions SET uid = uuid_v4() WHERE id = NEW.id; END;

CREATE TRIGGER trg_budgets_uid_insert
AFTER INSERT ON budgets WHEN NEW.uid IS NULL
BEGIN UPDATE budgets SET uid = uuid_v4() WHERE id = NEW.id; END;

CREATE TRIGGER trg_categories_uid_immutable
BEFORE UPDATE OF uid ON categories
WHEN OLD.uid IS NOT NULL AND NEW.uid IS NOT OLD.uid
BEGIN SELECT RAISE(ABORT, 'UID_IMMUTABLE'); END;

CREATE TRIGGER trg_transactions_uid_immutable
BEFORE UPDATE OF uid ON transactions
WHEN OLD.uid IS NOT NULL AND NEW.uid IS NOT OLD.uid
BEGIN SELECT RAISE(ABORT, 'UID_IMMUTABLE'); END;

CREATE TRIGGER trg_budgets_uid_immutable
BEFORE UPDATE OF uid ON budgets
WHEN OLD.uid IS NOT NULL AND NEW.uid IS NOT OLD.uid
BEGIN SELECT RAISE(ABORT, 'UID_IMMUTABLE'); END;

-- Default categories cannot be marked deleted either -------------------

CREATE TRIGGER trg_categories_default_not_deletable_marker
BEFORE UPDATE OF deleted_at ON categories
WHEN OLD.is_default = 1 AND NEW.deleted_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'DEFAULT_CATEGORY_NOT_DELETABLE'); END;

-- Every local change raises change_rev ---------------------------------

CREATE TRIGGER trg_categories_change_rev
AFTER UPDATE OF name, type, icon, color, is_default, default_key, is_archived, sort_order,
  created_at, updated_at, deleted_at ON categories
WHEN NEW.change_rev = OLD.change_rev
BEGIN UPDATE categories SET change_rev = OLD.change_rev + 1 WHERE id = NEW.id; END;

CREATE TRIGGER trg_transactions_change_rev
AFTER UPDATE OF type, amount_minor, category_id, date, note, created_at, updated_at,
  deleted_at ON transactions
WHEN NEW.change_rev = OLD.change_rev
BEGIN UPDATE transactions SET change_rev = OLD.change_rev + 1 WHERE id = NEW.id; END;

CREATE TRIGGER trg_budgets_change_rev
AFTER UPDATE OF category_id, effective_month, amount_minor, created_at, updated_at,
  deleted_at ON budgets
WHEN NEW.change_rev = OLD.change_rev
BEGIN UPDATE budgets SET change_rev = OLD.change_rev + 1 WHERE id = NEW.id; END;
```

### 8.4 Cloud copy in Cloud Firestore (D-112, D-113)

When the user is signed in with a verified email, the sync (`src/features/sync/services/syncService.ts`) copies the rows to Cloud Firestore. SQLite stays the only store the screens read. **Database:** `(default)`, Standard edition, location **`nam5` (United States — Central multi-region)** — there is no Firestore location in Pakistan, so the cloud copy is stored abroad (D-125; D-112 recorded `me-central1` (Doha) in error). **Security rules:** `firestore.rules` in the repository root (the console's copy must match it).

**Paths:** `users/{uid}/categories/{categoryUid}`, `users/{uid}/transactions/{transactionUid}`, `users/{uid}/budgets/{categoryUid|overall}_{YYYY-MM}`. `{uid}` is the Firebase Authentication user id; there is no document at `users/{uid}` itself. A category's and a transaction's document id is the row's `uid` (D-101). **A budget is one document per category and month** (D-113), so two phones setting the same month's budget write the same document; its local `uid` is not used by the sync.

| Collection | Field | Type | Rule (SQLite source) |
|---|---|---|---|
| categories | `name` | string | 1–30 characters, no leading or trailing spaces (`name`) |
| | `type` | string | `income` / `expense`; cannot change (`type`) |
| | `icon` | string | shape `^[a-z0-9-]{1,40}$`; the curated list is checked in the app (`icon`) |
| | `color` | string | one of the 12 `cat.*` tokens (`color`) |
| | `isDefault` | bool | cannot change (`is_default` 0/1) |
| | `defaultKey` | string / null | a string exactly when `isDefault`; one of the 13 keys, and the document id is that key's fixed id; cannot change (`default_key`) |
| | `isArchived` | bool | (`is_archived` 0/1) |
| | `sortOrder` | whole number | (`sort_order`) |
| transactions | `type` | string | `income` / `expense` (`type`) |
| | `amountMinor` | whole number | 1 – 9,999,999,999 (`amount_minor`) |
| | `categoryUid` | UUID | the category's `uid` (`category_id`) |
| | `date` | string | `YYYY-MM-DD`, ≥ `2000-01-01` (`date`) |
| | `note` | string / null | null or 1–200 characters, trimmed (`note`) |
| budgets | `categoryUid` | UUID / null | null = overall budget; part of the document id (`category_id`) |
| | `effectiveMonth` | string | `YYYY-MM`, ≥ `2000-01`; part of the document id (`effective_month`) |
| | `amountMinor` | whole number / null | null = removed this month (`amount_minor`) |
| every collection | `createdAt`, `updatedAt` | ISO string | `createdAt` cannot change (`created_at`, `updated_at`); the cloud's value always wins: a local copy kept after a conflict takes it, and an upload keeps it (D-134) |
| | `deletedAt` | ISO string / null | deletion marker; never set on a default (`deleted_at`) |
| | `version` | whole number | 1 on create, then exactly the previous version + 1 (the sync's conflict check, D-113) |
| | `syncedAt` | server time | must equal the server's time of the write (`request.time`); downloads read changes in this order |

Not uploaded: local integer ids, `change_rev`, `synced_rev`, `cloud_version`, `sync_state` and the `settings` table (theme and onboarding stay per phone).

**Rules summary:** only the signed-in owner (`request.auth.uid == {uid}`) may read or delete; creating and updating also need a verified email (`request.auth.token.email_verified`). Each document must have exactly the listed fields with the types and limits above, and be the next version. Everything else is refused. Deleting is allowed for the owner, so account deletion (D-114) works without Cloud Functions. **Not enforced in the cloud** (D-112 (5)): a date after today, a real calendar date, unique category names, one budget per category and month (by design: one document), a transaction's type matching its category, a budget's category being an expense category, archived categories, and that a `categoryUid` exists. The download checks every document again with Zod (`src/validation/sync.ts`) and SQLite's constraints before writing; a document that fails is skipped.

### 8.5 Migration 3 — cloud sync (D-113)

Migration 3 only adds three columns, a table and two replaced triggers — no table is rebuilt and every existing value stays. Existing installs get the pre-migration copy `hisaab-backup-v2.db` first (§9).

| Change | Purpose |
|---|---|
| `cloud_version` on `categories`, `transactions`, `budgets` (≥ 0, default 0) | The version of the row's cloud document this phone last saw; an upload writes `cloud_version + 1` (§8.4 `version`). |
| `sync_state (key, value)` | Per-phone sync bookkeeping: `account_uid` (the account the phone's data belongs to, D-114), `cursor:<collection>` (download position, server time in ms), `last_synced_at`. |
| The archived-category triggers skip rows written by the sync | A transaction from another phone in a category since archived here can be saved. The app never sets `synced_rev` itself, so the triggers still stop the app. Every other trigger (type match, expense-only budgets, type immutable, default categories) still applies to downloaded rows. |

A downloaded row is written with `change_rev = synced_rev = old change_rev + 1` in one statement, so the change-counting trigger (§8.3) does not fire and the row is not uploaded back.

```sql
ALTER TABLE categories   ADD COLUMN cloud_version INTEGER NOT NULL DEFAULT 0 CHECK (cloud_version >= 0);
ALTER TABLE transactions ADD COLUMN cloud_version INTEGER NOT NULL DEFAULT 0 CHECK (cloud_version >= 0);
ALTER TABLE budgets      ADD COLUMN cloud_version INTEGER NOT NULL DEFAULT 0 CHECK (cloud_version >= 0);

CREATE TABLE sync_state (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
) STRICT;

DROP TRIGGER trg_transactions_archived_category_insert;
CREATE TRIGGER trg_transactions_archived_category_insert
BEFORE INSERT ON transactions
WHEN NEW.synced_rev = 0
 AND (SELECT is_archived FROM categories WHERE id = NEW.category_id) = 1
BEGIN SELECT RAISE(ABORT, 'CATEGORY_ARCHIVED'); END;

DROP TRIGGER trg_transactions_archived_category_update;
CREATE TRIGGER trg_transactions_archived_category_update
BEFORE UPDATE OF category_id ON transactions
WHEN NEW.category_id IS NOT OLD.category_id
 AND NEW.synced_rev IS OLD.synced_rev
 AND (SELECT is_archived FROM categories WHERE id = NEW.category_id) = 1
BEGIN SELECT RAISE(ABORT, 'CATEGORY_ARCHIVED'); END;
```

**Sync rules (D-113):** download first, then upload, per collection in reference order (categories, budgets, transactions). A conflict (this phone and the cloud both changed a record since they last agreed) is settled the same way on every phone: a live edit wins over a deletion; otherwise the later `updatedAt` wins, the cloud on a tie; a default category this phone seeded and never changed takes the cloud's copy. Two categories with the same name and type: the one with the larger `uid` is renamed "Name (2)" (a free number, within 30 characters). A deletion is not applied to a category live rows still use, and a category deleted here comes back when a live row from the cloud uses it. Each run uploads at most three rounds, so it cannot loop.

### 8.6 Migration 4 — held records for profile isolation (D-122)

Migration 4 only adds a column and three triggers to `categories`, `transactions` and `budgets` — no table is rebuilt and every existing value stays, except the one-off backfill below. Existing installs get the pre-migration copy `hisaab-backup-v3.db` first (§9).

| Change | Purpose |
|---|---|
| `local_only` (0 or 1, default 0) | `1` **holds** a row on this phone: the sync never uploads it, never uploads a deletion marker for it, and never overwrites it with a download. Held rows stay visible in their profile and are included in Export CSV/JSON (the export formats are unchanged). |
| Backfill | Only in a database that already belongs to an account (`sync_state.account_uid`): every row still waiting to upload (`change_rev > synced_rev`) gets `local_only = 1`. Whether such a row was an offline change of that account or a record made on the phone without an account cannot be told, so it never leaves the phone. Rows already uploaded (`change_rev = synced_rev`) are not changed. A database without an owner, and a new one, hold nothing. The change-counting triggers (§8.3) list their columns and `local_only` is not among them, so `change_rev` and every other column stay as they were. |
| `trg_<table>_local_only_kept` | No statement may clear the flag (`LOCAL_ONLY_KEPT`). Only this migration sets it; `__tests__/db/migration004.test.ts` checks that no other source file assigns it. Every later migration must keep the column, its values and these triggers. |

```sql
ALTER TABLE categories   ADD COLUMN local_only INTEGER NOT NULL DEFAULT 0 CHECK (local_only IN (0, 1));
ALTER TABLE transactions ADD COLUMN local_only INTEGER NOT NULL DEFAULT 0 CHECK (local_only IN (0, 1));
ALTER TABLE budgets      ADD COLUMN local_only INTEGER NOT NULL DEFAULT 0 CHECK (local_only IN (0, 1));

UPDATE categories   SET local_only = 1
WHERE change_rev > synced_rev AND EXISTS (SELECT 1 FROM sync_state WHERE key = 'account_uid');
UPDATE transactions SET local_only = 1
WHERE change_rev > synced_rev AND EXISTS (SELECT 1 FROM sync_state WHERE key = 'account_uid');
UPDATE budgets      SET local_only = 1
WHERE change_rev > synced_rev AND EXISTS (SELECT 1 FROM sync_state WHERE key = 'account_uid');

CREATE TRIGGER trg_categories_local_only_kept
BEFORE UPDATE OF local_only ON categories
WHEN OLD.local_only = 1 AND NEW.local_only IS NOT 1
BEGIN SELECT RAISE(ABORT, 'LOCAL_ONLY_KEPT'); END;

CREATE TRIGGER trg_transactions_local_only_kept
BEFORE UPDATE OF local_only ON transactions
WHEN OLD.local_only = 1 AND NEW.local_only IS NOT 1
BEGIN SELECT RAISE(ABORT, 'LOCAL_ONLY_KEPT'); END;

CREATE TRIGGER trg_budgets_local_only_kept
BEFORE UPDATE OF local_only ON budgets
WHEN OLD.local_only = 1 AND NEW.local_only IS NOT 1
BEGIN SELECT RAISE(ABORT, 'LOCAL_ONLY_KEPT'); END;
```

### 8.7 Account deletion stages and the cloud restore (D-123)

No schema change: the stages are rows of the key-value `sync_state` table (§8.5).

| `sync_state` key | Written | Removed |
|---|---|---|
| `account_deletion_started_at` | With the first stage (ISO time); kept for compatibility with D-122 | When the account was deleted, or the user kept it and the restore finished |
| `account_deletion_stage` | `cloud_deleting` before the first document is deleted; `cloud_deleted` after a pass found the cloud empty | The same |
| `account_deleted_at` | After the Firebase account was deleted (D-122) | Never; the file is not opened again |

- A started marker without a stage (written before D-123), or an unknown stage, counts as `cloud_deleting` (`deletionStageOf`, `src/db/profileDatabase.ts`). Opening the file or signing in never clears a stage; while one is set, nothing syncs.
- **Deletion:** documents are deleted transactions → budgets → categories, each collection in batches of 400 until a read finds it empty; a pass that deletes nothing proves the cloud empty (at most 3 passes), and one more pass runs right before the Firebase account is deleted. Rows on the phone are not changed.
- **One at a time:** a deletion and a restore never run together on a phone (the sync gate's `tryExclusive`, APP_ARCHITECTURE.md §4); the second is refused before it writes anything, and a restore finds nothing to do once the stage is gone.
- **Restore ("Keep my account"):** a normal download first, then every live row with `change_rev <= synced_rev`, `local_only = 0` (and, for transactions and budgets, a category that is not held) is written with base version 0 — the rules accept that only as a create at version 1, so an existing document is never overwritten and is applied like a download instead — then a normal upload. **No column is reset and no row is deleted:** `synced_rev` only grows (`markUploaded`), deletion markers stay, so deleting a record afterwards still leaves a marker (the D-101 rule removes a row for good only while `synced_rev = 0`).
- **Documents deleted and created again** start over at version 1. A downloaded version below the row's `cloud_version`, or the same version with other fields on a row with no change waiting, is treated as a new history and settled by `updated_at` (the cloud on a tie); a row that wins with no change waiting gets `change_rev` raised (`markChanged`) so it is uploaded.

## 9. Migrations

| Topic | Design |
|---|---|
| Version tracking | `PRAGMA user_version` stores the schema version (0 = new database). |
| Migration list | An ordered array in `src/db/migrations/index.ts` — `{ version: 1, up(tx, now) }`, `{ version: 2, … }`, numbered 1, 2, 3 … without gaps. `up` runs schema SQL with `tx.exec` and writes data with bound parameters through `tx.run`; `now` is the ISO UTC time used for timestamps (D-56). Migrations are **never edited after release**; changes are new migrations. |
| Runner | On app start (`DatabaseProvider`, D-57), set PRAGMAs (`openDb`), read `user_version`, run each pending migration **inside its own transaction** and set `user_version` to that migration's version **in the same transaction** (`runMigrations` in `src/db/migrate.ts`). |
| Pre-migration copy (D-101) | Before the first pending migration of an existing database (version ≥ 1), `beforeMigrating` writes a consistent copy with `VACUUM INTO ?` next to `hisaab.db`, named `hisaab-backup-v<version>.db` (`src/db/migrationBackup.ts`; it cannot run inside a transaction). Since D-122 each profile file gets its own names: `hisaab-guest-backup-v<version>.db`, `hisaab-account-<uid>-backup-v<version>.db`; a new profile file starts at version 0 and needs no copy. An existing copy is kept, not overwritten (an earlier attempt from the same version). If the copy cannot be made, **no migration runs**: the version stays and the database error screen with Try again appears. There is no down-migration; the copy is the way back. Reset all data deletes the open profile's copies only (`deleteMigrationBackups`, D-122). Diagnostics DEV-17 runs the same copy step on the phone's expo-sqlite. |
| Newer database | If `user_version` is higher than the app's latest migration (a database written by a newer app version), the runner refuses with `SchemaVersionError` and changes nothing; the app shows the database error screen (D-56). |
| Failure | If a migration fails, its transaction rolls back, the version stays unchanged, and the app shows the database error screen (no partial schema). |
| Empty database | First launch: `user_version = 0` → migration 1 creates the schema and seeds defaults → Welcome screen. |
| Testing | Every migration is tested from an empty database **and** from the previous version with sample data (see [TESTING_STRATEGY.md](TESTING_STRATEGY.md)); migration 2: `__tests__/db/migration002.test.ts`; migration 3 and the sync: `__tests__/db/sync.test.ts`; migration 4: `__tests__/db/migration004.test.ts`. |
| Development resets | During development, the database can be deleted by clearing Expo Go's data or through Settings → Reset all data. |

---

## 10. Data protection, persistence, and limitations

- **Not encrypted.** The database file is stored in the app's private storage, which other normal apps cannot read, but it is **not encrypted**. A rooted device or forensic tools could read it. Encryption (SQLCipher) is future work because it requires a development build.
- **No sensitive credentials** are stored — no passwords, card numbers, or bank logins.
- **Uninstalling the app deletes the phone's copy.** Without an account there is no backup, and Android's system backup is not relied upon. With an account, the synced data comes back after signing in again (FR-SYNC-03, FR-BAK-01, D-116); changes not yet synced are lost.
- **Cloud copy (D-112, D-113):** when signed in with a verified email, the data is copied to Cloud Firestore in the **United States — Central multi-region** (`nam5`, D-125), outside Pakistan, protected by `firestore.rules` (owner-only). Firebase encrypts stored data at rest; the phone's SQLite copy is still not encrypted. Deleting the account deletes the cloud copy (D-114).
- **Pre-migration copy (D-101):** before a migration of existing data, a full copy `hisaab-backup-v<version>.db` is kept next to the database, in the app's private storage and **not encrypted**. Reset all data deletes it.
- **During development in Expo Go**, the database lives inside Expo Go's storage; clearing Expo Go's data or uninstalling Expo Go deletes it.
- **SQL injection** is prevented by always using parameter binding (`?` / `:name`), never string concatenation of user input.
- **CSV export (stretch):** cells beginning with `=`, `+`, `-`, or `@` are prefixed with `'` to prevent spreadsheet formula injection.
- **JSON export (D-116):** all live data as plain text; once shared it is outside the app's control. It contains no account, token or Firebase setting.
- **Account deletion (D-123, §8.7):** client-side only — documents another phone uploads after the last empty check, or while its session lasts after the account is gone, stay in Firestore; held records' cloud copies are lost by any deletion attempt; deletion markers removed by builds before D-123 cannot be reconstructed.
- **A deletion stopped between deleting the account and recording it (D-123, §8.7):** if the app stops after Firebase deleted the account but before `account_deleted_at` was written, `account_deletion_stage` stays `cloud_deleted` and the marker is never written: the account cannot sign in again, so the file is never opened, and an Auth error is never taken as proof of a deletion (D-123 (8)). The cloud copy was already found empty; the file keeps every row, unreachable in the app like a deleted account's file. See PROJECT_CONTEXT.md §6.
- **Profile files (D-122):** each profile's records are in their own file (APP_ARCHITECTURE.md §4); every file and copy is **not encrypted**. A deleted account's file is kept, with its copies, but never opened again (`account_deleted_at`); it still takes space and there is no clean-up feature.
- **Held records (D-122, §8.6):** rows waiting to upload in an account-owned `hisaab.db` at the upgrade stay on that phone for ever — including genuine offline changes of that account — and their later edits too. A deleted held record's cloud copy remains in the cloud and on other phones, and returns after a reinstall. Reset all data while signed in does not remove the cloud copies of held records.
- **Historical cross-uploads (D-122):** before profile isolation (D-113 (5), D-114 (1)), records made without an account could be uploaded to the account that first synced the phone. They cannot be told apart from the account's own records (no row records who created it or whether an account was signed in), so this cannot be corrected automatically without risking genuine account data. The app deletes, changes or moves no such record, on the phone or in Firestore; they remain the account's records. The user can remove individual records, or use Reset all data while signed in.

## 11. Error codes raised by the database

| Code | Raised when | User message |
|---|---|---|
| `CATEGORY_TYPE_MISMATCH` | Transaction type ≠ category type (or category missing) | "This category doesn't match the transaction type." |
| `CATEGORY_ARCHIVED` | Inserting with, or switching to, an archived category | "This category is archived. Choose another one." |
| `CATEGORY_TYPE_IMMUTABLE` | Changing a category's type | "A category's type can't be changed." |
| `DEFAULT_CATEGORY_NOT_DELETABLE` | Deleting a default category, or marking it deleted (migration 2) | "Default categories can't be deleted, but you can archive them." |
| `BUDGET_CATEGORY_NOT_EXPENSE` | Budget on an income category | "Budgets can only be set for expense categories." |
| `UID_IMMUTABLE` | Changing a row's global id (migration 2, D-101) | Generic message (only a bug can cause it) |
| SQLite `UNIQUE` | Duplicate category name / budget month | Field-specific message |
| SQLite `FOREIGN KEY` | Deleting a category in use (by transactions or budget history, D-53) | "This category is used by transactions or budgets — archive it instead." |
| Service `NOT_FOUND` | Editing or deleting a transaction that no longer exists | "This transaction no longer exists." (D-59) |
| Service `CATEGORY_NOT_FOUND` | Saving with a category that no longer exists | "This category no longer exists. Choose another one." (D-59) |
| SQLite `CHECK` | Invalid amount, date, or text length | Field-specific message (normally caught earlier by validation) |

The app maps these codes to friendly messages in one place (`src/db/errors.ts`). The validation layer should catch almost all problems first; database errors are the last line of defence.
