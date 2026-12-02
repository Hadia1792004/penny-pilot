import type { DbClient } from '@/db/client';
import { countRecordsKeptOnPhone, hasPendingChanges } from '@/db/repositories/syncRepository';
import {
  deleteTransaction,
  listTransactionsForExport,
} from '@/db/repositories/transactionRepository';
import { buildDataExport } from '@/features/settings/services/jsonExportService';
import { resetAllData } from '@/features/settings/services/resetService';
import { syncNow, type CloudWrite } from '@/features/sync/services/syncService';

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
 * Held records (D-122, DATABASE_DESIGN.md §8.6) in the sync engine, on real SQLite against the
 * fake cloud: a held row is never uploaded (nor its deletion marker), never changed by a download,
 * and rows that are not held still sync normally. In the app only migration 4 holds rows; these
 * tests hold rows directly (`hold`), which the trigger allows (only releasing is refused).
 */

let cloud: ReturnType<typeof fakeCloud>;
let phones: NodeDb[];
let tick = 0;

const later = () => {
  tick += 1;
  return new Date(Date.parse('2026-11-21T10:00:00.000Z') + tick * 1000).toISOString();
};

beforeEach(() => {
  cloud = fakeCloud();
  phones = [];
  tick = 0;
});

afterEach(() => {
  for (const db of phones) db.close();
});

async function phone(): Promise<DbClient> {
  const db = await openMigratedDb();
  phones.push(db);
  return db.client;
}

const sync = (db: DbClient) => syncNow(db, cloud.store, later);

/** What migration 4 does to a row waiting to upload in an owned database. */
const hold = (db: DbClient, table: string, id: number) =>
  db.run(`UPDATE ${table} SET local_only = 1 WHERE id = ?`, [id]);

const uidOf = async (db: DbClient, table: string, id: number) =>
  (await db.getFirst<{ uid: string }>(`SELECT uid FROM ${table} WHERE id = ?`, [id]))?.uid ?? '';

const row = (db: DbClient, table: string, id: number) =>
  db.getFirst<Record<string, unknown>>(`SELECT * FROM ${table} WHERE id = ?`, [id]);

/** Every document id the phone sent to the cloud, in every commit. */
function spyOnCommits() {
  const sent: string[] = [];
  const commit = cloud.store.commit;
  cloud.store.commit = async (name, writes: CloudWrite[]) => {
    sent.push(...writes.map((write) => write.id));
    return commit(name, writes);
  };
  return sent;
}

describe('uploads (D-122)', () => {
  it('never uploads a held row, nor a row in a held custom category', async () => {
    const a = await phone();
    const sent = spyOnCommits();
    const rent = await addCustomCategory(a, 'Rent');
    const heldTx = (await insertTransaction(a, { categoryId: rent, note: 'Held' })).lastInsertRowId;
    const inHeldCategory = (await insertTransaction(a, { categoryId: rent, note: 'New, held cat' }))
      .lastInsertRowId;
    const budget = (await insertBudget(a, rent, '2026-11')).lastInsertRowId;
    await hold(a, 'categories', rent);
    await hold(a, 'transactions', heldTx);

    await sync(a);

    for (const [table, id] of [
      ['categories', rent],
      ['transactions', heldTx],
      ['transactions', inHeldCategory],
      ['budgets', budget],
    ] as const) {
      expect(sent).not.toContain(await uidOf(a, table, id));
    }
    expect(sent).not.toContain(`${await uidOf(a, 'categories', rent)}_2026-11`);
    // The 13 defaults still upload.
    expect(cloud.collections.categories.size).toBe(13);
    expect(cloud.collections.transactions.size).toBe(0);
  });

  it('uploads a new transaction in a held default category (the cloud has every default)', async () => {
    const a = await phone();
    const food = await categoryId(a, 'food_groceries');
    await a.run("UPDATE categories SET name = 'Groceries' WHERE id = ?", [food]);
    await hold(a, 'categories', food);
    const tx = (await insertTransaction(a, { categoryId: food, note: 'Lunch' })).lastInsertRowId;

    await sync(a);

    expect(cloud.collections.transactions.has(await uidOf(a, 'transactions', tx))).toBe(true);
    // The held default's own edit does not upload (decision C).
    const foodDoc = cloud.collections.categories.get(await uidOf(a, 'categories', food));
    expect(foodDoc).toBeUndefined();
  });

  it('keeps uploading rows that are not held', async () => {
    const a = await phone();
    const food = await categoryId(a, 'food_groceries');
    const held = (await insertTransaction(a, { categoryId: food, note: 'Held' })).lastInsertRowId;
    await hold(a, 'transactions', held);
    const tx = (await insertTransaction(a, { categoryId: food, note: 'Normal' })).lastInsertRowId;

    await expect(sync(a)).resolves.toMatchObject({ uploaded: 14 });

    expect(cloud.collections.transactions.has(await uidOf(a, 'transactions', tx))).toBe(true);
    await a.run("UPDATE transactions SET note = 'Edited' WHERE id = ?", [tx]);
    await sync(a);
    const doc = cloud.collections.transactions.get(await uidOf(a, 'transactions', tx));
    expect(doc?.data).toMatchObject({ note: 'Edited', version: 2 });
  });

  it('a held row only: nothing is waiting to upload, and it is counted as kept on the phone', async () => {
    const a = await phone();
    await sync(a);
    const rent = await addCustomCategory(a, 'Rent');
    const tx = (await insertTransaction(a, { categoryId: rent })).lastInsertRowId;
    await hold(a, 'categories', rent);
    await hold(a, 'transactions', tx);
    const food = await categoryId(a, 'food_groceries');
    await insertTransaction(a, { categoryId: rent, note: 'In held category' });

    await expect(hasPendingChanges(a)).resolves.toBe(false);
    await expect(countRecordsKeptOnPhone(a)).resolves.toBe(3);

    await insertTransaction(a, { categoryId: food });
    await expect(hasPendingChanges(a)).resolves.toBe(true);
    await expect(countRecordsKeptOnPhone(a)).resolves.toBe(3);
  });
});

describe('held deletions (D-122)', () => {
  it('never uploads the deletion marker of a held row; the cloud copy stays and does not come back', async () => {
    const a = await phone();
    const food = await categoryId(a, 'food_groceries');
    const tx = (await insertTransaction(a, { categoryId: food, note: 'Synced' })).lastInsertRowId;
    await sync(a);
    const uid = await uidOf(a, 'transactions', tx);
    const cloudBefore = cloud.collections.transactions.get(uid);

    await deleteTransaction(a, tx, later());
    await hold(a, 'transactions', tx);
    await sync(a);
    await sync(a);

    expect(cloud.collections.transactions.get(uid)).toEqual(cloudBefore);
    expect(cloudBefore?.data.deletedAt).toBeNull();
    const local = await row(a, 'transactions', tx);
    expect(local?.deleted_at).not.toBeNull();
    expect(local?.local_only).toBe(1);
  });

  it('Reset all data deletes held rows here only: their cloud copies stay, and nothing comes back', async () => {
    const a = await phone();
    const food = await categoryId(a, 'food_groceries');
    const tx = (await insertTransaction(a, { categoryId: food, note: 'Synced' })).lastInsertRowId;
    await sync(a);
    const uid = await uidOf(a, 'transactions', tx);
    await a.run("UPDATE transactions SET note = 'Edited offline' WHERE id = ?", [tx]);
    await hold(a, 'transactions', tx);
    const cloudBefore = cloud.collections.transactions.get(uid);

    await resetAllData(a, later());
    await sync(a);

    expect(cloud.collections.transactions.get(uid)).toEqual(cloudBefore);
    await expect(
      a.getAll('SELECT uid FROM transactions WHERE deleted_at IS NULL'),
    ).resolves.toEqual([]);
  });
});

describe('downloads never change a held row (D-122)', () => {
  it('leaves a held row and its cloud version as they are, and counts it', async () => {
    const a = await phone();
    const b = await phone();
    const food = await categoryId(a, 'food_groceries');
    const tx = (await insertTransaction(a, { categoryId: food, note: 'Original' })).lastInsertRowId;
    await sync(a);
    await sync(b);
    const uid = await uidOf(a, 'transactions', tx);
    await b.run("UPDATE transactions SET note = 'From phone B' WHERE uid = ?", [uid]);
    await sync(b);
    await a.run("UPDATE transactions SET note = 'Held edit' WHERE id = ?", [tx]);
    await hold(a, 'transactions', tx);
    const before = await row(a, 'transactions', tx);

    const summary = await sync(a);

    expect(summary.held).toBe(1);
    expect(await row(a, 'transactions', tx)).toEqual(before);
  });

  it('renames the incoming category, never a held one with the same name', async () => {
    const a = await phone();
    const b = await phone();
    await sync(a);
    const rent = await addCustomCategory(a, 'Rent');
    await hold(a, 'categories', rent);
    const before = await row(a, 'categories', rent);
    await sync(b);
    await addCustomCategory(b, 'Rent');
    await sync(b);

    await sync(a);

    expect(await row(a, 'categories', rent)).toEqual(before);
    const names = await a.getAll<{ name: string; local_only: number }>(
      "SELECT name, local_only FROM categories WHERE name LIKE 'Rent%' ORDER BY name",
    );
    expect(names).toEqual([
      { name: 'Rent', local_only: 1 },
      { name: 'Rent (2)', local_only: 0 },
    ]);
  });

  it('does not bring back a held category deleted here for a downloaded transaction', async () => {
    const a = await phone();
    const b = await phone();
    const rent = await addCustomCategory(a, 'Rent');
    await sync(a);
    await sync(b);
    const rentUid = await uidOf(a, 'categories', rent);
    await a.run('UPDATE categories SET deleted_at = ? WHERE id = ?', [later(), rent]);
    await hold(a, 'categories', rent);
    const before = await row(a, 'categories', rent);
    const bRent = await b.getFirst<{ id: number }>('SELECT id FROM categories WHERE uid = ?', [
      rentUid,
    ]);
    await insertTransaction(b, { categoryId: bRent?.id ?? 0, note: 'From B' });
    await sync(b);

    const summary = await sync(a);

    expect(await row(a, 'categories', rent)).toEqual(before);
    // The transaction, and the category's own document if the download re-reads it.
    expect(summary.held).toBeGreaterThan(0);
    await expect(a.getAll("SELECT id FROM transactions WHERE note = 'From B'")).resolves.toEqual(
      [],
    );
  });
});

describe('exports include held records, in the unchanged formats (D-122)', () => {
  it('Export CSV and Export JSON list a held transaction; JSON has no local_only field', async () => {
    const a = await phone();
    const food = await categoryId(a, 'food_groceries');
    const tx = (await insertTransaction(a, { categoryId: food, note: 'Held lunch' }))
      .lastInsertRowId;
    await hold(a, 'transactions', tx);

    const csvRows = await listTransactionsForExport(a);
    expect(csvRows.map((r) => r.note)).toContain('Held lunch');

    const data = await buildDataExport(a, '0.1.0', '2026-11-21T10:00:00.000Z');
    const exported = data.transactions.find((t) => t.note === 'Held lunch');
    expect(exported).toBeDefined();
    expect(Object.keys(exported ?? {})).not.toContain('localOnly');
    expect(JSON.stringify(data)).not.toMatch(/local_?only/i);
  });
});
