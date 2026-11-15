import { setCategoryArchived } from '@/db/repositories/categoryRepository';
import {
  currentPeriod,
  loadReport,
  periodDateRange,
  ReportError,
  type Report,
} from '@/features/reports/services/reportService';

import {
  addCustomCategory,
  categoryId,
  FIXED_NOW,
  insertTransaction,
  openMigratedDb,
} from './fixtures';
import type { NodeDb } from './nodeClient';

/** Report service on real SQLite (FR-REP-01–07, TC-REP-01–05, D-86). */

let db: NodeDb;

/** Wednesday 11 November 2026, 10:00 local time. */
const NOW = new Date(2026, 10, 11, 10, 0);
const WEEK = { kind: 'week', monday: '2026-11-09' } as const;
const MONTH = { kind: 'month', month: '2026-11' } as const;

beforeEach(async () => {
  db = await openMigratedDb();
});

afterEach(() => {
  db.close();
});

const id = (key: string) => categoryId(db.client, key);

async function expense(category: string, amountMinor: number, date: string) {
  await insertTransaction(db.client, { categoryId: await id(category), amountMinor, date });
}

async function income(amountMinor: number, date: string) {
  await insertTransaction(db.client, {
    type: 'income',
    categoryId: await id('salary'),
    amountMinor,
    date,
  });
}

const report = (period: Parameters<typeof loadReport>[1], now = NOW) =>
  loadReport(db.client, period, now);

/** The SQL totals every chart and list must equal (FR-REP-06). */
async function sqlTotals(start: string, endExclusive: string) {
  const row = await db.client.getFirst<{ income: number; expense: number }>(
    `SELECT COALESCE(SUM(CASE WHEN type = 'income' THEN amount_minor END), 0) AS income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount_minor END), 0) AS expense
     FROM transactions WHERE date >= ? AND date < ?`,
    [start, endExclusive],
  );
  return { income: row?.income ?? 0, expense: row?.expense ?? 0 };
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

describe('periods (FR-REP-01)', () => {
  it('the current week of a Wednesday is Monday–Sunday (TC-REP-01)', () => {
    expect(currentPeriod('week', NOW)).toEqual(WEEK);
    expect(currentPeriod('week', new Date(2026, 10, 15, 23, 59))).toEqual(WEEK); // Sunday
    expect(currentPeriod('week', new Date(2026, 10, 16, 0, 1))).toEqual({
      kind: 'week',
      monday: '2026-11-16',
    });
    expect(currentPeriod('month', NOW)).toEqual(MONTH);
  });

  it('marks the current period, even with no transactions', async () => {
    await expect(report(WEEK)).resolves.toMatchObject({ isCurrent: true, hasTransactions: false });
    await expect(report(MONTH)).resolves.toMatchObject({ isCurrent: true });
    await expect(report({ kind: 'week', monday: '2026-11-02' })).resolves.toMatchObject({
      isCurrent: false,
    });
    await expect(report({ kind: 'month', month: '2026-10' })).resolves.toMatchObject({
      isCurrent: false,
    });
  });

  it.each([
    [{ kind: 'week', monday: '2026-11-16' }], // next week
    [{ kind: 'week', monday: '2026-11-11' }], // not a Monday
    [{ kind: 'week', monday: '1999-12-20' }], // before the earliest week
    [{ kind: 'week', monday: '2026-02-30' }],
    [{ kind: 'month', month: '2026-12' }], // next month
    [{ kind: 'month', month: '1999-12' }], // before the earliest month
    [{ kind: 'month', month: '2026-13' }],
  ] as const)('rejects %p', async (period) => {
    const error = await report(period).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ReportError);
    expect(error).toMatchObject({ code: 'INVALID_INPUT' });
  });

  it('accepts the earliest week and month (D-86)', async () => {
    await expect(report({ kind: 'week', monday: '1999-12-27' })).resolves.toBeTruthy();
    await expect(report({ kind: 'month', month: '2000-01' })).resolves.toBeTruthy();
  });
});

describe('totals (FR-REP-02)', () => {
  it('income Rs 50,000 and expenses Rs 32,450 give net Rs 17,550 (TC-REP-02)', async () => {
    await income(5000000, '2026-11-01');
    await expense('food_groceries', 2000000, '2026-11-03');
    await expense('transportation', 1245000, '2026-11-10');
    await expense('food_groceries', 99999, '2026-10-31'); // last month
    await income(100, '2026-12-01'); // next month (allowed by the database)

    expect((await report(MONTH)).totals).toEqual({
      incomeMinor: 5000000,
      expenseMinor: 3245000,
      netMinor: 1755000,
    });
  });

  it('allows a negative net', async () => {
    await income(100000, '2026-11-02');
    await expense('shopping', 250000, '2026-11-03');

    expect((await report(MONTH)).totals.netMinor).toBe(-150000);
  });
});

describe('month series (FR-REP-03)', () => {
  it('six months oldest first, zero for months without data, matching SQL (TC-REP-03)', async () => {
    await income(5000000, '2026-06-01');
    await expense('food_groceries', 120000, '2026-06-30');
    await expense('food_groceries', 80000, '2026-08-15');
    await income(4000000, '2026-11-01');
    await expense('transportation', 30000, '2026-11-10');
    await expense('food_groceries', 777, '2026-05-31'); // before the six months

    const { monthSeries, totals } = await report(MONTH);
    expect(monthSeries).toEqual([
      { month: '2026-06', incomeMinor: 5000000, expenseMinor: 120000 },
      { month: '2026-07', incomeMinor: 0, expenseMinor: 0 },
      { month: '2026-08', incomeMinor: 0, expenseMinor: 80000 },
      { month: '2026-09', incomeMinor: 0, expenseMinor: 0 },
      { month: '2026-10', incomeMinor: 0, expenseMinor: 0 },
      { month: '2026-11', incomeMinor: 4000000, expenseMinor: 30000 },
    ]);
    // The selected month's bars equal its totals.
    expect(monthSeries?.at(-1)).toMatchObject({
      incomeMinor: totals.incomeMinor,
      expenseMinor: totals.expenseMinor,
    });
    for (const bar of monthSeries ?? []) {
      const [year, month] = bar.month.split('-').map(Number);
      const next = new Date(year ?? 0, month ?? 0, 1);
      const end = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`;
      expect(await sqlTotals(`${bar.month}-01`, end)).toEqual({
        income: bar.incomeMinor,
        expense: bar.expenseMinor,
      });
    }
  });

  it('crosses a year end (February → September … February)', async () => {
    await expense('food_groceries', 100, '2025-12-31');
    await expense('food_groceries', 200, '2026-01-01');

    const { monthSeries } = await report({ kind: 'month', month: '2026-02' });
    expect(monthSeries?.map((bar) => bar.month)).toEqual([
      '2025-09',
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
    expect(monthSeries?.map((bar) => bar.expenseMinor)).toEqual([0, 0, 0, 100, 200, 0]);
  });

  it('is not given in the week view', async () => {
    expect((await report(WEEK)).monthSeries).toBeNull();
    expect((await report(MONTH)).dailySeries).toBeNull();
  });
});

describe('daily series (FR-REP-04)', () => {
  it('seven bars Monday–Sunday; four are zero with expenses on three days (TC-REP-04)', async () => {
    await expense('food_groceries', 45000, '2026-11-09');
    await expense('transportation', 15000, '2026-11-09');
    await expense('shopping', 200000, '2026-11-11');
    await expense('food_groceries', 9900, '2026-11-15');
    await income(5000000, '2026-11-10'); // income is not a daily expense
    await expense('food_groceries', 1, '2026-11-08'); // Sunday of the week before
    await expense('food_groceries', 1, '2026-11-16'); // Monday of the week after

    const { dailySeries, totals } = await report(WEEK);
    expect(dailySeries).toEqual([
      { date: '2026-11-09', expenseMinor: 60000 },
      { date: '2026-11-10', expenseMinor: 0 },
      { date: '2026-11-11', expenseMinor: 200000 },
      { date: '2026-11-12', expenseMinor: 0 },
      { date: '2026-11-13', expenseMinor: 0 },
      { date: '2026-11-14', expenseMinor: 0 },
      { date: '2026-11-15', expenseMinor: 9900 },
    ]);
    // The bars add up to the week's expenses, which equal the SQL total (FR-REP-06).
    expect(sum(dailySeries?.map((day) => day.expenseMinor) ?? [])).toBe(totals.expenseMinor);
    expect((await sqlTotals('2026-11-09', '2026-11-16')).expense).toBe(totals.expenseMinor);
  });
});

describe('category breakdown (FR-REP-05, FR-REP-06)', () => {
  const shares = (result: Report) =>
    result.categories.map(({ name, amountMinor, shareTenths }) => ({
      name,
      amountMinor,
      shareTenths,
    }));

  it('Food Rs 5,000, Transport Rs 3,000, Bills Rs 2,000 → 50 / 30 / 20 % (TC-REP-05)', async () => {
    await expense('bills_utilities', 200000, '2026-11-02');
    await expense('food_groceries', 300000, '2026-11-03');
    await expense('transportation', 300000, '2026-11-04');
    await expense('food_groceries', 200000, '2026-11-05');
    await income(5000000, '2026-11-01');

    const result = await report(MONTH);
    expect(shares(result)).toEqual([
      { name: 'Food & Groceries', amountMinor: 500000, shareTenths: 500 },
      { name: 'Transportation', amountMinor: 300000, shareTenths: 300 },
      { name: 'Bills & Utilities', amountMinor: 200000, shareTenths: 200 },
    ]);
    expect(sum(result.categories.map((category) => category.amountMinor))).toBe(1000000);
    expect(result.totals.expenseMinor).toBe(1000000);
  });

  it('rounds shares to tenths, halves up (1/3 → 33.3 %, 2/3 → 66.7 %)', async () => {
    await expense('food_groceries', 200, '2026-11-02');
    await expense('shopping', 100, '2026-11-03');

    expect(shares(await report(MONTH))).toEqual([
      { name: 'Food & Groceries', amountMinor: 200, shareTenths: 667 },
      { name: 'Shopping', amountMinor: 100, shareTenths: 333 },
    ]);
  });

  it('orders equal amounts in the Manage Categories order', async () => {
    await expense('shopping', 100, '2026-11-02');
    await expense('transportation', 100, '2026-11-03');
    await expense('food_groceries', 100, '2026-11-04');

    expect((await report(MONTH)).categories.map((category) => category.name)).toEqual([
      'Food & Groceries',
      'Transportation',
      'Shopping',
    ]);
  });

  it('keeps an archived category with its details', async () => {
    const gym = await addCustomCategory(db.client, 'Gym');
    await insertTransaction(db.client, { categoryId: gym, amountMinor: 5000, date: '2026-11-05' });
    await setCategoryArchived(db.client, gym, true, FIXED_NOW);

    expect((await report(MONTH)).categories).toEqual([
      {
        categoryId: gym,
        name: 'Gym',
        icon: 'barbell-outline',
        color: 'cat.teal',
        archived: true,
        amountMinor: 5000,
        shareTenths: 1000,
      },
    ]);
  });

  it('uses the week range in the week view', async () => {
    await expense('food_groceries', 100, '2026-11-08');
    await expense('shopping', 300, '2026-11-10');

    expect(shares(await report(WEEK))).toEqual([
      { name: 'Shopping', amountMinor: 300, shareTenths: 1000 },
    ]);
  });
});

describe('empty periods (FR-REP-07)', () => {
  it('has no transactions, zero totals and no categories', async () => {
    await expense('food_groceries', 100, '2026-10-15');

    const result = await report(WEEK);
    expect(result).toMatchObject({
      hasTransactions: false,
      totals: { incomeMinor: 0, expenseMinor: 0, netMinor: 0 },
      categories: [],
    });
    expect(result.dailySeries?.every((day) => day.expenseMinor === 0)).toBe(true);
  });

  it('with income only, has transactions but no expense categories', async () => {
    await income(5000000, '2026-11-10');

    expect(await report(WEEK)).toMatchObject({ hasTransactions: true, categories: [] });
  });
});

describe('periodDateRange (TC-REP-08, D-89)', () => {
  it.each([
    // [period, expected] with today = Wednesday 11 November 2026 (NOW)
    [
      { kind: 'month', month: '2026-10' },
      { start: '2026-10-01', end: '2026-10-31' },
    ],
    [
      { kind: 'month', month: '2026-11' },
      { start: '2026-11-01', end: '2026-11-11' },
    ],
    [
      { kind: 'month', month: '2024-02' },
      { start: '2024-02-01', end: '2024-02-29' },
    ],
    [
      { kind: 'week', monday: '2026-11-02' },
      { start: '2026-11-02', end: '2026-11-08' },
    ],
    [
      { kind: 'week', monday: '2026-11-09' },
      { start: '2026-11-09', end: '2026-11-11' },
    ],
    [
      { kind: 'week', monday: '2026-09-28' },
      { start: '2026-09-28', end: '2026-10-04' },
    ],
    [
      { kind: 'week', monday: '1999-12-27' },
      { start: '2000-01-01', end: '2000-01-02' },
    ],
  ] as const)('%o → %o', (period, expected) => {
    expect(periodDateRange(period, NOW)).toEqual(expected);
  });

  it('ends the current period on a Monday or the 1st on that same day', () => {
    expect(periodDateRange({ kind: 'week', monday: '2026-11-09' }, new Date(2026, 10, 9))).toEqual({
      start: '2026-11-09',
      end: '2026-11-09',
    });
    expect(periodDateRange({ kind: 'month', month: '2026-12' }, new Date(2026, 11, 1))).toEqual({
      start: '2026-12-01',
      end: '2026-12-01',
    });
  });
});
