# UI/UX and Branding

> **Project:** Hisaab — *Every rupee, accounted for.*
> **Document status:** Phase 0 — Draft for supervisor review

---

## 1. Brand identity

| Element | Definition |
|---|---|
| Name | **Hisaab** (Urdu/Hindi: *account, reckoning, keeping count*) |
| Tagline | **Every rupee, accounted for.** |
| Personality | Calm · trustworthy · quietly premium · practical |
| Voice | Short, plain, encouraging. Never shaming ("You're Rs 1,200 over your Food budget" — not "You overspent!"). |
| Visual idea | Numbers are the hero. Generous white space, one strong brand colour, soft surfaces, minimal decoration. |
| App icon | A rounded-square icon in Primary teal with a white, geometric lowercase **h** whose stem rises like a simple upward bar chart. Adaptive icon (foreground + solid background) for Android. Created in Phase 1 as an original design. |
| Splash | App icon centred on the Background colour (light) — configured via `expo-splash-screen`, not built as a React screen. |

### Design principles

1. **One primary action per screen.** Everything else is visually secondary.
2. **Glanceable numbers.** Large, tabular figures; labels small and muted.
3. **Calm by default, colour with meaning.** Colour is reserved for brand, income/expense, and status.
4. **Never colour alone.** Every status also has text or an icon.
5. **Forgiving.** Confirm destructive actions; validate inline; keep the user's input on errors.

---

## 2. Design tokens

All values below become TypeScript constants in `src/theme/` (Phase 2). Components must use tokens, never raw values (NFR-12).

### 2.1 Colour — light and dark themes

| Token | Light | Dark | Usage |
|---|---|---|---|
| `primary` | `#0E7C66` | `#2BB596` | Primary buttons, active tab, links, focus ring |
| `primaryPressed` | `#0A5E4E` | `#239A80` | Pressed state of primary elements |
| `onPrimary` | `#FFFFFF` | `#0B0F14` | Text/icons on `primary` |
| `primarySoft` | `#E3F4EF` | `#12352E` | Selected chips, highlighted rows |
| `accent` | `#F2A93B` | `#F5B95A` | Small highlights only (e.g. illustration details); never text on light surfaces |
| `background` | `#F7F8FA` | `#0B0F14` | Screen background |
| `surface` | `#FFFFFF` | `#151B23` | Cards, sheets, tab bar |
| `surfaceAlt` | `#F0F2F5` | `#1E2630` | Inputs, pressed rows, skeletons |
| `border` | `#E3E6EA` | `#2A3440` | Card borders, dividers |
| `textPrimary` | `#111827` | `#F3F4F6` | Headings, amounts, body |
| `textSecondary` | `#4B5563` | `#A7B0BC` | Labels, secondary info |
| `textMuted` | `#5F6673` | `#8B95A3` | Captions, placeholders, disabled text |
| `income` | `#147A3A` | `#34D399` | Income amounts, "On track" |
| `expense` | `#C8103A` | `#FB7185` | Expense amounts |
| `warning` | `#A6510A` | `#FBBF24` | "Warning" budget status (80 %–< 100 %) |
| `error` | `#B91C1C` | `#F87171` | "Limit reached" / "Over budget", validation errors, destructive buttons |
| `info` | `#2563EB` | `#60A5FA` | Informational notices |
| `overlay` | `rgba(17,24,39,0.45)` | `rgba(0,0,0,0.6)` | Behind modals and sheets |

**Measured contrast (WCAG 2.1, computed during Phase 0):**
- Every text colour above meets **≥ 4.5 : 1** against `background`, `surface`, and `surfaceAlt` in its theme (lowest: light `primary` on `surfaceAlt` = 4.57; dark `textMuted` on `surfaceAlt` = 5.04).
- `onPrimary` on `primary`: light 5.13 : 1, dark 7.46 : 1. White on light `error`: 6.47 : 1.
- `accent` is decorative only and is not used for text.
- Ratios are re-checked in Phase 2 if any value changes.

Brand primary and income green are intentionally different hues so a button is never mistaken for an income amount.

### 2.2 Typography

Font: **Inter** (open-source, SIL Open Font License), weights 400, 500, 600, 700, loaded with `@expo-google-fonts/inter`. Amounts use tabular (equal-width) digits — `fontVariant: ['tabular-nums']` — so columns of numbers line up; this is verified on the device in Phase 2 (fallback: right-align amounts only).

| Token | Size / line height (sp) | Weight | Usage |
|---|---|---|---|
| `display` | 32 / 40 | 700 | Balance amount |
| `h1` | 24 / 32 | 600 | Screen titles |
| `h2` | 20 / 28 | 600 | Section titles, large card amounts |
| `title` | 17 / 24 | 600 | Card titles, list item amounts |
| `body` | 15 / 22 | 400 | Body text, list item titles |
| `bodyStrong` | 15 / 22 | 500 | Emphasised body |
| `label` | 13 / 18 | 500 | Input labels, chips, tab labels |
| `caption` | 12 / 16 | 400 | Dates, helper text |
| `amountInput` | 40 / 48 | 700 | Amount field on Add/Edit Transaction |

Text scales with the Android system font size; layouts must not clip at the largest standard size (NFR-11).

### 2.3 Spacing (4-point scale)

| Token | `xxs` | `xs` | `sm` | `md` | `lg` | `xl` | `xxl` | `xxxl` |
|---|---|---|---|---|---|---|---|---|
| dp | 2 | 4 | 8 | 12 | 16 | 24 | 32 | 48 |

- Screen horizontal padding: `lg` (16). Dashboard: 20 (`lg` + `xs`).
- Gap between cards: `md` (12). Inside cards: `lg` (16).
- List row height: minimum 64 dp — including Settings rows (D-43).

### 2.4 Radius, borders, elevation

| Token | Value | Usage |
|---|---|---|
| `radius.sm` | 8 | Inputs, chips, small icons |
| `radius.md` | 12 | Buttons, category icon tiles |
| `radius.lg` | 16 | Cards |
| `radius.xl` | 24 | Bottom sheets (top corners) |
| `radius.full` | 999 | Pills, floating Add button, progress bars |
| Border | 1 dp `border` | Cards and inputs (preferred over shadows for consistent Android rendering) |
| Elevation | Only the floating Add button (elevation 6) and bottom sheets (elevation 12) | — |

### 2.5 Iconography

- Library: **Ionicons** via `@expo/vector-icons` (included with Expo).
- Style: **outline** icons everywhere; the **filled** variant marks the active tab.
- Sizes: 24 dp (navigation, actions), 20 dp (inside category tiles), 16 dp (inline with text).
- Category icon tile: 40 × 40 dp, `radius.md`, background = category colour at 15 % opacity, icon in the category colour.
- Every icon-only button has an accessibility label.

### 2.6 Motion

- Default stack/modal transitions provided by the navigation library.
- Progress bars animate their fill once on screen entry (≤ 300 ms).
- Pressed states: opacity 0.85 or `primaryPressed`.
- No custom animation libraries or decorative animation in Version 1. Respect Android "Remove animations".

---

## 3. Components

### 3.1 Buttons

| Variant | Appearance | Usage |
|---|---|---|
| Primary | Filled `primary`, `onPrimary` text, height 48, `radius.md`, `label` 15/600 | One per screen: Save, Get Started |
| Secondary | 1 dp `primary` border, `primary` text | Alternative actions: Cancel in forms, Clear filters |
| Ghost | Text only, `primary` | Low-emphasis actions: "See all" |
| Destructive | Filled `error`, `onPrimary` text (white in light, dark in dark theme — D-48) | Delete, Reset (inside confirmation) |
| Icon button | 48 × 48 touch area, 24 dp icon | Header actions |
| Floating Add (FAB) | 56 dp circle, `primary`, white "+" icon, elevation 6, 16 dp from bottom-right above the tab bar | Home and Transactions tabs |

States: default, pressed, disabled (40 % opacity, not focusable), loading (spinner replaces label, button disabled).

### 3.2 Inputs

- Filled style: `surfaceAlt` background, `radius.sm`, height 52, label above (`label`, `textSecondary`), helper/error text below (`caption`).
- Focus: 2 dp `primary` border. Error: 2 dp `error` border + error text + error icon.
- **Amount input:** centred, `amountInput` style, "Rs" prefix in `textSecondary`, numeric keyboard (`decimal-pad`), coloured by type (income/expense) once a value is entered.
- **Segmented control** (Expense | Income): pill container `surfaceAlt`, selected segment `surface` with `textPrimary`.
- **Date field:** opens the native Android date picker; displays "Today", "Yesterday", or `9 Nov 2026`.
- **Search field:** leading search icon, clear (×) button when non-empty.

### 3.3 Cards and lists

- **Card:** `surface`, 1 dp `border`, `radius.lg`, padding 16.
- **Balance card:** `primary` background (optionally a very subtle top-to-bottom tint of `primary`, the only gradient allowed), `onPrimary` text (also for a negative balance, shown as `−Rs 500` — D-47), label "Available balance", amount in `display`.
- **Stat card:** small label + `h2` amount, coloured icon (arrow-down-circle for income, arrow-up-circle for expense).
- **Transaction row:** category tile · category name (`body`) + note or date (`caption`) · amount right-aligned (`title`, `income` with "+" or `expense` with "−").
- **Budget row:** category tile · name · "Rs 8,000 of Rs 10,000" · status chip · progress bar (8 dp, `radius.full`, track `surfaceAlt`, fill by status colour).
- **Status chip:** pill with text label — "On track", "Warning", "Limit reached", "Over budget".
- **Section header:** `label` uppercase-free, `textSecondary`, with optional trailing total.
- **List row (`ListRow`):** icon · label · optional value · chevron when pressable; at least 64 dp (D-43). A pressable row can be **disabled** (opacity 40 %, reported to TalkBack as disabled, presses ignored), e.g. "Resend verification email" during its wait (D-111).

### 3.4 Category colours

Curated palette of 12 colours for categories (light / dark variants for legibility):

| Token | Light | Dark |
|---|---|---|
| `cat.orange` | `#EA580C` | `#FB923C` |
| `cat.blue` | `#2563EB` | `#60A5FA` |
| `cat.pink` | `#DB2777` | `#F472B6` |
| `cat.indigo` | `#4F46E5` | `#818CF8` |
| `cat.amber` | `#D97706` | `#FBBF24` |
| `cat.red` | `#DC2626` | `#F87171` |
| `cat.purple` | `#9333EA` | `#C084FC` |
| `cat.teal` | `#0D9488` | `#2DD4BF` |
| `cat.green` | `#16A34A` | `#4ADE80` |
| `cat.cyan` | `#0891B2` | `#22D3EE` |
| `cat.lime` | `#65A30D` | `#A3E635` |
| `cat.slate` | `#475569` | `#94A3B8` |

Category colours are used for icons, tiles, and chart segments — not for body text. A category icon or tile is always shown with the category name, so colour is never the only cue (D-38). The database stores the **token name** (e.g. `cat.blue`), not the hex value, so both themes render correctly.

### 3.5 Feedback

| Pattern | Usage |
|---|---|
| Inline field error | Validation (preferred) |
| Toast/snackbar (bottom, 3 s) | "Transaction saved", "Category archived" |
| Confirmation dialog | Delete transaction, delete/archive category, remove budget, reset data |
| Error banner | Database or unexpected errors, with a **Try again** action |
| Empty state | Icon (64 dp, `textMuted`) · title · one sentence · optional primary action |
| Loading | Skeleton blocks in `surfaceAlt` for lists/cards; never a blank screen |

---

## 4. Navigation

### 4.1 Structure

- **Root stack** containing: Welcome, the tab navigator, and modal/stack screens.
- **Bottom tabs (5):** Home · Transactions · Budgets · Reports · Settings.
- **Floating Add button** on Home and Transactions opens **Add Transaction** as a modal.
- Android hardware/gesture **Back** closes modals and sheets first, then pops stack screens, then (on a tab root) exits the app.

| Tab | Icon (outline / filled) | Root screen |
|---|---|---|
| Home | `home-outline` / `home` | Dashboard |
| Transactions | `list-outline` / `list` | Transaction history |
| Budgets | `pie-chart-outline` / `pie-chart` | Budgets |
| Reports | `bar-chart-outline` / `bar-chart` | Reports |
| Settings | `settings-outline` / `settings` | Settings |

### 4.2 Navigation diagram

```mermaid
flowchart TD
    Launch[Native splash] --> Init[Open database and run migrations]
    Init --> First{Onboarding complete?}
    First -- No --> Welcome[Welcome]
    Welcome -- Get Started --> Home
    First -- Yes --> Home

    subgraph Tabs[Bottom tabs]
        Home[Home]
        Tx[Transactions]
        Bud[Budgets]
        Rep[Reports]
        Set[Settings]
    end

    Home -- Add button --> Add[Add Transaction modal]
    Tx -- Add button --> Add
    Home -- Tap transaction --> Edit[Edit Transaction]
    Tx -- Tap transaction --> Edit
    Home -- Budget snapshot --> Bud
    Tx -- Filter button --> Filter[Filter and sort sheet]
    Bud -- Set or edit budget --> BudSheet[Set Budget sheet]
    Set --> Cats[Manage Categories]
    Cats --> CatForm[Add or Edit Category]
    Set --> About[About]
    Set -. development only .-> Diag[Diagnostics]
```

### 4.3 Route map (Expo Router, planned)

```
app/
├── _layout.tsx                 Root stack, providers (database, theme)
├── welcome.tsx                 Welcome
├── (tabs)/
│   ├── _layout.tsx             Bottom tabs
│   ├── index.tsx               Home
│   ├── transactions.tsx        Transaction history
│   ├── budgets.tsx             Budgets
│   ├── reports.tsx             Reports
│   └── settings.tsx            Settings
├── transaction/
│   ├── new.tsx                 Add Transaction (modal)
│   └── [id].tsx                Edit Transaction
├── categories/
│   ├── index.tsx               Manage Categories
│   ├── new.tsx                 Add Category
│   └── [id].tsx                Edit Category
├── about.tsx                   About
├── account.tsx                 Account — sign in / create account (Phase 8, D-105)
└── diagnostics.tsx             Diagnostics (development only)
```

Filter/sort and Set Budget are bottom sheets rendered within their screens, not separate routes. The exact file layout is confirmed in Phase 1 against the installed Expo Router version.

### 4.4 Main user flow — add an expense

1. Open app → Home.
2. Tap **+** → Add Transaction (type = Expense, date = Today).
3. Type amount → tap a category → (optional) note → **Save**.
4. Toast "Expense saved" → back on Home; balance, monthly totals, recent list, and budget snapshot are updated.

---

## 5. Screen specifications

Each screen lists: **Purpose · Components · Layout · Interactions · Navigation · Empty state · Errors/validation.**

### 5.1 Splash (native)
- **Purpose:** Cover app start while fonts load and the database opens.
- **Components/Layout:** App icon centred on `background`.
- **Behaviour:** Hidden as soon as fonts are loaded and the database is ready.
- **Errors:** If the database cannot open, the splash hides and a full-screen error view appears with a primary **Try again** button and the message: "Hisaab couldn't open your data. Your data has not been changed or deleted. Tap Try again. If the problem continues, close and reopen the app."
  - The error view offers **only** Try again. It does not suggest or offer Reset as a recovery step.
  - The app never resets, deletes, or recreates the user's data automatically. Data is reset only if the user explicitly chooses **Reset all data** in Settings, after the two confirmation dialogs that explain it permanently deletes their data (§5.8).

### 5.2 Welcome (first launch only)
- **Purpose:** Introduce the app.
- **Components:** Illustration area (simple geometric shapes in brand colours), app name (`h1`), tagline, three value points with icons — "Track every rupee in seconds", "Stay within your monthly budget", "Private — your data stays on this phone", primary **Get Started** button.
- **Layout:** Vertically centred content; button pinned to the bottom with 24 dp margin.
- **Interactions:** Get Started → saves onboarding flag → replaces Welcome with Home (Back does not return to Welcome).
- **Empty/Errors:** If saving the flag fails, show a toast and still continue to Home (it will appear again next launch). Toast text: "Couldn't save your progress. Welcome will show again next time." (D-58)

### 5.3 Home (Dashboard)
- **Purpose:** Current financial position at a glance.
- **Components:** Header ("Hisaab") · Month switcher card (‹ Previous month · month header, caption "This month" · Next month ›; in a past month a "Back to this month" ghost button instead of the caption — D-100) · Balance card · two Stat cards (section "Income and expenses": Income / Expenses of the selected month) · Budget snapshot card · "Recent transactions" section (5 rows + "See all"; "Latest in October 2026" for a past month) · FAB. *(Until Phase 8 the header showed the current month and there was no switcher; D-100.)*
- **Layout:** Vertical scroll; cards in the order listed; FAB fixed above tab bar.
- **Interactions:** Tap transaction → Edit Transaction. "See all" → Transactions tab. Tap budget snapshot → Budgets tab (current month only; read-only in a past month). Pull to refresh re-reads data. **Month (FR-DSH-08/09, D-100):** ‹ / › or a horizontal swipe across the content (finger right = previous month, left = next) from January 2000 to the current month; › is disabled in the current month (no future months, D-17). The balance card reads "Available balance" (all time, BR-01) in the current month and "Balance at end of October 2026" in a past month; income, expenses, the budget snapshot and the list follow the selected month. While a newly selected month loads, the placeholders show.
- **Empty state:** No transactions → balance Rs 0; recent section replaced by: "No transactions yet — Tap + to add your first income or expense. Tip: add the money you already have as income under *Other Income*." No overall budget → snapshot card reads "Set a monthly budget" with a Ghost button. Past month without transactions → "No transactions in October 2026 — Nothing was recorded in this month." (calendar icon); without a budget → "No monthly budget — None was set for October 2026." (no button).
- **Errors:** Load failure → error banner with Try again; cards show placeholders, not wrong numbers.

### 5.4 Add Transaction (modal) / Edit Transaction
- **Purpose:** Create or change a transaction quickly.
- **Components:** Header (Close ×, title "New transaction"/"Edit transaction", in edit mode a Delete icon) · Expense/Income segmented control · Amount input · Category grid (4 columns of category tiles with names, plus "Manage" link) · Date field · Note field (counter "0/200") · Primary **Save** button.
- **Layout:** Amount dominant at the top; category grid scrolls; Save pinned above the keyboard.
- **Interactions:**
  - Amount: accepts digits and one decimal point; at most 2 decimals; thousands separators shown while typing.
  - Switching type clears the selected category (if any) and shows a brief hint.
  - Date picker cannot select future dates.
  - Save validates all fields; on success → toast → close.
  - Edit: Delete → confirmation "Delete this transaction? This can't be undone." → Delete / Cancel.
  - Closing with unsaved changes → "Discard changes?" dialog.
- **Navigation:** Opened from FAB (Home/Transactions) or by tapping a transaction. Closes back to the opener.
- **Empty state:** If a type has no active categories → message "No active income categories" with a link to Manage Categories.
- **Validation messages:**
  - Amount empty → "Enter an amount."
  - Zero → "Amount must be more than Rs 0."
  - Too large → "Amount can't be more than Rs 99,999,999.99."
  - Too many decimals → "Use at most 2 decimal places."
  - No category → "Choose a category."
  - Future date → "Date can't be in the future."
  - Note too long → "Note can be at most 200 characters."
- **Errors:** Save failure → error banner "Couldn't save. Your entry is still here — try again." (input is kept). A known cause shows its own message instead, e.g. "This category is archived. Choose another one." (`src/db/errors.ts`).
- **Implementation (Phase 3, D-59):** the amount field stops at two decimals while typing, so "Use at most 2 decimal places." only appears for pasted text; other amount input → "Enter a valid amount, like 1,250 or 1,250.50."; a date outside 1 Jan 2000…today → "Choose a date from 1 Jan 2000 to today.". Discard dialog: "Discard changes?" · "Your changes to this transaction will be lost." · **Keep editing** / **Discard**. Toasts: "Transaction saved", "Transaction deleted". Save shows a spinner and cannot be pressed twice.

### 5.5 Transactions (history)
- **Purpose:** Browse, search, and filter all transactions.
- **Components:** Header with title and filter icon (badge shows active filter count) · Search field · Active filter chips (removable) + "Clear all" · Summary line (count, total income, total expense for the current results) · Sectioned list grouped by date (section header: "Today", "Yesterday", or "Tue, 3 Nov" with daily net) · FAB.
- **Filter and sort sheet:** Type (All/Income/Expense) · Categories (multi-select chips) · Date range (This month, Last month, Last 3 months, All time, Custom → start/end pickers) · Sort (Newest, Oldest, Highest amount, Lowest amount) · **Apply** and **Reset** buttons.
- **Interactions:** Search updates as the user types (debounced ~300 ms). Tap row → Edit Transaction. Default view: All time, newest first.
- **Empty states:** No data at all → "No transactions yet" + Add button. No matches → "No transactions match your search or filters" + Clear filters button.
- **Validation:** Custom range with start after end → "Start date must be before end date"; Apply disabled.
- **Errors:** Load failure → error banner with Try again.
- **Implementation (Phase 4, D-65):** "Last 3 months" is this calendar month and the two before it; a custom range includes both its start and end days. Search ignores spaces around the text and matches the note or the category name, ignoring case for A–Z; `%` and `_` are matched literally. Highest/Lowest amount puts equal amounts newest first.
- **Implementation (Phase 4, D-66):** sorted by amount, the list has no date sections and each row shows "date · note". Chips: type, each category, date range (not search or sort); the badge counts them; Clear all / Clear filters also clear search and sort. The sheet groups categories by type for All and marks archived ones "(archived)". No-matches sentence: "Try a different search, or clear the filters."; load error: "Couldn't load your transactions."; custom range chip: "1 Oct 2026 – 31 Oct 2026".
- **Implementation (Phase 6, D-89):** opened from a Reports category, the screen replaces its filters and search with that category and a custom range of the period's days (the current period ends today; the week of 27 Dec 1999 starts on 1 Jan 2000), shown as the usual chips. A malformed link changes nothing.

### 5.6 Budgets
- **Purpose:** Set and monitor monthly limits.
- **Components:** Month switcher ("‹ November 2026 ›"; › disabled for the current month) · Overall budget card (spent / limit, remaining or "Rs X over", progress bar, status chip) · "Category budgets" list (Budget rows) · "Add category budget" button · informational notice when category budgets exceed the overall budget.
- **Set Budget sheet:** Category (fixed when editing; picker of active expense categories without a budget when adding) · Amount input · helper "Applies from November 2026 and repeats every month" · **Save** · **Remove budget** (edit mode, with confirmation).
- **Interactions:** Tap a budget row (current month only) → sheet. Past months: read-only, banner "Past months can't be edited".
- **Empty state:** No budgets in the selected month → "Set a monthly budget to see how your spending compares." + **Set overall budget** button (current month only).
- **Validation:** Same amount rules as transactions; "Choose a category" when adding a category budget.
- **Errors:** Save failure → error banner; sheet stays open with values.
- **Implementation (Phase 5, D-82):** ‹ stops at January 2000. Toasts "Budget saved", "Budget removed". Remove dialog "Remove this budget?" · "Earlier months keep their budget." · **Cancel** / **Remove**; remove failure → banner "Couldn't remove the budget. Try again.". Save failure → the service message when known, otherwise "Couldn't save. Your entry is still here — try again." (§5.4). Load failure → "Couldn't load your budgets." with **Try again**. Over-allocation notice: "Your category budgets add up to more than your overall budget.". Past month without budgets → "No budgets in October 2026" · "No budget was set for this month." (no button).

### 5.7 Reports
- **Purpose:** Show spending patterns.
- **Components:** Week | Month segmented control · Period switcher ("‹ November 2026 ›" or "‹ 9–15 Nov 2026 ›") · Summary row (Income, Expenses, Net) · Chart card A: Month view → income vs. expense grouped bars for 6 months; Week view → daily expense bars Mon–Sun · Chart card B: category donut with total in the centre · Ranked category list (tile, name, amount, % of expenses, thin bar).
- **Interactions:** Tap a bar → tooltip with exact amounts. Tap a category in the list → Transactions tab pre-filtered by that category and period.
- **Empty state:** "No transactions in this period" for the whole screen; if there is income but no expenses, the category card says "No expenses in this period".
- **Accessibility:** Each chart has a text summary readable by screen readers (e.g. "November: income Rs 50,000, expenses Rs 32,450").
- **Errors:** Load failure → error banner with Try again.
- **Implementation (Phase 6, D-86 – D-89):** Reports opens on the current month; switching Week/Month starts again at the current week or month; ‹ stops at January 2000 or the week of 27 Dec 1999. Archived categories appear by name only. Tapping a category opens Transactions filtered by it and the period (hint "Shows these transactions", D-89); Android Back from there goes to Home, as for every tab. Load failure → "Couldn't load your reports." with **Try again**. Charts use existing colour tokens and show no y-axis numbers. Tapping a bar shows its exact amounts in a line under the chart ("November: income Rs 50,000, expenses Rs 32,450", "Monday Rs 1,500"; before a tap "Tap a bar to see its amounts."). Percentages have one decimal, dropped when it is 0 (`50 %`, `33.3 %`). Chart summaries for TalkBack: "Income vs. expenses, June to November 2026. June: income Rs 0, expenses Rs 0; …", "Daily expenses, 9–15 Nov 2026. Monday Rs 1,500; …", "Spending by category, total Rs 10,000. Food Rs 5,000, 50 percent; …".
- **Implementation (Phase 7, D-95):** in the Month view a card "Spending trend" below "Income vs. expenses" shows a line of monthly expense totals for the six months ending with the selected month (`expense` colour, no y-axis numbers). It is not interactive; TalkBack reads it as one element: "Spending trend, June to November 2026. June Rs 0; … November Rs 32,450.". The Week view does not show it.

### 5.8 Settings
- **Purpose:** Preferences and data management.
- **Components (grouped list):**
  - *Appearance:* Theme → Light / Dark / System (radio list in a sheet).
  - *Data:* Manage categories › · Export CSV › (stretch; shown since Phase 7, D-94) · Export JSON › (all data, D-116) · Reset all data (destructive text).
  - *About:* About Hisaab › · Version (read-only).
  - *Developer* (development builds only): Diagnostics ›.
- **Reset flow:** Dialog 1: "Reset all data? This deletes all transactions, budgets and custom categories." → Continue → Dialog 2: "Are you absolutely sure? This can't be undone." → **Reset** (destructive). Toast "All data reset".
- **Errors:** Reset failure → nothing is deleted (transaction rolled back); error banner.
- **Implementation (Phase 7, D-91):** the Theme row shows the current choice and opens a sheet titled "Theme" with the radio options System (hint "Follows your phone"), Light and Dark. The choice is saved first and applied when the save succeeds; otherwise the theme stays and the toast "Couldn't save your theme. Try again." appears. The saved theme is applied before the splash hides.
- **Implementation (Phase 7, D-92):** the dialogs are "Reset all data?" · "This deletes all transactions, budgets and custom categories." · **Cancel** / **Continue**, then "Are you absolutely sure?" · "This can't be undone." · **Cancel** / **Reset**. While the reset runs the row reads "Resetting…"; afterwards the user stays on Settings and every data screen reloads. A failure shows the banner "Couldn't reset your data. Nothing was deleted." at the top of Settings.
- **Implementation (Phase 8, D-105):** an **Account** group comes first, only when the app has valid account settings (Supabase in D-104; Firebase since D-108/D-109); otherwise it is hidden and Settings looks as before. Signed out: row "Sign in or create account" › (icon `person-circle-outline`) opens Account (§5.13), with the caption "Optional. Everything in Hisaab works without an account." under the group. Signed in: "Signed in as" with the email as its value, and "Sign out" (icon `log-out-outline`; "Signing out…" while it runs). **Unverified email (D-111):** the value reads "*email* · Not verified"; rows "Resend verification email" (icon `mail-outline`; "Sending…", then disabled with "Resend in 45 s" for 60 s) and "I've verified my email" (icon `checkmark-circle-outline`; "Checking…"); caption "We sent a link to *email*. Open it, then tap I've verified my email.". Toasts "Verification email sent", "Email verified" (the rows and the note disappear), "Not verified yet. Open the link in the email first.", or the network or rate-limit message. Both need the internet; nothing is checked in the background. **Sync (D-115):** while signed in, **Sync now** (icon `sync-outline`) follows Sign-in rows; its value is the status in words — "Syncing…", "Synced 20 Nov 2026, 10:42", "Not synced yet", "Offline · will try again", "Couldn't sync", "Verify your email to sync" or "Off for this account" (the row is disabled while syncing, unverified or for another account). A toast reports the result: "Synced", "Synced. 1 record changed on two phones; the newer change was kept.", or the network, sign-in or retry message. With another account's data on the phone the caption reads "This phone's data is synced with another account, so it isn't synced with this one." **Delete account** (destructive, icon `trash-outline`) is the last row and opens §5.14. While signed in, the Reset all data dialog reads "This deletes all transactions, budgets and custom categories on this phone and in your cloud copy." (D-114). Export JSON shares `hisaab-data-YYYY-MM-DD.json` ("Export data"), with the same messages as Export CSV, except a failure: "Couldn't export your data. Try again." (D-116). Sign out asks "Sign out?" · "Your data stays on this phone." · **Cancel** / **Sign out**; it works offline, changes no data on the phone and shows the toast "Signed out".
- **Implementation (Phase 7, D-94):** Export CSV opens the Android share sheet ("Export transactions") with `hisaab-transactions-YYYY-MM-DD.csv`; while it runs the row reads "Exporting…". Toasts: "No transactions to export.", "Sharing isn't available on this phone.", "Couldn't export your transactions. Try again.".

### 5.9 Manage Categories
- **Purpose:** Organise categories.
- **Components:** Expense | Income segmented control · list of active categories (tile, name, "Default" tag) · "Show archived" toggle revealing archived categories · "Add category" button.
- **Interactions:** Tap → Edit Category. Long-press is not used (all actions available on the edit screen).
- **Empty state:** Archived list empty → "No archived categories".
- **Implementation (Phase 4, D-64):** the lists come from the database; while loading they show skeleton rows, and a failure shows "Couldn't load your categories." with **Try again**. An empty active list says "No active expense categories" (or income).

### 5.10 Add / Edit Category
- **Components:** Name input (counter 0/30) · Type segmented control (**add mode only**; edit mode shows type as read-only text) · Icon grid (24 icons: the 13 default-category icons, then the 11 in D-60) · Colour swatches (12) · Live preview tile · **Save** · edit mode: **Archive** / **Restore**, and **Delete** (only for unused custom categories).
- **Validation:** Empty → "Enter a name." · > 30 → "Name can be at most 30 characters." · Duplicate → "You already have an expense category called 'Food'." (if the duplicate is archived: "…an archived category called 'Food'. Restore it instead?").
- **Dialogs:** Archive with active budget → "Archiving 'Shopping' will also end its monthly budget from this month. Continue?" · Delete → "Delete 'Gym'? This can't be undone."
- **Rules surfaced to the user:** Default categories show "Default categories can't be deleted, but you can archive them." Used categories show "Used by 12 transactions — archive it instead." Categories with budget history show "Has budget history — archive it instead." (D-53)
- **Implementation (Phase 4, D-63):** one transaction → "Used by 1 transaction — archive it instead."; the duplicate message names the type ("You already have an income category called 'Salary'.") or the archived form above; a category removed while its edit screen is open → "This category no longer exists.".
- **Implementation (Phase 4, D-64):** toasts "Category added", "Category saved", "Category archived", "Category restored", "Category deleted", then the form returns to Manage Categories. A duplicate name is shown under Name; any other save failure shows the §5.4 banner "Couldn't save. Your entry is still here — try again." Delete failure → "Couldn't delete the category. Try again.". No "Discard changes?" dialog. Every archive asks first: "Archive 'Gym'?" · "It won't be offered for new transactions. Past transactions keep it, and you can restore it any time." · **Cancel** / **Archive**. Restore needs no confirmation.
- **Implementation (Phase 5, D-83):** with a budget in effect this month the archive dialog reads "Archive 'Shopping'?" · "Archiving 'Shopping' will also end its monthly budget from this month. Continue?" · **Cancel** / **Archive**; archiving and ending the budget happen in one transaction, earlier months keep the budget, and Restore does not bring it back.

### 5.11 About
- **Components:** App icon, name, tagline, version · "What Hisaab does" paragraph · "Your data" notice: *"Your data is stored on this phone. If you sign in, it is also copied to your Hisaab cloud copy (Firebase, in Doha, Qatar), and comes back when you sign in again. The copy on this phone is not encrypted. Without an account, uninstalling Hisaab deletes all your data."* (since D-113; until then "stored only on this phone … not backed up") · Built with: React Native, Expo, TypeScript, SQLite · Credits: *"Developed by Hadia Hassan, Computer Engineering Technology, International Islamic University Islamabad"* (confirmed by the student; no supervisor line — D-96, replacing the earlier placeholders `[Student Name]`, `[Programme, University]`, supervised by `[Supervisor Name]`) · Open-source licences note.

### 5.12 Diagnostics (development only)
- **Purpose:** Run database self-tests on the phone (see [TESTING_STRATEGY.md §4.4](TESTING_STRATEGY.md#44-on-device-database-self-tests-diagnostics-screen)).
- **Components:** "Run database self-tests" button · results list (test name, ✓/✗, message) · summary (e.g. "18/18 passed") · SQLite version and schema version.
- **Behaviour:** Uses a separate temporary database file; never touches the user's data; deletes the temporary file afterwards.
- **Implementation (Phase 3):** `app/diagnostics.tsx`, reached from Settings → Developer (shown only when `__DEV__`); in a release build the route redirects to Home. Runs DEV-01…DEV-16 and the adapter contract AC-01…AC-13 on `hisaab_selftest.db` — 29 checks since Phase 7, when DEV-15 (reset) was added (D-92; 28 before); each result shows ✓/✗ **and** "Passed"/"Failed: …" (status is not shown by colour alone).
- **Implementation (Phase 4, D-62, D-67):** a second section, "Performance data (TC-HIS-12)", **does change the user's data**: **Seed 1,000 test transactions** (refused while test transactions exist), **Time history queries** ("Slowest history query: 37 ms (18 runs)") and **Remove test transactions** (asks "Remove 1,000 test transactions?" · "Your own transactions are not touched."). It shows "Test transactions: N". The self-test sentence "Your data is never touched." applies to the self-test section only.
- **Implementation (Phase 8, D-102, D-103):** the section is renamed "Performance data (TC-HIS-12, NFR-17)" and gains **Time screen loads**: a summary header "7 of 8 within 300 ms (3 runs each)" and one line per item, e.g. "Home (this month): 42 ms — within 300 ms" or "Reports (Week): 310 ms — over 300 ms" (over-target lines in the `error` colour; the verdict is always in words). Timing a save adds and deletes a Rs 1 `[dev-timing]` expense, so the user's data ends as it was. Seeding or removing test transactions clears the shown results.

### 5.13 Account (Phase 8, D-105)
- **Purpose:** Sign in or create an account (FR-AUTH-01). Optional: everything else works without one (NFR-07, D-104).
- **Route:** `app/account.tsx`, a pushed stack screen titled "Account", opened from Settings while signed out. Android Back returns to Settings; no "Discard changes?" dialog. Without Firebase settings (D-109) a link to it goes to Settings.
- **Components:** error banner (on failure) · **Sign in | Create account** segmented control (opens on Sign in) · **Email** field (email keyboard, no auto-capitalisation, autofill `email`) · **Password** field (hidden text, autofill `password` / `new-password`, an eye button "Show password" / "Hide password"; helper "At least 8 characters." when creating an account) · **Forgot password?** text button (Sign in only, D-111) · reset card (after a reset email) · privacy line *"Your email and password are sent to Firebase (Google), our account provider. When you're signed in, your transactions, budgets and categories are also kept in your Hisaab cloud copy (Firebase, Doha, Qatar)."* (since D-113; earlier "Your transactions stay on this phone.") (since D-109; until then it named Supabase) · primary **Sign in** / **Create account** button, pinned at the bottom.
- **Validation:** the same Zod schemas as the auth service (`signInSchema`, `signUpSchema`): "Enter a valid email address.", "Enter your password.", "Password must be at least 8 characters.", "Password is too long." (Create account only: more than 72 bytes; Sign in has no upper limit, D-110). Switching mode clears the messages and the banner.
- **Results:** signed in → toast "Signed in", back to Settings. Created and signed in at once → toast "Account created", back to Settings — **always the case on Firebase** (D-109), which signs a new account in immediately, unverified; the verification email is sent at once (D-111) and Settings shows how to verify. The Supabase-era "Check your email" card was removed in F4.
- **Errors:** the auth service's fixed messages in the error banner, the typed values kept — e.g. "Incorrect email address or password.", "Couldn't create an account with this email. If you already have one, sign in." (an address that already has an account, D-109), "Couldn't connect. Check your internet connection and try again.", "Too many attempts. Wait a few minutes and try again.", "Choose a stronger password." (also when the Firebase project's password policy asks for more, D-110). Never server text, tokens or keys. The button cannot be pressed twice while it works.
- **Forgot password? (FR-AUTH-04, D-111):** checks only the Email field ("Enter a valid email address."), sends Firebase's reset email and shows, for every address, the card "If an account exists for *email*, we sent a link to reset the password. Open it, set a new password, then sign in here." (announced by TalkBack). The button then reads "Forgot password? (45 s)" and is disabled for 60 s. Switching to Create account hides it and the card. The new password is set on Firebase's own page (the project's password policy: at least 8 characters).


### 5.14 Delete account (Phase 8, D-114)
- **Purpose:** Delete the account and its cloud copy (FR-AUTH-06). The data on the phone is kept.
- **Route:** `app/account-delete.tsx`, a pushed stack screen titled "Delete account", opened from Settings while signed in; signed out or without accounts, a link to it goes to Settings. Android Back returns to Settings.
- **Components:** error banner (on failure) · "Deleting your account removes it, together with your Hisaab cloud copy. This can't be undone." · "Your data on this phone is kept. To remove it too, use Reset all data in Settings." (`textSecondary`) · **Password** field (hidden, autofill `password`, show/hide button, helper "Enter your password to confirm.") · destructive **Delete account** button pinned at the bottom.
- **Flow:** an empty password → "Enter your password." under the field; otherwise the dialog **"Delete your account?"** · "Your account and your cloud copy will be deleted. Your data on this phone is kept." · Cancel / **Delete** (destructive). Then: the password is confirmed, the cloud copy deleted, the account deleted; toast "Account deleted" and back on Settings, signed out. Automatic syncs are paused meanwhile.
- **Errors (banner, nothing reported deleted):** the auth service's messages (e.g. "Incorrect email address or password.", "Too many attempts. …", "For your security, sign out, sign in again, then try again."); offline: "Couldn't connect. Check your internet connection and try again. Your account was not deleted."; "Couldn't delete your account. Try again."; if only the account could not be deleted: "Your cloud data was deleted, but your account wasn't. Try again; your data on this phone is kept."; without Firebase settings: "Accounts are not available in this version of the app."

---

## 6. Accessibility checklist (applied to every screen)

- [ ] Text contrast meets the ratios in §2.1.
- [ ] Touch targets ≥ 48 × 48 dp.
- [ ] Icon-only buttons have `accessibilityLabel`; amounts are read as "Expense, 1,250 rupees".
- [ ] Status shown by text/icon as well as colour.
- [ ] Usable at the largest standard Android font size.
- [ ] Logical focus order; dialogs trap focus and return it on close.

---

## 7. Date and time handling

- **Local device date:** all calendar dates shown in the UI — "Today", "Yesterday", default transaction dates, the date picker's latest selectable date, month labels, and reporting periods — are based on the **Android device's local date** (its current date and time zone).
- **Weeks run Monday to Sunday.** Weekly reports start on **Monday** and end on **Sunday**. The Week view period switcher, daily bars (Mon–Sun), and every weekly calculation use this same definition, consistent with the project's Monday-to-Sunday week (decision D-25).
- **Months are calendar months** (1st to last day), based on the same local date.
- Storage formats and calculation rules are defined in [DATABASE_DESIGN.md §7](DATABASE_DESIGN.md#7-date-and-time-handling).
