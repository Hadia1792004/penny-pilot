import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { DbClient } from '@/db/client';
import { DEFAULT_CATEGORY_UIDS } from '@/db/migrations/002_sync_groundwork';
import { deleteTransaction } from '@/db/repositories/transactionRepository';
import type { AuthFailure, AuthResult } from '@/features/auth/services/authService';
import {
  ACCOUNT_DELETION_MESSAGES,
  finishAccountDeletion,
  keepAccount,
  MAX_DELETE_PASSES,
  type DeletionConfirmation,
  type DeletionContext,
} from '@/features/sync/services/accountDeletion';
import { SyncError } from '@/features/sync/services/syncErrors';
import { createSyncGate } from '@/features/sync/services/syncGate';
import {
  claimSyncAccount,
  getAccountDeletionStage,
  setAccountDeletionStage,
  syncNow,
  type CloudStore,
  type SyncCollection,
} from '@/features/sync/services/syncService';

import { fakeCloud } from './fakeCloud';
import {
  addCustomCategory,
  categoryId,
  insertBudget,
  insertTransaction,
  openMigratedDb,
} from './fixtures';
import type { NodeDb } from './nodeClient';

/**
 * Account deletion and its recovery (FR-AUTH-06, D-114, D-122, D-123) on real SQLite, against the
 * fake cloud that keeps the security rules' version check. "The app closed" is a step that never
 * returns, followed by the database file opened again — what the phone has written is all that
 * is left, as after a real stop.
 */

const PASSWORD = 'correct horse battery';
const CONFIRM: DeletionConfirmation = { password: PASSWORD, confirmed: true };

let cloud: ReturnType<typeof fakeCloud>;
let opened: NodeDb[];
let dirs: string[];
let tick = 0;

/** A clock that moves forward for every write, like real time. */
const later = () => {
  tick += 1;
  return new Date(Date.parse('2026-11-21T10:00:00.000Z') + tick * 1000).toISOString();
};

beforeEach(() => {
  cloud = fakeCloud();
  opened = [];
  dirs = [];
  tick = 0;
});

afterEach(() => {
  for (const db of opened) db.close();
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

async function phone(path?: string): Promise<DbClient> {
  const db = await openMigratedDb(path);
  opened.push(db);
  return db.client;
}

/** A database file, so the app can "close" and open it again. */
function databaseFile(): string {
  const dir = mkdtempSync(join(tmpdir(), 'hisaab-deletion-'));
  dirs.push(dir);
  return join(dir, 'hisaab-account-uid-1.db');
}

/** Closes the connection like a stopped app; returns the file opened again. */
async function restart(path: string): Promise<DbClient> {
  const last = opened.pop();
  last?.close();
  return phone(path);
}

const sync = (db: DbClient) => syncNow(db, cloud.store, later);

/** The account's phone: 13 defaults, a custom category, two transactions and a budget, synced. */
async function accountPhone(path?: string): Promise<DbClient> {
  const a = await phone(path);
  const food = await categoryId(a, 'food_groceries');
  const rent = await addCustomCategory(a, 'Rent');
  await insertTransaction(a, { categoryId: food, note: 'Lunch' });
  await insertTransaction(a, { categoryId: rent, note: 'Rent Nov' });
  await insertBudget(a, rent, '2026-11');
  await claimSyncAccount(a, 'uid-1');
  await sync(a);
  return a;
}

/** Every row of the three tables, sync columns included. */
const rows = async (db: DbClient) => ({
  categories: await db.getAll('SELECT * FROM categories ORDER BY id'),
  transactions: await db.getAll('SELECT * FROM transactions ORDER BY id'),
  budgets: await db.getAll('SELECT * FROM budgets ORDER BY id'),
});
const cloudSize = () => ({
  categories: cloud.collections.categories.size,
  budgets: cloud.collections.budgets.size,
  transactions: cloud.collections.transactions.size,
});
const FULL = { categories: 14, budgets: 1, transactions: 2 };
const EMPTY = { categories: 0, budgets: 0, transactions: 0 };

const uidOf = async (db: DbClient, note: string) =>
  (await db.getFirst<{ uid: string }>('SELECT uid FROM transactions WHERE note = ?', [note]))
    ?.uid ?? '';
const rowOf = (db: DbClient, uid: string) =>
  db.getFirst<{ id: number; note: string; deleted_at: string | null }>(
    'SELECT id, note, deleted_at FROM transactions WHERE uid = ?',
    [uid],
  );
/** Deletes the first `count` documents of `name` straight from the cloud. */
function deleteSome(name: SyncCollection, count: number): void {
  const documents = cloud.collections[name];
  for (const id of [...documents.keys()].slice(0, count)) documents.delete(id);
}
const liveNotes = async (db: DbClient) =>
  (
    await db.getAll<{ note: string }>(
      'SELECT note FROM transactions WHERE deleted_at IS NULL ORDER BY note',
    )
  ).map((row) => row.note);
const markerKeys = async (db: DbClient) =>
  (
    await db.getAll<{ key: string }>(
      "SELECT key FROM sync_state WHERE key LIKE 'account%' ORDER BY key",
    )
  ).map((row) => row.key);
const deleteNote = async (db: DbClient, note: string) => {
  const row = await db.getFirst<{ id: number }>('SELECT id FROM transactions WHERE note = ?', [
    note,
  ]);
  await db.withTransaction((tx) => deleteTransaction(tx, row?.id ?? 0, later()));
};
const editNote = (db: DbClient, from: string, to: string) =>
  db.run('UPDATE transactions SET note = ?, updated_at = ? WHERE note = ?', [to, later(), from]);

const ok: AuthResult = { ok: true };
const failed = (failure: AuthFailure): AuthResult => ({ ok: false, failure, message: failure });

/** Firebase's account: the right password works while the account exists. */
function fakeAuth() {
  const account = { exists: true };
  return {
    account,
    reauthenticate: jest.fn(async (input: unknown): Promise<AuthResult> => {
      // A Google-only account confirms in Google's picker instead (D-130).
      const { password, method } = input as { password?: string; method?: 'google' };
      const confirmed = method === 'google' || password === PASSWORD;
      return account.exists && confirmed ? ok : failed('INVALID_CREDENTIALS');
    }),
    deleteAccount: jest.fn(async (): Promise<AuthResult> => {
      account.exists = false;
      return ok;
    }),
  };
}

function context(db: DbClient, store: CloudStore = cloud.store) {
  const release = jest.fn();
  const value: DeletionContext = {
    db,
    store,
    gate: createSyncGate(),
    holdProfile: jest.fn(() => release),
    now: later,
  };
  return { ...value, release };
}

/** A promise that never settles: the app stopped while waiting for it. */
const never = <T>() => new Promise<T>(() => {});

/** Lets the work started so far run until it waits for something that never comes. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('finishAccountDeletion (D-123)', () => {
  it('deletes the cloud copy, then the account; keeps every row; marks the database deleted', async () => {
    const a = await accountPhone();
    const before = await rows(a);
    const auth = fakeAuth();
    const seen: unknown[] = [];
    auth.deleteAccount.mockImplementation(async () => {
      // The account goes only after the cloud was found empty, with the stage saved.
      seen.push(await getAccountDeletionStage(a), cloudSize());
      auth.account.exists = false;
      return ok;
    });
    const ctx = context(a);

    await expect(finishAccountDeletion(ctx, auth, CONFIRM)).resolves.toEqual({ ok: true });

    expect(seen).toEqual(['cloud_deleted', EMPTY]);
    expect(auth.reauthenticate).toHaveBeenCalledWith({ password: PASSWORD });
    // First pass deletes, the second finds nothing, the last check before the account too.
    expect(cloud.deleteCalls).toBe(3);
    await expect(rows(a)).resolves.toEqual(before);
    expect(await markerKeys(a)).toEqual(['account_deleted_at', 'account_uid']);
    expect(ctx.release).toHaveBeenCalledTimes(1);
    expect(ctx.gate.tryBegin()).not.toBeNull();
  });

  it('a wrong password changes nothing', async () => {
    const a = await accountPhone();
    const auth = fakeAuth();

    await expect(
      finishAccountDeletion(context(a), auth, { password: 'wrong', confirmed: true }),
    ).resolves.toEqual({ ok: false, message: 'INVALID_CREDENTIALS' });
    expect(cloud.deleteCalls).toBe(0);
    expect(auth.deleteAccount).not.toHaveBeenCalled();
    expect(await markerKeys(a)).toEqual(['account_uid']);
  });

  it('nothing happens without the confirmation of this attempt', async () => {
    const a = await accountPhone();
    const auth = fakeAuth();
    const unconfirmed = { password: PASSWORD, confirmed: false } as unknown as DeletionConfirmation;

    await expect(finishAccountDeletion(context(a), auth, unconfirmed)).resolves.toEqual({
      ok: false,
      message: ACCOUNT_DELETION_MESSAGES.notConfirmed,
    });
    expect(auth.reauthenticate).not.toHaveBeenCalled();
    expect(cloud.deleteCalls).toBe(0);
  });

  it.each([
    ['transactions', 0, { categories: 14, budgets: 1, transactions: 2 }],
    ['transactions (part-way)', 1, { categories: 14, budgets: 1, transactions: 1 }],
    ['budgets', 2, { categories: 14, budgets: 1, transactions: 0 }],
    ['categories', 3, { categories: 14, budgets: 0, transactions: 0 }],
    ['categories (part-way)', 9, { categories: 8, budgets: 0, transactions: 0 }],
  ])(
    'offline while deleting %s: the stage stays, nothing on the phone changes',
    async (_case, after, left) => {
      const a = await accountPhone();
      const before = await rows(a);
      const auth = fakeAuth();
      cloud.failDeletesAfter = after;

      await expect(finishAccountDeletion(context(a), auth, CONFIRM)).resolves.toEqual({
        ok: false,
        message: ACCOUNT_DELETION_MESSAGES.offline,
      });
      expect(cloudSize()).toEqual(left);
      expect(auth.deleteAccount).not.toHaveBeenCalled();
      expect(await getAccountDeletionStage(a)).toBe('cloud_deleting');
      // No sync metadata reset, no deletion marker removed (D-123).
      await expect(rows(a)).resolves.toEqual(before);
    },
  );

  it('Try again, with the password again, finishes a deletion that stopped', async () => {
    const a = await accountPhone();
    const auth = fakeAuth();
    cloud.failDeletesAfter = 2;
    await finishAccountDeletion(context(a), auth, CONFIRM);

    await expect(finishAccountDeletion(context(a), auth, CONFIRM)).resolves.toEqual({ ok: true });
    expect(auth.reauthenticate).toHaveBeenCalledTimes(2);
    expect(cloudSize()).toEqual(EMPTY);
    expect(await markerKeys(a)).toEqual(['account_deleted_at', 'account_uid']);
  });

  it('a started marker from before D-123, without a stage, is a deletion to finish', async () => {
    const a = await accountPhone();
    await a.run(
      "INSERT INTO sync_state (key, value) VALUES ('account_deletion_started_at', '2026-11-21T09:00:00Z')",
    );
    expect(await getAccountDeletionStage(a)).toBe('cloud_deleting');

    await expect(finishAccountDeletion(context(a), fakeAuth(), CONFIRM)).resolves.toEqual({
      ok: true,
    });
    expect(cloudSize()).toEqual(EMPTY);
  });

  describe('the app closed part-way, then opened again', () => {
    it.each([
      ['before any document was deleted', () => {}],
      ['while deleting transactions', () => deleteSome('transactions', 1)],
      ['while deleting budgets', () => deleteSome('transactions', 2)],
      [
        'while deleting categories',
        () => {
          deleteSome('transactions', 2);
          deleteSome('budgets', 1);
          deleteSome('categories', 5);
        },
      ],
    ])('%s: the stage is still there; Try again finishes it', async (_case, deleteFirst) => {
      const path = databaseFile();
      const a = await accountPhone(path);
      const before = await rows(a);
      const stopping: CloudStore = {
        ...cloud.store,
        deleteAll: async () => {
          deleteFirst();
          return never<number>();
        },
      };
      void finishAccountDeletion(context(a, stopping), fakeAuth(), CONFIRM);
      await settle();

      const reopened = await restart(path);
      expect(await getAccountDeletionStage(reopened)).toBe('cloud_deleting');
      await expect(rows(reopened)).resolves.toEqual(before);

      const auth = fakeAuth();
      await expect(finishAccountDeletion(context(reopened), auth, CONFIRM)).resolves.toEqual({
        ok: true,
      });
      expect(auth.reauthenticate).toHaveBeenCalledTimes(1);
      expect(cloudSize()).toEqual(EMPTY);
    });

    it('after the cloud copy was deleted, before the account: Try again deletes the account', async () => {
      const path = databaseFile();
      const a = await accountPhone(path);
      const auth = fakeAuth();
      auth.deleteAccount.mockImplementationOnce(() => never<AuthResult>());
      void finishAccountDeletion(context(a), auth, CONFIRM);
      await settle();

      const reopened = await restart(path);
      expect(await getAccountDeletionStage(reopened)).toBe('cloud_deleted');
      expect(cloudSize()).toEqual(EMPTY);

      cloud.deleteCalls = 0;
      await expect(finishAccountDeletion(context(reopened), auth, CONFIRM)).resolves.toEqual({
        ok: true,
      });
      // Resumed at the last check: one pass, which found the cloud empty.
      expect(cloud.deleteCalls).toBe(1);
      expect(await markerKeys(reopened)).toEqual(['account_deleted_at', 'account_uid']);
    });

    it('after Firebase deleted the account, before the phone recorded it: never finalized from a failed sign-in', async () => {
      const path = databaseFile();
      const a = await accountPhone(path);
      const before = await rows(a);
      const auth = fakeAuth();
      auth.deleteAccount.mockImplementationOnce(async () => {
        auth.account.exists = false;
        return never<AuthResult>();
      });
      void finishAccountDeletion(context(a), auth, CONFIRM);
      await settle();

      const reopened = await restart(path);
      expect(await getAccountDeletionStage(reopened)).toBe('cloud_deleted');
      // The account is gone, so the password no longer works: nothing is marked or changed.
      await expect(finishAccountDeletion(context(reopened), auth, CONFIRM)).resolves.toEqual({
        ok: false,
        message: 'INVALID_CREDENTIALS',
      });
      expect(await getAccountDeletionStage(reopened)).toBe('cloud_deleted');
      expect(await markerKeys(reopened)).not.toContain('account_deleted_at');
      await expect(rows(reopened)).resolves.toEqual(before);
    });
  });

  it('Firebase asks for a recent sign-in: the same password is confirmed once more', async () => {
    const a = await accountPhone();
    const auth = fakeAuth();
    auth.deleteAccount.mockResolvedValueOnce(failed('RECENT_SIGN_IN_REQUIRED'));

    await expect(finishAccountDeletion(context(a), auth, CONFIRM)).resolves.toEqual({ ok: true });
    expect(auth.reauthenticate).toHaveBeenCalledTimes(2);
    expect(auth.reauthenticate).toHaveBeenNthCalledWith(2, { password: PASSWORD });
    expect(auth.deleteAccount).toHaveBeenCalledTimes(2);
  });

  it('a Google-only account confirms with Google, the first time and again (D-130)', async () => {
    const a = await accountPhone();
    const auth = fakeAuth();
    auth.deleteAccount.mockResolvedValueOnce(failed('RECENT_SIGN_IN_REQUIRED'));

    await expect(
      finishAccountDeletion(context(a), auth, { method: 'google', confirmed: true }),
    ).resolves.toEqual({ ok: true });
    expect(auth.reauthenticate.mock.calls).toEqual([
      [{ method: 'google' }],
      [{ method: 'google' }],
    ]);
    expect(cloudSize()).toEqual(EMPTY);
    expect(await markerKeys(a)).toEqual(['account_deleted_at', 'account_uid']);
  });

  it('asked again for a recent sign-in: one retry only, and the stage stays', async () => {
    const a = await accountPhone();
    const auth = fakeAuth();
    auth.deleteAccount.mockResolvedValue(failed('RECENT_SIGN_IN_REQUIRED'));

    await expect(finishAccountDeletion(context(a), auth, CONFIRM)).resolves.toEqual({
      ok: false,
      message: ACCOUNT_DELETION_MESSAGES.accountFailed,
    });
    expect(auth.reauthenticate).toHaveBeenCalledTimes(2);
    expect(auth.deleteAccount).toHaveBeenCalledTimes(2);
    expect(await getAccountDeletionStage(a)).toBe('cloud_deleted');
  });

  it.each(['NETWORK', 'UNKNOWN', 'RATE_LIMITED'] as const)(
    'an account failure (%s) is never taken for a deletion',
    async (failure) => {
      const a = await accountPhone();
      const before = await rows(a);
      const auth = fakeAuth();
      auth.deleteAccount.mockResolvedValue(failed(failure));

      await expect(finishAccountDeletion(context(a), auth, CONFIRM)).resolves.toEqual({
        ok: false,
        message: ACCOUNT_DELETION_MESSAGES.accountFailed,
      });
      expect(await getAccountDeletionStage(a)).toBe('cloud_deleted');
      expect(await markerKeys(a)).not.toContain('account_deleted_at');
      await expect(rows(a)).resolves.toEqual(before);
    },
  );

  it('waits for a sync already running on the phone before deleting', async () => {
    const a = await accountPhone();
    const ctx = context(a);
    const end = ctx.gate.tryBegin();
    const deletion = finishAccountDeletion(ctx, fakeAuth(), CONFIRM);
    await settle();
    expect(cloud.deleteCalls).toBe(0);
    expect(cloudSize()).toEqual(FULL);

    end?.();
    await expect(deletion).resolves.toEqual({ ok: true });
    expect(cloudSize()).toEqual(EMPTY);
  });

  describe('another phone signed in to the same account', () => {
    it('uploading while the cloud is deleted: its documents are deleted too', async () => {
      const a = await accountPhone();
      const b = await phone();
      await sync(b);
      await insertTransaction(b, { categoryId: await categoryId(b, 'food_groceries'), note: 'B' });
      let once = true;
      cloud.duringDelete = async (collection) => {
        if (collection === 'transactions' && once) {
          once = false;
          await sync(b);
        }
      };

      await expect(finishAccountDeletion(context(a), fakeAuth(), CONFIRM)).resolves.toEqual({
        ok: true,
      });
      expect(cloudSize()).toEqual(EMPTY);
    });

    it('documents that keep appearing stop the deletion before the account goes', async () => {
      const a = await accountPhone();
      const auth = fakeAuth();
      cloud.duringDelete = async (collection) => {
        if (collection === 'categories') {
          cloud.collections.transactions.set(`late-${cloud.deleteCalls}`, {
            data: { version: 1 },
            syncedAtMs: 1,
          });
        }
      };

      await expect(finishAccountDeletion(context(a), auth, CONFIRM)).resolves.toEqual({
        ok: false,
        message: ACCOUNT_DELETION_MESSAGES.cloudFailed,
      });
      expect(cloud.deleteCalls).toBe(MAX_DELETE_PASSES);
      expect(auth.deleteAccount).not.toHaveBeenCalled();
      expect(await getAccountDeletionStage(a)).toBe('cloud_deleting');
    });

    it('uploading after the last check, before the account goes: its document is left (known limitation)', async () => {
      const a = await accountPhone();
      const b = await phone();
      await sync(b);
      const auth = fakeAuth();
      auth.deleteAccount.mockImplementationOnce(async () => {
        await insertTransaction(b, {
          categoryId: await categoryId(b, 'food_groceries'),
          note: 'Too late',
        });
        await sync(b);
        auth.account.exists = false;
        return ok;
      });

      await expect(finishAccountDeletion(context(a), auth, CONFIRM)).resolves.toEqual({
        ok: true,
      });
      // Only a trusted backend could remove it; no app can once the account is gone.
      expect(cloudSize().transactions).toBe(1);
    });
  });

  it('never touches held rows, the guest database or another account database', async () => {
    const a = await accountPhone();
    await a.run("UPDATE transactions SET local_only = 1 WHERE note = 'Lunch'");
    const guest = await phone();
    await insertTransaction(guest, {
      categoryId: await categoryId(guest, 'food_groceries'),
      note: 'Guest',
    });
    const other = await phone();
    await insertTransaction(other, {
      categoryId: await categoryId(other, 'food_groceries'),
      note: 'Other',
    });
    await claimSyncAccount(other, 'uid-2');
    const before = { a: await rows(a), guest: await rows(guest), other: await rows(other) };
    cloud.failDeletesAfter = 1;
    await finishAccountDeletion(context(a), fakeAuth(), CONFIRM);
    await finishAccountDeletion(context(a), fakeAuth(), CONFIRM);

    expect({ a: await rows(a), guest: await rows(guest), other: await rows(other) }).toEqual(
      before,
    );
  });
});

describe('keepAccount — restoring the cloud copy (D-123)', () => {
  /** A deletion that stopped after `after` documents (or, `null`, at the account). */
  async function stoppedDeletion(a: DbClient, after: number | null) {
    const auth = fakeAuth();
    if (after === null) auth.deleteAccount.mockResolvedValueOnce(failed('UNKNOWN'));
    else cloud.failDeletesAfter = after;
    const result = await finishAccountDeletion(context(a), auth, CONFIRM);
    expect(result.ok).toBe(false);
  }
  const keep = (a: DbClient, store?: CloudStore) =>
    keepAccount(context(a, store), { verified: true });
  /** Each cloud document's version and fields, by collection. */
  const cloudContents = () =>
    JSON.stringify(
      Object.fromEntries(
        Object.entries(cloud.collections).map(([name, map]) => [
          name,
          [...map.entries()].sort(([x], [y]) => x.localeCompare(y)).map(([id, d]) => [id, d.data]),
        ]),
      ),
    );

  it.each([
    ['part-way', 1],
    ['completely', null],
  ] as const)(
    'deleted %s: the cloud copy is complete again and the sync can start',
    async (_case, after) => {
      const a = await accountPhone();
      const syncedBefore = await a.getAll<{ uid: string; synced_rev: number }>(
        'SELECT uid, synced_rev FROM transactions UNION ALL SELECT uid, synced_rev FROM categories',
      );
      await stoppedDeletion(a, after);
      const before = await rows(a);

      await expect(keep(a)).resolves.toEqual({ ok: true });

      expect(cloudSize()).toEqual(FULL);
      expect(await getAccountDeletionStage(a)).toBeNull();
      expect(await markerKeys(a)).toEqual(['account_uid']);
      // The same rows; `synced_rev` never went down, and nothing waits to upload.
      expect((await rows(a)).transactions.length).toBe(before.transactions.length);
      const syncedAfter = await a.getAll<{ uid: string; synced_rev: number }>(
        'SELECT uid, synced_rev FROM transactions UNION ALL SELECT uid, synced_rev FROM categories',
      );
      for (const row of syncedBefore) {
        const now = syncedAfter.find((other) => other.uid === row.uid);
        expect(now?.synced_rev ?? 0).toBeGreaterThanOrEqual(row.synced_rev);
      }
      await expect(sync(a)).resolves.toMatchObject({ uploaded: 0, conflicts: 0 });
      const fresh = await phone();
      await sync(fresh);
      expect(await liveNotes(fresh)).toEqual(['Lunch', 'Rent Nov']);
    },
  );

  it.each([
    ['its document still there', 0],
    ['its document already deleted', 1],
  ])('a record deleted here but not yet uploaded stays deleted (%s)', async (_case, after) => {
    const a = await accountPhone();
    const lunch = await uidOf(a, 'Lunch');
    await deleteNote(a, 'Lunch');
    await stoppedDeletion(a, after);

    await keep(a);

    expect((await rowOf(a, lunch))?.deleted_at).not.toBeNull();
    expect(cloud.collections.transactions.get(lunch)?.data.deletedAt).not.toBeNull();
    const fresh = await phone();
    await sync(fresh);
    expect(await liveNotes(fresh)).toEqual(['Rent Nov']);
  });

  it.each([
    ['its deletion marker still in the cloud', 0],
    ['the whole cloud copy deleted', null],
  ] as const)(
    'a record phone B deleted stays deleted on both phones (%s)',
    async (_case, after) => {
      const a = await accountPhone();
      const b = await phone();
      await sync(b);
      await deleteNote(b, 'Rent Nov');
      await sync(b);
      await stoppedDeletion(a, after);

      await keep(a);
      await sync(b);
      await sync(a);

      expect(await liveNotes(a)).toEqual(['Lunch']);
      expect(await liveNotes(b)).toEqual(['Lunch']);
      const fresh = await phone();
      await sync(fresh);
      expect(await liveNotes(fresh)).toEqual(['Lunch']);
    },
  );

  /** The store, with `work` run once just before the restore's first upload. */
  function storeWithOtherPhone(work: () => Promise<void>): CloudStore {
    let pending: (() => Promise<void>) | null = work;
    return {
      ...cloud.store,
      commit: async (name, writes) => {
        if (pending) {
          const run = pending;
          pending = null;
          await run();
        }
        return cloud.store.commit(name, writes);
      },
    };
  }

  it('phone B edits while the restore runs: both phones end with its edit', async () => {
    const a = await accountPhone();
    const b = await phone();
    await sync(b);
    await stoppedDeletion(a, null);

    await keep(
      a,
      storeWithOtherPhone(async () => {
        await editNote(b, 'Lunch', 'Lunch (B)');
        await sync(b);
      }),
    );
    await sync(b);
    await sync(a);

    expect(await liveNotes(a)).toEqual(['Lunch (B)', 'Rent Nov']);
    expect(await liveNotes(b)).toEqual(['Lunch (B)', 'Rent Nov']);
  });

  it('phone B deletes while the restore runs: the record stays deleted on both', async () => {
    const a = await accountPhone();
    const b = await phone();
    await sync(b);
    await stoppedDeletion(a, null);

    await keep(
      a,
      storeWithOtherPhone(async () => {
        await deleteNote(b, 'Lunch');
        await sync(b);
      }),
    );
    await sync(b);
    await sync(a);

    expect(await liveNotes(a)).toEqual(['Rent Nov']);
    expect(await liveNotes(b)).toEqual(['Rent Nov']);
  });

  it('a record deleted after the restore leaves a deletion marker and never comes back', async () => {
    const a = await accountPhone();
    await stoppedDeletion(a, 1);
    await keep(a);
    const count = (await rows(a)).transactions.length;

    cloud.online = false;
    await deleteNote(a, 'Lunch');
    // Marked deleted, not removed: the phone still knows the cloud has it (D-101, D-123).
    expect((await rows(a)).transactions.length).toBe(count);
    cloud.online = true;
    await sync(a);
    await sync(a);

    expect(await liveNotes(a)).toEqual(['Rent Nov']);
    const fresh = await phone();
    await sync(fresh);
    expect(await liveNotes(fresh)).toEqual(['Rent Nov']);
  });

  it('running the restore again changes nothing', async () => {
    const a = await accountPhone();
    await stoppedDeletion(a, 1);
    await keep(a);
    const cloudBefore = cloudContents();
    const rowsBefore = await rows(a);

    await setAccountDeletionStage(a, 'cloud_deleting', later());
    await expect(keep(a)).resolves.toEqual({ ok: true });

    expect(cloudContents()).toBe(cloudBefore);
    await expect(rows(a)).resolves.toEqual(rowsBefore);
  });

  it('downloads a record the phone did not have yet', async () => {
    const a = await accountPhone();
    const b = await phone();
    await sync(b);
    await insertTransaction(b, { categoryId: await categoryId(b, 'food_groceries'), note: 'New' });
    await sync(b);
    await stoppedDeletion(a, 0);

    await keep(a);
    expect(await liveNotes(a)).toEqual(['Lunch', 'New', 'Rent Nov']);
  });

  it('a newer copy in the cloud is not overwritten', async () => {
    const a = await accountPhone();
    const b = await phone();
    await sync(b);
    await editNote(b, 'Lunch', 'Lunch (newer)');
    await sync(b);
    const uid = await uidOf(b, 'Lunch (newer)');
    await stoppedDeletion(a, 0);

    await keep(a);

    expect(cloud.collections.transactions.get(uid)?.data).toMatchObject({
      note: 'Lunch (newer)',
      version: 2,
    });
    expect(await liveNotes(a)).toEqual(['Lunch (newer)', 'Rent Nov']);
  });

  it('a record deleted and uploaded earlier is not brought back', async () => {
    const a = await accountPhone();
    const rentNov = await uidOf(a, 'Rent Nov');
    await deleteNote(a, 'Rent Nov');
    await sync(a);
    await stoppedDeletion(a, null);

    await keep(a);

    expect(cloud.collections.transactions.has(rentNov)).toBe(false);
    expect((await rowOf(a, rentNov))?.deleted_at).not.toBeNull();
    const fresh = await phone();
    await sync(fresh);
    expect(await liveNotes(fresh)).toEqual(['Lunch']);
  });

  it('the app closed during the restore: the stage stays, and keeping again finishes it', async () => {
    const path = databaseFile();
    const a = await accountPhone(path);
    await stoppedDeletion(a, null);
    let commits = 0;
    const stopping: CloudStore = {
      ...cloud.store,
      commit: (name, writes) => {
        commits += 1;
        return commits === 1 ? cloud.store.commit(name, writes) : never();
      },
    };
    void keep(a, stopping);
    await settle();

    const reopened = await restart(path);
    expect(await getAccountDeletionStage(reopened)).toBe('cloud_deleted');
    await expect(keep(reopened)).resolves.toEqual({ ok: true });
    expect(cloudSize()).toEqual(FULL);
    expect(await getAccountDeletionStage(reopened)).toBeNull();
  });

  it('offline: the stage stays and the restore can be tried again', async () => {
    const a = await accountPhone();
    await stoppedDeletion(a, null);
    const offline: CloudStore = {
      ...cloud.store,
      pull: async () => {
        throw new SyncError('offline');
      },
    };

    await expect(keep(a, offline)).resolves.toEqual({
      ok: false,
      message: ACCOUNT_DELETION_MESSAGES.restoreOffline,
    });
    expect(await getAccountDeletionStage(a)).toBe('cloud_deleted');
    cloud.online = false;
    await expect(keep(a)).resolves.toEqual({
      ok: false,
      message: ACCOUNT_DELETION_MESSAGES.restoreFailed,
    });
    expect(await getAccountDeletionStage(a)).toBe('cloud_deleted');
    cloud.online = true;
    await expect(keep(a)).resolves.toEqual({ ok: true });
    expect(cloudSize()).toEqual(FULL);
  });

  it('an unverified account only loses its markers: it never uploaded anything', async () => {
    const a = await phone();
    await claimSyncAccount(a, 'uid-1');
    await setAccountDeletionStage(a, 'cloud_deleting', later());
    const commits = cloud.commits;

    await expect(keepAccount(context(a), { verified: false })).resolves.toEqual({ ok: true });
    expect(cloud.commits).toBe(commits);
    expect(await getAccountDeletionStage(a)).toBeNull();
  });

  it('keeps held rows on the phone, every id and the default ids; duplicates nothing', async () => {
    const a = await accountPhone();
    await a.run("UPDATE transactions SET local_only = 1 WHERE note = 'Lunch'");
    const lunch = await uidOf(a, 'Lunch');
    const uids = async () =>
      a.getAll(
        'SELECT uid FROM categories UNION ALL SELECT uid FROM transactions UNION ALL SELECT uid FROM budgets ORDER BY 1',
      );
    const before = await uids();
    await stoppedDeletion(a, null);

    await keep(a);

    expect(await uids()).toEqual(before);
    expect(cloud.collections.transactions.has(lunch)).toBe(false);
    expect([...cloud.collections.categories.keys()]).toEqual(
      expect.arrayContaining(Object.values(DEFAULT_CATEGORY_UIDS)),
    );
    expect(cloudSize()).toEqual({ categories: 14, budgets: 1, transactions: 1 });
  });
});

describe('deletion and restore exclude each other (D-123)', () => {
  /** A store whose `deleteAll` waits until `open()` is called: a deletion still running. */
  function slowDeletes() {
    let open = () => {};
    const opened = new Promise<void>((resolve) => {
      open = resolve;
    });
    const store: CloudStore = {
      ...cloud.store,
      deleteAll: async () => {
        await opened;
        return cloud.store.deleteAll();
      },
    };
    return { store, open };
  }

  it('Keep my account while a deletion runs is refused and changes nothing', async () => {
    const a = await accountPhone();
    await setAccountDeletionStage(a, 'cloud_deleting', later());
    const slow = slowDeletes();
    const ctx = context(a, slow.store);
    const commits = cloud.commits;

    const deletion = finishAccountDeletion(ctx, fakeAuth(), CONFIRM);
    await settle();
    await expect(keepAccount({ ...ctx, store: cloud.store }, { verified: true })).resolves.toEqual({
      ok: false,
      message: ACCOUNT_DELETION_MESSAGES.busy,
    });
    expect(cloud.commits).toBe(commits);
    expect(await getAccountDeletionStage(a)).toBe('cloud_deleting');

    slow.open();
    await expect(deletion).resolves.toEqual({ ok: true });
    expect(cloudSize()).toEqual(EMPTY);
    expect(await markerKeys(a)).toEqual(['account_deleted_at', 'account_uid']);
  });

  it('a deletion while the restore runs is refused before the password is checked', async () => {
    const a = await accountPhone();
    cloud.failDeletesAfter = 1;
    await finishAccountDeletion(context(a), fakeAuth(), CONFIRM);
    cloud.failDeletesAfter = null;
    let open = () => {};
    const opened = new Promise<void>((resolve) => {
      open = resolve;
    });
    const store: CloudStore = {
      ...cloud.store,
      commit: async (name, writes) => {
        await opened;
        return cloud.store.commit(name, writes);
      },
    };
    const ctx = context(a, store);
    const auth = fakeAuth();

    const restore = keepAccount(ctx, { verified: true });
    await settle();
    await expect(finishAccountDeletion(ctx, auth, CONFIRM)).resolves.toEqual({
      ok: false,
      message: ACCOUNT_DELETION_MESSAGES.busy,
    });
    expect(auth.reauthenticate).not.toHaveBeenCalled();
    expect(auth.deleteAccount).not.toHaveBeenCalled();

    open();
    await expect(restore).resolves.toEqual({ ok: true });
    expect(cloudSize()).toEqual(FULL);
    expect(await getAccountDeletionStage(a)).toBeNull();
  });

  it('two restores at once: the second is refused; the first finishes', async () => {
    const a = await accountPhone();
    await setAccountDeletionStage(a, 'cloud_deleting', later());
    const ctx = context(a);

    const first = keepAccount(ctx, { verified: true });
    const second = keepAccount(ctx, { verified: true });

    await expect(second).resolves.toEqual({ ok: false, message: ACCOUNT_DELETION_MESSAGES.busy });
    await expect(first).resolves.toEqual({ ok: true });
    expect(await getAccountDeletionStage(a)).toBeNull();
    expect(ctx.gate.tryExclusive()).not.toBeNull();
  });

  it('Keep my account after the deletion finished restores nothing', async () => {
    const a = await accountPhone();
    await finishAccountDeletion(context(a), fakeAuth(), CONFIRM);
    const commits = cloud.commits;

    await expect(keepAccount(context(a), { verified: true })).resolves.toEqual({ ok: true });
    expect(cloud.commits).toBe(commits);
    expect(cloudSize()).toEqual(EMPTY);
    expect(await markerKeys(a)).toEqual(['account_deleted_at', 'account_uid']);
  });

  it('the gate is free again after a refused attempt and after a failure', async () => {
    const a = await accountPhone();
    const ctx = context(a);
    await expect(
      finishAccountDeletion(ctx, fakeAuth(), { password: 'wrong', confirmed: true }),
    ).resolves.toMatchObject({ ok: false });
    const leave = ctx.gate.tryExclusive();
    expect(leave).not.toBeNull();
    leave?.();
    expect(ctx.gate.tryBegin()).not.toBeNull();
  });
});
