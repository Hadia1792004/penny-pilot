# Penny-Pilot — Supervisor Test Sheet (Phase 8, D-132)

Student: Hadia Hassan (BS Computer Engineering Technology, IIUI) | Supervisor: Zia ur Rahman
Build: Android APK, EAS `preview` profile, build `6a3df2f7-c5c4-400e-bf58-e654d160891b`, app version 0.1.0, from commit `703c933` (30 November 2026). It includes the sync fix D-134 and replaces build `d549c169-6651-4cb2-bab2-3275299591f7` (commit `70e9707`, 29 November 2026). Later commits change documentation only.

This is a **test build for your review, not a release**. Nothing is published to the Play Store (D-132).

> **Update (1 December 2026):** the supervisor approved publishing Penny-Pilot on Google Play (D-135, reported by the student), which supersedes D-132's restriction on publication. This build stays a test build; the Play Store release is a separate `production` build. Supervisor testing of this APK is **not recorded**, and merging PR #15 and Phase 8 acceptance are not approved by D-135.

## 1. Install (about 2 minutes)

1. On an Android phone, open the EAS build link sent by the student and download the APK.
2. Allow "Install unknown apps" for your browser when Android asks. Google Play Protect may warn about an unknown developer; choose to install anyway.
3. Open **Penny-Pilot**. No internet connection is needed unless you use an account.

## 2. What to test

Mark each line **Pass**, **Fail** or **Comment**.

| # | Area | Steps | Expected | Result |
|---|---|---|---|---|
| 1 | Start | Open the app for the first time | Welcome: Log in, Create account, Continue without account | |
| 2 | Guest mode | Continue without account | Home; nothing is sent anywhere | |
| 3 | Add | Tap **+** → add an expense, then an income (amount, category, date, note) → Save | Both appear on Home and in Transactions; amounts in Rs | |
| 4 | Edit and delete | Transactions → open one → change it → Save; then Delete transaction | The change is shown; the deleted one is gone | |
| 5 | Home months | Previous month / Next month, or swipe; Back to this month | Each month's own figures | |
| 6 | Categories | Settings → Manage categories → add, rename, archive one | Shown in the Add form; archived one hidden there | |
| 7 | Budgets | Budgets → Set overall budget; Add category budget | Progress shown in text and colour; over-budget is marked | |
| 8 | Reports | Reports → change the period; look at the charts and the spending trend | Charts and totals match the transactions | |
| 9 | Theme | Settings → Theme → Light / Dark / System | Every screen readable in both themes | |
| 10 | Export | Settings → Export CSV, then Export JSON | The share sheet opens; the files can be saved | |
| 11 | Email account | Create account with your email → open the verification email → I've verified my email | "Email verified"; Settings shows Logged in as your email | |
| 12 | Sync | Add a transaction → Sync now | "Synced" | |
| 13 | Google | Log out → Log in → **Continue with Google** → choose your Google account | Logged in; Home opens | |
| 14 | Log out and back | Log out → Log in again with the same account | Your account's data comes back; guest data stays separate | |
| 15 | Offline | Turn on Airplane mode; add a transaction; Sync now | The app keeps working; a clear offline message for sync | |
| 16 | Forgot password | Log out → Log in → Forgot password? → your email | The same message for any address; a reset email arrives | |
| 17 | Delete account (optional) | Settings → Delete account → confirm | "Account deleted"; your cloud copy and Firebase account are removed; data on the phone is kept | |
| 18 | Reset (optional) | Settings → Reset all data → confirm twice | Back to the defaults | |

Reset all data and Delete account affect only **your** data on **your** phone and account.

## 3. Your data

- Without an account, everything stays on the phone (SQLite, **not encrypted**).
- With an account, your email (and, with Google, your name and profile picture) go to Firebase Authentication; your categories, transactions and budgets are copied to Cloud Firestore in the **United States — Central multi-region** (`nam5`), readable only by your account. Deleting the account deletes that copy.
- No analytics, ads or crash reporting.

## 4. Known limitations in this build

- **Apple sign-in is not included** (D-131: needs the paid Apple Developer Program; iOS is not tested).
- **UI/UX redesign done in part** (D-119): new Phase 8 screens follow the existing design; no wider redesign.
- Exports (CSV, JSON) cannot be imported back into the app.
- Restore after reinstalling this APK (P8-F7-03) was checked on 30 November 2026: all 14 categories, 7 transactions and 3 budgets came back, with no duplicates (exports compared on the PC). A renamed default category and a deleted transaction were not part of the data, so those two cases are not checked on this build.
- Not tested: the two-phone sync tests (P8-F7-04, P8-D123-06; only one phone is available). A Reports trend chart error was seen once in development (not reproduced).

## 5. Decisions that need your answer

| Ref | Question | Student's current answer |
|---|---|---|
| Q-P8-09 | Is Apple sign-in required? Is a separate build (not Expo Go) acceptable for Google sign-in? Are both email verification and password reset required? | Apple deferred (D-131); Google in this build (D-130); both email features included (D-111) |
| Q-P8-10 | Which UI/UX redesign is expected, and how is it assessed? | Done in part (D-119, D-133) |
| Q-P8-02 | Is the account optional? | Optional; the app works fully offline (D-104, D-108) |
| Q-P8-04, 05 | Conflict rule; what logout, deletion and Reset do | Later edit wins (D-113); D-114, D-122, D-123 |
| Q-P8-06, 08 | Is cloud sync enough as backup? Is CSV enough as export? | Cloud copy as backup (D-116); CSV and JSON export |
| Q-P8-01, 03, 07 | Confirm: free Firebase plan; first sign-in keeps local data separate; Home's past-month balance | D-108; D-122; D-100 |
| Q-P8-11 | Submission deadline and timeline | — |

Decisions D-112 … D-134 were made by the student and are recorded in `docs/PROJECT_CONTEXT.md` for your review.

## 6. Acceptance (D-132)

- [ ] I have tested this build. Comments: ________________________________
- [ ] I accept this build for Phase 8 / [ ] changes needed (listed above)
- [ ] I approve the exclusions: Apple sign-in (FR-AUTH-03) / UI/UX redesign in part (FR-UIX-01)

Name: ____________________ Date: ____________ Signature: ____________________
