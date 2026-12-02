import { getTransactionById } from '@/db/repositories/transactionRepository';
import {
  createTransaction,
  deleteTransaction,
  EARLIEST_DASHBOARD_MONTH,
  getTransaction,
  loadDashboard,
  RECENT_TRANSACTION_COUNT,
  TransactionError,
  updateTransaction,
  type Clock,
} from '@/features/transactions/services/transactionService';

import { addCustomCategory, categoryId, FIXED_NOW, insertBudget, openMigratedDb } from './fixtures';
import type { NodeDb } from './nodeClient';

/** Transaction service (APP_ARCHITECTURE.md §3.2, FR-TXN, FR-DSH-01–03) on real SQLite. */

const CLOCK: Clock = { now: FIXED_NOW, today: '2026-11-12' };

let db: NodeDb;
let food: number;
let shopping: number;
let salary: number;

beforeEach(async () => {
  db = await openMigratedDb();
  food = await categoryId(db.client, 'food_groceries');
  shopping = await categoryId(db.client, 'shopping');
  salary = await categoryId(db.client, 'salary');
});

afterEach(() => {
  db.close();
});

const input = (overrides: Record<string, unknown> = {}) => ({
  type: 'expense',
  amountMinor: 45000,
  categoryId: food,
  date: '2026-11-11',
  note: null,
  ...overrides,
});

const rejection = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('expected a rejection');
    },
    (error: unknown) => error,
  );

const count = async () =>
  (await db.client.getFirst<{ n: number }>('SELECT COUNT(*) AS n FROM transactions'))?.n;

describe('createTransaction', () => {
  it('adds a valid transaction (TC-TXN-02, TC-TXN-03)', async () => {
    const id = await createTransaction(
      db.client,
      input({
        type: 'income',
        amountMinor: 2500000,
        categoryId: salary,
        note: ' November salary ',
      }),
      CLOCK,
    );

    await expect(getTransaction(db.client, id)).resolves.toMatchObject({
      type: 'income',
      amountMinor: 2500000,
      categoryId: salary,
      note: 'November salary',
      createdAt: FIXED_NOW,
    });
  });

  it('stores an empty note as NULL (TC-TXN-03)', async () => {
    const id = await createTransaction(db.client, input({ note: '   ' }), CLOCK);

    await expect(getTransaction(db.client, id)).resolves.toMatchObject({ note: null });
  });

  it.each([
    ['amount 0', { amountMinor: 0 }],
    ['a decimal amount', { amountMinor: 12.5 }],
    ['a future date (TC-VAL-10)', { date: '2026-11-13' }],
    ['a date before 2000', { date: '1999-12-31' }],
    ['an unknown type', { type: 'transfer' }],
    ['a 201-character note', { note: 'x'.repeat(201) }],
  ])('rejects %s before writing (INVALID_INPUT)', async (_case, overrides) => {
    const error = await rejection(createTransaction(db.client, input(overrides), CLOCK));

    expect(error).toBeInstanceOf(TransactionError);
    expect(error).toMatchObject({ code: 'INVALID_INPUT' });
    await expect(count()).resolves.toBe(0);
  });

  it('rejects an expense in an income category (TC-TXN-09, service layer)', async () => {
    await expect(
      createTransaction(db.client, input({ categoryId: salary }), CLOCK),
    ).rejects.toMatchObject({ code: 'CATEGORY_TYPE_MISMATCH' });
    await expect(count()).resolves.toBe(0);
  });

  it('rejects a category that does not exist', async () => {
    await expect(
      createTransaction(db.client, input({ categoryId: 999 }), CLOCK),
    ).rejects.toMatchObject({ code: 'CATEGORY_NOT_FOUND' });
  });

  it('rejects an archived category for a new transaction', async () => {
    await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [food]);

    await expect(createTransaction(db.client, input(), CLOCK)).rejects.toMatchObject({
      code: 'CATEGORY_ARCHIVED',
    });
  });

  it('accepts a custom category of the right type', async () => {
    const gym = await addCustomCategory(db.client, 'Gym');

    await expect(createTransaction(db.client, input({ categoryId: gym }), CLOCK)).resolves.toEqual(
      expect.any(Number),
    );
  });

  it('defaults the clock to now', async () => {
    const id = await createTransaction(db.client, input({ date: '2000-01-01' }));

    const record = await getTransaction(db.client, id);
    expect(record?.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});

describe('updateTransaction (FR-TXN-07)', () => {
  it('changes the amount and date and keeps the creation time (TC-TXN-05)', async () => {
    const id = await createTransaction(db.client, input(), CLOCK);
    const later: Clock = { now: '2026-11-12T12:00:00.000Z', today: '2026-11-12' };

    await updateTransaction(
      db.client,
      id,
      input({ amountMinor: 50000, date: '2026-11-09' }),
      later,
    );

    await expect(getTransactionById(db.client, id)).resolves.toMatchObject({
      amountMinor: 50000,
      date: '2026-11-09',
      createdAt: FIXED_NOW,
      updatedAt: '2026-11-12T12:00:00.000Z',
    });
  });

  it('keeps working when its category was archived since (TC-TXN-06)', async () => {
    const id = await createTransaction(db.client, input(), CLOCK);
    await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [food]);

    await updateTransaction(db.client, id, input({ amountMinor: 99000 }), CLOCK);

    await expect(getTransaction(db.client, id)).resolves.toMatchObject({ amountMinor: 99000 });
  });

  it('rejects switching to another archived category', async () => {
    const id = await createTransaction(db.client, input(), CLOCK);
    await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [shopping]);

    await expect(
      updateTransaction(db.client, id, input({ categoryId: shopping }), CLOCK),
    ).rejects.toMatchObject({ code: 'CATEGORY_ARCHIVED' });
  });

  it('can change the type together with a matching category', async () => {
    const id = await createTransaction(db.client, input(), CLOCK);

    await updateTransaction(db.client, id, input({ type: 'income', categoryId: salary }), CLOCK);

    await expect(getTransaction(db.client, id)).resolves.toMatchObject({
      type: 'income',
      categoryId: salary,
    });
  });

  it('rejects a type change without a matching category', async () => {
    const id = await createTransaction(db.client, input(), CLOCK);

    await expect(
      updateTransaction(db.client, id, input({ type: 'income' }), CLOCK),
    ).rejects.toMatchObject({ code: 'CATEGORY_TYPE_MISMATCH' });
    await expect(getTransaction(db.client, id)).resolves.toMatchObject({ type: 'expense' });
  });

  it('rejects a missing id (NOT_FOUND) and invalid input (INVALID_INPUT)', async () => {
    await expect(updateTransaction(db.client, 999, input(), CLOCK)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    const id = await createTransaction(db.client, input(), CLOCK);
    await expect(
      updateTransaction(db.client, id, input({ amountMinor: -1 }), CLOCK),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  });
});

describe('deleteTransaction (FR-TXN-08)', () => {
  it('removes the transaction (TC-TXN-08)', async () => {
    const id = await createTransaction(db.client, input(), CLOCK);

    await deleteTransaction(db.client, id);

    await expect(getTransaction(db.client, id)).resolves.toBeNull();
  });

  it('rejects a missing id (NOT_FOUND)', async () => {
    await expect(deleteTransaction(db.client, 999)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('loadDashboard (FR-DSH-01–03)', () => {
  const today = new Date(2026, 10, 12, 9, 0);

  it('is all zero and empty with no transactions (TC-DSH-01)', async () => {
    await expect(loadDashboard(db.client, today)).resolves.toEqual({
      month: '2026-11',
      isCurrentMonth: true,
      balanceMinor: 0,
      monthIncomeMinor: 0,
      monthExpenseMinor: 0,
      recent: [],
      budget: null,
    });
  });

  it('matches TC-DSH-02 worked by hand', async () => {
    await createTransaction(
      db.client,
      input({ type: 'income', amountMinor: 5000000, categoryId: salary, date: '2026-11-03' }),
      CLOCK,
    );
    await createTransaction(db.client, input({ amountMinor: 125050, date: '2026-11-08' }), CLOCK);
    await createTransaction(db.client, input({ amountMinor: 300000, date: '2026-10-20' }), CLOCK);

    const dashboard = await loadDashboard(db.client, today);

    expect(dashboard).toMatchObject({
      balanceMinor: 4574950, // Rs 45,749.50
      monthIncomeMinor: 5000000,
      monthExpenseMinor: 125050,
    });
    expect(dashboard.recent.map((item) => item.date)).toEqual([
      '2026-11-08',
      '2026-11-03',
      '2026-10-20',
    ]);
  });

  it('shows a negative balance when expenses exceed income (TC-DSH-03)', async () => {
    await createTransaction(
      db.client,
      input({ type: 'income', amountMinor: 100000, categoryId: salary }),
      CLOCK,
    );
    await createTransaction(db.client, input({ amountMinor: 150000 }), CLOCK);

    await expect(loadDashboard(db.client, today)).resolves.toMatchObject({ balanceMinor: -50000 });
  });

  it(`lists the ${RECENT_TRANSACTION_COUNT} most recent transactions (TC-DSH-04)`, async () => {
    for (let day = 1; day <= 7; day += 1) {
      await createTransaction(db.client, input({ date: `2026-11-0${day}` }), CLOCK);
    }

    const { recent } = await loadDashboard(db.client, today);

    expect(recent).toHaveLength(5);
    expect(recent[0]?.date).toBe('2026-11-07');
  });

  it('uses the local calendar month of "today"', async () => {
    await createTransaction(db.client, input({ amountMinor: 100, date: '2026-10-31' }), CLOCK);
    await createTransaction(db.client, input({ amountMinor: 200, date: '2026-11-01' }), CLOCK);

    await expect(loadDashboard(db.client, new Date(2026, 9, 31, 23, 30))).resolves.toMatchObject({
      monthExpenseMinor: 100,
    });
    await expect(loadDashboard(db.client, new Date(2026, 10, 1, 0, 30))).resolves.toMatchObject({
      monthExpenseMinor: 200,
    });
  });

  it('defaults today to the device date', async () => {
    await expect(loadDashboard(db.client)).resolves.toMatchObject({ balanceMinor: 0 });
  });
});

describe('loadDashboard budget snapshot (FR-DSH-04, D-84)', () => {
  const today = new Date(2026, 10, 12, 9, 0);
  const clock: Clock = { now: FIXED_NOW, today: '2026-11-12' };

  const expense = async (amountMinor: number, date = '2026-11-10', category = 'food_groceries') =>
    createTransaction(
      db.client,
      {
        type: 'expense',
        amountMinor,
        date,
        note: null,
        categoryId: await categoryId(db.client, category),
      },
      clock,
    );

  it('is null without an overall budget, also with only category budgets', async () => {
    await insertBudget(db.client, await categoryId(db.client, 'food_groceries'), '2026-11', 500000);
    await expense(100000);

    expect((await loadDashboard(db.client, today)).budget).toBeNull();
  });

  it('shows Rs 8,500 of Rs 10,000, 85 %, Warning (TC-DSH-05)', async () => {
    await insertBudget(db.client, null, '2026-11', 1000000);
    await expense(500000);
    await expense(350000, '2026-11-01', 'transportation');

    const dashboard = await loadDashboard(db.client, today);
    expect(dashboard.budget).toEqual({
      limitMinor: 1000000,
      spentMinor: 850000,
      remainingMinor: 150000,
      percentUsed: 85,
      progress: 0.85,
      status: 'warning',
    });
    // The overall budget counts every expense, so it always agrees with "This month".
    expect(dashboard.budget?.spentMinor).toBe(dashboard.monthExpenseMinor);
  });

  it('shows an over-budget month (percentage not capped, progress capped)', async () => {
    await insertBudget(db.client, null, '2026-11', 800000);
    await expense(900000);

    expect((await loadDashboard(db.client, today)).budget).toMatchObject({
      percentUsed: 112,
      progress: 1,
      remainingMinor: -100000,
      status: 'overBudget',
    });
  });

  it('uses a budget set in an earlier month, and ignores income and last month', async () => {
    await insertBudget(db.client, null, '2026-08', 2000000);
    await expense(300000);
    await expense(700000, '2026-10-31');
    await createTransaction(
      db.client,
      {
        type: 'income',
        amountMinor: 5000000,
        date: '2026-11-05',
        note: null,
        categoryId: await categoryId(db.client, 'salary'),
      },
      clock,
    );

    expect((await loadDashboard(db.client, today)).budget).toMatchObject({
      limitMinor: 2000000,
      spentMinor: 300000,
      status: 'onTrack',
    });
  });

  it('is null once the overall budget was removed this month', async () => {
    await insertBudget(db.client, null, '2026-08', 2000000);
    await insertBudget(db.client, null, '2026-11', null);

    expect((await loadDashboard(db.client, today)).budget).toBeNull();
  });
});

describe('loadDashboard for a selected month (FR-DSH-08, FR-DSH-09, D-100)', () => {
  const today = new Date(2026, 10, 12, 9, 0);

  /** Salary Rs 50,000 on 3 Sep; expenses Rs 1,000 on 30 Sep, Rs 2,000 on 15 Oct, Rs 500 on 1 Nov. */
  async function seedThreeMonths() {
    await createTransaction(
      db.client,
      input({ type: 'income', amountMinor: 5000000, categoryId: salary, date: '2026-09-03' }),
      CLOCK,
    );
    await createTransaction(db.client, input({ amountMinor: 100000, date: '2026-09-30' }), CLOCK);
    await createTransaction(db.client, input({ amountMinor: 200000, date: '2026-10-15' }), CLOCK);
    await createTransaction(db.client, input({ amountMinor: 50000, date: '2026-11-01' }), CLOCK);
  }

  it('defaults to the current month and keeps the all-time balance (BR-01)', async () => {
    await seedThreeMonths();

    await expect(loadDashboard(db.client, today)).resolves.toMatchObject({
      month: '2026-11',
      isCurrentMonth: true,
      balanceMinor: 5000000 - 100000 - 200000 - 50000,
      monthIncomeMinor: 0,
      monthExpenseMinor: 50000,
    });
    // Asking for the current month by key gives the same figures.
    await expect(loadDashboard(db.client, today, '2026-11')).resolves.toEqual(
      await loadDashboard(db.client, today),
    );
  });

  it("shows a past month's totals and its balance at the end of that month", async () => {
    await seedThreeMonths();

    await expect(loadDashboard(db.client, today, '2026-10')).resolves.toMatchObject({
      month: '2026-10',
      isCurrentMonth: false,
      balanceMinor: 5000000 - 100000 - 200000, // everything up to 31 Oct; 1 Nov excluded
      monthIncomeMinor: 0,
      monthExpenseMinor: 200000,
    });
    await expect(loadDashboard(db.client, today, '2026-09')).resolves.toMatchObject({
      balanceMinor: 5000000 - 100000, // 30 Sep is the month's last day and counts
      monthIncomeMinor: 5000000,
      monthExpenseMinor: 100000,
    });
  });

  it("the end-of-month balance carries into the next month's figures", async () => {
    await seedThreeMonths();
    const september = await loadDashboard(db.client, today, '2026-09');
    const october = await loadDashboard(db.client, today, '2026-10');

    expect(october.balanceMinor).toBe(
      september.balanceMinor + october.monthIncomeMinor - october.monthExpenseMinor,
    );
  });

  it("lists only the past month's latest transactions, newest first", async () => {
    await seedThreeMonths();
    await createTransaction(db.client, input({ amountMinor: 700, date: '2026-10-02' }), CLOCK);

    const { recent } = await loadDashboard(db.client, today, '2026-10');

    expect(recent.map((item) => item.date)).toEqual(['2026-10-15', '2026-10-02']);
  });

  it('is empty and zero for a month before any transaction', async () => {
    await seedThreeMonths();

    await expect(loadDashboard(db.client, today, '2026-08')).resolves.toEqual({
      month: '2026-08',
      isCurrentMonth: false,
      balanceMinor: 0,
      monthIncomeMinor: 0,
      monthExpenseMinor: 0,
      recent: [],
      budget: null,
    });
  });

  it("uses the budget that applied in the past month and that month's spending", async () => {
    await insertBudget(db.client, null, '2026-09', 300000);
    await insertBudget(db.client, null, '2026-11', 900000);
    await seedThreeMonths();

    expect((await loadDashboard(db.client, today, '2026-10')).budget).toMatchObject({
      limitMinor: 300000,
      spentMinor: 200000,
    });
    expect((await loadDashboard(db.client, today, '2026-08')).budget).toBeNull();
  });

  it('reaches back to January 2000 but not before', async () => {
    await expect(loadDashboard(db.client, today, EARLIEST_DASHBOARD_MONTH)).resolves.toMatchObject({
      month: '2000-01',
    });
    expect(await rejection(loadDashboard(db.client, today, '1999-12'))).toMatchObject({
      code: 'INVALID_INPUT',
    });
  });

  it('rejects future months and malformed keys (D-17)', async () => {
    for (const month of ['2026-12', '2027-01', '2026-13', '2026-1', 'november']) {
      expect(await rejection(loadDashboard(db.client, today, month))).toBeInstanceOf(
        TransactionError,
      );
    }
  });
});
