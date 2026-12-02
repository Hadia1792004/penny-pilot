# Penny-Pilot Privacy Policy

> **Status: published 2 December 2026 (D-137)** at
> <https://hadia1792004.github.io/pennypilot-legal/privacy.html> (public repository
> `Hadia1792004/pennypilot-legal`, GitHub Pages). Every statement is based on the app's code and
> Decision Log (`docs/PROJECT_CONTEXT.md`). The published text, without this note, is
> [public-pages/privacy.md](public-pages/privacy.md); keep the two in step, and change the published
> copy only with a new effective date. Decided by the student (1 Dec 2026): deletion by email within
> 30 days, target age 18 and over.

**App:** Penny-Pilot for Android (`com.ziaships.pennypilot`)
**Developer:** Hadia Hassan, Computer Engineering Technology, International Islamic University
Islamabad
**Contact:** pennypilot.support@gmail.com
**Effective date:** 2 December 2026

## 1. Summary

- Penny-Pilot works fully **without an account**. Without one, everything you enter stays on your
  phone and the app sends nothing over the internet.
- An account is **optional**. If you create one or log in, your sign-in is handled by Google Firebase
  Authentication (and by Google Sign-In if you choose **Continue with Google**). After you verify
  your email address, your categories, transactions and budgets are also stored in Google Cloud
  Firestore so they can be restored.
- Penny-Pilot has **no advertising, no analytics and no crash reporting**. It does not sell your
  data or share it with anyone for advertising or marketing.

## 2. Data stored only on your phone

Penny-Pilot keeps these in a database on your phone:

- **Transactions:** income or expense, amount in Pakistani Rupees, category, date and an optional
  note you write.
- **Categories and monthly budgets.**
- **Settings:** the theme and whether you have seen the Welcome screen.
- **Technical records** needed to keep the phone and the cloud copy in step: record identifiers,
  change times and markers for deleted records.

Data entered without an account and each account's data are kept in **separate files** on the
phone. Data entered without an account is never uploaded or given to an account.

**The data on your phone is not encrypted**, and Penny-Pilot has no app lock. Anyone who can use
your unlocked phone, or read its storage, may be able to see it. Your login session is kept in the
phone's secure storage (the Android Keystore), not in the database.

Penny-Pilot turns off Android's automatic cloud backup for its data, and Android's
phone-to-phone transfer does not copy its databases or your login session. **Without an account,
uninstalling the app deletes all your data, and it cannot be recovered.**

## 3. Data used when you have an account (optional)

Penny-Pilot connects to the internet only for its optional account features, and only after you
choose to create an account or log in. It then connects to Google Firebase, and to Google Sign-In
if you choose **Continue with Google**. Both are provided by Google LLC.

| Data | Where it goes | Why |
|---|---|---|
| Your email address and password (Firebase handles the password; Penny-Pilot does not store it) | Firebase Authentication | To create your account and log you in |
| With **Continue with Google**: your Google account's email address, name and profile picture link as provided by Google (Penny-Pilot does not show or use the name or picture) | Google Sign-In, then Firebase Authentication | To log you in with Google |
| An account identifier created by Firebase | Firebase Authentication and Cloud Firestore | To keep your records with your account |
| Email verification and password reset messages | Sent by Firebase to your email address | To confirm your address and to let you reset your password |
| Your categories, transactions (including notes) and budgets, with their identifiers and change times | Cloud Firestore, location **nam5 (United States — Central, multi-region)** | To keep a copy you can restore after reinstalling or on another phone |

- Your records are uploaded **only after your email address is verified**.
- Firebase security rules allow only you, when logged in, to read or change your records.
- Data travels between the app and Google's services over encrypted (HTTPS) connections.
- Your cloud copy is stored in the **United States**, which may be outside your country.
- Google, as the provider of Firebase and Google Sign-In, may process technical information such as
  your IP address to run and protect its services, under its own terms:
  <https://firebase.google.com/support/privacy> and <https://policies.google.com/privacy>.

Penny-Pilot does not ask for your location, contacts, camera, microphone, SMS, call logs or files,
and does not connect to your bank.

## 4. Exports

You can export your transactions as a CSV file or all your records as a JSON file. The file is made
on your phone and given to Android's share menu; **you choose where it goes**, and after that it is
outside Penny-Pilot's control. Exports contain your records only — no email address, password,
login session or account details.

## 5. How long data is kept

- **On your phone:** until you delete it in the app (records, categories, budgets, or Settings →
  Reset all data) or uninstall the app. Logging out keeps that account's data on the phone so it is
  there when you log in again.
- **In Firebase:** until you delete the records or delete your account (section 6).

## 6. Deleting your account and data

**In the app:** Settings → **Delete account**. You confirm with your password, or with Google for
an account that uses Google sign-in. Penny-Pilot then:

1. deletes every record stored for your account in Cloud Firestore;
2. deletes your Firebase account, which also logs you out.

If deletion stops part-way (for example, without a connection), the app tells you and lets you
finish deleting or keep your account; if you keep it, the app uploads your records from this phone
again.

**What may remain:**

- The copy of that account's data **on this phone** is kept but never opened again by the app; it is
  removed when you uninstall Penny-Pilot.
- If another phone is still logged in to the same account and uploads a change at the moment of
  deletion, that record can remain in Cloud Firestore. Log out on your other phones before deleting,
  or contact us (below) and we will remove it.
- Google may keep deleted data in its systems for a limited time as part of its normal operation, as
  described in its privacy policy.

**Without the app:** send an email from your account's email address to
**pennypilot.support@gmail.com** with the subject "Delete my Penny-Pilot account". We will delete
your Firebase account and its cloud records within 30 days and reply when it is done.
See also: [Delete your Penny-Pilot account](ACCOUNT_DELETION.md) (public version:
[public-pages/delete-account.md](public-pages/delete-account.md); published at
<https://hadia1792004.github.io/pennypilot-legal/delete-account.html>).

## 7. Your choices

- Use Penny-Pilot without an account; nothing leaves your phone.
- Export, change or delete your records at any time.
- Delete your account at any time (section 6).
- Ask us about your data at pennypilot.support@gmail.com.

## 8. Children

Penny-Pilot is intended for adults aged 18 and over and is not directed at children.

## 9. Permissions

Penny-Pilot uses internet access only for the optional account features described in section 3.
(Internal: re-check the permission list of the production AAB in the Play Console —
`PLAY_STORE_RELEASE.md` §1; not part of the public text.)

## 10. Changes to this policy

If this policy changes, the new version will be published at the same address with a new effective
date.
