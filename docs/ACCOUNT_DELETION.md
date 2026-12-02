# Delete your Penny-Pilot account

> **Status: published 2 December 2026 (D-137)** at
> <https://hadia1792004.github.io/pennypilot-legal/delete-account.html> (public repository
> `Hadia1792004/pennypilot-legal`, GitHub Pages) — the public web page Google Play asks for, where
> users can request account deletion. The published text, without this note, is
> [public-pages/delete-account.md](public-pages/delete-account.md); keep the two in step. Decided by
> the student (1 Dec 2026): deletion by email within 30 days. Behaviour described here is from
> `src/features/sync/services/accountDeletion.ts` and D-114, D-122, D-123 and D-130 in
> `docs/PROJECT_CONTEXT.md`.

**App:** Penny-Pilot (Android, `com.ziaships.pennypilot`), developed by Hadia Hassan
**Contact:** pennypilot.support@gmail.com

An account is optional in Penny-Pilot. If you never created one, there is no account to delete: your
data is only on your phone, and uninstalling the app removes it.

## Option 1 — Delete your account in the app

1. Open Penny-Pilot and log in.
2. Go to **Settings → Delete account**.
3. Confirm with your password, or with Google if your account uses Google sign-in.

Penny-Pilot then deletes all of your account's records in the cloud and your account itself, and
logs you out. If the deletion stops part-way (for example, without a connection), Settings shows
**Try again** to finish it, or **Keep my account** to cancel it.

## Option 2 — Ask us to delete it (no app needed)

Send an email **from your account's email address** to **pennypilot.support@gmail.com** with the
subject **"Delete my Penny-Pilot account"**. We will delete your account and its cloud records
within 30 days and reply when it is done. If you cannot write from that address, tell us the
address and we will ask you to confirm the request from it.

## What is deleted

- Your **Firebase Authentication account**: email address, sign-in details and, for Google sign-in,
  the name and picture link provided by Google.
- Your **cloud records in Cloud Firestore**: categories, transactions (with their notes) and budgets.

## What may be kept, and why

- **On your phone:** the app keeps that account's records in a file on the phone but never opens it
  again. Uninstalling Penny-Pilot removes it.
- **Records from another phone:** if another phone logged in to the same account uploads a change
  while the account is being deleted, that record can remain in the cloud. Log out on your other
  phones first, or email us and we will remove it.
- **Google's systems:** Google, which provides Firebase, may keep deleted data for a limited time as
  part of its normal operation (<https://policies.google.com/privacy>).
- Files you exported and shared yourself (CSV or JSON) are outside Penny-Pilot and are not deleted.

See also the [Penny-Pilot Privacy Policy](PRIVACY_POLICY.md) (public version:
[public-pages/privacy.md](public-pages/privacy.md); published at
<https://hadia1792004.github.io/pennypilot-legal/privacy.html>).
