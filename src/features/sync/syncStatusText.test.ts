import {
  formatSyncTime,
  SYNC_MESSAGES,
  syncOutcomeMessage,
  syncStatusLabel,
} from './syncStatusText';

/** What Settings says about the sync (D-115): words for every state, never a raw error. */

const summary = (conflicts = 0) => ({ downloaded: 0, uploaded: 0, conflicts, skipped: 0, held: 0 });

describe('syncStatusLabel', () => {
  it.each([
    [{ state: 'off' } as const, undefined],
    [{ state: 'needsVerification' } as const, 'Verify your email to sync'],
    [{ state: 'otherAccount' } as const, 'Off for this account'],
    [{ state: 'deletionPending' } as const, 'Paused'],
    [{ state: 'syncing', lastSyncedAt: null } as const, 'Syncing…'],
    [{ state: 'idle', lastSyncedAt: null, summary: null } as const, 'Not synced yet'],
    [
      { state: 'failed', failure: 'offline', lastSyncedAt: null } as const,
      'Offline · will try again',
    ],
    [{ state: 'failed', failure: 'denied', lastSyncedAt: null } as const, "Couldn't sync"],
  ])('%j → %p', (status, label) => {
    expect(syncStatusLabel(status)).toBe(label);
  });

  it('shows when the last sync finished, in local time', () => {
    const iso = new Date(2026, 10, 20, 9, 5).toISOString();
    expect(syncStatusLabel({ state: 'idle', lastSyncedAt: iso, summary: null })).toBe(
      'Synced 20 Nov 2026, 09:05',
    );
    expect(formatSyncTime(iso)).toBe('20 Nov 2026, 09:05');
  });
});

describe('syncOutcomeMessage', () => {
  it('says the sync worked, and how many records two phones changed', () => {
    expect(syncOutcomeMessage({ ok: true, summary: summary() })).toBe(SYNC_MESSAGES.synced);
    expect(syncOutcomeMessage({ ok: true, summary: summary(1) })).toBe(
      'Synced. 1 record changed on two phones; the newer change was kept.',
    );
    expect(syncOutcomeMessage({ ok: true, summary: summary(3) })).toBe(
      'Synced. 3 records changed on two phones; the newer changes were kept.',
    );
  });

  it.each([
    ['busy', null],
    ['off', null],
    ['needsVerification', SYNC_MESSAGES.needsVerification],
    ['otherAccount', SYNC_MESSAGES.otherAccount],
    ['deletionPending', SYNC_MESSAGES.deletionPending],
    ['offline', SYNC_MESSAGES.offline],
    ['denied', SYNC_MESSAGES.denied],
    ['unknown', SYNC_MESSAGES.unknown],
  ] as const)('%s → its message', (reason, message) => {
    expect(syncOutcomeMessage({ ok: false, reason })).toBe(message);
  });
});
