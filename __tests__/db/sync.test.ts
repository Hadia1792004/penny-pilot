import type { DbClient } from '@/db/client';
import { runMigrations } from '@/db/migrate';
import { MIGRATIONS } from '@/db/migrations';
import { deleteTransaction } from '@/db/repositories/transactionRepository';
import { hasPendingChanges, takeCloudCreatedAt } from '@/db/repositories/syncRepository';
import { resetAllData } from '@/features/settings/services/resetService';
import {
  budgetDocId,
  claimSyncAccount,
  CURSOR_OVERLAP_MS,
  decide,
  getAccountDeletionStage,
  getLastSyncedAt,
  setAccountDeletionStage,
  syncNow,
} from '@/features/sync/services/syncService';

import {
  addCustomCategory,
  categoryId,
  FIXED_NOW,
  insertBudget,
  insertTransaction,
  openMigratedDb,
} from './fixtures';
import { fakeCloud } from './fakeCloud';
import { openNodeDb, type NodeDb } from './nodeClient';

/**
 * Cloud sync (FR-SYNC-01 … 04, FR-BAK-01, D-113) on real SQLite, against a fake cloud that keeps
 * documents the way Firestore and the security rules do: a write is accepted only as the next
 * version, the server stamps each write with an increasing time, and every document is
 * user-owned. Two phones are two databases sharing one fake cloud.
 */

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
    localOnly: false,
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

describe('decide — a document deleted and created again (D-123)', () => {
  const meta = (changeRev: number, syncedRev: number, cloudVersion: number) => ({
    id: 1,
    changeRev,
    syncedRev,
    cloudVersion,
    localOnly: false,
  });
  const side = (updatedAt: string, deletedAt: string | null = null) => ({ updatedAt, deletedAt });
  const cloudSide = (version: number, updatedAt: string, deletedAt: string | null = null) => ({
    version,
    updatedAt,
    deletedAt,
  });

  it('a lower version than the phone saw is a new history: the later change wins', () => {
    // Nothing waiting here: before D-123 it was ignored for ever.
    expect(decide(meta(3, 3, 5), side('a'), cloudSide(1, 'b'))).toBe('take');
    expect(decide(meta(3, 3, 5), side('b'), cloudSide(1, 'a'))).toBe('keep');
    // A change waiting here.
    expect(decide(meta(4, 3, 5), side('b'), cloudSide(1, 'a'))).toBe('keep');
    expect(decide(meta(4, 3, 5), side('a'), cloudSide(1, 'b'))).toBe('take');
  });

  it('the cloud wins a tie', () => {
    expect(decide(meta(3, 3, 5), side('a'), cloudSide(1, 'a'))).toBe('take');
    expect(decide(meta(4, 3, 5), side('a'), cloudSide(1, 'a'))).toBe('take');
  });

  it('a later deletion is not undone, and a later edit beats an older deletion', () => {
    expect(decide(meta(3, 3, 5), side('a'), cloudSide(1, 'b', 'b'))).toBe('take');
    expect(decide(meta(4, 3, 5), side('b', 'b'), cloudSide(1, 'a'))).toBe('keep');
    expect(decide(meta(4, 3, 5), side('a', 'a'), cloudSide(1, 'b'))).toBe('take');
  });

  it('the same version with other fields, nothing waiting here, is a new history', () => {
    expect(decide(meta(3, 3, 1), side('a'), cloudSide(1, 'b'), false, false)).toBe('take');
    expect(decide(meta(3, 3, 1), side('b'), cloudSide(1, 'a'), false, false)).toBe('keep');
  });

  it('the same version with the same fields is ignored, as before', () => {
    expect(decide(meta(3, 3, 1), side('a'), cloudSide(1, 'a'), false, true)).toBe('ignore');
    expect(decide(meta(3, 3, 1), side('a'), cloudSide(1, 'a'))).toBe('ignore');
  });

  it("the same version while a change waits here is the phone's own edit, not a new history", () => {
    expect(decide(meta(4, 3, 1), side('b'), cloudSide(1, 'a'), false, false)).toBe('ignore');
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

    expect(first).toEqual({
      downloaded: 0,
      uploaded: 14 + 1 + 2,
      conflicts: 0,
      skipped: 0,
      held: 0,
    });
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
      held: 0,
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

describe('documents deleted and created again (D-123)', () => {
  /** Phones A and B share one transaction whose cloud document is at version `edits + 1`. */
  async function shared(edits: number) {
    const a = await phone();
    await insertTransaction(a, { categoryId: await categoryId(a, 'food_groceries'), note: 'v1' });
    await sync(a);
    const b = await phone();
    await sync(b);
    const uid = (await liveTransactions(a))[0]?.uid ?? '';
    for (let n = 2; n <= edits + 1; n += 1) {
      await a.run('UPDATE transactions SET note = ?, updated_at = ? WHERE uid = ?', [
        `v${n}`,
        later(),
        uid,
      ]);
      await sync(a);
    }
    await sync(b);
    return { a, b, uid };
  }
  const note = async (db: DbClient, uid: string) =>
    (await db.getFirst<{ note: string | null; deleted_at: string | null }>(
      'SELECT note, deleted_at FROM transactions WHERE uid = ?',
      [uid],
    )) ?? null;
  const cloudDoc = (uid: string) => cloud.collections.transactions.get(uid)?.data;
  const edit = (db: DbClient, uid: string, text: string) =>
    db.run('UPDATE transactions SET note = ?, updated_at = ? WHERE uid = ?', [text, later(), uid]);

  it('phone B uploads again after phone A created the document again at version 1', async () => {
    const { a, b, uid } = await shared(2);
    expect(cloudDoc(uid)?.version).toBe(3);
    cloud.collections.transactions.delete(uid);
    await edit(a, uid, 'A again');
    await sync(a);
    expect(cloudDoc(uid)).toMatchObject({ version: 1, note: 'A again' });

    await edit(b, uid, 'B later');
    await sync(b);

    // Before D-123 phone B ignored version 1 (below its 3) and its upload never got through.
    expect(cloudDoc(uid)).toMatchObject({ version: 2, note: 'B later' });
    expect(await hasPendingChanges(b)).toBe(false);
    await sync(a);
    expect(await note(a, uid)).toEqual({ note: 'B later', deleted_at: null });
  });

  it('phone B with no change of its own takes the new copy', async () => {
    const { a, b, uid } = await shared(2);
    cloud.collections.transactions.delete(uid);
    await edit(a, uid, 'A again');
    await sync(a);

    await sync(b);
    expect(await note(b, uid)).toEqual({ note: 'A again', deleted_at: null });
    expect(await hasPendingChanges(b)).toBe(false);
  });

  it('the same version with other fields is taken, not ignored', async () => {
    const { a, b, uid } = await shared(0);
    expect(cloudDoc(uid)?.version).toBe(1);
    cloud.collections.transactions.delete(uid);
    await edit(a, uid, 'Recreated');
    await sync(a);
    expect(cloudDoc(uid)).toMatchObject({ version: 1, note: 'Recreated' });

    await sync(b);
    expect(await note(b, uid)).toEqual({ note: 'Recreated', deleted_at: null });
  });

  it("an older copy does not overwrite phone B's later edit", async () => {
    const { a, b, uid } = await shared(1);
    await edit(b, uid, 'B newest');
    cloud.collections.transactions.delete(uid);
    // Phone A recreates the document from its older copy (it never saw B's edit).
    await a.run('UPDATE transactions SET synced_rev = 0, cloud_version = 0 WHERE uid = ?', [uid]);
    await sync(a);
    await sync(b);
    await sync(a);

    expect(await note(a, uid)).toEqual({ note: 'B newest', deleted_at: null });
    expect(await note(b, uid)).toEqual({ note: 'B newest', deleted_at: null });
    expect(cloudDoc(uid)?.note).toBe('B newest');
  });

  it('a later deletion on phone B is not undone by the new copy', async () => {
    const { a, b, uid } = await shared(1);
    cloud.collections.transactions.delete(uid);
    await edit(a, uid, 'A again');
    await sync(a);
    const row = await b.getFirst<{ id: number }>('SELECT id FROM transactions WHERE uid = ?', [
      uid,
    ]);
    await b.withTransaction((tx) => deleteTransaction(tx, row?.id ?? 0, later()));
    await sync(b);
    await sync(a);

    expect(cloudDoc(uid)?.deletedAt).not.toBeNull();
    expect((await note(a, uid))?.deleted_at).not.toBeNull();
    expect((await note(b, uid))?.deleted_at).not.toBeNull();
  });

  it('a held row is not changed by a new copy (D-122)', async () => {
    const { a, b, uid } = await shared(1);
    await b.run('UPDATE transactions SET local_only = 1 WHERE uid = ?', [uid]);
    const before = await b.getAll('SELECT * FROM transactions');
    cloud.collections.transactions.delete(uid);
    await edit(a, uid, 'A again');
    await sync(a);

    const result = await sync(b);
    expect(result.held).toBe(1);
    await expect(b.getAll('SELECT * FROM transactions')).resolves.toEqual(before);
  });

  it('categories and budgets follow the same rule', async () => {
    const a = await phone();
    const rent = await addCustomCategory(a, 'Rent');
    await insertBudget(a, rent, '2026-11', 50000);
    await sync(a);
    const b = await phone();
    await sync(b);
    const rentUid = await uidOf(a, 'categories', rent);
    const budgetId = budgetDocId(rentUid, '2026-11');
    // Two more versions in the cloud, then both documents are gone.
    for (const amount of [60000, 70000]) {
      await a.run('UPDATE budgets SET amount_minor = ?, updated_at = ?', [amount, later()]);
      await a.run('UPDATE categories SET icon = ?, updated_at = ? WHERE id = ?', [
        amount === 60000 ? 'home-outline' : 'business-outline',
        later(),
        rent,
      ]);
      await sync(a);
    }
    await sync(b);
    cloud.collections.categories.delete(rentUid);
    cloud.collections.budgets.delete(budgetId);
    await a.run('UPDATE budgets SET amount_minor = 80000, updated_at = ?', [later()]);
    await a.run("UPDATE categories SET icon = 'key-outline', updated_at = ? WHERE id = ?", [
      later(),
      rent,
    ]);
    await sync(a);
    expect(cloud.collections.budgets.get(budgetId)?.data.version).toBe(1);

    await sync(b);
    await expect(b.getFirst("SELECT icon FROM categories WHERE name = 'Rent'")).resolves.toEqual({
      icon: 'key-outline',
    });
    await expect(
      b.getFirst('SELECT amount_minor FROM budgets WHERE effective_month = ?', ['2026-11']),
    ).resolves.toEqual({ amount_minor: 80000 });
    expect(await hasPendingChanges(b)).toBe(false);
  });
});

describe("the cloud's createdAt is kept (D-134)", () => {
  const createdAt = async (db: DbClient, table: string, where: string, params: unknown[]) =>
    (
      await db.getFirst<{ created_at: string }>(`SELECT created_at FROM ${table} WHERE ${where}`, [
        ...(params as (string | number | null)[]),
      ])
    )?.created_at;

  it.each([
    ['the overall budget', null],
    ['a default category budget', 'food_groceries'],
  ] as const)(
    '%s set on two phones: the newer amount wins and createdAt stays the cloud’s',
    async (_label, defaultKey) => {
      const a = await phone();
      const aCategory = defaultKey ? await categoryId(a, defaultKey) : null;
      await insertBudget(a, aCategory, '2026-11', 1000000);
      await sync(a);
      // Phone B sets its own budget for the same month before its first sync, later than A.
      const b = await phone();
      const bCategory = defaultKey ? await categoryId(b, defaultKey) : null;
      const bTime = later();
      await b.run(
        `INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at)
         VALUES (?, '2026-11', 2500000, ?, ?)`,
        [bCategory, bTime, bTime],
      );

      await sync(b);

      const docId = budgetDocId(
        bCategory === null ? null : await uidOf(b, 'categories', bCategory),
        '2026-11',
      );
      expect(cloud.collections.budgets.get(docId)?.data).toMatchObject({
        amountMinor: 2500000,
        createdAt: FIXED_NOW,
        version: 2,
      });
      // The engine sent the cloud's createdAt itself; the adapter's repair was not needed.
      expect(cloud.keptCreatedAt).toBe(0);
      await expect(createdAt(b, 'budgets', "effective_month = '2026-11'", [])).resolves.toBe(
        FIXED_NOW,
      );
      expect(await hasPendingChanges(b)).toBe(false);
      await sync(a);
      await expect(
        a.getFirst("SELECT amount_minor FROM budgets WHERE effective_month = '2026-11'"),
      ).resolves.toEqual({ amount_minor: 2500000 });
    },
  );

  it('a row that already differs is repaired on the next sync and not uploaded twice', async () => {
    const a = await phone();
    await insertBudget(a, null, '2026-11', 1000000);
    await sync(a);
    const b = await phone();
    await sync(b);
    // The state an older version could leave: the cloud's version, this phone's own createdAt.
    const bTime = later();
    await b.run(
      "UPDATE budgets SET amount_minor = 3000000, created_at = ?, updated_at = ? WHERE effective_month = '2026-11'",
      [bTime, bTime],
    );

    await sync(b);

    expect(cloud.keptCreatedAt).toBe(1);
    expect(cloud.collections.budgets.get(budgetDocId(null, '2026-11'))?.data).toMatchObject({
      amountMinor: 3000000,
      createdAt: FIXED_NOW,
    });
    await expect(createdAt(b, 'budgets', "effective_month = '2026-11'", [])).resolves.toBe(
      FIXED_NOW,
    );
    expect(await hasPendingChanges(b)).toBe(false);
    const commits = cloud.commits;
    await sync(b);
    expect(cloud.commits).toBe(commits);
  });

  it('taking the cloud’s createdAt is not a change, but a change made meanwhile still waits', async () => {
    const db = await phone();
    await insertBudget(db, null, '2026-11');
    const revs = () =>
      db.getFirst<{ change_rev: number; synced_rev: number; created_at: string }>(
        'SELECT change_rev, synced_rev, created_at FROM budgets',
      );
    // Uploaded at rev 4, nothing changed since.
    await db.run('UPDATE budgets SET change_rev = 4, synced_rev = 4');
    await db.withTransaction((tx) => takeCloudCreatedAt(tx, 'budgets', 1, '2026-11-01T00:00:00Z'));
    await expect(revs()).resolves.toEqual({
      change_rev: 5,
      synced_rev: 5,
      created_at: '2026-11-01T00:00:00Z',
    });

    // Uploaded at rev 5, then changed again (rev 7) while the upload ran.
    await db.run('UPDATE budgets SET change_rev = 7');
    await takeCloudCreatedAt(db, 'budgets', 1, '2026-10-01T00:00:00Z');
    await expect(revs()).resolves.toMatchObject({ change_rev: 8, synced_rev: 5 });
  });

  it('a default category renamed on a new phone before its first sync keeps createdAt', async () => {
    const a = await phone();
    await sync(a);
    const b = await phone();
    const food = await categoryId(b, 'food_groceries');
    const bTime = later();
    await b.run(
      "UPDATE categories SET name = 'Groceries', created_at = ?, updated_at = ? WHERE id = ?",
      [bTime, bTime, food],
    );

    await sync(b);

    const foodUid = await uidOf(b, 'categories', food);
    expect(cloud.collections.categories.get(foodUid)?.data).toMatchObject({
      name: 'Groceries',
      createdAt: FIXED_NOW,
    });
    expect(cloud.keptCreatedAt).toBe(0);
    await expect(createdAt(b, 'categories', 'id = ?', [food])).resolves.toBe(FIXED_NOW);
    expect(await hasPendingChanges(b)).toBe(false);
  });
});

describe('the account the data belongs to (D-114)', () => {
  it('the first account claims the phone; another account may not sync it', async () => {
    const a = await phone();
    await expect(claimSyncAccount(a, 'uid-1')).resolves.toBe('ok');
    await expect(claimSyncAccount(a, 'uid-1')).resolves.toBe('ok');
    await expect(claimSyncAccount(a, 'uid-2')).resolves.toBe('otherAccount');
  });

  it('an unfinished account deletion keeps the data, the owner and the sync state (D-123)', async () => {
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
    const rowsBefore = await a.getAll('SELECT * FROM transactions ORDER BY id');
    const stateBefore = await a.getAll('SELECT key, value FROM sync_state ORDER BY key');

    await setAccountDeletionStage(a, 'cloud_deleting', later());
    await setAccountDeletionStage(a, 'cloud_deleted', later());

    expect(await getAccountDeletionStage(a)).toBe('cloud_deleted');
    expect((await liveTransactions(a)).map((row) => row.note)).toEqual(['Kept']);
    // The deletion marker of 'Gone' and every sync column are kept: nothing can come back.
    await expect(a.getAll('SELECT * FROM transactions ORDER BY id')).resolves.toEqual(rowsBefore);
    const state = await a.getAll<{ key: string }>(
      "SELECT key, value FROM sync_state WHERE key NOT LIKE 'account_deletion%' ORDER BY key",
    );
    expect(state).toEqual(stateBefore);
    expect(await hasPendingChanges(a)).toBe(true);
    await expect(claimSyncAccount(a, 'uid-2')).resolves.toBe('otherAccount');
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

    await expect(runMigrations(db.client, MIGRATIONS, () => FIXED_NOW)).resolves.toBe(4);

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
