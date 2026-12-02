# UI/UX and Branding

> **Project:** Penny-Pilot (formerly Hisaab, renamed by D-120) — *Every rupee, accounted for.*
> **Document status:** Phase 0 — Draft for supervisor review

---

## 1. Brand identity

| Element | Definition |
|---|---|
| Name | **Penny-Pilot** (D-120; until 21 Nov 2026 **Hisaab**, Urdu/Hindi: *account, reckoning, keeping count*). Android package `com.ziaships.pennypilot`. |
| Tagline | **Every rupee, accounted for.** |
| Personality | Calm · trustworthy · quietly premium · practical |
| Voice | Short, plain, encouraging. Never shaming ("You're Rs 1,200 over your Food budget" — not "You overspent!"). |
| Visual idea | Numbers are the hero. Generous white space, one strong brand colour, soft surfaces, minimal decoration. |
| App icon | The supplied Penny Pilot logo: a copper coin with a paper-plane mark on cockpit navy (D-120; source `hisaab screenshot.docx`, 512 × 512). Used full-bleed as the icon and the Android adaptive foreground on `#0A1230`. No monochrome (themed) icon until a transparent version of the logo is supplied. *(Phase 1–8: a teal rounded square with a white lowercase **h**.)* |
| Splash | App icon centred on dark navy `#0A1230` in both themes (D-120) — configured via `expo-splash-screen`, not built as a React screen. |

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
| `primary` | `#101A3A` | `#FFC247` | Primary buttons, active tab, links, focus ring (cockpit navy; beacon amber in dark) |
| `primaryPressed` | `#0A1230` | `#E6A92E` | Pressed state of primary elements |
| `onPrimary` | `#FFFFFF` | `#101A3A` | Text/icons on `primary` |
| `primarySoft` | `#E8EAF2` | `#373745` | Selected chips, highlighted rows |
| `accent` | `#FFC247` | `#FFC247` | Small highlights only (e.g. illustration details); never text on light surfaces |
| `background` | `#F6F7F9` | `#0A1230` | Screen background |
| `surface` | `#FFFFFF` | `#141F45` | Cards, sheets, tab bar |
| `surfaceAlt` | `#F3F4F7` | `#1C2852` | Inputs, pressed rows, skeletons |
| `border` | `#E3E6EE` | `#2A3766` | Card borders, dividers |
| `textPrimary` | `#101A3A` | `#EEF1F8` | Headings, amounts, body |
| `textSecondary` | `#5B6480` | `#9AA3C0` | Labels, secondary info |
| `textMuted` | `#5B6480` | `#9AA3C0` | Captions, placeholders, disabled text |
| `income` | `#087A57` | `#2ED3A0` | Income amounts, "On track" |
| `expense` | `#D12F4E` | `#FF5470` | Expense amounts |
| `warning` | `#A6510A` | `#FFC247` | "Warning" budget status (80 %–< 100 %) |
| `error` | `#D12F4E` | `#FF5470` | "Limit reached" / "Over budget", validation errors, destructive buttons |
| `info` | `#3E5BD8` | `#6C8CFF` | Informational notices |
| `overlay` | `rgba(16,26,58,0.45)` | `rgba(0,0,0,0.6)` | Behind modals and sheets |

**Penny-Pilot palette (D-120, 21 Nov 2026).** Confirmed by the student: navy `#101A3A`, amber `#FFC247`, income `#2ED3A0`, expense `#D12F4E`, dark expense `#FF5470`, information `#6C8CFF`, light background `#F6F7F9`, dark background `#0A1230`, dark surface `#141F45`, light border `#E3E6EE`, light secondary text `#5B6480`, dark secondary text `#9AA3C0`, dark primary text `#EEF1F8`. `#2ED3A0` (1.9 : 1 on white) and `#6C8CFF` (3.2 : 1 on white) fail §6 as text on light surfaces, so — as the supplied palette sheet specifies — they are the dark-theme values and the light theme uses its "on light" tones `#087A57` and `#3E5BD8`. Derived (not in the confirmed list, chosen to pass the contrast tests): `primaryPressed`, `primarySoft`, `surfaceAlt`, dark `border`; light `warning` is kept from Phase 0. The palette sheet's Penny Copper `#F26B3A` is not used: it was not in the confirmed list and gives 3.0 : 1 on white.

**Measured contrast (WCAG 2.1, re-checked for D-120 by `src/theme/contrast.test.ts`):**
- Every text colour above meets **≥ 4.5 : 1** against `background`, `surface`, and `surfaceAlt` in its theme (lowest: light `expense`/`error` on `surfaceAlt` = 4.52; dark `expense`/`error` on `surfaceAlt` = 4.58).
- `onPrimary` on `primary`: light 17.06 : 1, dark 10.61 : 1. White on light `error`: 4.97 : 1.
- `accent` is decorative only and is not used for text.
- *(Phase 0 values, teal primary `#0E7C66` / `#2BB596`, are superseded by D-120.)*

Brand primary (navy / amber) and income green are intentionally different hues so a button is never mistaken for an income amount.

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

Text scales with the Android system font size; layouts must not clip at the largest standard size (NFR-11). **At large sizes (D-124):** the tab bar grows with the label, and the five tab labels stop growing at 1.5× (at the largest size "Transactions" is wider than its tab; icons and TalkBack names are unchanged); the Add Transaction category grid has 4 columns, 3 from font scale 1.16 and 2 from 1.51, with names up to three lines; category names in lists (transactions, budgets, Reports) wrap instead of being cut off; a list row shows its value under the label from font scale 1.3. No other text is limited.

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
- **Errors:** If the database cannot open, the splash hides and a full-screen error view appears with a primary **Try again** button and the message: "Penny-Pilot couldn't open your data. Your data has not been changed or deleted. Tap Try again. If the problem continues, close and reopen the app."
  - The error view offers **only** Try again. It does not suggest or offer Reset as a recovery step.
  - The app never resets, deletes, or recreates the user's data automatically. Data is reset only if the user explicitly chooses **Reset all data** in Settings, after the two confirmation dialogs that explain it permanently deletes their data (§5.8).

### 5.2 Welcome (signed out, until a choice is made — D-121)
- **Purpose:** Introduce the app and offer an account or guest use.
- **Components:** The Penny-Pilot logo (D-120, 112 dp, radius `xl`, hidden from TalkBack), app name (`h1`, header), tagline "Every rupee, accounted for.", primary **Log in**, secondary **Create account**, ghost **Continue without account**, caption "Without an account, your data stays on this phone. You can log in or create an account later in Settings." Without Firebase settings only **Continue without account** (primary) and the caption "Your data stays on this phone." *(Until D-121: an illustration, three value points and **Get Started**.)*
- **Layout:** Logo, name and tagline vertically centred; the buttons and caption at the bottom with 24 dp margin.
- **One-time note (D-122):** when `hisaab.db` belongs to an account, the guest has a separate database; Welcome then shows an info card (icon and words) "Data from your account stays with that account. Log in to see it." until any button is pressed (`profile_notice_shown`).
- **Interactions:** Log in / Create account → Account (§5.13) on that tab; after a successful sign-in or sign-up the onboarding flag is saved and Home replaces the stack (Back does not return to Welcome or Account). Continue without account → saves the onboarding flag → replaces Welcome with Home. A restored Firebase session always opens Home. **Log out** in Settings clears the flag, so Welcome shows again; a session that ends otherwise (e.g. a password reset on another phone) keeps the flag and opens Home as a guest. No data is deleted or changed by any of these.
- **Empty/Errors:** If saving the flag fails, show a toast and still continue to Home (it will appear again next launch). Toast text: "Couldn't save your progress. Welcome will show again next time." (D-58)

### 5.3 Home (Dashboard)
- **Purpose:** Current financial position at a glance.
- **Components:** Header ("Penny-Pilot", D-120) · Month switcher card (‹ Previous month · month header, caption "This month" · Next month ›; in a past month a "Back to this month" ghost button instead of the caption — D-100) · Balance card · two Stat cards (section "Income and expenses": Income / Expenses of the selected month) · Budget snapshot card · "Recent transactions" section (5 rows + "See all"; "Latest in October 2026" for a past month) · FAB. *(Until Phase 8 the header showed the current month and there was no switcher; D-100.)*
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
  - *About:* About Penny-Pilot › · Version (read-only).
  - *Developer* (development builds only): Diagnostics ›.
- **Reset flow:** Dialog 1: "Reset all data? This deletes all transactions, budgets and custom categories." → Continue → Dialog 2: "Are you absolutely sure? This can't be undone." → **Reset** (destructive). Toast "All data reset".
- **Errors:** Reset failure → nothing is deleted (transaction rolled back); error banner.
- **Implementation (Phase 7, D-91):** the Theme row shows the current choice and opens a sheet titled "Theme" with the radio options System (hint "Follows your phone"), Light and Dark. The choice is saved first and applied when the save succeeds; otherwise the theme stays and the toast "Couldn't save your theme. Try again." appears. The saved theme is applied before the splash hides.
- **Implementation (Phase 7, D-92):** the dialogs are "Reset all data?" · "This deletes all transactions, budgets and custom categories." · **Cancel** / **Continue**, then "Are you absolutely sure?" · "This can't be undone." · **Cancel** / **Reset**. While the reset runs the row reads "Resetting…"; afterwards the user stays on Settings and every data screen reloads. A failure shows the banner "Couldn't reset your data. Nothing was deleted." at the top of Settings.
- **Implementation (Phase 8, D-105):** an **Account** group comes first, only when the app has valid account settings (Supabase in D-104; Firebase since D-108/D-109); otherwise it is hidden and Settings looks as before. Signed out: rows "Log in" › (icon `log-in-outline`) and "Create account" › (icon `person-add-outline`) open Account (§5.13) on that tab (D-121; until then one row "Sign in or create account"), with the caption "Optional. Everything in Penny-Pilot works without an account." under the group. Signed in: "Logged in as" with the email (D-133; earlier "Signed in as") on a second line under it (D-124; until then as its value), and "Log out" (D-121; until then "Sign out"; see below). **Unverified email (D-111):** the row's value reads "Not verified" (D-124; until then "*email* · Not verified"); rows "Resend verification email" (icon `mail-outline`; "Sending…", then disabled with "Resend in 45 s" for 60 s) and "I've verified my email" (icon `checkmark-circle-outline`; "Checking…"); caption "We sent a link to *email*. Open it, then tap I've verified my email.". Toasts "Verification email sent to *email*. Check your inbox and spam folder." (D-124; until then "Verification email sent"), "Email verified" (the rows and the note disappear), "Not verified yet. Open the link in the email first.", or the network or rate-limit message. Both need the internet; nothing is checked in the background. **Sync (D-115):** while signed in, **Sync now** (icon `sync-outline`) follows Sign-in rows; its value is the status in words — "Syncing…", "Synced 20 Nov 2026, 10:42", "Not synced yet", "Offline · will try again", "Couldn't sync", "Verify your email to sync" or "Off for this account" (the row is disabled while syncing, unverified or for another account). A toast reports the result: "Synced", "Synced. 1 record changed on two phones; the newer change was kept.", or the network, sign-in or retry message. With another account's data on the phone the caption reads "This phone's data is synced with another account, so it isn't synced with this one." **Delete account** (destructive, icon `trash-outline`) is the last row and opens §5.14. While signed in, the Reset all data dialog reads "This deletes all transactions, budgets and custom categories on this phone and in your cloud copy." (D-114). Export JSON shares `hisaab-data-YYYY-MM-DD.json` ("Export data"), with the same messages as Export CSV, except a failure: "Couldn't export your data. Try again." (D-116). **Log out** (D-121; until then "Sign out", icon `log-out-outline`, "Logging out…" and disabled while it runs) asks "Log out?" · "Your data stays on this phone." · **Cancel** / **Log out**; it works offline, changes no data on the phone, shows the toast "Logged out" and returns to Welcome (§5.2). A failure keeps the account, stays in Settings and shows the message.
- **Implementation (Phase 7, D-94):** Export CSV opens the Android share sheet ("Export transactions") with `penny-pilot-transactions-YYYY-MM-DD.csv` (D-124; until then `hisaab-transactions-…`); while it runs the row reads "Exporting…". Toasts: "No transactions to export.", "Sharing isn't available on this phone.", "Couldn't export your transactions. Try again.".
- **Unfinished account deletion (D-123):** when the signed-in account's database has a deletion stage, a card comes first in the Account group: header **"Account deletion didn't finish"** (`title`), "Your account deletion was interrupted. Choose whether to finish deleting your account or keep your account and restore its cloud data." (`textSecondary`), and two buttons — **Try again** (destructive; opens §5.14) and **Keep my account** (secondary). It cannot be dismissed. Keep my account asks **"Keep your account?"** · "Your cloud copy is restored from the data on this phone, and syncing starts again." · Cancel / **Keep account**; then a dialog without buttons, **"Restoring your cloud copy…"** · "Keep the app open. You can use it again when this finishes.", covers the app until the restore ends (Android Back does nothing). Success: toast "Account kept. Your cloud copy is restored." and the card goes. Failure: an error banner in the card ("Couldn't connect. Check your internet connection and try again." or "Couldn't restore your cloud copy. Try again.") and the card stays. If a deletion is still running (Try again, then Back to Settings), Keep my account is refused with "Your account deletion or restore is still running. Wait for it to finish." and changes nothing; the same banner appears on Delete account if a restore is running. Meanwhile the Sync now row reads "Paused"; tapping it shows "Sync is paused because your account deletion didn't finish. Choose what to do above."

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
- **Components:** App icon, name, tagline, version · "What Penny-Pilot does" paragraph · "Your data" notice: *"Your data is stored on this phone. Your email and password are handled by Firebase Authentication (Google). After you verify your email, your categories, transactions and budgets are also stored in Cloud Firestore, in the nam5 multi-region (United States — Central). They come back when you log in again. The copy on this phone is not encrypted. Without an account, uninstalling Penny-Pilot deletes all your data."* (D-124: the same account-data sentence as the account screens, `CLOUD_DATA_TEXT`; location corrected by D-125, until then "…in the me-central1 region (Doha, Qatar)."; from D-113 until D-124 "If you sign in, it is also copied to your Penny-Pilot cloud copy (Firebase, in Doha, Qatar)…"; until then "stored only on this phone … not backed up") · Built with: React Native, Expo, TypeScript, SQLite · Credits: *"Developed by Hadia Hassan, Computer Engineering Technology, International Islamic University Islamabad"* (confirmed by the student; no supervisor line — D-96, replacing the earlier placeholders `[Student Name]`, `[Programme, University]`, supervised by `[Supervisor Name]`) · Open-source licences note · **Privacy policy** row (D-138): a `ListRow` in its own card — icon `document-text-outline`, label "Privacy policy", detail "Opens in your browser"; it opens `PRIVACY_POLICY_URL` (the published policy, D-137) in the phone's browser; if that fails, the toast *"Couldn't open the privacy policy."*

### 5.12 Diagnostics (development only)
- **Purpose:** Run database self-tests on the phone (see [TESTING_STRATEGY.md §4.4](TESTING_STRATEGY.md#44-on-device-database-self-tests-diagnostics-screen)).
- **Components:** "Run database self-tests" button · results list (test name, ✓/✗, message) · summary (e.g. "18/18 passed") · SQLite version and schema version.
- **Behaviour:** Uses a separate temporary database file; never touches the user's data; deletes the temporary file afterwards.
- **Implementation (Phase 3):** `app/diagnostics.tsx`, reached from Settings → Developer (shown only when `__DEV__`); in a release build the route redirects to Home. Runs DEV-01…DEV-16 and the adapter contract AC-01…AC-13 on `hisaab_selftest.db` — 29 checks since Phase 7, when DEV-15 (reset) was added (D-92; 28 before); each result shows ✓/✗ **and** "Passed"/"Failed: …" (status is not shown by colour alone).
- **Implementation (Phase 4, D-62, D-67):** a second section, "Performance data (TC-HIS-12)", **does change the user's data**: **Seed 1,000 test transactions** (refused while test transactions exist), **Time history queries** ("Slowest history query: 37 ms (18 runs)") and **Remove test transactions** (asks "Remove 1,000 test transactions?" · "Your own transactions are not touched."). It shows "Test transactions: N". The self-test sentence "Your data is never touched." applies to the self-test section only.
- **Implementation (Phase 8, D-102, D-103):** the section is renamed "Performance data (TC-HIS-12, NFR-17)" and gains **Time screen loads**: a summary header "7 of 8 within 300 ms (3 runs each)" and one line per item, e.g. "Home (this month): 42 ms — within 300 ms" or "Reports (Week): 310 ms — over 300 ms" (over-target lines in the `error` colour; the verdict is always in words). Timing a save adds and deletes a Rs 1 `[dev-timing]` expense, so the user's data ends as it was. Seeding or removing test transactions clears the shown results.

### 5.12a Profile loading and recovery, held records (D-122)
- While a profile's database opens or a switch runs, a full-screen view replaces every screen: a spinner and "Opening your data…" (TalkBack progress item; Android Back does nothing). If it cannot be opened: "Your data couldn't be opened. Nothing was changed or deleted." · **Try again** (and **Log out** when signed in). A deleted account's file: "This account was deleted on this phone. Its data can't be opened in the app." Another account's file: "This data belongs to another account, so it can't be opened here."
- **Held records (§5.4, §5.6, §5.10):** an edited record whose changes stay on this phone shows the caption "This record stays on this phone only. Changes aren't synced." Deleting one that was uploaded once: the dialog says "This deletes it on this phone only. A copy may remain in your cloud copy and on your other phones." (instead of "This can't be undone." / "Earlier months keep their budget.") and the toast "Deleted on this phone only". Settings (account, when any): caption "N records stay on this phone only."; Reset's second dialog adds "Records kept on this phone only are deleted here; their older copies in your cloud copy are not changed."

### 5.13 Account (Phase 8, D-105)
- **Purpose:** Sign in or create an account (FR-AUTH-01). Optional: everything else works without one (NFR-07, D-104).
- **Route:** `app/account.tsx`, a pushed stack screen titled **"Log in"** or **"Create account"** (D-124; until then "Account" with a Sign in | Create account switch), opened from Settings while signed out, or from Welcome (§5.2, D-121), as the screen its button names. Android Back returns to Settings or Welcome; no "Discard changes?" dialog. Without Firebase settings (D-109) a link to it goes to Settings.
- **Components:** one form per screen (D-124): error banner (on failure) · **Email** field (email keyboard, no auto-capitalisation, autofill `email`) · **Password** field (hidden text, autofill `password` / `new-password`, an eye button "Show password" / "Hide password"; helper "At least 8 characters." when creating an account) · **Forgot password?** text button (Log in only, D-111) · reset card (after a reset email; "…then log in here.") · privacy line *"Your email and password are handled by Firebase Authentication (Google). After you verify your email, your categories, transactions and budgets are also stored in Cloud Firestore, in the nam5 multi-region (United States — Central)."* (D-124, the same as About; location corrected by D-125, until then "…in the me-central1 region (Doha, Qatar)."; D-113 … D-124 "…kept in your Penny-Pilot cloud copy (Firebase, Doha, Qatar)."; earlier "Your transactions stay on this phone."; until D-109 it named Supabase) · a text link to the other screen, **"Don't have an account? Create account"** or **"Already have an account? Log in"** · primary **Log in** / **Create account** button, pinned at the bottom (D-124; until then "Sign in").
- **Validation:** the same Zod schemas as the auth service (`signInSchema`, `signUpSchema`): "Enter a valid email address.", "Enter your password.", "Password must be at least 8 characters.", "Password is too long." (Create account only: more than 72 bytes; Sign in has no upper limit, D-110). Switching mode clears the messages and the banner.
- **Results:** signed in → toast "Logged in" (D-133; earlier "Signed in"), back to Settings (from Welcome: Home, D-121). Created and signed in at once → toast "Account created", back to Settings (from Welcome: Home) — **always the case on Firebase** (D-109), which signs a new account in immediately, unverified; the verification email is sent at once (D-111) and Settings shows how to verify. The Supabase-era "Check your email" card was removed in F4.
- **Errors:** the auth service's fixed messages in the error banner, the typed values kept — e.g. "Incorrect email address or password.", "Couldn't create an account with this email. If you already have one, log in." (D-133; earlier "…sign in.") (an address that already has an account, D-109), "Couldn't connect. Check your internet connection and try again.", "Too many attempts. Wait a few minutes and try again.", "Choose a stronger password." (also when the Firebase project's password policy asks for more, D-110). Never server text, tokens or keys. The button cannot be pressed twice while it works.
- **Forgot password? (FR-AUTH-04, D-111):** checks only the Email field ("Enter a valid email address."), sends Firebase's reset email and shows, for every address, the card "If an account exists for *email*, we sent a link to reset the password. Open it, set a new password, then sign in here." (announced by TalkBack). The button then reads "Forgot password? (45 s)" and is disabled for 60 s. Switching to Create account hides it and the card. The new password is set on Firebase's own page (the project's password policy: at least 8 characters).


### 5.14 Delete account (Phase 8, D-114)
- **Purpose:** Delete the account and its cloud copy (FR-AUTH-06). The data on the phone is kept.
- **Route:** `app/account-delete.tsx`, a pushed stack screen titled "Delete account", opened from Settings while signed in; signed out or without accounts, a link to it goes to Settings. Android Back returns to Settings.
- **Components:** error banner (on failure) · "Deleting your account removes it, together with your Penny-Pilot cloud copy. This can't be undone." · "This account's data on this phone is kept but can't be opened in the app again." (D-122; until then "Your data on this phone is kept. To remove it too, use Reset all data in Settings.") (`textSecondary`) · **Password** field (hidden, autofill `password`, show/hide button, helper "Enter your password to confirm.") · destructive **Delete account** button pinned at the bottom.
- **Flow:** an empty password → "Enter your password." under the field; otherwise the dialog **"Delete your account?"** · "Your account and your cloud copy will be deleted. Your data on this phone is kept." · Cancel / **Delete** (destructive). Then: the password is confirmed, the cloud copy deleted, the account deleted; toast "Account deleted" and back on Settings, signed out. Automatic syncs are paused meanwhile.
- **Errors (banner, nothing reported deleted):** the auth service's messages (e.g. "Incorrect email address or password.", "Too many attempts. …", "For your security, log out, log in again, then try again." — D-133; earlier "sign out, sign in again"); offline: "Couldn't connect. Check your internet connection and try again. Your account was not deleted."; "Couldn't delete your account. Try again."; if only the account could not be deleted: "Your cloud data was deleted, but your account wasn't. Try again; your data on this phone is kept."; without Firebase settings: "Accounts are not available in this version of the app."
- **Unfinished deletion (D-123):** opened from the Settings card's **Try again**, the screen first says "Your last attempt to delete this account didn't finish. Enter your password to finish deleting it." The password and the dialog are asked for on every attempt. While it runs, "Deleting your account… Keep the app open until it's done." (`textSecondary`, announced politely) and the button shows its spinner. A failure keeps the stage: the banner shows the message and Settings still offers both choices. Deleting runs transactions → budgets → categories, then one more check right before the account; if Firebase asks for a recent sign-in, the password of the same attempt is confirmed once more.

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
