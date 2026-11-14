# Change Request CR-01 — Spendee-style personal finance features

| Item | Detail |
|---|---|
| Status | **Draft — proposed, not approved.** Nothing in this document changes the approved scope until the student and the supervisor confirm it and the Decision Log is updated ([PROJECT_CONTEXT.md §5.3](PROJECT_CONTEXT.md#53-change-control)). |
| Date | 14 November 2026 |
| Raised by | Hadia Hassan (student); drafted with Claude Code |
| Decided by | Student and supervisor (a scope change needs the supervisor, §5.3 step 2) |
| Project state | Phases 1–4 complete and tagged (`phase-4-complete`, `32b4351`). Phase 5 (budgets) not started. Phase 0 documents still _Draft for supervisor review_. |
| Deadline | `[To be confirmed with supervisor]` (PROJECT_CONTEXT.md §2) — the timeline impact below cannot be checked against it until it is known. |

## 1. Request

Upgrade Hisaab from an expense tracker into a fuller personal finance manager **inspired by** the feature set of apps such as Spendee: several wallets, transfers, recurring transactions, labels, savings goals, backup, and possibly accounts with cloud sync.

"Inspired by" means comparable features designed for Hisaab — its own brand, screens and design system (UI_UX_AND_BRANDING.md). Nothing is copied from another app's name, artwork or layout.

## 2. Why a change request is needed

Several requested features are explicitly excluded by approved decisions:

| Decision | What it says today |
|---|---|
| D-05 | Offline-first; no backend, no cloud sync, no accounts in Version 1. |
| D-08 | PKR only. |
| D-12 | No authentication / app lock in Version 1. |
| D-14 | MVP as in FEATURES.md; recurring transactions, authentication, cloud backup, notifications and currency conversion are out of scope. |
| NFR-07, NFR-08 | Every feature works offline; no data leaves the device; no network calls. |
| FEATURES.md §5 | Backup/restore, recurring transactions, app lock, notifications, multiple currencies and cloud sync are "Future versions". |

Under working rule 10 (PROJECT_CONTEXT.md §4) approved requirements are never changed silently, so each change below is proposed with its reason and impact.

## 3. Requested features and assessment

Effort is relative to completed phases (Phase 4: six tasks — schema and service, two screens, a query layer, a list screen, development data). It is an estimate, not a commitment.

| # | Feature | Assessment | Effort | Recommendation |
|---|---|---|---|---|
| F1 | **Wallets** (Cash, Bank, JazzCash/Easypaisa…) with a balance each | Core of the request; changes the transactions table, Home and the forms | Large (≈ one phase) | **Include** |
| F2 | **Transfers** between wallets | Needed once wallets exist; must not count as income or expense | Medium (with F1) | **Include** |
| F3 | **Recurring transactions** (rent, salary, bills) | Needs rules, catch-up for missed dates and series-editing rules (FEATURES.md §5) | Medium–large | **Include**, simplified (§5.3) |
| F4 | **Labels / tags** on transactions | Small schema addition plus filter chips in history | Small–medium | **Include** |
| F5 | **Savings goals** | Can reuse wallets: a goal's progress is a wallet's balance | Small–medium (after F1) | **Include** |
| F6 | **Backup and restore** to a file | Highest data-safety value of all items; restore must validate the file (FEATURES.md §5) | Medium | **Include** |
| F7 | **Accounts and cloud sync** | Backend, authentication, conflict handling; breaks D-05, D-12, NFR-07, NFR-08 | Very large (≈ two phases) | **Defer to Version 2** (Option C if required) |
| F8 | Multiple currencies | Per-amount currency and exchange rates everywhere amounts appear (D-08) | Large | Keep out of scope |
| F9 | Receipt photos / attachments | New library, file storage, backup size | Medium | Keep out of scope |
| F10 | Shared wallets | Requires F7 plus multi-user permissions | Very large | Keep out of scope |
| F11 | Bank / card sync | No suitable open API for Pakistani banks; credentials risk | Not feasible | Keep out of scope |
| F12 | Notifications / bill reminders | New library and permissions; in-app warnings already cover budgets | Medium | Keep out of scope |
| F13 | Per-wallet or custom-period budgets | Changes the approved effective-month budget model (D-09, D-16) before it is even built | Medium | Keep out of scope; budgets cover all wallets |

## 4. Options

### Option A — No scope change

Finish Phases 5–9 as approved. F1–F13 are listed as future work in FEATURES.md §5.

- **For:** lowest risk to the deadline; Phase 0 approval is unaffected.
- **Against:** does not meet the request.

### Option B — Local-only finance features (recommended)

Add **F1–F6**. Everything stays on the phone, offline, in Expo Go; no backend, no account, no network. D-05, D-12, NFR-07 and NFR-08 are **kept**.

- **For:** delivers most of the visible value of a finance manager; keeps the privacy and offline design that the project's problem statement and test strategy are built on; no new security surface on a server; all existing tests and decisions stay valid.
- **Against:** about two extra phases of work (§7); one significant database migration (§6.1).

### Option C — Option B plus accounts and cloud sync

Add **F7** on top of Option B.

- **For:** multi-device use and server-side backup.
- **Against:** supersedes D-05, D-12, NFR-07 and NFR-08; adds a backend, authentication, a sync engine, a privacy notice and account deletion; about two further phases; the database needs global IDs and soft deletes first; device testing must cover network failures and conflicts. Recommended only if the supervisor requires it — and then as Version 2, after Version 1 is delivered.

## 5. Option B — design summary

### 5.1 Wallets (F1)

- New table `accounts` (name, icon, colour, archived flag, sort order). Migration 2 creates one wallet, **"Cash"**, and assigns every existing transaction to it, so current data is unchanged in meaning.
- Every transaction belongs to exactly one wallet. The Add/Edit Transaction form gets a wallet picker that remembers the last wallet used.
- Wallet balance = income − expenses + transfers in − transfers out, in integer paisa summed in SQL (NFR-06, DATABASE_DESIGN.md §6.5).
- Home's balance card shows the **total of all wallets**; a wallet list below it shows each wallet's balance. Wallets are managed from **Settings → Manage wallets**, like categories. **No new tab** (D-04 unchanged).
- A wallet that has transactions can be archived but not deleted (same rule as categories, D-20).

### 5.2 Transfers (F2)

- New table `transfers` (from wallet, to wallet, amount, date, note) — **not** rows in `transactions`. A transfer is neither income nor expense, so budgets, reports and the "This month" totals ignore it automatically, and the existing `type IN ('income','expense')` rule and triggers stay as they are.
- Same date rules as transactions (D-17: 2000-01-01 … today). From and to must differ (database `CHECK`).
- Shown in the Transactions history as a neutral row; opened from the Add button's type switch (Expense · Income · Transfer).

### 5.3 Recurring transactions (F3)

- New table `recurring_rules` (template amount, type, category, wallet, note, frequency: weekly / monthly / yearly, start date, optional end date, last generated date).
- **Catch-up on app open:** when the app starts or returns to the foreground, due occurrences up to **today** are created in one database transaction. No future-dated transactions (D-17 kept), no background jobs, no notifications.
- Generated transactions are ordinary transactions linked to their rule; editing one changes only that one. Editing the rule affects future occurrences only. Stopping a rule keeps past transactions.
- Monthly rules on the 29th–31st fall on the last day of shorter months (documented and unit-tested, like the Phase 4 date ranges).

### 5.4 Labels (F4)

- Tables `labels` and `transaction_labels` (many-to-many). Up to a fixed number of labels per transaction (limit in `src/constants/limits.ts`).
- History filter sheet gets a Labels section; labels show as chips on a transaction row.

### 5.5 Savings goals (F5)

- Table `goals` (name, target amount, optional target date, linked wallet). Progress = the linked wallet's balance ÷ target, using integer threshold helpers as for budgets (D-44).
- Shown as a section on the **Budgets** tab ("Budgets & goals"); no new tab.

### 5.6 Backup and restore (F6)

- **Backup:** Settings → Back up data writes a versioned JSON file (schema version, export date, all tables) and opens the Android share sheet. Libraries `expo-file-system` and `expo-sharing` are already planned for Phase 7 (TECH_STACK_AND_LIBRARIES.md §7).
- **Restore:** Settings → Restore picks a file (`expo-document-picker` — **new library**, to be verified for SDK 58 / Expo Go before approval of D-75), validates it fully with Zod, refuses newer schema versions, shows what will be replaced, asks twice (like Reset, D-26), then replaces all data in **one** database transaction — either everything is restored or nothing changes.
- The backup file is **not encrypted**; the screen says so (DATABASE_DESIGN.md §10).

### 5.7 Reset all data

Reset (D-26) also deletes wallets other than "Cash", transfers, recurring rules, labels and goals, and empties "Cash" of transactions. Proposed as an amendment of D-26 (D-76).

## 6. Impact of Option B

### 6.1 Database

- **Migration 2** (new; migration 1 is never edited, DATABASE_DESIGN.md §9): creates `accounts`, `transfers`, `recurring_rules`, `labels`, `transaction_labels`, `goals`, their indexes and triggers; and adds `account_id` to `transactions`.
- Adding a required `account_id` with a foreign key **needs a table rebuild** (SQLite allows `ADD COLUMN … REFERENCES` only with a NULL default while foreign keys are on): create the new table, copy rows, drop the old one, rename, then recreate the three indexes and four transaction triggers — all inside the migration's transaction, with `PRAGMA foreign_keys` handled as SQLite documents for table rebuilds.
- New index `(account_id, date)` for wallet balances and history.
- Required tests: a migration test on a copy of a version-1 database **with data** (every row, amount, date and category preserved; triggers still fire); the on-phone Diagnostics gain migration checks.

### 6.2 Screens (UI_UX_AND_BRANDING.md)

| Screen | Change |
|---|---|
| Home (§5.3) | Total balance across wallets; wallet list with balances |
| Add/Edit Transaction | Wallet picker; Expense · Income · Transfer switch; "Repeat" option; label picker |
| Transactions (§5.5) | Transfer rows; wallet and label filters |
| Budgets | Goals section |
| Reports | Optional wallet filter; transfers excluded |
| Settings | Manage wallets, Recurring transactions, Labels, Back up, Restore |
| New stack screens | Wallet form, recurring rule list and form, label management, goal form, restore confirmation |

Five tabs and the floating Add button stay (D-04, D-35).

### 6.3 Code (APP_ARCHITECTURE.md layers unchanged)

New feature folders `src/features/accounts`, `transfers`, `recurring`, `labels`, `goals`, `backup`, each with validation, repository, service, hooks and components as in Phases 3–4. Existing transaction, history and dashboard services gain a wallet dimension; their tests are extended, not replaced.

### 6.4 Tests

- Real-SQLite tests for migration 2, wallet balances, transfers, recurring catch-up (month ends, leap years, end dates, app closed for months), labels and goals; backup round-trip (backup → reset → restore gives identical data) and restore of corrupt, older and newer files.
- New manual test cases (TC-WAL, TC-TRF, TC-REC, TC-LBL, TC-GOL, TC-BAK) in TESTING_STRATEGY.md §7; the 1,000-transaction performance check repeated with several wallets.
- Coverage thresholds as today: `src/lib/` ≥ 95 %, services and repositories ≥ 85 %.

### 6.5 Documents to update after approval

FEATURES.md, SCOPE_AND_REQUIREMENTS.md (new FR-WAL, FR-TRF, FR-REC, FR-LBL, FR-GOL, FR-BAK), UI_UX_AND_BRANDING.md, DATABASE_DESIGN.md (migration 2, ER diagram), APP_ARCHITECTURE.md, DEVELOPMENT_PHASES.md, TESTING_STRATEGY.md, TECH_STACK_AND_LIBRARIES.md (`expo-document-picker`), PROJECT_CONTEXT.md (Decision Log, §6 limitations), README.

## 7. Timeline impact (Option B)

| Order | Phase | Change |
|---|---|---|
| 1 | **Phase 4A — Wallets and transfers** (new) | Done **before** Phase 5, so budgets and reports are built wallet-aware once instead of being reworked later; migration 2 is cheapest while few features depend on transactions |
| 2 | Phase 5 — Budgets | As approved; budgets cover all wallets (D-71); goals added here or in 7A |
| 3 | Phase 6 — Reports | As approved, plus a wallet filter; transfers excluded |
| 4 | Phase 7 — Settings and themes | As approved |
| 5 | **Phase 7A — Recurring, labels, goals, backup** (new) | F3–F6 |
| 6 | Phases 8–9 — QA and release | As approved; test scope grows with the new TC groups |

Net effect: **about two additional phases** before QA. If the deadline cannot absorb that, the recommended cut order is F4 labels → F5 goals → F3 recurring; F1, F2 and F6 are the core.

## 8. Option C — what accounts and sync would add (for the record)

Only if the supervisor requires it, and preferably as Version 2:

- **Groundwork migration:** global IDs (UUID) on every synced table, `updated_at` on every row, soft deletes (`deleted_at`) instead of hard deletes, an outbox of local changes.
- **Backend:** a hosted Postgres service with built-in authentication and row-level security (for example Supabase); every table restricted to `user_id = auth.uid()`; server-side validation with the same Zod schemas.
- **Authentication:** email/password or Google; tokens in `expo-secure-store`, never in SQLite; sign-in optional so the app still works fully offline.
- **Sync:** push the outbox, pull changes since the last cursor; last-write-wins per row with tombstones; conflict and network-failure tests.
- **Obligations:** privacy notice, account deletion, HTTPS only, no service keys in the app, NFR-07/08 rewritten; library compatibility with Expo Go to be verified, otherwise a development build (changes D-13's testing approach).
- **Effort:** about two further phases after Option B.

## 9. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Deadline cannot absorb ~2 extra phases | Unknown (deadline not set) | High | Confirm deadline first; cut order in §7 |
| Migration 2 damages existing data | Low | High | Rebuild inside one transaction; test on a populated v1 copy in Jest and on the phone; backup (F6) available before later migrations |
| Recurring catch-up creates duplicates | Medium | Medium | "Last generated date" updated in the same transaction as the inserts; idempotency tests |
| Restore of a bad file | Medium | High | Full Zod validation, version check, single transaction, two confirmations |
| Scope change before Phase 0 approval | — | Medium | Submit CR-01 together with the Phase 0 documents for supervisor review |
| New library incompatible with Expo Go | Low | Medium | Verify `expo-document-picker` on the phone before approving D-75 |

## 10. Proposed Decision Log rows (not yet in PROJECT_CONTEXT.md)

Added to PROJECT_CONTEXT.md §5 only after confirmation; the status column is filled in at that time.

**Option B:**

| ID | Proposed decision | Supersedes / amends |
|---|---|---|
| D-68 | Version 1 scope is extended by CR-01 Option B: wallets, transfers, recurring transactions, labels, savings goals, and backup/restore to a file. Multiple currencies, attachments, shared wallets, bank sync, notifications, accounts and cloud sync stay out of scope. | Amends D-14 and FEATURES.md §5 |
| D-69 | Every transaction belongs to one wallet (`accounts` table). Migration 2 creates "Cash" and assigns all existing transactions to it. Home shows the total of all wallets and each wallet's balance; wallets are managed from Settings; no new tab. Wallets with transactions are archived, not deleted. | — (D-04 unchanged) |
| D-70 | Transfers are stored in their own `transfers` table, are neither income nor expense, and are excluded from budgets, reports and monthly totals. | — |
| D-71 | Budgets and reports cover all wallets; Reports may filter by wallet. No per-wallet budgets. | — (D-09, D-16 unchanged) |
| D-72 | Recurring transactions are created on app start or return to the foreground for every occurrence due up to today, in one transaction; no future-dated transactions, background jobs or notifications. Editing a rule affects future occurrences only. | Amends D-14 (recurring moves in scope); D-17 unchanged |
| D-73 | Transactions can carry labels (many-to-many), up to a fixed limit; history can filter by label. | — |
| D-74 | A savings goal is linked to one wallet; its progress is that wallet's balance against the target. Goals are shown on the Budgets tab. | — |
| D-75 | Backup writes a versioned, unencrypted JSON file shared through the Android share sheet; restore validates it fully, refuses newer versions, asks twice and replaces all data in one transaction. Adds `expo-document-picker` (to be verified). | Amends D-14 / FEATURES.md §5 (backup moves in scope) |
| D-76 | Reset all data also removes wallets other than "Cash", transfers, recurring rules, labels and goals. | Amends D-26 |
| D-77 | Phase 4A (wallets and transfers) runs before Phase 5; Phase 7A (recurring, labels, goals, backup) runs after Phase 7. | Amends DEVELOPMENT_PHASES.md §2 |

**Option C only (in addition):**

| ID | Proposed decision | Supersedes / amends |
|---|---|---|
| D-78 | Optional user accounts and cloud sync through a hosted backend with authentication and row-level security; the app remains fully usable offline without an account. | Supersedes D-05 and D-12; rewrites NFR-07 and NFR-08 |

## 11. Decision requested

1. **Student:** choose Option A, B or C (recommendation: **B**), and confirm or cut individual features F1–F6.
2. **Supervisor:** approve the scope change, ideally together with the Phase 0 documents, and confirm the deadline.
3. After approval: add the chosen D-rows to PROJECT_CONTEXT.md §5 with dates, mark amended rows, update the documents in §6.5, then start Phase 4A with its own scope presentation (CLAUDE.md §11).
