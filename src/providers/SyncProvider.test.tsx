import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import type { CloudStore } from '@/features/sync/services/syncService';
import { SyncError } from '@/features/sync/services/syncErrors';
import { createSyncGate, type SyncGate } from '@/features/sync/services/syncGate';

import { SyncProvider, useSync } from './SyncProvider';

/**
 * Sync for the whole app (D-115): when it runs, one at a time, what it reports, and that it never
 * runs without a verified account. The engine, the database and the account are fakes.
 */

const mockAuth: {
  status: 'signedIn' | 'signedOut';
  account: { email: string; emailVerified: boolean };
  getAccountUid: () => string | null;
} = {
  status: 'signedIn',
  account: { email: 'hadia@example.com', emailVerified: true },
  getAccountUid: () => 'uid-1',
};
const mockVersion = { version: 0, bump: jest.fn() };

jest.mock('./AuthProvider', () => ({ useAuth: () => mockAuth }));
const mockDb = { name: 'db' };
jest.mock('./DatabaseProvider', () => ({ useDb: () => mockDb }));
jest.mock('./DataVersionProvider', () => ({ useDataVersion: () => mockVersion }));
const mockRelease = jest.fn();
const mockProfile: {
  selection: { role: { kind: 'guest' } | { kind: 'account'; uid: string } };
  holdProfile: jest.Mock;
  syncGate: SyncGate;
} = {
  selection: { role: { kind: 'account', uid: 'uid-1' } },
  holdProfile: jest.fn(() => mockRelease),
  syncGate: createSyncGate(),
};
jest.mock('./ProfileDatabaseProvider', () => ({ useProfile: () => mockProfile }));
jest.mock('@/features/sync/services/firestoreClient', () => ({ getFirebaseFirestore: () => null }));
jest.mock('@/db/repositories/syncRepository', () => ({
  hasPendingChanges: jest.fn(async () => true),
}));
jest.mock('@/features/sync/services/syncService', () => ({
  claimSyncAccount: jest.fn(async () => 'ok'),
  getAccountDeletionStage: jest.fn(async () => null),
  getLastSyncedAt: jest.fn(async () => '2026-11-20T10:00:00.000Z'),
  syncNow: jest.fn(async () => ({ downloaded: 0, uploaded: 2, conflicts: 0, skipped: 0 })),
}));

const engine = jest.requireMock<{
  claimSyncAccount: jest.Mock;
  getAccountDeletionStage: jest.Mock;
  syncNow: jest.Mock;
}>('@/features/sync/services/syncService');
const repository = jest.requireMock<{ hasPendingChanges: jest.Mock }>(
  '@/db/repositories/syncRepository',
);

const store = {} as CloudStore;
let createStore: jest.Mock;

async function renderSync() {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SyncProvider createStore={createStore} delayMs={10}>
      {children}
    </SyncProvider>
  );
  return renderHook(() => useSync(), { wrapper });
}

beforeEach(() => {
  mockAuth.status = 'signedIn';
  mockAuth.account = { email: 'hadia@example.com', emailVerified: true };
  mockAuth.getAccountUid = () => 'uid-1';
  mockProfile.selection = { role: { kind: 'account', uid: 'uid-1' } };
  mockProfile.holdProfile.mockClear();
  mockProfile.syncGate = createSyncGate();
  mockRelease.mockClear();
  mockVersion.version = 0;
  mockVersion.bump.mockClear();
  createStore = jest.fn(() => store);
  engine.claimSyncAccount.mockReset().mockResolvedValue('ok');
  engine.getAccountDeletionStage.mockReset().mockResolvedValue(null);
  engine.syncNow
    .mockReset()
    .mockResolvedValue({ downloaded: 0, uploaded: 2, conflicts: 0, skipped: 0 });
  repository.hasPendingChanges.mockReset().mockResolvedValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('SyncProvider', () => {
  it('without an account it is off and never touches the cloud', async () => {
    mockAuth.status = 'signedOut';
    const { result } = await renderSync();

    await act(async () => {
      await expect(result.current.syncNow()).resolves.toEqual({ ok: false, reason: 'off' });
    });
    expect(result.current.status).toEqual({ state: 'off' });
    expect(createStore).not.toHaveBeenCalled();
  });

  it.each([
    ['the guest profile', { kind: 'guest' } as const],
    ["another account's profile", { kind: 'account', uid: 'uid-2' } as const],
  ])('signed in but on %s it never syncs (D-122)', async (_case, role) => {
    mockProfile.selection = { role };
    const { result } = await renderSync();

    await act(async () => {
      await expect(result.current.syncNow()).resolves.toEqual({ ok: false, reason: 'off' });
    });
    expect(result.current.status).toEqual({ state: 'off' });
    expect(createStore).not.toHaveBeenCalled();
    expect(engine.claimSyncAccount).not.toHaveBeenCalled();
    expect(engine.syncNow).not.toHaveBeenCalled();
  });

  it("holds the profile's database for the whole run, network included (D-122)", async () => {
    let finish: (value: unknown) => void = () => {};
    engine.syncNow.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const { result } = await renderSync();
    await waitFor(() => expect(engine.syncNow).toHaveBeenCalledTimes(1));

    // While the sync waits for the network, the hold is taken and not released.
    expect(mockProfile.holdProfile).toHaveBeenCalledTimes(1);
    expect(mockRelease).not.toHaveBeenCalled();

    await act(async () =>
      finish({ downloaded: 0, uploaded: 0, conflicts: 0, skipped: 0, held: 0 }),
    );
    await waitFor(() => expect(result.current.status.state).toBe('idle'));
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  it('releases the hold when the sync fails', async () => {
    engine.syncNow.mockRejectedValueOnce(new SyncError('offline'));
    const { result } = await renderSync();

    await waitFor(() => expect(result.current.status.state).toBe('failed'));
    expect(mockProfile.holdProfile).toHaveBeenCalledTimes(1);
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  it('takes no hold when it does not run', async () => {
    mockAuth.status = 'signedOut';
    const { result } = await renderSync();

    await act(async () => {
      await result.current.syncNow();
    });
    expect(mockProfile.holdProfile).not.toHaveBeenCalled();
  });

  it('with an unverified email it waits for verification and sends nothing', async () => {
    mockAuth.account = { email: 'hadia@example.com', emailVerified: false };
    const { result } = await renderSync();

    await act(async () => {
      await expect(result.current.syncNow()).resolves.toEqual({
        ok: false,
        reason: 'needsVerification',
      });
    });
    expect(result.current.status).toEqual({ state: 'needsVerification' });
    expect(engine.syncNow).not.toHaveBeenCalled();
  });

  it('syncs once after signing in and reports when', async () => {
    const { result } = await renderSync();

    await waitFor(() => expect(result.current.status.state).toBe('idle'));
    expect(engine.syncNow).toHaveBeenCalledTimes(1);
    expect(engine.syncNow).toHaveBeenCalledWith({ name: 'db' }, store);
    expect(result.current.status).toEqual({
      state: 'idle',
      lastSyncedAt: '2026-11-20T10:00:00.000Z',
      summary: { downloaded: 0, uploaded: 2, conflicts: 0, skipped: 0 },
    });
    expect(mockVersion.bump).not.toHaveBeenCalled();
  });

  it('reloads the screens when the sync changed data here', async () => {
    engine.syncNow.mockResolvedValue({ downloaded: 3, uploaded: 0, conflicts: 0, skipped: 0 });
    await renderSync();
    await waitFor(() => expect(mockVersion.bump).toHaveBeenCalledTimes(1));
  });

  it('runs one sync at a time', async () => {
    let finish: (value: unknown) => void = () => {};
    engine.syncNow.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    const { result } = await renderSync();
    await waitFor(() => expect(engine.syncNow).toHaveBeenCalledTimes(1));

    await act(async () => {
      await expect(result.current.syncNow()).resolves.toEqual({ ok: false, reason: 'busy' });
    });
    await act(async () => finish({ downloaded: 0, uploaded: 0, conflicts: 0, skipped: 0 }));
    expect(engine.syncNow).toHaveBeenCalledTimes(1);
  });

  it('offline: reports it, and the next Sync now tries again', async () => {
    engine.syncNow.mockRejectedValueOnce(new SyncError('offline'));
    const { result } = await renderSync();
    await waitFor(() => expect(result.current.status.state).toBe('failed'));
    expect(result.current.status).toMatchObject({ failure: 'offline' });

    await act(async () => {
      await expect(result.current.syncNow()).resolves.toMatchObject({ ok: true });
    });
    expect(result.current.status.state).toBe('idle');
  });

  it('a phone whose data belongs to another account is not synced', async () => {
    engine.claimSyncAccount.mockResolvedValue('otherAccount');
    const { result } = await renderSync();
    await waitFor(() => expect(result.current.status.state).toBe('otherAccount'));
    expect(engine.syncNow).not.toHaveBeenCalled();
  });

  it('while the gate is blocked (deletion, restore) nothing runs; unblocking allows it (D-123)', async () => {
    const { result } = await renderSync();
    await waitFor(() => expect(result.current.status.state).toBe('idle'));
    const unblock = await mockProfile.syncGate.blockAndDrain();

    await act(async () => {
      await expect(result.current.syncNow()).resolves.toEqual({ ok: false, reason: 'busy' });
    });
    unblock();
    unblock();
    await act(async () => {
      await expect(result.current.syncNow()).resolves.toMatchObject({ ok: true });
    });
  });

  it('account deletion waits for a sync that is already running (D-123)', async () => {
    let finish: (value: unknown) => void = () => {};
    engine.syncNow.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    await renderSync();
    await waitFor(() => expect(engine.syncNow).toHaveBeenCalledTimes(1));

    let drained = false;
    const draining = mockProfile.syncGate.blockAndDrain().then((unblock) => {
      drained = true;
      return unblock;
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(drained).toBe(false);

    await act(async () => finish({ downloaded: 0, uploaded: 0, conflicts: 0, skipped: 0 }));
    (await draining)();
    expect(drained).toBe(true);
  });

  it('a sync still running after the provider mounts again keeps the new one waiting', async () => {
    let finish: (value: unknown) => void = () => {};
    engine.syncNow.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    const first = await renderSync();
    await waitFor(() => expect(engine.syncNow).toHaveBeenCalledTimes(1));
    await first.unmount();

    // The same database's gate: the new provider does not start a second sync meanwhile.
    const { result } = await renderSync();
    // Its sign-in sync starts from a 0 ms timer: let it run now, while the first sync still runs,
    // so it is refused too instead of starting after the first one has finished.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(engine.syncNow).toHaveBeenCalledTimes(1);
    await act(async () => {
      await expect(result.current.syncNow()).resolves.toEqual({ ok: false, reason: 'busy' });
    });
    await act(async () => finish({ downloaded: 0, uploaded: 0, conflicts: 0, skipped: 0 }));
    expect(engine.syncNow).toHaveBeenCalledTimes(1);
  });

  it('an unfinished account deletion pauses the sync until the user chooses (D-123)', async () => {
    engine.getAccountDeletionStage.mockResolvedValue('cloud_deleting');
    const { result } = await renderSync();

    await waitFor(() => expect(result.current.status).toEqual({ state: 'deletionPending' }));
    await act(async () => {
      await expect(result.current.syncNow()).resolves.toEqual({
        ok: false,
        reason: 'deletionPending',
      });
    });
    expect(engine.claimSyncAccount).not.toHaveBeenCalled();
    expect(engine.syncNow).not.toHaveBeenCalled();
    // The gate is free again for the user's choice.
    expect(mockProfile.syncGate.tryBegin()).not.toBeNull();
  });

  it('a change on the phone is uploaded a moment later, only if something waits', async () => {
    const { rerender } = await renderSync();
    await waitFor(() => expect(engine.syncNow).toHaveBeenCalledTimes(1));

    repository.hasPendingChanges.mockResolvedValueOnce(false);
    mockVersion.version = 1;
    await rerender({});
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(engine.syncNow).toHaveBeenCalledTimes(1);

    mockVersion.version = 2;
    await rerender({});
    await waitFor(() => expect(engine.syncNow).toHaveBeenCalledTimes(2));
  });

  it('back in the foreground, it syncs again', async () => {
    let listener: (state: AppStateStatus) => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      listener = handler as (state: AppStateStatus) => void;
      return { remove: jest.fn() } as never;
    });
    await renderSync();
    await waitFor(() => expect(engine.syncNow).toHaveBeenCalledTimes(1));

    await act(async () => listener('background'));
    await act(async () => listener('active'));
    await waitFor(() => expect(engine.syncNow).toHaveBeenCalledTimes(2));
  });

  it('gives the cloud side for the signed-in account, or none', async () => {
    const { result } = await renderSync();
    expect(result.current.cloudStore()).toBe(store);
    expect(createStore).toHaveBeenCalledWith('uid-1');
  });

  it('useSync outside the provider is a programming error', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(renderHook(() => useSync())).rejects.toThrow('useSync must be used inside');
  });
});
