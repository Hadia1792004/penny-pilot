import type { AuthResult } from '@/features/auth/services/authService';
import {
  ACCOUNT_DELETION_MESSAGES,
  deleteAccountAndCloudData,
} from '@/features/sync/services/accountDeletion';
import { SyncError } from '@/features/sync/services/syncErrors';
import { claimSyncAccount, type CloudStore } from '@/features/sync/services/syncService';

import { categoryId, insertTransaction, openMigratedDb } from './fixtures';
import type { NodeDb } from './nodeClient';

/** Account deletion (FR-AUTH-06, D-114) with a fake account and cloud, on real SQLite. */

let db: NodeDb;

beforeEach(async () => {
  db = await openMigratedDb();
  await insertTransaction(db.client, { categoryId: await categoryId(db.client, 'food_groceries') });
  await db.client.run('UPDATE transactions SET synced_rev = change_rev, cloud_version = 1');
  await claimSyncAccount(db.client, 'uid-1');
});

afterEach(() => {
  db.close();
});

const ok: AuthResult = { ok: true };
const failed = (message: string): AuthResult => ({ ok: false, failure: 'UNKNOWN', message });

function fakes() {
  const auth = {
    reauthenticate: jest.fn(async (_input: unknown) => ok),
    deleteAccount: jest.fn(async () => ok),
  };
  const store: CloudStore = {
    pull: jest.fn(async () => []),
    commit: jest.fn(async () => ({ written: [], conflicts: [] })),
    deleteAll: jest.fn(async () => 3),
  };
  return { auth, store };
}

const syncState = () => db.client.getAll('SELECT * FROM sync_state');
const transactions = () => db.client.getAll('SELECT synced_rev, cloud_version FROM transactions');

describe('deleteAccountAndCloudData', () => {
  it('confirms the password, deletes the cloud data, then the account; keeps the phone data', async () => {
    const { auth, store } = fakes();
    const order: string[] = [];
    auth.reauthenticate.mockImplementation(async () => (order.push('password'), ok));
    jest.mocked(store.deleteAll).mockImplementation(async () => (order.push('cloud'), 3));
    auth.deleteAccount.mockImplementation(async () => (order.push('account'), ok));

    await expect(deleteAccountAndCloudData(db.client, auth, store, 'secret')).resolves.toEqual({
      ok: true,
    });

    expect(order).toEqual(['password', 'cloud', 'account']);
    expect(auth.reauthenticate).toHaveBeenCalledWith({ password: 'secret' });
    expect(await transactions()).toEqual([{ synced_rev: 0, cloud_version: 0 }]);
    expect(await syncState()).toEqual([]);
  });

  it('a wrong password deletes nothing', async () => {
    const { auth, store } = fakes();
    auth.reauthenticate.mockResolvedValueOnce(failed('Incorrect email address or password.'));

    await expect(deleteAccountAndCloudData(db.client, auth, store, 'wrong')).resolves.toEqual({
      ok: false,
      message: 'Incorrect email address or password.',
    });
    expect(store.deleteAll).not.toHaveBeenCalled();
    expect(auth.deleteAccount).not.toHaveBeenCalled();
    expect(await syncState()).toHaveLength(1);
  });

  it('offline while deleting the cloud data: the account stays and the phone will upload again', async () => {
    const { auth, store } = fakes();
    jest.mocked(store.deleteAll).mockRejectedValueOnce(new SyncError('offline'));

    await expect(deleteAccountAndCloudData(db.client, auth, store, 'secret')).resolves.toEqual({
      ok: false,
      message: ACCOUNT_DELETION_MESSAGES.offline,
    });
    expect(auth.deleteAccount).not.toHaveBeenCalled();
    expect(await transactions()).toEqual([{ synced_rev: 0, cloud_version: 0 }]);
  });

  it('another failure while deleting the cloud data', async () => {
    const { auth, store } = fakes();
    jest.mocked(store.deleteAll).mockRejectedValueOnce(new SyncError('denied'));

    await expect(deleteAccountAndCloudData(db.client, auth, store, 'secret')).resolves.toEqual({
      ok: false,
      message: ACCOUNT_DELETION_MESSAGES.cloudFailed,
    });
  });

  it('is not reported deleted when the account itself could not be deleted', async () => {
    const { auth, store } = fakes();
    auth.deleteAccount.mockResolvedValueOnce(failed('x'));

    await expect(deleteAccountAndCloudData(db.client, auth, store, 'secret')).resolves.toEqual({
      ok: false,
      message: ACCOUNT_DELETION_MESSAGES.accountFailed,
    });
    expect(await transactions()).toEqual([{ synced_rev: 0, cloud_version: 0 }]);
  });
});
