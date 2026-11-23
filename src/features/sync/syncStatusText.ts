import { formatShortDate, toDateKey } from '@/lib/dates';
import type { SyncOutcome, SyncStatus } from '@/providers/SyncProvider';

/**
 * What Settings shows about the sync (D-115, UI_UX_AND_BRANDING.md §5.8): the value of the
 * "Sync now" row and the toast after the user taps it. Always words, never only a colour or an
 * icon (§6), and never Firebase's own text.
 */

/** "20 Nov 2026, 10:42" in the phone's time zone (UI_UX_AND_BRANDING.md §7). */
export function formatSyncTime(iso: string): string {
  const date = new Date(iso);
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  return `${formatShortDate(toDateKey(date))}, ${time}`;
}

/** The row's value; `undefined` when there is no account. */
export function syncStatusLabel(status: SyncStatus): string | undefined {
  switch (status.state) {
    case 'off':
      return undefined;
    case 'needsVerification':
      return 'Verify your email to sync';
    case 'otherAccount':
      return 'Off for this account';
    case 'deletionPending':
      return 'Paused';
    case 'syncing':
      return 'Syncing…';
    case 'idle':
      return status.lastSyncedAt
        ? `Synced ${formatSyncTime(status.lastSyncedAt)}`
        : 'Not synced yet';
    case 'failed':
      return status.failure === 'offline' ? 'Offline · will try again' : "Couldn't sync";
  }
}

export const SYNC_MESSAGES = {
  synced: 'Synced',
  offline: "Couldn't connect. Check your internet connection and try again.",
  denied: "Couldn't sync. Sign out, sign in again, then try again.",
  unknown: "Couldn't sync. Try again.",
  needsVerification: 'Verify your email first, then sync.',
  otherAccount:
    "This phone's data is synced with another account, so it isn't synced with this one.",
  deletionPending:
    "Sync is paused because your account deletion didn't finish. Choose what to do above.",
} as const;

/** The toast after Sync now; `null` when nothing needs saying (a sync was already running). */
export function syncOutcomeMessage(outcome: SyncOutcome): string | null {
  if (outcome.ok) {
    const { conflicts } = outcome.summary;
    if (conflicts === 0) return SYNC_MESSAGES.synced;
    return conflicts === 1
      ? 'Synced. 1 record changed on two phones; the newer change was kept.'
      : `Synced. ${conflicts} records changed on two phones; the newer changes were kept.`;
  }
  switch (outcome.reason) {
    case 'busy':
    case 'off':
      return null;
    case 'needsVerification':
      return SYNC_MESSAGES.needsVerification;
    case 'otherAccount':
      return SYNC_MESSAGES.otherAccount;
    case 'deletionPending':
      return SYNC_MESSAGES.deletionPending;
    case 'offline':
      return SYNC_MESSAGES.offline;
    case 'denied':
      return SYNC_MESSAGES.denied;
    case 'unknown':
      return SYNC_MESSAGES.unknown;
  }
}
