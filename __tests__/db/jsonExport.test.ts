import { deleteTransaction } from '@/db/repositories/transactionRepository';
import {
  buildDataExport,
  JSON_EXPORT_FORMAT,
  JSON_EXPORT_VERSION,
  jsonExportFileName,
  toJsonText,
} from '@/features/settings/services/jsonExportService';
import { buildTransactionsCsv } from '@/features/settings/services/exportService';

import {
  addCustomCategory,
  categoryId,
  FIXED_NOW,
  insertBudget,
  insertTransaction,
  openMigratedDb,
} from './fixtures';
import type { NodeDb } from './nodeClient';

/** JSON export of all data (FR-SET-05, D-116) on real SQLite. */

let db: NodeDb;

beforeEach(async () => {
  db = await openMigratedDb();
});

afterEach(() => {
  db.close();
});

const EXPORTED_AT = '2026-11-20T10:00:00.000Z';

describe('buildDataExport', () => {
  it('a fresh install: the format header, the 13 defaults, no transactions or budgets', async () => {
    const data = await buildDataExport(db.client, '0.1.0', EXPORTED_AT);

    expect(data).toMatchObject({
      format: JSON_EXPORT_FORMAT,
      formatVersion: JSON_EXPORT_VERSION,
      app: { name: 'Hisaab', version: '0.1.0' },
      exportedAt: EXPORTED_AT,
      currency: 'PKR',
      amountUnit: 'paisa',
      transactions: [],
      budgets: [],
    });
    expect(data.categories).toHaveLength(13);
    expect(data.categories.every((category) => category.isDefault)).toBe(true);
  });

  it('lists live records by their global ids, amounts in paisa, newest transaction first', async () => {
    const food = await categoryId(db.client, 'food_groceries');
    const gym = await addCustomCategory(db.client, 'Gym');
    await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [gym]);
    await insertTransaction(db.client, {
      categoryId: food,
      date: '2026-11-01',
      amountMinor: 125050,
    });
    await insertTransaction(db.client, {
      categoryId: food,
      date: '2026-11-15',
      note: 'Biryani, "large" — =SUM(A1)',
    });
    await insertBudget(db.client, null, '2026-11', 5000000);
    await insertBudget(db.client, food, '2026-11', null);

    const data = await buildDataExport(db.client, '0.1.0', EXPORTED_AT);

    const foodUid = data.categories.find((category) => category.name === 'Food & Groceries')?.id;
    expect(foodUid).toMatch(/^[0-9a-f-]{36}$/);
    expect(data.categories.find((category) => category.name === 'Gym')).toMatchObject({
      isDefault: false,
      isArchived: true,
    });
    expect(data.transactions.map((row) => row.date)).toEqual(['2026-11-15', '2026-11-01']);
    expect(data.transactions[0]).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      type: 'expense',
      amountMinor: 125050,
      categoryId: foodUid,
      date: '2026-11-15',
      note: 'Biryani, "large" — =SUM(A1)',
      createdAt: FIXED_NOW,
      updatedAt: FIXED_NOW,
    });
    expect(data.budgets).toEqual([
      {
        categoryId: null,
        effectiveMonth: '2026-11',
        amountMinor: 5000000,
        createdAt: FIXED_NOW,
        updatedAt: FIXED_NOW,
      },
      {
        categoryId: foodUid,
        effectiveMonth: '2026-11',
        amountMinor: null,
        createdAt: FIXED_NOW,
        updatedAt: FIXED_NOW,
      },
    ]);
  });

  it('leaves out records marked deleted', async () => {
    const food = await categoryId(db.client, 'food_groceries');
    const { lastInsertRowId } = await insertTransaction(db.client, { categoryId: food });
    await db.client.run('UPDATE transactions SET synced_rev = change_rev');
    await db.client.withTransaction((tx) => deleteTransaction(tx, lastInsertRowId, EXPORTED_AT));

    expect((await buildDataExport(db.client, '0.1.0', EXPORTED_AT)).transactions).toEqual([]);
  });

  it('writes text that reads back as the same data, special characters included', async () => {
    await insertTransaction(db.client, {
      categoryId: await categoryId(db.client, 'food_groceries'),
      note: 'Chai ☕ — "Rs" ڈ',
    });
    const data = await buildDataExport(db.client, '0.1.0', EXPORTED_AT);

    const text = toJsonText(data);

    expect(JSON.parse(text)).toEqual(data);
    expect(text.endsWith('\n')).toBe(true);
  });

  it('1,000 transactions export completely', async () => {
    const food = await categoryId(db.client, 'food_groceries');
    await db.client.withTransaction(async (tx) => {
      for (let i = 0; i < 1000; i += 1) await insertTransaction(tx, { categoryId: food });
    });
    expect((await buildDataExport(db.client, '0.1.0', EXPORTED_AT)).transactions).toHaveLength(
      1000,
    );
  });

  it('leaves the CSV export as it was (D-94)', async () => {
    await insertTransaction(db.client, {
      categoryId: await categoryId(db.client, 'food_groceries'),
    });
    await expect(buildTransactionsCsv(db.client)).resolves.toContain('Food & Groceries');
  });
});

describe('jsonExportFileName', () => {
  it('names the file by the date', () => {
    expect(jsonExportFileName('2026-11-20')).toBe('penny-pilot-data-2026-11-20.json');
  });

  it('renaming the file leaves the format id unchanged (D-124)', () => {
    expect(JSON_EXPORT_FORMAT).toBe('hisaab-export');
  });
});
