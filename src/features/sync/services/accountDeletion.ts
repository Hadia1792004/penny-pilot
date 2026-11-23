import type { DbClient } from '@/db/client';
import type { AuthResult } from '@/features/auth/services/authService';

import { syncFailureOf } from './syncErrors';
import {
  cancelAccountDeletion,
  markAccountDeleted,
  markAccountDeletionStarted,
  type CloudStore,
} from './syncService';

/**
 * Account deletion (FR-AUTH-06, D-114, D-122), without Cloud Functions (the Spark plan, D-108):
 *
 * 1. the password is confirmed with Firebase (it requires a recent sign-in);
 * 2. the account's database is marked "deletion started";
 * 3. every document under `users/{uid}` is deleted — the security rules let only the owner do
 *    this, so no one else's data can be touched;
 * 4. the Firebase account is deleted, which also signs the user out;
 * 5. the account's database is marked deleted: every row and its owner are kept, and the app never
 *    opens it again (D-122). It is not turned into guest data.
 *
 * The account is reported deleted only when step 4 succeeded. If step 3 or 4 fails, the marker is
 * removed and the database forgets the cloud copy, so its next sync uploads a complete copy (held
 * rows still never leave the phone). The caller keeps the database open meanwhile (`holdProfile`).
 */

export const ACCOUNT_DELETION_MESSAGES = {
  offline:
    "Couldn't connect. Check your internet connection and try again. Your account was not deleted.",
  cloudFailed: "Couldn't delete your account. Try again.",
  accountFailed:
    "Your cloud data was deleted, but your account wasn't. Try again; your data on this phone is kept.",
} as const;

export type AccountDeletionResult = { ok: true } | { ok: false; message: string };

/** The account calls deletion needs (`authService`, or a fake in tests). */
export type DeletionAuth = {
  reauthenticate(input: unknown): Promise<AuthResult>;
  deleteAccount(): Promise<AuthResult>;
};

export async function deleteAccountAndCloudData(
  db: DbClient,
  auth: DeletionAuth,
  store: CloudStore,
  password: string,
  now: () => string = () => new Date().toISOString(),
): Promise<AccountDeletionResult> {
  const confirmed = await auth.reauthenticate({ password });
  if (!confirmed.ok) return { ok: false, message: confirmed.message };

  await markAccountDeletionStarted(db, now());
  try {
    await store.deleteAll();
  } catch (error) {
    await cancelAccountDeletion(db);
    return {
      ok: false,
      message:
        syncFailureOf(error) === 'offline'
          ? ACCOUNT_DELETION_MESSAGES.offline
          : ACCOUNT_DELETION_MESSAGES.cloudFailed,
    };
  }

  const deleted = await auth.deleteAccount();
  if (!deleted.ok) {
    await cancelAccountDeletion(db);
    return { ok: false, message: ACCOUNT_DELETION_MESSAGES.accountFailed };
  }
  await markAccountDeleted(db, now());
  return { ok: true };
}
