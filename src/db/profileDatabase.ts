/**
 * Which SQLite file holds whose data (D-122, APP_ARCHITECTURE.md §4). Pure functions only.
 *
 * - `hisaab.db` is the device database: it always holds the device settings (theme, onboarding)
 *   and is never renamed. Its data belongs to the account in its `sync_state.account_uid`, or to
 *   the guest when there is none. It is never handed to another profile.
 * - When `hisaab.db` belongs to an account, the guest uses `hisaab-guest.db`.
 * - Every other account uses its own `hisaab-account-<uid>.db`, created empty.
 *
 * So guest records and each account's records are in different files; nothing is copied between
 * them.
 */

export const DEVICE_DATABASE_NAME = 'hisaab.db';
export const GUEST_DATABASE_NAME = 'hisaab-guest.db';

/** `sync_state` keys that say whom a file belongs to and whether that account was deleted. */
export const PROFILE_MARKER_KEYS = {
  accountUid: 'account_uid',
  deletedAt: 'account_deleted_at',
  deletionStartedAt: 'account_deletion_started_at',
  /** How far an unfinished account deletion got (D-123). */
  deletionStage: 'account_deletion_stage',
} as const;

/**
 * An unfinished account deletion (D-123): `cloud_deleting` — the cloud copy may be partly
 * deleted; `cloud_deleted` — it was found empty, and the Firebase account may still exist.
 */
export type DeletionStage = 'cloud_deleting' | 'cloud_deleted';

/**
 * The stage of an unfinished deletion from its two markers, or `null` when there is none. A
 * started marker without a stage (written before D-123) and an unknown stage both count as
 * `cloud_deleting`: how much of the cloud copy is left is not known.
 */
export function deletionStageOf(
  startedAt: string | null,
  stage: string | null,
): DeletionStage | null {
  if (stage === null) return startedAt === null ? null : 'cloud_deleting';
  return stage === 'cloud_deleted' ? 'cloud_deleted' : 'cloud_deleting';
}

// Firebase uids are letters and digits; `_` and `-` are allowed, nothing that changes the path.
const ACCOUNT_UID = /^[A-Za-z0-9_-]{1,128}$/;

export type ProfileRole = { kind: 'guest' } | { kind: 'account'; uid: string };

export type ProfileSelection = { name: string; role: ProfileRole };

export function isValidAccountUid(uid: string): boolean {
  return ACCOUNT_UID.test(uid);
}

/** `hisaab-account-<uid>.db`; a uid that could change the file's folder is refused. */
export function accountDatabaseName(uid: string): string {
  if (!isValidAccountUid(uid)) throw new RangeError('The account id cannot name a file.');
  return `hisaab-account-${uid}.db`;
}

/**
 * The file for `role`, given the owner of `hisaab.db` (`null`: the guest's). An account opens
 * `hisaab.db` only when it is that account's; the guest only when it has no owner.
 */
export function selectProfileDatabase(
  hisaabOwner: string | null,
  role: ProfileRole,
): ProfileSelection {
  if (role.kind === 'account') {
    const name = hisaabOwner === role.uid ? DEVICE_DATABASE_NAME : accountDatabaseName(role.uid);
    return { name, role };
  }
  return { name: hisaabOwner === null ? DEVICE_DATABASE_NAME : GUEST_DATABASE_NAME, role };
}

export type ProfileMarkers = {
  accountUid: string | null;
  deletedAt: string | null;
  deletionStartedAt: string | null;
};

export type ProfileCheck = 'ok' | 'deleted' | 'wrongOwner';

/**
 * Whether an opened file may be shown for `role`: never a deleted account's file, never an owned
 * file to the guest, never another account's file. A started but unfinished deletion does not
 * block: an account that can still sign in still exists.
 */
export function checkProfile(markers: ProfileMarkers, role: ProfileRole): ProfileCheck {
  if (markers.deletedAt !== null) return 'deleted';
  if (role.kind === 'guest') return markers.accountUid === null ? 'ok' : 'wrongOwner';
  return markers.accountUid === null || markers.accountUid === role.uid ? 'ok' : 'wrongOwner';
}

/** `hisaab` for `hisaab.db`, `hisaab-guest` for `hisaab-guest.db`: the start of backup names. */
export function databaseBaseName(databaseName: string): string {
  return databaseName.endsWith('.db') ? databaseName.slice(0, -'.db'.length) : databaseName;
}
