import type { HeldStatus } from './services/heldRecords';

/**
 * What the app says about held records (D-122, UI_UX_AND_BRANDING.md §5.4, §5.6, §5.8, §5.10).
 * A held record that was uploaded once may still have a copy in the cloud; the app never claims a
 * deletion reached other phones.
 */
export const HELD_RECORD_MESSAGES = {
  caption: "This record stays on this phone only. Changes aren't synced.",
  deleteMessage:
    'This deletes it on this phone only. A copy may remain in your cloud copy and on your other phones.',
  deletedToast: 'Deleted on this phone only',
  resetExtra:
    'Records kept on this phone only are deleted here; their older copies in your cloud copy are not changed.',
} as const;

/**
 * Welcome's one-time note when an account's data is on this phone but the guest has their own
 * database (D-122).
 */
export const PROFILE_NOTICE = 'Data from your account stays with that account. Log in to see it.';

/** "1 record stays on this phone only." / "12 records stay on this phone only." */
export function keptOnPhoneText(count: number): string {
  return count === 1
    ? '1 record stays on this phone only.'
    : `${count} records stay on this phone only.`;
}

/** Deleting it removes it here only, while a copy may remain in the cloud. */
export function deletesOnPhoneOnly(status: HeldStatus): boolean {
  return status.keptOnPhone && status.inCloud;
}
