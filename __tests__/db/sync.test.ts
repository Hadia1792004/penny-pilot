import type { DbClient } from '@/db/client';
import { runMigrations } from '@/db/migrate';
import { MIGRATIONS } from '@/db/migrations';
import { deleteTransaction } from '@/db/repositories/transactionRepository';
import { hasPendingChanges } from '@/db/repositories/syncRepository';
import { resetAllData } from '@/features/settings/services/resetService';
import {
  budgetDocId,
  claimSyncAccount,
  CURSOR_OVERLAP_MS,
  decide,
  detachPhoneFromCloud,
  getLastSyncedAt,
  syncNow,
  type CloudDocument,
  type CloudStore,
  type CloudWrite,
  type SyncCollection,
} from '@/features/sync/services/syncService';

import {
  addCustomCategory,
  categoryId,
  FIXED_NOW,
  insertBudget,
  insertTransaction,
  openMigratedDb,
} from './fixtures';
import { openNodeDb, type NodeDb } from './nodeClient';

/**
 * Cloud sync (FR-SYNC-01 … 04, FR-BAK-01, D-113) on real SQLite, against a fake cloud that keeps
 * documents the way Firestore and the security rules do: a write is accepted only as the next
 * version, the server stamps each write with an increasing time, and every document is
 * user-owned. Two phones are two databases sharing one fake cloud.
 */

type Stored = { data: Record<string, unknown>; syncedAtMs: number };

function fakeCloud() {
  const collections: Record<SyncCollection, Map<string, Stored>> = {
    categories: new Map(),
    budgets: new Map(),
    transactions: new Map(),
  };
  let clock = 1_000_000;
  const cloud = {
    collections,
    online: true,
    commits: 0,
    /** Fails the next commit after it was applied — like a reply lost on the way back. */
    loseNextReply: false,
    store: {
      async pull(name: SyncCollection, afterMs: number): Promise<CloudDocument[]> {
        if (!cloud.online) throw new Error('offline');
        return [...collections[name].entries()]
          .filter(([, stored]) => stored.syncedAtMs > afterMs)
          .sort((a, b) => a[1].syncedAtMs - b[1].syncedAtMs)
          .map(([id, stored]) => ({ id, data: { ...stored.data }, syncedAtMs: stored.syncedAtMs }));
      },
      async commit(name: SyncCollection, writes: CloudWrite[]) {
        if (!cloud.online) throw new Error('offline');
        cloud.commits += 1;
        const written: string[] = [];
        const conflicts: { id: string; current: CloudDocument | null }[] = [];
        for (const write of writes) {
          const existing = collections[name].get(write.id);
          const version = existing ? Number(existing.data.version) : 0;
          // The security rules: create = version 1; update = the next version only.
          if (version === write.baseVersion && write.data.version === version + 1) {
            clock += 10;
            collections[name].set(write.id, { data: { ...write.data }, syncedAtMs: clock });
            written.push(write.id);
          } else {
            conflicts.push({
              id: write.id,
              current: existing
                ? { id: write.id, data: { ...existing.data }, syncedAtMs: existing.syncedAtMs }
                : null,
            });
          }
        }
        if (cloud.loseNextReply) {
          cloud.loseNextReply = false;
          throw new Error('offline');
        }
        return { written, conflicts };
      },
      async deleteAll() {
        let count = 0;
        for (const map of Object.values(collections)) {
          count += map.size;
          map.clear();
        }
        return count;
      },
    } satisfies CloudStore,
  };
  return cloud;
}

let cloud: ReturnType<typeof fakeCloud>;
let phones: NodeDb[];
let tick = 0;

/** A clock that moves forward for every write, like real time. */
const later = () => {
  tick += 1;
  return new Date(Date.parse('2026-11-20T10:00:00.000Z') + tick * 1000).toISOString();
};

async function phone(): Promise<DbClient> {
  const db = await openMigratedDb();
  phones.push(db);
  return db.client;
}

const sync = (db: DbClient) => syncNow(db, cloud.store, later);

const liveTransactions = (db: DbClient) =>
  db.getAll<{ uid: string; amount: number; note: string | null; category: string }>(
    `SELECT t.uid, t.amount_minor AS amount, t.note, c.name AS category
     FROM transactions t JOIN categories c ON c.id = t.category_id
     WHERE t.deleted_at IS NULL ORDER BY t.uid`,
  );

const liveCategoryNames = (db: DbClient) =>
  db
    .getAll<{ name: string }>(
      'SELECT name FROM categories WHERE deleted_at IS NULL ORDER BY type, name',
    )
    .then((rows) => rows.map((row) => row.name));

const uidOf = async (db: DbClient, table: string, id: number) =>
  (await db.getFirst<{ uid: string }>(`SELECT uid FROM ${table} WHERE id = ?`, [id]))?.uid ?? '';

beforeEach(() => {
  cloud = fakeCloud();
  phones = [];
  tick = 0;
});

afterEach(() => {
  for (const db of phones) db.close();
});

describe('decide — the conflict rule (D-113)', () => {
  const meta = (changeRev: number, syncedRev: number, cloudVersion: number) => ({
    id: 1,
    changeRev,
    syncedRev,
    cloudVersion,
  });
  const side = (updatedAt: string, deletedAt: string | null = null) => ({ updatedAt, deletedAt });
  const cloudSide = (version: number, updatedAt: string, deletedAt: string | null = null) => ({
    version,
    updatedAt,
    deletedAt,
  });

  it('ignores what the phone has already seen', () => {
    expect(decide(meta(3, 3, 2), side('b'), cloudSide(2, 'z'))).toBe('ignore');
  });

  it('takes the cloud when nothing is waiting here', () => {
    expect(decide(meta(3, 3, 2), side('z'), cloudSide(3, 'a'))).toBe('take');
  });

  it('takes the cloud over a seeded default never changed or uploaded', () => {
    expect(decide(meta(1, 0, 0), side('z'), cloudSide(4, 'a'), true)).toBe('take');
    // Any other new row is a real change: the later one wins.
    expect(decide(meta(1, 0, 0), side('z'), cloudSide(4, 'a'))).toBe('keep');
  });

  it('keeps a live edit over a deletion, on either side', () => {
    expect(decide(meta(4, 3, 2), side('a'), cloudSide(3, 'z', 'z'))).toBe('keep');
    expect(decide(meta(4, 3, 2), side('z', 'z'), cloudSide(3, 'a'))).toBe('take');
  });

  it('otherwise the later change wins, the cloud on a tie', () => {
    expect(decide(meta(4, 3, 2), side('b'), cloudSide(3, 'a'))).toBe('keep');
    expect(decide(meta(4, 3, 2), side('a'), cloudSide(3, 'b'))).toBe('take');
    expect(decide(meta(4, 3, 2), side('a'), cloudSide(3, 'a'))).toBe('take');
  });
});

describe('the first sync of a phone (FR-SYNC-01)', () => {
  it('uploads everything once, in the documented layout, and nothing twice', async () => {
    const a = await phone();
    const food = await categoryId(a, 'food_groceries');
    const gym = await addCustomCategory(a, 'Gym');
    await insertTransaction(a, { categoryId: food, note: 'Lunch' });
    await insertBudget(a, null, '2026-11', 5000000);
    await insertBudget(a, food, '2026-11', 2000000);

    const first = await sync(a);

    expect(first).toEqual({ downloaded: 0, uploaded: 14 + 1 + 2, conflicts: 0, skipped: 0 });
    expect(cloud.collections.categories.size).toBe(14);
    expect(cloud.collections.transactions.size).toBe(1);
    expect([...cloud.collections.budgets.keys()].sort()).toEqual(
      [
        budgetDocId(null, '2026-11'),
        budgetDocId(await uidOf(a, 'categories', food), '2026-11'),
      ].sort(),
    );
    const gymDoc = cloud.collections.categories.get(await uidOf(a, 'categories', gym));
    expect(gymDoc?.data).toEqual({
      name: 'Gym',
      type: 'expense',
      icon: 'barbell-outline',
      color: 'cat.teal',
      isDefault: false,
      defaultKey: null,
      isArchived: false,
      sortOrder: 0,
      createdAt: FIXED_NOW,
      updatedAt: FIXED_NOW,
      deletedAt: null,
      version: 1,
    });
    const [transaction] = cloud.collections.transactions.values();
    expect(Object.keys(transaction?.data ?? {}).sort()).toEqual(
      [
        'amountMinor',
        'categoryUid',
        'createdAt',
        'date',
        'deletedAt',
        'note',
        'type',
        'updatedAt',
        'version',
      ].sort(),
    );
    expect(await hasPendingChanges(a)).toBe(false);

    const commitsBefore = cloud.commits;
    await expect(sync(a)).resolves.toEqual({
      downloaded: 0,
      uploaded: 0,
      conflicts: 0,
      skipped: 0,
    });
    expect(cloud.commits).toBe(commitsBefore);
    expect(await getLastSyncedAt(a)).not.toBeNull();
  });
});

describe('another phone and a reinstall (FR-SYNC-03, FR-SYNC-04, FR-BAK-01)', () => {
  it('a fresh phone gets every record, with the defaults matched, not doubled', async () => {
    const a = await phone();
    const food = await categoryId(a, 'food_groceries');
    await a.run("UPDATE categories SET name = 'Food', updated_at = ? WHERE id = ?", [
      later(),
      food,
    ]);
    const gym = await addCustomCategory(a, 'Gym');
    await insertTransaction(a, { categoryId: food, note: 'Lunch', amountMinor: 45000 });
    await insertTransaction(a, { categoryId: gym, amountMinor: 300000 });
    await insertBudget(a, food, '2026-11', 2000000);
    await sync(a);

    const b = await phone();
    const result = await sync(b);

    expect(result.skipped).toBe(0);
    expect(await liveTransactions(b)).toEqual(await liveTransactions(a));
    expect(await liveCategoryNames(b)).toEqual(await liveCategoryNames(a));
    expect(await b.getFirst('SELECT COUNT(*) AS n FROM categories')).toEqual({ n: 14 });
    expect(
      await b.getAll(
        `SELECT b.effective_month AS month, b.amount_minor AS amount, c.name FROM budgets b
         JOIN categories c ON c.id = b.category_id`,
      ),
    ).toEqual([{ month: '2026-11', amount: 2000000, name: 'Food' }]);
    expect(await hasPendingChanges(b)).toBe(false);
  });

  it('a phone that already has data merges it with the cloud on first sign-in (Q-P8-03)', async () => {
    const a = await phone();
    await insertTransaction(a, { categoryId: await categoryId(a, 'salary'), type: 'income' });
    await sync(a);

    const b = await phone();
    await insertTransaction(b, { categoryId: await categoryId(b, 'shopping'), note: 'Shoes' });
    await sync(b);
    await sync(a);

    expect(await liveTransactions(a)).toHaveLength(2);
    expect(await liveTransactions(b)).toEqual(await liveTransactions(a));
  });

  it('moves 1,000 transactions up and down', async () => {
    const a = await phone();
    const food = await categoryId(a, 'food_groceries');
    await a.withTransaction(async (tx) => {
      for (let i = 0; i < 1000; i += 1) {
        await insertTransaction(tx, { categoryId: food, amountMinor: 100 + i });
      }
    });
    expect((await sync(a)).uploaded).toBe(1013);

    const b = await phone();
    await sync(b);
    expect(await liveTransactions(b)).toHaveLength(1000);
  });
});

describe('changes travel between phones (FR-SYNC-01)', () => {
  async function twoPhones() {
    const a = await phone();
    await insertTransaction(a, {
      categoryId: await categoryId(a, 'food_groceries'),
      note: 'Lunch',
    });
    await sync(a);
    const b = await phone();
    await sync(b);
    const uid = (await liveTransactions(a))[0]?.uid ?? '';
    return { a, b, uid };
  }

  it('an edit reaches the other phone', async () => {
    const { a, b, uid } = await twoPhones();
    await a.run('UPDATE transactions SET amount_minor = 99900, updated_at = ? WHERE uid = ?', [
      later(),
      uid,
    ]);
    await sync(a);
    await sync(b);
    expect((await liveTransactions(b))[0]?.amount).toBe(99900);
  });

  it('a deletion reaches the other phone', async () => {
    const { a, b, uid } = await twoPhones();
    const row = await a.getFirst<{ id: number }>('SELECT id FROM transactions WHERE uid = ?', [
      uid,
    ]);
    await a.withTransaction((tx) => deleteTransaction(tx, row?.id ?? 0, later()));
    await sync(a);
    await sync(b);
    expect(await liveTransactions(b)).toEqual([]);
    expect(cloud.collections.transactions.get(uid)?.data.deletedAt).not.toBeNull();
  });

  it('two edits of the same record: the later one wins on both phones, counted', async () => {
    const { a, b, uid } = await twoPhones();
    await a.run('UPDATE transactions SET note = ?, updated_at = ? WHERE uid = ?', [
      'A',
      later(),
      uid,
    ]);
    await b.run('UPDATE transactions SET note = ?, updated_at = ? WHERE uid = ?', [
      'B',
      later(),
      uid,
    ]);
    await sync(a);
    const resultB = await sync(b);
    await sync(a);

    expect(resultB.conflicts).toBe(1);
    expect((await liveTransactions(a))[0]?.note).toBe('B');
    expect((await liveTransactions(b))[0]?.note).toBe('B');
    expect(cloud.collections.transactions.get(uid)?.data.version).toBe(3);
  });

  it('an edit wins over a deletion made on another phone', async () => {
    const { a, b, uid } = await twoPhones();
    const row = await a.getFirst<{ id: number }>('SELECT id FROM transactions WHERE uid = ?', [
      uid,
    ]);
    await a.withTransaction((tx) => deleteTransaction(tx, row?.id ?? 0, later()));
    await b.run('UPDATE transactions SET note = ?, updated_at = ? WHERE uid = ?', [
      'Kept',
      later(),
      uid,
    ]);
    await sync(a);
    await sync(b);
    await sync(a);

    expect((await liveTransactions(a))[0]?.note).toBe('Kept');
    expect((await liveTransactions(b))[0]?.note).toBe('Kept');
  });

  it('the same category name made on two phones: one is renamed, alike on both', async () => {
    const a = await phone();
    const b = await phone();
    await addCustomCategory(a, 'Rent');
    await addCustomCategory(b, 'rent');
    await sync(a);
    await sync(b);
    await sync(a);
    await sync(b);

    const namesA = await liveCategoryNames(a);
    expect(namesA.filter((name) => /^rent/i.test(name)).sort()).toHaveLength(2);
    expect(namesA.some((name) => / \(2\)$/.test(name))).toBe(true);
    expect(await liveCategoryNames(b)).toEqual(namesA);
    expect(await hasPendingChanges(a)).toBe(false);
    expect(await hasPendingChanges(b)).toBe(false);
  });

  it('a budget for the same category and month set on two phones is one record', async () => {
    const a = await phone();
    const b = await phone();
    await sync(a);
    await sync(b);
    await insertBudget(a, await categoryId(a, 'food_groceries'), '2026-11', 1000000);
    await b.run(
      `INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at)
       VALUES (?, '2026-11', 2500000, ?, ?)`,
      [await categoryId(b, 'food_groceries'), later(), later()],
    );
    await sync(a);
    await sync(b);
    await sync(a);

    expect(cloud.collections.budgets.size).toBe(1);
    const amounts = async (db: DbClient) =>
      db.getAll('SELECT amount_minor AS amount FROM budgets WHERE deleted_at IS NULL');
    expect(await amounts(a)).toEqual([{ amount: 2500000 }]);
    expect(await amounts(b)).toEqual([{ amount: 2500000 }]);
  });

  it('a transaction in a category archived meanwhile on this phone is still saved', async () => {
    const a = await phone();
    const gym = await addCustomCategory(a, 'Gym');
    await sync(a);
    const b = await phone();
    await sync(b);
    const gymB = await b.getFirst<{ id: number }>("SELECT id FROM categories WHERE name = 'Gym'");
    await insertTransaction(b, { categoryId: gymB?.id ?? 0, note: 'Yoga' });
    await a.run('UPDATE categories SET is_archived = 1, updated_at = ? WHERE id = ?', [
      later(),
      gym,
    ]);
    await sync(b);
    await sync(a);

    expect((await liveTransactions(a)).map((row) => row.note)).toEqual(['Yoga']);
    // The app itself still cannot add to an archived category.
    await expect(insertTransaction(a, { categoryId: gym })).rejects.toMatchObject({
      code: 'CATEGORY_ARCHIVED',
    });
  });

  it('a deleted category comes back when another phone still uses it', async () => {
    const a = await phone();
    const gym = await addCustomCategory(a, 'Gym');
    await sync(a);
    const b = await phone();
    await sync(b);
    const gymB = await b.getFirst<{ id: number }>("SELECT id FROM categories WHERE name = 'Gym'");
    await insertTransaction(b, { categoryId: gymB?.id ?? 0 });
    await a.run('UPDATE categories SET deleted_at = ?, updated_at = ? WHERE id = ?', [
      later(),
      later(),
      gym,
    ]);
    await sync(a);
    await sync(b);
    await sync(a);

    expect(await liveCategoryNames(a)).toContain('Gym');
    expect(await liveCategoryNames(b)).toContain('Gym');
    expect(await liveTransactions(a)).toHaveLength(1);
  });

  it('Reset all data while signed in clears the other phone too, defaults restored', async () => {
    const { a, b } = await twoPhones();
    await a.run("UPDATE categories SET name = 'Food' WHERE default_key = 'food_groceries'");
    await sync(a);
    await sync(b);
    await resetAllData(a, later());
    await sync(a);
    await sync(b);

    expect(await liveTransactions(b)).toEqual([]);
    expect(await liveCategoryNames(b)).toContain('Food & Groceries');
    expect(await liveCategoryNames(b)).toHaveLength(13);
  });
});

describe('what the cloud sends is checked first (D-113)', () => {
  const uid = '11111111-1111-4111-8111-111111111111';
  const valid = {
    type: 'expense',
    amountMinor: 45000,
    categoryUid: '626409fb-058c-4d1c-88c9-b81f33ec21e2',
    date: '2026-11-20',
    note: null,
    createdAt: FIXED_NOW,
    updatedAt: FIXED_NOW,
    deletedAt: null,
    version: 1,
  };

  it.each([
    ['a zero amount', { amountMinor: 0 }],
    ['a fractional amount', { amountMinor: 12.5 }],
    ['an impossible date', { date: '2026-02-30' }],
    ['an untrimmed note', { note: ' x' }],
    ['a missing version', { version: undefined }],
  ])('skips a transaction with %s and saves nothing', async (_case, change) => {
    const a = await phone();
    cloud.collections.transactions.set(uid, { data: { ...valid, ...change }, syncedAtMs: 5 });

    const result = await sync(a);

    expect(result.skipped).toBe(1);
    expect(await liveTransactions(a)).toEqual([]);
  });

  it('a transaction whose category has not arrived waits, then is saved', async () => {
    const a = await phone();
    const missing = '22222222-2222-4222-8222-222222222222';
    cloud.collections.transactions.set(uid, {
      data: { ...valid, categoryUid: missing },
      syncedAtMs: 5,
    });
    expect((await sync(a)).skipped).toBe(1);

    cloud.collections.categories.set(missing, {
      data: {
        name: 'Gym',
        type: 'expense',
        icon: 'barbell-outline',
        color: 'cat.teal',
        isDefault: false,
        defaultKey: null,
        isArchived: false,
        sortOrder: 0,
        createdAt: FIXED_NOW,
        updatedAt: FIXED_NOW,
        deletedAt: null,
        version: 1,
      },
      syncedAtMs: 10 + CURSOR_OVERLAP_MS,
    });
    await sync(a);
    expect((await liveTransactions(a)).map((row) => row.category)).toEqual(['Gym']);
  });

  it('refuses a default category under another id', async () => {
    const a = await phone();
    cloud.collections.categories.set(uid, {
      data: {
        name: 'Salary',
        type: 'income',
        icon: 'cash-outline',
        color: 'cat.green',
        isDefault: true,
        defaultKey: 'salary',
        isArchived: false,
        sortOrder: 0,
        createdAt: FIXED_NOW,
        updatedAt: FIXED_NOW,
        deletedAt: null,
        version: 1,
      },
      syncedAtMs: 5,
    });
    expect((await sync(a)).skipped).toBe(1);
  });
});

describe('network failures (NFR-07)', () => {
  it('offline: nothing changes and the next sync carries on', async () => {
    const a = await phone();
    await insertTransaction(a, { categoryId: await categoryId(a, 'food_groceries') });
    cloud.online = false;
    await expect(sync(a)).rejects.toThrow('offline');
    expect(await hasPendingChanges(a)).toBe(true);

    cloud.online = true;
    expect((await sync(a)).uploaded).toBe(14);
    expect(await hasPendingChanges(a)).toBe(false);
  });

  it('a reply lost after the cloud saved the upload is not uploaded twice', async () => {
    const a = await phone();
    await insertTransaction(a, { categoryId: await categoryId(a, 'food_groceries'), note: 'Once' });
    cloud.loseNextReply = true;
    await expect(sync(a)).rejects.toThrow('offline');

    await sync(a);
    expect(cloud.collections.categories.size).toBe(13);
    expect(cloud.collections.transactions.size).toBe(1);
    expect(await hasPendingChanges(a)).toBe(false);
    expect([...cloud.collections.categories.values()].every((doc) => doc.data.version === 1)).toBe(
      true,
    );
  });
});

describe('the account the data belongs to (D-114)', () => {
  it('the first account claims the phone; another account may not sync it', async () => {
    const a = await phone();
    await expect(claimSyncAccount(a, 'uid-1')).resolves.toBe('ok');
    await expect(claimSyncAccount(a, 'uid-1')).resolves.toBe('ok');
    await expect(claimSyncAccount(a, 'uid-2')).resolves.toBe('otherAccount');
  });

  it('detaching after account deletion keeps the data, drops the deletion markers', async () => {
    const a = await phone();
    const food = await categoryId(a, 'food_groceries');
    await insertTransaction(a, { categoryId: food, note: 'Kept' });
    await insertTransaction(a, { categoryId: food, note: 'Gone' });
    await claimSyncAccount(a, 'uid-1');
    await sync(a);
    const gone = await a.getFirst<{ id: number }>(
      "SELECT id FROM transactions WHERE note = 'Gone'",
    );
    await a.withTransaction((tx) => deleteTransaction(tx, gone?.id ?? 0, later()));

    await detachPhoneFromCloud(a);

    expect((await liveTransactions(a)).map((row) => row.note)).toEqual(['Kept']);
    expect(await a.getFirst('SELECT COUNT(*) AS n FROM transactions')).toEqual({ n: 1 });
    expect(await a.getFirst('SELECT COUNT(*) AS n FROM sync_state')).toEqual({ n: 0 });
    expect(await hasPendingChanges(a)).toBe(true);
    await expect(claimSyncAccount(a, 'uid-2')).resolves.toBe('ok');
  });
});

describe('migration 3 (D-113, DATABASE_DESIGN.md §8.5)', () => {
  it('upgrades a version-2 database with every row unchanged and nothing synced yet', async () => {
    const db = await openNodeDb();
    phones.push(db);
    await runMigrations(db.client, MIGRATIONS.slice(0, 2), () => FIXED_NOW);
    const food = await categoryId(db.client, 'food_groceries');
    await insertTransaction(db.client, { categoryId: food, note: 'Before' });
    await insertBudget(db.client, food, '2026-11');
    const before = await db.client.getAll(
      'SELECT uid, amount_minor, note, change_rev, synced_rev FROM transactions',
    );

    await expect(runMigrations(db.client, MIGRATIONS, () => FIXED_NOW)).resolves.toBe(3);

    expect(
      await db.client.getAll(
        'SELECT uid, amount_minor, note, change_rev, synced_rev FROM transactions',
      ),
    ).toEqual(before);
    expect(
      await db.client.getAll(
        `SELECT DISTINCT cloud_version FROM categories UNION SELECT cloud_version FROM transactions
         UNION SELECT cloud_version FROM budgets`,
      ),
    ).toEqual([{ cloud_version: 0 }]);
    expect(await db.client.getAll('SELECT * FROM sync_state')).toEqual([]);
  });

  it('still refuses the app adding to, or moving a transaction into, an archived category', async () => {
    const db = await openMigratedDb();
    phones.push(db);
    const gym = await addCustomCategory(db.client, 'Gym');
    const food = await categoryId(db.client, 'food_groceries');
    await insertTransaction(db.client, { categoryId: food });
    await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [gym]);

    await expect(insertTransaction(db.client, { categoryId: gym })).rejects.toMatchObject({
      code: 'CATEGORY_ARCHIVED',
    });
    await expect(
      db.client.run('UPDATE transactions SET category_id = ?', [gym]),
    ).rejects.toMatchObject({ code: 'CATEGORY_ARCHIVED' });
  });
});
