# Penny-Pilot — Phase 8 Supervisor Review Package

Student: Hadia Hassan (BS Computer Engineering Technology, IIUI) | Supervisor: Zia ur Rahman
Prepared: 30 November 2026 | Branch: `phase-8/supabase-auth-cloud-sync` (pull request #15, ready for review, not merged) | App version: 0.1.0

This package summarises Phase 8 for the supervisor's review. Every result below comes from the project's own records: [the Phase 8 test report](test-reports/phase-8.md), [TESTING_STRATEGY.md](TESTING_STRATEGY.md), [the Decision Log](PROJECT_CONTEXT.md) and the GitHub Actions runs on pull request #15. Results are labelled by their source: **verified** (checked on the PC from files, logs or automated runs) or **student-reported** (done on the phone by the student; the PC has no record of it).

**Overall status: Phase 8 is implemented, but not complete.** It is waiting for the supervisor's decisions and testing (section 9). Two device tests need a second phone and were not run.

## 1. Project overview

Penny-Pilot (_"Every rupee, accounted for."_) is an offline-first personal expense tracker for Android. Users record income and expenses in Pakistani Rupees, organise them into categories, set monthly budgets and view reports. All data is stored on the phone in SQLite; an account is optional.

| Item | Detail |
|---|---|
| Platform | Android (iOS not tested) |
| Framework | Expo SDK 58, React Native 0.88, TypeScript (strict) |
| Local storage | SQLite (`expo-sqlite`), **not encrypted** |
| Accounts and cloud | Firebase Authentication and Cloud Firestore (Firebase JS SDK 13.1.0) |
| Phases 1–7 | Complete, merged into `main` and tagged `phase-1-complete` … `phase-7-complete` |
| Phase 8 | Accounts, cloud sync, backup and Home improvements; scope approved by the supervisor on 17 November 2026 (D-97) |

## 2. Phase 8 implementation summary

| Area | What was built | Decisions |
|---|---|---|
| Home | Month navigation (buttons and swipe) with each month's own figures | D-100 |
| Sync groundwork | Database migrations 2–4: global record ids, deletion markers, change counters, a copy of the database before each upgrade | D-101, D-113, D-122 |
| Performance | Loading-time targets and on-phone measurement | D-102, D-103 |
| Email accounts | Create account, log in, log out, email verification, password reset | D-108 … D-111, D-121, D-124 |
| Google sign-in | Continue with Google (stand-alone build only, not Expo Go) | D-130 |
| Cloud sync and backup | Automatic sync and Sync now; restore after a reinstall; conflict rule "the later edit wins" | D-112 … D-116, D-134 |
| Account deletion | Deletes the cloud copy and the Firebase account; an interrupted deletion can be finished or undone | D-114, D-123 |
| Export | CSV (transactions) and JSON (all records) | D-94, D-116 |
| Guest mode and profiles | Use without an account; separate data for the guest and each account | D-121, D-122 |
| Rebrand and fixes | Penny-Pilot name and icon, Expo slug `pennypilot`, UI/UX consistency fixes, SDK updates | D-120, D-124 … D-129, D-133 |
| Not built | Apple sign-in (deferred: needs the paid Apple Developer Program); the wider UI/UX redesign (done in part) | D-131, D-119 |

## 3. Firebase authentication and cloud sync

- **Authentication:** Firebase Authentication with email and password, and Google. The sign-in session is kept only in Android's encrypted secure storage (`expo-secure-store`), never in the database or files. Only the four public Firebase Web app values are in the app's configuration; no service-account key is in the app or in Git.
- **Cloud copy:** each account's categories, transactions and budgets are stored in its own Cloud Firestore documents (`users/{uid}/…`), in the **United States — Central multi-region** (`nam5`, D-125). The security rules (`firestore.rules`) let only the verified owner read or write them, check each record's fields and version, and never let an update change a record's creation time.
- **Sync:** download first, then upload; the later edit wins a conflict, and the number of such conflicts is shown. Without a connection the app keeps working and shows "Offline · will try again"; the changes upload on a later sync.
- **D-134 (30 November 2026):** on the preview APK, Sync now showed "Couldn't sync". The phone's log showed Firestore refusing an upload of two budgets (`permission-denied`). Code analysis found the cause: when two phones created the same budget, the upload could change the record's creation time, which the rules forbid. The fix keeps the cloud's creation time; 6 automated tests were added. On the new APK, the budgets that had been refused and new records reached the cloud and came back after a reinstall (section 7).
- **Not tested:** the rules' refusal of invalid data is checked only by text-based consistency tests; the Firestore emulator tests are prepared but not set up.

## 4. SQLite storage and guest/account data isolation

- Every screen reads and writes the phone's SQLite database; the app works fully without the internet.
- **One database file per profile (D-122):** the guest has one file and each account has its own. Logging out opens the guest's file; logging in opens that account's file. Guest records are never uploaded or given to an account (confirmed again in the reinstall check, section 7).
- Before each database upgrade the app keeps a copy of the database. Reset all data clears only the open profile; while signed in it also clears that account's cloud copy, and the dialog says so.
- The database is **not encrypted**. Android's own backup is turned off (`allowBackup: false`, D-126), so uninstalling the app deletes all local data; only an account's synced records can be restored.

## 5. APK build and installation

| Item | Detail |
|---|---|
| Current build | EAS build `6a3df2f7-c5c4-400e-bf58-e654d160891b`, profile `preview` (stand-alone APK, no development server) |
| Source | Commit `703c933` (includes the D-134 fix `aa2db10`), clean working tree |
| Version | 0.1.0 (versionCode 1); package `com.ziaships.pennypilot` |
| Built | 30 November 2026, 06:37–06:59 UTC |
| Earlier build | `d549c169-6651-4cb2-bab2-3275299591f7` (commit `70e9707`, 29 November 2026) — replaced; it does not have the D-134 fix |
| Install | Download the APK from the EAS link sent by the student; allow "Install unknown apps"; open Penny-Pilot. Steps and test sheet: [SUPERVISOR_TEST_SHEET.md](SUPERVISOR_TEST_SHEET.md) |

This is a test build, not a release; nothing is published to the Play Store (D-132). _Update (1 December 2026): Google Play publication was approved by the supervisor (D-135, reported by the student), superseding D-132's restriction on publication; the release is a separate `production` build, and nothing is published yet._

## 6. Automated tests and CI

| Check | Result |
|---|---|
| `npm run check` (type check, lint, formatting, all Jest tests with coverage) | **Pass** — 134 test suites, **2,300 tests**, all passed; coverage 97.6 % statements, 91.13 % branches, 97.8 % functions, 98.84 % lines (verified, 30 November 2026; the application code is that of `703c933`). Jest warned once that a worker process was force-exited; no test failed |
| Test types | Unit and component tests; real-SQLite database tests (sync engine against a fake cloud with the rules' checks); route tests |
| `npx expo-doctor` | 20/20 (in every CI run) |
| GitHub Actions on PR #15 (`npm ci`, `npm run check`, `expo-doctor`) | **Pass** on every Phase 8 commit of 30 November 2026: run `46366616187` on `aa2db10` (the D-134 fix), `46367183669` on `703c933` (the APK's commit), `46379471985` on `12522bb`, `46380149984` on `bd4d37d`, `46385597388` on `8d89e17` (the commit that added this package), `46386287618` on `95d0709`, `46387117013` on `60e2dee`, `46388071750` on `a54fede`, `46389782925` on `031106d` |

## 7. Mobile and cloud restore test results

Device: Samsung Galaxy A04s, Android 14 (one phone). Phone tests are done by the student.

**Cloud restore after a real reinstall (P8-F7-03, 30 November 2026, preview APK `6a3df2f7-…`).** The student exported the account's data (JSON), uninstalled the app, installed it again, logged in, let it sync and exported again twice. The exports were compared on the PC record by record.

| Check | Result |
|---|---|
| Records restored: 14 categories, 7 transactions, 3 budgets | **Pass** — verified: before and after the reinstall, 0 missing, 0 extra, 0 changed records |
| No duplicates after a second sync | **Pass** — verified: the second export equals the first |
| Guest data not given to the account | **Pass** — verified |
| A renamed default category keeps its name | **Not established** — no default category was renamed before the uninstall |
| A deleted transaction does not come back | **Not established** — the test transaction was not deleted before the uninstall |
| Home figures before and after | **Not established** — no screenshots (the figures computed from the exports are equal) |

The student reports that the restore and phone testing completed successfully. The two cases not established are covered by automated tests only.

**Earlier device tests (recorded in the test report; mostly student-reported).**

| Area | Tests | Result |
|---|---|---|
| Home month navigation, migrations, performance | P8-01 … P8-16 | Pass (17–18 Nov 2026) |
| Email accounts, verification, password reset | TC-AUTH-01 … 09, P8-F2-01 … 10, P8-F3-01, P8-F4-01 … 07 | Pass (18–20 Nov 2026; P8-F2-10 with a documented limitation) |
| Sync, logout, account deletion, export | P8-F6-01, P8-F7-01, 02, 05, 06, P8-F8-01 … 03, P8-F9-01 … 03, P8-F10-01, 02 | Pass (20 Nov 2026) |
| Rebrand, Welcome and guest mode, profile isolation, deletion recovery, fixes | P8-D120 … P8-D125, P8-D127 … P8-D129 cases | Pass, as each row of the test report says (some on a verified Expo load, others student-reported); P8-D129-04 completed with an issue |
| Google sign-in on the preview APK | P8-D130-02 … 06 | Pass (29 Nov 2026, student-reported) |
| D-134 sync fix on the new APK | P8-D134-01 | Pass in part — shown by the exports; the "Synced" toast and a sync log were not captured |

## 8. Known limitations and deferred checks

- **Second phone not available:** P8-F7-04 (the same record edited on two phones) and P8-D123-06 (an edit during an account restore) were **not run** on the current code. Their logic is covered by automated tests only.
- **Not run on a build:** P8-D126-01 … 05 and P8-D120-05 (Android permissions, backup, exports on a build, icon and splash). The preview APK makes them possible; no results were reported.
- **Open issues, not reproduced:** a Welcome screen stuck once after Log out (P8-D129-04) and a Reports trend chart error seen once.
- **Firestore rules:** the refusal of invalid data is not tested against Firebase (emulator tests not set up).
- **Not encrypted:** the phone's database and its pre-upgrade copy. Exports cannot be imported back.
- **Not implemented:** Apple sign-in (D-131); the wider UI/UX redesign (D-119).

## 9. Decisions waiting for the supervisor

- **Testing of the APK (D-132):** not started. Phase 8 is not closed and nothing is published until the supervisor has tested the build. _Update (1 December 2026): publication is approved by D-135 (reported by the student), which supersedes this restriction for publication only; supervisor testing is still not recorded, and Phase 8 stays open._
- **Exclusions:** Apple sign-in (FR-AUTH-03) and the UI/UX redesign in part (FR-UIX-01) — Q-P8-09, Q-P8-10.
- **Open questions:** Q-P8-02, Q-P8-04 … 06, Q-P8-08, Q-P8-11; confirmation of Q-P8-01, Q-P8-03 and Q-P8-07.
- **Student decisions D-112 … D-134** are recorded in the Decision Log and are not yet supervisor-approved.

## 10. GitHub branch and commits

| Item | Detail |
|---|---|
| Repository | `Hadia1792004/penny-pilot` |
| Branch | `phase-8/supabase-auth-cloud-sync`; pull request #15 into `main`, marked ready for review on 30 November 2026 (not merged — merging and the `phase-8-complete` tag wait for the supervisor's testing and acceptance, D-132) |
| APK source commit | `703c933` |
| D-134 fix | `aa2db10` |
| This package | Added by the documentation commit after `bd4d37d`; later commits change documentation only |
