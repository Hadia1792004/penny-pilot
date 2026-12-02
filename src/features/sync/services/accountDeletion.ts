import type { DbClient } from '@/db/client';
import type { DeletionStage } from '@/db/profileDatabase';
import type { AuthResult } from '@/features/auth/services/authService';

import type { SyncGate } from './syncGate';
import { syncFailureOf } from './syncErrors';
import {
  clearAccountDeletion,
  getAccountDeletionStage,
  markAccountDeleted,
  restoreCloudCopy,
  setAccountDeletionStage,
  type CloudStore,
} from './syncService';

/**
 * Account deletion (FR-AUTH-06, D-114, D-122, D-123), without Cloud Functions (the Spark plan,
 * D-108). Every step can stop — no connection, the app closed — and the phone remembers how far
 * it got (`account_deletion_stage`), so it is finished or undone only by the user's choice:
 *
 * 1. no other deletion or restore may run (refused); running syncs finish and no new one starts
 *    (the sync gate); the database is held open;
 * 2. the password is confirmed with Firebase (it requires a recent sign-in);
 * 3. stage `cloud_deleting`; every document under `users/{uid}` is deleted — transactions, budgets,
 *    then categories — until a pass finds the cloud empty (another phone may write meanwhile);
 * 4. stage `cloud_deleted`; one more check that the cloud is still empty;
 * 5. the Firebase account is deleted, which also signs the user out; if Firebase asks for a
 *    recent sign-in, the password the user gave in this attempt is confirmed once more;
 * 6. the database is marked deleted: every row and its owner are kept, and the app never opens it
 *    again (D-122).
 *
 * A failure leaves the stage as it is: the sync stays off, and Settings offers to finish deleting
 * (the password again) or to keep the account (`keepAccount`, which restores the cloud copy). No
 * sync metadata is reset and no row is deleted, so nothing deleted can come back (D-123).
 */

export const ACCOUNT_DELETION_MESSAGES = {
  offline:
    "Couldn't connect. Check your internet connection and try again. Your account was not deleted.",
  cloudFailed: "Couldn't delete your account. Try again.",
  accountFailed:
    "Your cloud data was deleted, but your account wasn't. Try again; your data on this phone is kept.",
  restoreOffline: "Couldn't connect. Check your internet connection and try again.",
  restoreFailed: "Couldn't restore your cloud copy. Try again.",
  notConfirmed: 'Confirm that you want to delete your account.',
  busy: 'Your account deletion or restore is still running. Wait for it to finish.',
} as const;

/**
 * Passes of `deleteAll` before giving up while documents keep appearing (another phone uploading).
 * The first pass deletes; a pass that finds nothing proves the cloud empty.
 */
export const MAX_DELETE_PASSES = 3;

export type AccountDeletionResult = { ok: true } | { ok: false; message: string };

/** The account calls deletion needs (`authService`, or a fake in tests). */
export type DeletionAuth = {
  reauthenticate(input: unknown): Promise<AuthResult>;
  deleteAccount(): Promise<AuthResult>;
};

/** What a deletion or a restore runs with: the profile's database, its gate and its hold. */
export type DeletionContext = {
  db: DbClient;
  store: CloudStore;
  gate: SyncGate;
  /** `ProfileDatabaseProvider.holdProfile`: keeps the database open until released. */
  holdProfile: () => () => void;
  now?: () => string;
};

/**
 * The user's two confirmations of this attempt: the password (Google's account picker for a
 * Google-only account, D-130), and Delete in the dialog.
 */
export type DeletionConfirmation =
  { password: string; confirmed: true } | { method: 'google'; confirmed: true };

class CloudNotEmptyError extends Error {
  constructor() {
    super('The cloud copy kept changing while it was deleted.');
    this.name = 'CloudNotEmptyError';
  }
}

/** Deletes until a pass finds nothing (D-123); throws if documents keep appearing. */
async function deleteUntilEmpty(store: CloudStore): Promise<void> {
  for (let pass = 0; pass < MAX_DELETE_PASSES; pass += 1) {
    if ((await store.deleteAll()) === 0) return;
  }
  throw new CloudNotEmptyError();
}

function cloudFailure(error: unknown): AccountDeletionResult {
  return {
    ok: false,
    message:
      syncFailureOf(error) === 'offline'
        ? ACCOUNT_DELETION_MESSAGES.offline
        : ACCOUNT_DELETION_MESSAGES.cloudFailed,
  };
}

/**
 * Runs `work` alone: no other deletion or restore at the same time (refused, not queued — the
 * other one may change what this one should do), every sync finished and blocked, and the
 * database held open.
 */
async function exclusively(
  context: DeletionContext,
  work: () => Promise<AccountDeletionResult>,
): Promise<AccountDeletionResult> {
  const leave = context.gate.tryExclusive();
  if (!leave) return { ok: false, message: ACCOUNT_DELETION_MESSAGES.busy };
  try {
    const unblock = await context.gate.blockAndDrain();
    const release = context.holdProfile();
    try {
      return await work();
    } finally {
      release();
      unblock();
    }
  } finally {
    leave();
  }
}

/**
 * Deletes the account and its cloud copy, or continues a deletion that did not finish (D-123).
 * Only with this attempt's password (or Google, D-130) and confirmation; never started by the app.
 */
export async function finishAccountDeletion(
  context: DeletionContext,
  auth: DeletionAuth,
  confirmation: DeletionConfirmation,
): Promise<AccountDeletionResult> {
  if (confirmation.confirmed !== true) {
    return { ok: false, message: ACCOUNT_DELETION_MESSAGES.notConfirmed };
  }
  // What the account confirms with; asked again for a second confirmation, never stored.
  const identity =
    'password' in confirmation ? { password: confirmation.password } : { method: 'google' };
  const { db, store } = context;
  const now = context.now ?? (() => new Date().toISOString());
  return exclusively(context, async () => {
    const confirmed = await auth.reauthenticate(identity);
    if (!confirmed.ok) return { ok: false, message: confirmed.message };

    // A deletion that stopped earlier carries on from where it was; the cloud is checked anyway.
    let stage: DeletionStage | null = await getAccountDeletionStage(db);
    if (stage !== 'cloud_deleted') {
      await setAccountDeletionStage(db, 'cloud_deleting', now());
      try {
        await deleteUntilEmpty(store);
      } catch (error) {
        return cloudFailure(error);
      }
      await setAccountDeletionStage(db, 'cloud_deleted', now());
      stage = 'cloud_deleted';
    }

    // Right before the account goes: anything another phone uploaded meanwhile is deleted too.
    try {
      await deleteUntilEmpty(store);
    } catch (error) {
      await setAccountDeletionStage(db, 'cloud_deleting', now());
      return cloudFailure(error);
    }

    let deleted = await auth.deleteAccount();
    if (!deleted.ok && deleted.failure === 'RECENT_SIGN_IN_REQUIRED') {
      // The same attempt, the same password (or Google again): confirmed once more, never stored.
      const again = await auth.reauthenticate(identity);
      if (again.ok) deleted = await auth.deleteAccount();
    }
    if (!deleted.ok) return { ok: false, message: ACCOUNT_DELETION_MESSAGES.accountFailed };
    await markAccountDeleted(db, now());
    return { ok: true };
  });
}

/**
 * "Keep my account" (D-123): the cloud copy is made complete again from this phone
 * (`restoreCloudCopy`), then the deletion markers go and the sync runs as before. An unverified
 * account never uploaded anything (the rules need a verified email), so only its markers go.
 */
export async function keepAccount(
  context: DeletionContext,
  options: { verified: boolean },
): Promise<AccountDeletionResult> {
  const { db, store } = context;
  return exclusively(context, async () => {
    // Nothing to keep: the deletion finished, or the account was already kept, meanwhile.
    if ((await getAccountDeletionStage(db)) === null) return { ok: true };
    try {
      if (options.verified) await restoreCloudCopy(db, store, context.now);
    } catch (error) {
      return {
        ok: false,
        message:
          syncFailureOf(error) === 'offline'
            ? ACCOUNT_DELETION_MESSAGES.restoreOffline
            : ACCOUNT_DELETION_MESSAGES.restoreFailed,
      };
    }
    await clearAccountDeletion(db);
    return { ok: true };
  });
}
