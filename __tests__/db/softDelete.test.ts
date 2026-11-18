import type { DbClient } from '@/db/client';
import {
  deleteAllBudgets,
  getCategoryLimit,
  getOverallLimit,
  listCategoryBudgets,
  upsertBudgetRecord,
} from '@/db/repositories/budgetRepository';
import {
  countCategories,
  deleteCategory,
  deleteCustomCategories,
  findCategoryByName,
  getCategoryById,
  getCategoryUsage,
  listAllCategories,
  listCategories,
  listCategoriesForPicker,
} from '@/db/repositories/categoryRepository';
import {
  dailyNetTotals,
  deleteAllTransactions,
  deleteTransaction,
  getTransactionById,
  hasTransactions,
  listExpenseTotalsByCategory,
  listRecentTransactions,
  listTransactionsForExport,
  searchTransactions,
  sumAllByType,
  sumByTypeByMonth,
  sumByTypeInRange,
  sumExpensesByCategoryInRange,
  sumExpensesByDay,
  summarizeTransactions,
  type TransactionSearch,
} from '@/db/repositories/transactionRepository';
import { countTestTransactions } from '@/dev/historySeed';
import { loadBudgetMonth } from '@/features/budgets/services/budgetService';
import { buildTransactionsCsv } from '@/features/settings/services/exportService';
import { resetAllData } from '@/features/settings/services/resetService';
import { loadReport } from '@/features/reports/services/reportService';
import { loadDashboard, loadHistory } from '@/features/transactions/services/transactionService';
import { DEFAULT_HISTORY_FILTERS } from '@/features/transactions/services/query';

import {
  addCustomCategory,
  categoryId,
  FIXED_NOW,
  insertBudget,
  insertTransaction,
  openMigratedDb,
} from './fixtures';
import type { NodeDb } from './nodeClient';

/**
 * Deletion markers (D-101, DATABASE_DESIGN.md §8.3): the deletion rule, and that no read ever
 * returns a row marked deleted. A new read query must be added to `READS`.
 */

const LATER = '2026-11-13T10:00:00.000Z';
const TODAY = new Date(2026, 10, 12, 9, 0);

const opened: NodeDb[] = [];

async function open(): Promise<DbClient> {
  const db = await openMigratedDb();
  opened.push(db);
  return db.client;
}

afterEach(() => {
  for (const db of opened.splice(0)) db.close();
});

/** Marks a row as already uploaded (`synced_rev = change_rev`), as a sync would. */
async function markSynced(client: DbClient, table: string, id: number): Promise<void> {
  await client.run(`UPDATE ${table} SET synced_rev = change_rev WHERE id = ?`, [id]);
}

/** Live data shared by both databases: transactions in two months, a custom category, budgets. */
async function seedLive(client: DbClient) {
  const food = await categoryId(client, 'food_groceries');
  const salary = await categoryId(client, 'salary');
  const gym = await addCustomCategory(client, 'Gym');
  await insertTransaction(client, { categoryId: food, amountMinor: 120000, date: '2026-11-03' });
  await insertTransaction(client, { categoryId: gym, amountMinor: 45000, date: '2026-11-05' });
  await insertTransaction(client, {
    type: 'income',
    categoryId: salary,
    amountMinor: 5000000,
    date: '2026-10-01',
    note: 'Salary',
  });
  await insertBudget(client, null, '2026-10', 900000);
  await insertBudget(client, gym, '2026-10', 100000);
}

/**
 * Rows marked deleted, added after the live data so live ids are the same in both databases:
 * transactions (one in a live category, one in the deleted category), a deleted custom category
 * named "Gym" too, a later overall budget and a category budget, and a deleted test transaction.
 */
async function seedDeleted(client: DbClient) {
  const food = await categoryId(client, 'food_groceries');
  const ghost = await addCustomCategory(client, 'Ghost');
  const rows = [
    await insertTransaction(client, { categoryId: food, amountMinor: 777, date: '2026-11-04' }),
    await insertTransaction(client, { categoryId: ghost, amountMinor: 888, date: '2026-11-06' }),
    await client.run(
      `INSERT INTO transactions (type, amount_minor, category_id, date, note, created_at, updated_at)
       VALUES ('expense', 999, ?, '2026-11-07', '[dev-seed] Lunch', '2000-01-01T00:00:00.000Z', ?)`,
      [food, FIXED_NOW],
    ),
  ];
  const overall = await insertBudget(client, null, '2026-11', 123400);
  const categoryBudget = await insertBudget(client, ghost, '2026-11', 55500);
  const now = LATER;
  for (const row of rows) {
    await client.run('UPDATE transactions SET deleted_at = ? WHERE id = ?', [
      now,
      row.lastInsertRowId,
    ]);
  }
  for (const row of [overall, categoryBudget]) {
    await client.run('UPDATE budgets SET deleted_at = ? WHERE id = ?', [now, row.lastInsertRowId]);
  }
  await client.run('UPDATE categories SET deleted_at = ? WHERE id = ?', [now, ghost]);
}

const SEARCH: TransactionSearch = {
  search: null,
  type: null,
  categoryIds: [],
  start: null,
  endExclusive: null,
  sort: 'newest',
};

/** Every read in the repositories, plus the loaders built on them. */
const READS: [string, (client: DbClient) => Promise<unknown>][] = [
  [
    'getTransactionById (each id)',
    async (c) => Promise.all([1, 2, 3, 4, 5, 6].map((id) => getTransactionById(c, id))),
  ],
  ['listRecentTransactions', (c) => listRecentTransactions(c, 10)],
  [
    'listRecentTransactions with a range',
    (c) => listRecentTransactions(c, 10, { start: '2026-11-01', endExclusive: '2026-12-01' }),
  ],
  ['listTransactionsForExport', (c) => listTransactionsForExport(c)],
  ['searchTransactions', (c) => searchTransactions(c, SEARCH)],
  ['searchTransactions by text', (c) => searchTransactions(c, { ...SEARCH, search: 'Lunch' })],
  ['summarizeTransactions', (c) => summarizeTransactions(c, SEARCH)],
  ['dailyNetTotals', (c) => dailyNetTotals(c, SEARCH)],
  ['hasTransactions', (c) => hasTransactions(c)],
  ['sumAllByType', (c) => sumAllByType(c)],
  ['sumByTypeInRange', (c) => sumByTypeInRange(c, '2026-11-01', '2026-12-01')],
  [
    'sumExpensesByCategoryInRange',
    (c) => sumExpensesByCategoryInRange(c, '2026-11-01', '2026-12-01'),
  ],
  ['sumByTypeByMonth', (c) => sumByTypeByMonth(c, '2026-01-01', '2027-01-01')],
  ['sumExpensesByDay', (c) => sumExpensesByDay(c, '2026-11-01', '2026-12-01')],
  [
    'listExpenseTotalsByCategory',
    (c) => listExpenseTotalsByCategory(c, '2026-11-01', '2026-12-01'),
  ],
  [
    'getCategoryById (each id)',
    async (c) => Promise.all([14, 15].map((id) => getCategoryById(c, id))),
  ],
  ['listCategoriesForPicker', (c) => listCategoriesForPicker(c, 'expense')],
  ['listCategories', (c) => listCategories(c, 'expense', false)],
  ['listAllCategories', (c) => listAllCategories(c)],
  ['countCategories', (c) => countCategories(c)],
  ['findCategoryByName', (c) => findCategoryByName(c, 'expense', 'Ghost')],
  ['getCategoryUsage', async (c) => [await getCategoryUsage(c, 14), await getCategoryUsage(c, 15)]],
  ['getOverallLimit', (c) => getOverallLimit(c, '2026-11')],
  [
    'getCategoryLimit',
    async (c) => [
      await getCategoryLimit(c, 14, '2026-11'),
      await getCategoryLimit(c, 15, '2026-11'),
    ],
  ],
  ['listCategoryBudgets', (c) => listCategoryBudgets(c, '2026-11')],
  ['countTestTransactions', (c) => countTestTransactions(c)],
  ['loadDashboard', (c) => loadDashboard(c, TODAY)],
  ['loadDashboard (past month)', (c) => loadDashboard(c, TODAY, '2026-10')],
  ['loadHistory', (c) => loadHistory(c, DEFAULT_HISTORY_FILTERS, TODAY)],
  ['loadReport', (c) => loadReport(c, { kind: 'month', month: '2026-11' }, TODAY)],
  ['loadBudgetMonth', (c) => loadBudgetMonth(c, '2026-11', TODAY)],
  ['buildTransactionsCsv', (c) => buildTransactionsCsv(c)],
];

describe('rows marked deleted are never read', () => {
  it('the second database really holds the deleted rows (raw counts, no filter)', async () => {
    const live = await open();
    await seedLive(live);
    const withDeleted = await open();
    await seedLive(withDeleted);
    await seedDeleted(withDeleted);
    const counts = (client: DbClient) =>
      client.getFirst(
        `SELECT (SELECT COUNT(*) FROM transactions) AS transactions,
                (SELECT COUNT(*) FROM categories) AS categories,
                (SELECT COUNT(*) FROM budgets) AS budgets,
                (SELECT COUNT(*) FROM transactions WHERE deleted_at IS NOT NULL) AS deleted`,
      );

    await expect(counts(live)).resolves.toEqual({
      transactions: 3,
      categories: 14,
      budgets: 2,
      deleted: 0,
    });
    await expect(counts(withDeleted)).resolves.toEqual({
      transactions: 6,
      categories: 15,
      budgets: 4,
      deleted: 3,
    });
  });

  it.each(READS)('%s returns the same as without them', async (_name, read) => {
    const live = await open();
    await seedLive(live);
    const withDeleted = await open();
    await seedLive(withDeleted);
    await seedDeleted(withDeleted);

    await expect(read(withDeleted)).resolves.toEqual(await read(live));
  });
});

describe('the deletion rule (D-101)', () => {
  let client: DbClient;
  let food: number;

  beforeEach(async () => {
    client = await open();
    food = await categoryId(client, 'food_groceries');
  });

  const row = (table: string, id: number) =>
    client.getFirst<{ deleted_at: string | null; change_rev: number; synced_rev: number }>(
      `SELECT deleted_at, change_rev, synced_rev FROM ${table} WHERE id = ?`,
      [id],
    );

  it('removes a never-synced transaction for good, as before', async () => {
    const { lastInsertRowId: id } = await insertTransaction(client, { categoryId: food });

    await expect(deleteTransaction(client, id, LATER)).resolves.toBe(1);
    await expect(row('transactions', id)).resolves.toBeNull();
  });

  it('marks a synced transaction deleted, waiting to upload', async () => {
    const { lastInsertRowId: id } = await insertTransaction(client, { categoryId: food });
    await markSynced(client, 'transactions', id);

    await expect(deleteTransaction(client, id, LATER)).resolves.toBe(1);
    await expect(row('transactions', id)).resolves.toEqual({
      deleted_at: LATER,
      change_rev: 2,
      synced_rev: 1,
    });
    // Deleting it again finds nothing live.
    await expect(deleteTransaction(client, id, LATER)).resolves.toBe(0);
  });

  it('removes a never-synced unused category for good, and marks a synced one', async () => {
    const local = await addCustomCategory(client, 'Local');
    const synced = await addCustomCategory(client, 'Synced');
    await markSynced(client, 'categories', synced);

    await expect(deleteCategory(client, local, LATER)).resolves.toBe(1);
    await expect(deleteCategory(client, synced, LATER)).resolves.toBe(1);

    await expect(row('categories', local)).resolves.toBeNull();
    await expect(row('categories', synced)).resolves.toMatchObject({ deleted_at: LATER });
  });

  it('marks a category still referenced by a deleted transaction, so no foreign key breaks', async () => {
    const gym = await addCustomCategory(client, 'Gym');
    const { lastInsertRowId: tx } = await insertTransaction(client, { categoryId: gym });
    await markSynced(client, 'transactions', tx);
    await deleteTransaction(client, tx, LATER);

    await expect(deleteCategory(client, gym, LATER)).resolves.toBe(1);

    await expect(row('categories', gym)).resolves.toMatchObject({ deleted_at: LATER });
    await expect(client.getAll('PRAGMA foreign_key_check')).resolves.toEqual([]);
  });

  it("lets a new category reuse a deleted category's name", async () => {
    const gym = await addCustomCategory(client, 'Gym');
    await markSynced(client, 'categories', gym);
    await deleteCategory(client, gym, LATER);

    await expect(addCustomCategory(client, 'gym')).resolves.toBeGreaterThan(gym);
    await expect(findCategoryByName(client, 'expense', 'GYM')).resolves.toMatchObject({
      name: 'gym',
    });
  });

  it('refuses to mark a default category deleted', async () => {
    await expect(
      client.run('UPDATE categories SET deleted_at = ? WHERE id = ?', [LATER, food]),
    ).rejects.toMatchObject({ code: 'DEFAULT_CATEGORY_NOT_DELETABLE' });
  });

  it('Reset removes never-synced rows and marks synced ones, leaving 13 live defaults', async () => {
    const gym = await addCustomCategory(client, 'Gym');
    const { lastInsertRowId: localTx } = await insertTransaction(client, { categoryId: food });
    const { lastInsertRowId: syncedTx } = await insertTransaction(client, { categoryId: gym });
    const { lastInsertRowId: budget } = await insertBudget(client, gym, '2026-11', 50000);
    await markSynced(client, 'transactions', syncedTx);
    await markSynced(client, 'budgets', budget);
    await markSynced(client, 'categories', gym);

    await resetAllData(client, LATER);

    await expect(row('transactions', localTx)).resolves.toBeNull();
    await expect(row('transactions', syncedTx)).resolves.toMatchObject({ deleted_at: LATER });
    await expect(row('budgets', budget)).resolves.toMatchObject({ deleted_at: LATER });
    await expect(row('categories', gym)).resolves.toMatchObject({ deleted_at: LATER });
    await expect(countCategories(client)).resolves.toBe(13);
    await expect(hasTransactions(client)).resolves.toBe(false);
    await expect(client.getAll('PRAGMA foreign_key_check')).resolves.toEqual([]);
  });

  it('deleteAll… and deleteCustomCategories count both removed and marked rows', async () => {
    const gym = await addCustomCategory(client, 'Gym');
    await addCustomCategory(client, 'Other');
    await markSynced(client, 'categories', gym);
    const a = await insertTransaction(client, { categoryId: food });
    await insertTransaction(client, { categoryId: food });
    await markSynced(client, 'transactions', a.lastInsertRowId);
    await insertBudget(client, null, '2026-11', 100000);

    await expect(deleteAllTransactions(client, LATER)).resolves.toBe(2);
    await expect(deleteAllBudgets(client, LATER)).resolves.toBe(1);
    await expect(deleteCustomCategories(client, LATER)).resolves.toBe(2);
  });

  it('setting a budget again brings back a record Reset marked deleted', async () => {
    const { lastInsertRowId: id } = await insertBudget(client, null, '2026-11', 100000);
    await markSynced(client, 'budgets', id);
    await deleteAllBudgets(client, LATER);
    await expect(getOverallLimit(client, '2026-11')).resolves.toBeNull();

    await upsertBudgetRecord(
      client,
      { categoryId: null, month: '2026-11', amountMinor: 250000 },
      LATER,
    );

    await expect(getOverallLimit(client, '2026-11')).resolves.toBe(250000);
    await expect(row('budgets', id)).resolves.toMatchObject({ deleted_at: null });
  });
});
