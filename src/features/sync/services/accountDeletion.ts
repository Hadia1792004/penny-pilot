import type { DbClient } from '@/db/client';
import type { AuthResult } from '@/features/auth/services/authService';

import { syncFailureOf } from './syncErrors';
import { detachPhoneFromCloud, type CloudStore } from './syncService';

/**
 * Account deletion (FR-AUTH-06, D-114), without Cloud Functions (the Spark plan, D-108):
 *
 * 1. the password is confirmed with Firebase (it requires a recent sign-in);
 * 2. every document under `users/{uid}` is deleted — the security rules let only the owner do
 *    this, so no one else's data can be touched;
 * 3. the Firebase account is deleted, which also signs the user out;
 * 4. the phone's data is kept but no longer tied to the account (`detachPhoneFromCloud`).
 *
 * The account is reported deleted only when step 3 succeeded. If step 2 or 3 fails, the phone is
 * detached anyway, so its next sync uploads everything again and the cloud copy is complete.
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
): Promise<AccountDeletionResult> {
  const confirmed = await auth.reauthenticate({ password });
  if (!confirmed.ok) return { ok: false, message: confirmed.message };

  try {
    await store.deleteAll();
  } catch (error) {
    await detachPhoneFromCloud(db);
    return {
      ok: false,
      message:
        syncFailureOf(error) === 'offline'
          ? ACCOUNT_DELETION_MESSAGES.offline
          : ACCOUNT_DELETION_MESSAGES.cloudFailed,
    };
  }

  const deleted = await auth.deleteAccount();
  await detachPhoneFromCloud(db);
  if (!deleted.ok) return { ok: false, message: ACCOUNT_DELETION_MESSAGES.accountFailed };
  return { ok: true };
}
