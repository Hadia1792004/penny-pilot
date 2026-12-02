# Google Play release — Penny-Pilot (D-135)

> **Status (1 December 2026): prepared, not submitted. Nothing is published.** Publication on Google
> Play is approved by the supervisor (D-135, reported by the student). D-135 does **not** approve
> merging PR #15 or Phase 8 acceptance, and supervisor testing of the APK is **not recorded**.
> Every Play Console answer below is a proposal from the app's actual behaviour; the student
> confirms each one before entering it. Items marked **[TO CONFIRM]** are open decisions.

## 1. App identity and build

| Item | Value | Status |
|---|---|---|
| App name | Penny-Pilot (`app.json`) | Ready |
| Package | `com.ziaships.pennypilot` — permanent once uploaded to Play | Ready |
| Version | `app.json` `1.0.0`, `android.versionCode` `1` (`appVersionSource: "local"`: each later upload needs a higher versionCode in `app.json`) | Ready (decided by the student, 1 Dec 2026) |
| Build profile | `eas.json` → `production`: `distribution: "store"`, `environment: "production"`, `buildType: "app-bundle"` (AAB) | Ready (added 1 Dec 2026, D-136) |
| Environment variables | EAS `production` environment: all five §2 names present (`eas env:list --environment production`, names only, 1 Dec 2026, after build `2045a67e-…`; an earlier check the same day found none) | Ready; build `2045a67e-…` loaded all five, non-empty (its build log, names only) — see §9 |
| Signing (upload key) | EAS-managed keystore "Build Credentials vu8U3nj1JH (default)", used by the preview builds | Ready (on EAS); downloaded 1 Dec 2026, encrypted external backup **pending** — see §3 |
| Target SDK | Not set in the project; React Native 0.88's default `targetSdk` 36 (`node_modules/react-native/gradle/libs.versions.toml`) | Needs verification on the built AAB against the Play Console's current requirement |
| Permissions | `INTERNET`; four defaults blocked (D-126) | Needs verification on the built AAB |

## 2. Production environment variables (student's action)

The production build reads the same five public values as the preview build. Without them the app
builds but offers **no accounts and no Google sign-in**. They are not copied automatically. Add the
`production` environment to each existing variable in the Expo dashboard: **expo.dev → project
`pennypilot` → Environment variables → edit the variable → tick Production → Save**, for:

- `EXPO_PUBLIC_FIREBASE_API_KEY`
- `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
- `EXPO_PUBLIC_FIREBASE_APP_ID`
- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`

Check afterwards (names only): `eas env:list --environment production`. Never paste the values into
the repository, an issue or a chat.

## 3. Signing and Google sign-in (student's action; changes Firebase settings)

1. **Back up the upload key:** `eas credentials -p android` → production → keystore → download, and
   store it outside the repository. Losing it blocks updates until Google resets the upload key.

   **Status (1 Dec 2026): downloaded; secure backup pending.**
   - The student downloaded the existing production JKS keystore from EAS with
     `eas credentials -p android` (no keystore generated or replaced). Which credentials set the
     production build used (name, fingerprints) was not reported.
   - Student-reported: `@hadia-2004__pennypilot.jks` and `@hadia-2004__pennypilot_OLD_1.jks` are
     stored in the laptop's Downloads folder, and the keystore password details are saved on the
     student's phone.
   - Checked by Claude (1 Dec 2026): `git status --short` clean. Three byte-identical copies
     (SHA-256 compared, 2,191 bytes each) were also in the project folder, all ignored by Git
     (`.gitignore` `*.jks`): `@hadia-2004__pennypilot.jks` and `…_OLD_1.jks` and `…_OLD_2.jks`
     (the CLI keeps an earlier download as `_OLD_n`; three downloads, 16:40–16:48 local).
     `…_OLD_2.jks` was deleted by Claude on the student's instruction (1 Dec 2026) after its
     SHA-256 was checked against the other two; **two copies remain in the project folder**
     (`@hadia-2004__pennypilot.jks`, `…_OLD_1.jks`). They should be removed from the project folder
     once the backup below exists.
   - **Pending (recommended):** an encrypted copy outside the laptop — the `.jks` and the password
     details in a password manager, and/or an encrypted archive (for example 7-Zip AES-256) on a
     USB drive or personal cloud storage. The Downloads folder and the phone note are not yet that
     backup.
2. **Play App Signing:** on the first AAB upload, the Play Console signs the app with a key Google
   holds; the EAS keystore becomes the **upload key**.
3. **Google sign-in on Play installs:** copy the **SHA-1 of the app signing key** (Play Console →
   Test and release → App integrity → App signing) and add it to the Android app
   `com.ziaships.pennypilot` in Firebase console → Project settings → Your apps → SHA certificate
   fingerprints. Without it, "Continue with Google" fails on copies installed from Play (email
   accounts are not affected). This changes the Firebase project configuration and is done by the
   student; it is not done by Claude.

## 4. Privacy policy and account deletion page

- Texts: [PRIVACY_POLICY.md](PRIVACY_POLICY.md) and [ACCOUNT_DELETION.md](ACCOUNT_DELETION.md),
  publication-ready drafts. Public versions without the internal notes:
  [public-pages/privacy.md](public-pages/privacy.md) and
  [public-pages/delete-account.md](public-pages/delete-account.md) (1 Dec 2026). Decided by the
  student: deletion by email within 30 days, target age 18 and over; effective date 2 December
  2026; `pennypilot.support@gmail.com` exists and is monitored (confirmed 2 Dec 2026).
- **Hosted (2 Dec 2026, D-137)** on GitHub Pages from the separate public repository
  `Hadia1792004/pennypilot-legal` (`main`, root, HTTPS enforced; the app repository stays private).
  Both pages open without signing in (HTTP 200, checked from the PC 2 Dec 2026):
  - Privacy policy: <https://hadia1792004.github.io/pennypilot-legal/privacy.html>
  - Account deletion: <https://hadia1792004.github.io/pennypilot-legal/delete-account.html>

  The published copies link to each other as `.html`; the texts are otherwise the same as
  `public-pages/`. Still to do by the student: enter the URLs in the store listing (privacy policy)
  and the Data safety form (deletion URL).
- **In-app link (D-138, approved by the student 2 Dec 2026):** Google Play's User Data policy also
  asks for the privacy policy inside the app. About (`app/about.tsx`) has a **Privacy policy** row
  that opens the published policy in the phone's browser. No deletion-page row (Settings → Delete
  account is in the app). The production AAB `2045a67e` was built before this change and does not
  contain the link; it is superseded by build `35f8d7b0` (2 Dec 2026, commit `145e19b`), which
  does (§9, step 6). Device checks
  P9-C2-4 … 8 (`test-reports/phase-9.md`) passed in Expo Go on 2 Dec 2026 (student-reported; phone
  load verified in the Expo event log).

## 5. Store listing texts

**App name (28/30):** Penny-Pilot: Expense Tracker

**Short description (79/80):** Track income and expenses in rupees, set monthly budgets and see where it goes.

**Full description:**

> Penny-Pilot helps you record your daily income and expenses in Pakistani Rupees, stay within your
> monthly budgets and understand where your money goes. Every rupee, accounted for.
>
> **Record your money**
> • Add income and expenses with an amount, category, date and an optional note
> • 13 ready-made categories, plus your own with icons and colours
> • Archive categories you no longer use without losing your history
> • Search, filter and sort your full transaction history
>
> **Stay on budget**
> • Set an overall monthly budget and budgets per category
> • Progress bars and warnings at 80% and 100% of a budget
> • Your Home screen shows your balance, income, expenses and budget at a glance, for any month
>
> **See where it goes**
> • Weekly and monthly totals, income against expenses and daily spending
> • Category breakdown and a six-month spending trend
>
> **Works offline, account optional**
> • Use every feature without an account — your data stays on your phone
> • Optionally create an account with email or continue with Google to keep a cloud copy of your
>   categories, transactions and budgets, and restore it after reinstalling or on another phone
> • Export your transactions as CSV or all your data as JSON
>
> **Your data**
> • No ads, no analytics, no crash reporting
> • With an account, your data is stored with Google Firebase in the United States; see the privacy
>   policy for details
>
> Light and dark themes. Android only; English; Pakistani Rupees.

**What's new (378/500):** First release of Penny-Pilot. Record income and expenses in Pakistani
Rupees, organise them into categories, set monthly budgets and see weekly and monthly reports with
charts. Works fully offline without an account. An optional account (email or Google) keeps a cloud
copy you can restore after reinstalling. Light and dark themes, CSV and JSON export. No ads and no
analytics.

**Category:** Finance [TO CONFIRM] · **Contact email:** pennypilot.support@gmail.com · **Website:**
none [TO CONFIRM] · **Ads:** the app contains no ads.

## 6. Graphics

| Asset | File | Status |
|---|---|---|
| App icon, 512 × 512, 32-bit PNG | [play-store/icon-512.png](play-store/icon-512.png) — the supplied logo (D-120), resized | Ready |
| Feature graphic, 1024 × 500 | [play-store/feature-graphic-1024x500.png](play-store/feature-graphic-1024x500.png) — the logo, brand navy `#0A1230`, Inter, the app's tagline | Ready for review |
| Phone screenshots, 2–8, PNG or JPEG, 9:16 | **Missing** — must be real screenshots from the app on the phone | Student's action |

Screenshots: take them on the phone from the preview or production build, with made-up example data
(no personal data, no real email address). Suggested set: Home, Add transaction, Transactions,
Budgets, Reports (with the trend chart), Settings; one or two in the dark theme. Use the phone's
screenshot button so nothing is edited.

## 7. Data safety form (proposed answers — confirm before submitting)

Based on the code: Firebase Authentication, Cloud Firestore and — for **Continue with Google** —
Google Sign-In (`src/features/auth/services/googleSignIn.ts`) are the only services the app sends
data to, and only for accounts (`src/features/auth/services/`, `src/features/sync/services/`); no
analytics, advertising or crash-reporting library is installed.

| Question | Proposed answer |
|---|---|
| Does the app collect or share any of the required user data types? | **Yes** (only when the user creates an account) |
| Is all collected data encrypted in transit? | **Yes** (HTTPS to Firebase and Google Sign-In) |
| Do you provide a way for users to request that their data is deleted? | **Yes** — in the app (Settings → Delete account) and by email; deletion page URL <https://hadia1792004.github.io/pennypilot-legal/delete-account.html> |
| Personal info → **Email address** | Collected; **optional**; purpose: Account management; not shared |
| Personal info → **Name** | Collected (Firebase stores the name from Google sign-in); **optional**; Account management; not shared |
| Personal info → **Other info** (profile picture link from Google sign-in) | Collected (Firebase stores the link Google provides; the app does not show or use it); **optional**; Account management; not shared. Category choice [TO CONFIRM] in the Play Console |
| Personal info → **User IDs** | Collected (Firebase account identifier); **optional**; Account management, App functionality; not shared |
| Financial info → **Other financial info** (transactions, budgets, categories, notes) | Collected; **optional** (only with an account and a verified email); App functionality; not shared |
| Data processed only on the device (accounts not used) | Not "collected" in Play's sense |
| Shared with third parties | **No** — Firebase and Google Sign-In are service providers processing data for the app |
| Location, contacts, photos, app activity, device IDs, diagnostics | **Not collected** |

## 8. Other Play Console declarations (proposed)

| Item | Proposal |
|---|---|
| Content rating (IARC) | Category: Utility / productivity. No violence, sexual content, profanity, drugs, gambling; no user-to-user sharing or communication; no location sharing; no purchases. Expected: rated for everyone. The student answers the questionnaire |
| Target audience | **18 and over** (decided by the student, 1 Dec 2026) — a personal-finance app; not designed for children (avoids the Families policy) |
| Financial features declaration | The app is a personal expense and budget tracker; it offers no banking, loans, payments, investing or cryptocurrency. Choose the option that matches in the Play Console |
| Ads | No ads |
| Government app / news / health | No |
| App access | "All or some functionality is restricted": everything works without an account; account features (sync, restore, account deletion) need a login with a **verified** email. Provide a reviewer test account created by the student, never stored in the repository [TO CONFIRM] |

## 9. Testing before release

| Check | Status |
|---|---|
| `npm run check`, CI on PR #15, `expo-doctor` | Pass (see the Phase 9 report and the commit's CI run) |
| Preview APK `3eec53bb-…` (commit `f16e880`) on the phone | Trend chart labels passed, student-reported (P9-F1-6) |
| Production AAB | **Built** — EAS build `35f8d7b0-628d-4a1e-b5c5-87733c750c95` (2 Dec 2026, 07:16:33–07:37:57 UTC): status FINISHED, distribution store, profile `production`, commit `145e19b` (contains the in-app privacy link, D-138; code otherwise as `162a7e5`, the only other non-document changes being two test files), `1.0.0` (versionCode `1`), SDK 58.0.0; artifact expires 1 Jan 2027 (`eas build:view`). Signed with the EAS keystore "Build Credentials vu8U3nj1JH (default)" (the upload key); the build command reported all five §2 variables loaded from the `production` environment (names only; each non-empty in `eas env:list production`, checked just before by length, values not read out); `.env` and the `.jks` files were not uploaded (`.gitignore`, no `.easignore`). Not downloaded, uploaded or installed |
| Production AAB (superseded) | EAS build `2045a67e-a300-4f78-af2f-31092ec74e23` (1 Dec 2026): status FINISHED, profile `production`, commit `162a7e5`, `com.ziaships.pennypilot` `1.0.0` (versionCode `1`), SDK 58; artifact expires 31 Dec 2026 (`eas build:view`). Its build log lists all five §2 variables under "Project environment variables", each non-empty (names and lengths checked, values not read out); not downloaded, uploaded or installed. **Superseded** by `35f8d7b0`: built before the in-app privacy link (D-138) — do not upload |
| Smoke test of a Play-installed copy (start, add a transaction, account login, Google sign-in, sync, delete account with a test account) | Not performed — through the Play testing track |
| Supervisor testing of the APK (D-132) | **Not recorded** |

## 10. Remaining steps, in order

1. [x] Version `1.0.0`, versionCode `1` (`app.json`, decided by the student, 1 Dec 2026).
2. [x] Add the five variables to the EAS `production` environment (§2) — all five names present,
   checked 1 Dec 2026.
3. [ ] Back up the EAS upload key (§3.1) — downloaded 1 Dec 2026; encrypted external backup
   pending.
4. [x] Host the privacy policy and deletion page; fill in their URLs (§4) — published on GitHub
   Pages 2 Dec 2026 (D-137); entering them in the Play Console is part of step 8.
5. [x] Approve and add the in-app privacy policy link (§4) — approved and implemented 2 Dec 2026
   (D-138, commit `471172c`; CI run `46826535804` passes); device checks P9-C2-4 … 8 passed in
   Expo Go 2 Dec 2026 (student-reported, load log-verified).
6. [x] Build: `eas build --platform android --profile production` — build
   `35f8d7b0-628d-4a1e-b5c5-87733c750c95`, finished 2 Dec 2026 from `145e19b`, with the in-app
   privacy link (D-138), `1.0.0` / versionCode `1` (§9). The earlier build `2045a67e` (1 Dec 2026)
   predates the link and is superseded — do not upload it.
7. [ ] Google Play developer account: registration and its one-time fee (CON-5 is not yet amended),
   identity verification — the student's action.
8. [ ] Create the app in the Play Console; complete the listing (§5, §6) and declarations (§7, §8).
9. [ ] Upload the AAB to a testing track. **Check in the Play Console** whether this developer
   account must run a closed test first (newer personal accounts: a minimum number of testers for a
   minimum number of days before production access).
10. [ ] Add the app signing key's SHA-1 to Firebase (§3.3); test Google sign-in on a Play install.
11. [ ] Smoke-test the Play-installed build (§9).
12. [ ] Apply for production access if required; then roll out to production — the final submission
    is pressed by the student.
13. [ ] Publication is confirmed only when the Play Console shows the release as available on Google
    Play; then record it (Decision Log, README, Phase 10 report).
