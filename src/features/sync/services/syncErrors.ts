import { FirebaseError } from 'firebase/app';

/**
 * Sync failures (D-113, D-115), kept apart from the Firestore adapter so the rest of the app can
 * use them without loading Firestore.
 */

/** Why a sync failed, in the words the screen needs; never Firebase's own text. */
export type SyncFailure = 'offline' | 'denied' | 'unknown';

export class SyncError extends Error {
  readonly failure: SyncFailure;

  constructor(failure: SyncFailure) {
    super(`Sync failed (${failure}).`);
    this.name = 'SyncError';
    this.failure = failure;
  }
}

/** Maps a Firestore error to a failure, without passing its message on. */
export function syncFailureOf(error: unknown): SyncFailure {
  if (error instanceof SyncError) return error.failure;
  if (error instanceof FirebaseError) {
    if (error.code === 'unavailable' || error.code === 'deadline-exceeded') return 'offline';
    if (error.code === 'permission-denied' || error.code === 'unauthenticated') return 'denied';
  }
  if (error instanceof TypeError) return 'offline';
  return 'unknown';
}
