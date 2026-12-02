import {
  deleteTransaction,
  getTransactionById,
  insertTransaction,
  listExpenseTotalsByCategory,
  listRecentTransactions,
  sumAllByType,
  sumByTypeByMonth,
  sumByTypeInRange,
  sumExpensesByCategoryInRange,
  sumExpensesByDay,
  updateTransaction,
  type TransactionValues,
} from '@/db/repositories/transactionRepository';

import { categoryId, FIXED_NOW, openMigratedDb } from './fixtures';
import type { NodeDb } from './nodeClient';

/** Transaction repository against real SQLite (DATABASE_DESIGN.md §4.2, §6.4). */

let db: NodeDb;
let food: number;
let salary: number;

beforeEach(async () => {
  db = await openMigratedDb();
  food = await categoryId(db.client, 'food_groceries');
  salary = await categoryId(db.client, 'salary');
});

afterEach(() => {
  db.close();
});

const expense = (overrides: Partial<TransactionValues> = {}): TransactionValues => ({
  type: 'expense',
  amountMinor: 125050,
  categoryId: food,
  date: '2026-11-12',
  note: 'Lunch',
  ...overrides,
});

describe('insert, get, update, delete', () => {
  it('inserts a transaction and reads it back unchanged (DEV-04)', async () => {
    const id = await insertTransaction(db.client, expense(), FIXED_NOW);

    await expect(getTransactionById(db.client, id)).resolves.toEqual({
      id,
      type: 'expense',
      amountMinor: 125050,
      categoryId: food,
      date: '2026-11-12',
      note: 'Lunch',
      createdAt: FIXED_NOW,
      updatedAt: FIXED_NOW,
    });
  });

  it('stores no note as NULL', async () => {
    const id = await insertTransaction(db.client, expense({ note: null }), FIXED_NOW);

    await expect(
      db.client.getFirst('SELECT note FROM transactions WHERE id = ?', [id]),
    ).resolves.toEqual({ note: null });
  });

  it('updates every editable field and updated_at, keeping created_at', async () => {
    const id = await insertTransaction(db.client, expense(), FIXED_NOW);
    const later = '2026-11-13T10:00:00.000Z';

    const changes = await updateTransaction(
      db.client,
      id,
      { type: 'income', amountMinor: 5000000, categoryId: salary, date: '2026-11-01', note: null },
      later,
    );

    expect(changes).toBe(1);
    await expect(getTransactionById(db.client, id)).resolves.toMatchObject({
      type: 'income',
      amountMinor: 5000000,
      categoryId: salary,
      date: '2026-11-01',
      note: null,
      createdAt: FIXED_NOW,
      updatedAt: later,
    });
  });

  it('returns 0 changes for a missing id, and null when reading it', async () => {
    await expect(updateTransaction(db.client, 999, expense(), FIXED_NOW)).resolves.toBe(0);
    await expect(deleteTransaction(db.client, 999, FIXED_NOW)).resolves.toBe(0);
    await expect(getTransactionById(db.client, 999)).resolves.toBeNull();
  });

  it('deletes a transaction', async () => {
    const id = await insertTransaction(db.client, expense(), FIXED_NOW);

    await expect(deleteTransaction(db.client, id, FIXED_NOW)).resolves.toBe(1);
    await expect(getTransactionById(db.client, id)).resolves.toBeNull();
  });

  it('leaves the database to reject a type/category mismatch (TC-TXN-09, database layer)', async () => {
    await expect(
      insertTransaction(db.client, expense({ categoryId: salary }), FIXED_NOW),
    ).rejects.toMatchObject({ code: 'CATEGORY_TYPE_MISMATCH' });
  });

  it('binds the note as a parameter, never as SQL', async () => {
    const note = "Lunch'); DROP TABLE transactions; --";
    const id = await insertTransaction(db.client, expense({ note }), FIXED_NOW);

    await expect(getTransactionById(db.client, id)).resolves.toMatchObject({ note });
  });
});

describe('listRecentTransactions (FR-DSH-03)', () => {
  it('returns the newest first by date, then creation time, then id', async () => {
    const insertAt = (date: string, createdAt: string, note: string) =>
      insertTransaction(db.client, expense({ date, note }), createdAt);
    await insertAt('2026-11-10', '2026-11-10T08:00:00.000Z', 'older date');
    await insertAt('2026-11-12', '2026-11-12T08:00:00.000Z', 'today, earlier');
    await insertAt('2026-11-12', '2026-11-12T09:00:00.000Z', 'today, later');
    await insertAt('2026-11-12', '2026-11-12T09:00:00.000Z', 'today, same time, higher id');

    const notes = (await listRecentTransactions(db.client, 10)).map((item) => item.note);

    expect(notes).toEqual([
      'today, same time, higher id',
      'today, later',
      'today, earlier',
      'older date',
    ]);
  });

  it('returns at most the requested number (TC-DSH-04: 7 added, 5 shown)', async () => {
    for (let day = 1; day <= 7; day += 1) {
      await insertTransaction(db.client, expense({ date: `2026-11-0${day}` }), FIXED_NOW);
    }

    const recent = await listRecentTransactions(db.client, 5);

    expect(recent.map((item) => item.date)).toEqual([
      '2026-11-07',
      '2026-11-06',
      '2026-11-05',
      '2026-11-04',
      '2026-11-03',
    ]);
  });

  it("includes the category's name, icon and colour, also when it was archived", async () => {
    await insertTransaction(db.client, expense(), FIXED_NOW);
    await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [food]);

    const [item] = await listRecentTransactions(db.client, 5);

    expect(item).toMatchObject({
      categoryName: 'Food & Groceries',
      categoryIcon: 'fast-food-outline',
      categoryColor: 'cat.orange',
    });
  });

  it('returns an empty list when there are no transactions', async () => {
    await expect(listRecentTransactions(db.client, 5)).resolves.toEqual([]);
  });

  it('with a range, returns only that half-open range, newest first (D-100)', async () => {
    for (const date of ['2026-09-30', '2026-10-01', '2026-10-15', '2026-10-31', '2026-11-01']) {
      await insertTransaction(db.client, expense({ date }), FIXED_NOW);
    }

    const october = await listRecentTransactions(db.client, 5, {
      start: '2026-10-01',
      endExclusive: '2026-11-01',
    });

    expect(october.map((item) => item.date)).toEqual(['2026-10-31', '2026-10-15', '2026-10-01']);
  });

  it('with a range, still returns at most the requested number', async () => {
    for (let day = 1; day <= 7; day += 1) {
      await insertTransaction(db.client, expense({ date: `2026-10-0${day}` }), FIXED_NOW);
    }

    const recent = await listRecentTransactions(db.client, 5, {
      start: '2026-10-01',
      endExclusive: '2026-11-01',
    });

    expect(recent).toHaveLength(5);
    expect(recent[0]?.date).toBe('2026-10-07');
  });
});

describe('sumExpensesByCategoryInRange (DATABASE_DESIGN.md §8.1)', () => {
  it('totals expenses per category in the range, without income or other months', async () => {
    const transport = await categoryId(db.client, 'transportation');
    await insertTransaction(
      db.client,
      expense({ amountMinor: 100, date: '2026-11-01' }),
      FIXED_NOW,
    );
    await insertTransaction(
      db.client,
      expense({ amountMinor: 250, date: '2026-11-30' }),
      FIXED_NOW,
    );
    await insertTransaction(
      db.client,
      expense({ amountMinor: 999, date: '2026-12-01' }),
      FIXED_NOW,
    );
    await insertTransaction(
      db.client,
      expense({ amountMinor: 999, date: '2026-10-31' }),
      FIXED_NOW,
    );
    await insertTransaction(
      db.client,
      expense({ amountMinor: 700, categoryId: transport, date: '2026-11-15' }),
      FIXED_NOW,
    );
    await insertTransaction(
      db.client,
      { type: 'income', amountMinor: 5000000, categoryId: salary, date: '2026-11-05', note: null },
      FIXED_NOW,
    );

    const totals = await sumExpensesByCategoryInRange(db.client, '2026-11-01', '2026-12-01');
    expect([...totals].sort((a, b) => a.categoryId - b.categoryId)).toEqual(
      [
        { categoryId: food, totalMinor: 350 },
        { categoryId: transport, totalMinor: 700 },
      ].sort((a, b) => a.categoryId - b.categoryId),
    );
  });

  it('is empty when there are no expenses in the range', async () => {
    await expect(
      sumExpensesByCategoryInRange(db.client, '2026-11-01', '2026-12-01'),
    ).resolves.toEqual([]);
  });
});

describe('totals (DATABASE_DESIGN.md §6.4)', () => {
  it('are zero with no transactions', async () => {
    await expect(sumAllByType(db.client)).resolves.toEqual({ incomeMinor: 0, expenseMinor: 0 });
    await expect(sumByTypeInRange(db.client, '2026-11-01', '2026-12-01')).resolves.toEqual({
      incomeMinor: 0,
      expenseMinor: 0,
    });
  });

  it('match TC-DSH-02 worked by hand', async () => {
    await insertTransaction(
      db.client,
      { type: 'income', amountMinor: 5000000, categoryId: salary, date: '2026-11-05', note: null },
      FIXED_NOW,
    );
    await insertTransaction(
      db.client,
      expense({ amountMinor: 125050, date: '2026-11-08' }),
      FIXED_NOW,
    );
    await insertTransaction(
      db.client,
      expense({ amountMinor: 300000, date: '2026-10-20' }),
      FIXED_NOW,
    );

    // All time: 50,000.00 − (1,250.50 + 3,000.00) = 45,749.50.
    await expect(sumAllByType(db.client)).resolves.toEqual({
      incomeMinor: 5000000,
      expenseMinor: 425050,
    });
    // November only: income 50,000.00, expenses 1,250.50.
    await expect(sumByTypeInRange(db.client, '2026-11-01', '2026-12-01')).resolves.toEqual({
      incomeMinor: 5000000,
      expenseMinor: 125050,
    });
  });

  it('include the first day of the month and exclude the first day of the next', async () => {
    for (const date of ['2026-10-31', '2026-11-01', '2026-11-30', '2026-12-01']) {
      await insertTransaction(db.client, expense({ amountMinor: 100, date }), FIXED_NOW);
    }

    await expect(sumByTypeInRange(db.client, '2026-11-01', '2026-12-01')).resolves.toEqual({
      incomeMinor: 0,
      expenseMinor: 200,
    });
  });

  it('add 0.10 and 0.20 to exactly 0.30 (TC-VAL-16)', async () => {
    await insertTransaction(db.client, expense({ amountMinor: 10 }), FIXED_NOW);
    await insertTransaction(db.client, expense({ amountMinor: 20 }), FIXED_NOW);

    await expect(sumAllByType(db.client)).resolves.toEqual({ incomeMinor: 0, expenseMinor: 30 });
  });

  it('stay exact for many maximum amounts', async () => {
    for (let i = 0; i < 50; i += 1) {
      await insertTransaction(db.client, expense({ amountMinor: 9999999999 }), FIXED_NOW);
    }

    await expect(sumAllByType(db.client)).resolves.toEqual({
      incomeMinor: 0,
      expenseMinor: 499999999950,
    });
  });
});

describe('report queries (FR-REP-03–05, D-86)', () => {
  const add = (values: Partial<TransactionValues>) =>
    insertTransaction(db.client, expense(values), FIXED_NOW);

  it('sumByTypeByMonth groups by month, oldest first, within the range only', async () => {
    await add({ amountMinor: 100, date: '2026-09-30' });
    await add({ amountMinor: 200, date: '2026-10-01' });
    await add({ amountMinor: 300, date: '2026-11-30' });
    await add({ type: 'income', categoryId: salary, amountMinor: 5000, date: '2026-11-01' });
    await add({ amountMinor: 999, date: '2026-12-01' });

    await expect(sumByTypeByMonth(db.client, '2026-10-01', '2026-12-01')).resolves.toEqual([
      { month: '2026-10', incomeMinor: 0, expenseMinor: 200 },
      { month: '2026-11', incomeMinor: 5000, expenseMinor: 300 },
    ]);
  });

  it('sumExpensesByDay totals expenses per date, without income or other dates', async () => {
    await add({ amountMinor: 100, date: '2026-11-09' });
    await add({ amountMinor: 50, date: '2026-11-09' });
    await add({ amountMinor: 70, date: '2026-11-15' });
    await add({ type: 'income', categoryId: salary, amountMinor: 5000, date: '2026-11-10' });
    await add({ amountMinor: 999, date: '2026-11-16' });

    await expect(sumExpensesByDay(db.client, '2026-11-09', '2026-11-16')).resolves.toEqual([
      { date: '2026-11-09', expenseMinor: 150 },
      { date: '2026-11-15', expenseMinor: 70 },
    ]);
  });

  it('listExpenseTotalsByCategory ranks categories by total with their details', async () => {
    const transport = await categoryId(db.client, 'transportation');
    await add({ amountMinor: 100, date: '2026-11-01' });
    await add({ amountMinor: 400, categoryId: transport, date: '2026-11-30' });
    await add({ amountMinor: 999, categoryId: transport, date: '2026-12-01' });
    await add({ type: 'income', categoryId: salary, amountMinor: 5000, date: '2026-11-05' });

    await expect(
      listExpenseTotalsByCategory(db.client, '2026-11-01', '2026-12-01'),
    ).resolves.toEqual([
      {
        categoryId: transport,
        totalMinor: 400,
        categoryName: 'Transportation',
        categoryIcon: 'car-outline',
        categoryColor: 'cat.blue',
        categoryArchived: false,
      },
      expect.objectContaining({ categoryId: food, totalMinor: 100 }),
    ]);
  });

  it('all three are empty for a period without transactions', async () => {
    await expect(sumByTypeByMonth(db.client, '2026-11-01', '2026-12-01')).resolves.toEqual([]);
    await expect(sumExpensesByDay(db.client, '2026-11-09', '2026-11-16')).resolves.toEqual([]);
    await expect(
      listExpenseTotalsByCategory(db.client, '2026-11-01', '2026-12-01'),
    ).resolves.toEqual([]);
  });
});
