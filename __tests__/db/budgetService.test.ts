import * as budgetRepository from '@/db/repositories/budgetRepository';
import { setCategoryArchived } from '@/db/repositories/categoryRepository';
import {
  BudgetError,
  loadBudgetMonth,
  removeBudget,
  setBudget,
  type BudgetClock,
} from '@/features/budgets/services/budgetService';

import {
  addCustomCategory,
  categoryId,
  FIXED_NOW,
  insertTransaction,
  openMigratedDb,
} from './fixtures';
import type { NodeDb } from './nodeClient';

/** Budget service on real SQLite (FR-BUD-01–10, BR-03–06, TC-BUD, D-81). */

let db: NodeDb;
let food: number;
let transport: number;
let shopping: number;
let salary: number;

/** "Now" in the middle of November 2026 (local time). */
const NOVEMBER = new Date(2026, 10, 14, 10, 0);

const clock = (month: string): BudgetClock => ({ now: `${month}-10T09:00:00.000Z`, month });
const NOV = clock('2026-11');

beforeEach(async () => {
  db = await openMigratedDb();
  food = await categoryId(db.client, 'food_groceries');
  transport = await categoryId(db.client, 'transportation');
  shopping = await categoryId(db.client, 'shopping');
  salary = await categoryId(db.client, 'salary');
});

afterEach(() => {
  jest.restoreAllMocks();
  db.close();
});

const spend = (category: number, amountMinor: number, date = '2026-11-10') =>
  insertTransaction(db.client, { type: 'expense', categoryId: category, amountMinor, date });

const budgetRows = () =>
  db.client.getAll<{
    category_id: number | null;
    effective_month: string;
    amount_minor: number | null;
  }>('SELECT category_id, effective_month, amount_minor FROM budgets ORDER BY id');

const load = (month = '2026-11', now = NOVEMBER) => loadBudgetMonth(db.client, month, now);

describe('loadBudgetMonth', () => {
  it('shows no budgets and offers every active expense category when none are set', async () => {
    const month = await load();

    expect(month).toMatchObject({
      month: '2026-11',
      editable: true,
      overall: null,
      categories: [],
      overAllocated: false,
    });
    expect(month.availableCategories.map((category) => category.name)).toEqual([
      'Food & Groceries',
      'Transportation',
      'Shopping',
      'Education',
      'Bills & Utilities',
      'Healthcare',
      'Entertainment',
      'Personal Care',
      'Other Expense',
    ]);
  });

  it('overall Rs 20,000 with Rs 5,000 spent: limit, spent, remaining, status (TC-BUD-01)', async () => {
    await setBudget(db.client, { categoryId: null, amountMinor: 2000000 }, NOV);
    await spend(food, 500000);

    expect((await load()).overall).toEqual({
      limitMinor: 2000000,
      spentMinor: 500000,
      remainingMinor: 1500000,
      percentUsed: 25,
      progress: 0.25,
      status: 'onTrack',
    });
  });

  it('a Food budget of Rs 8,000 is listed with its progress (TC-BUD-02)', async () => {
    await setBudget(db.client, { categoryId: food, amountMinor: 800000 }, NOV);
    await spend(food, 640000);

    const month = await load();
    expect(month.categories).toEqual([
      {
        categoryId: food,
        categoryName: 'Food & Groceries',
        categoryIcon: 'fast-food-outline',
        categoryColor: 'cat.orange',
        categoryArchived: false,
        limitMinor: 800000,
        spentMinor: 640000,
        remainingMinor: 160000,
        percentUsed: 80,
        progress: 0.8,
        status: 'warning',
      },
    ]);
    expect(month.availableCategories.map((category) => category.id)).not.toContain(food);
  });

  it('Rs 9,000 of Rs 8,000 is Rs 1,000 over (TC-BUD-05)', async () => {
    await setBudget(db.client, { categoryId: food, amountMinor: 800000 }, NOV);
    await spend(food, 900000);

    expect((await load()).categories[0]).toMatchObject({
      remainingMinor: -100000,
      percentUsed: 112,
      progress: 1,
      status: 'overBudget',
    });
  });

  it('the overall budget counts expenses in categories without a budget (TC-BUD-09)', async () => {
    await setBudget(db.client, { categoryId: null, amountMinor: 2000000 }, NOV);
    await setBudget(db.client, { categoryId: food, amountMinor: 800000 }, NOV);
    await spend(food, 300000);
    await spend(transport, 200000);

    const month = await load();
    expect(month.overall?.spentMinor).toBe(500000);
    expect(month.categories[0]?.spentMinor).toBe(300000);
  });

  it('counts only expenses dated in the month — income and neighbouring months excluded (BR-03)', async () => {
    await setBudget(db.client, { categoryId: null, amountMinor: 2000000 }, NOV);
    await setBudget(db.client, { categoryId: food, amountMinor: 800000 }, NOV);
    for (const date of ['2026-10-31', '2026-11-01', '2026-11-30', '2026-12-01']) {
      await spend(food, 100, date);
    }
    await insertTransaction(db.client, {
      type: 'income',
      categoryId: salary,
      amountMinor: 5000000,
      date: '2026-11-05',
    });

    const month = await load('2026-11', new Date(2026, 11, 5));
    expect(month.overall?.spentMinor).toBe(200);
    expect(month.categories[0]?.spentMinor).toBe(200);
  });

  it('category budgets above the overall budget set the notice (TC-BUD-11)', async () => {
    await setBudget(db.client, { categoryId: null, amountMinor: 2000000 }, NOV);
    await setBudget(db.client, { categoryId: food, amountMinor: 1500000 }, NOV);
    await setBudget(db.client, { categoryId: transport, amountMinor: 1000000 }, NOV);

    expect((await load()).overAllocated).toBe(true);
  });

  it('equal totals, or no overall budget, do not set the notice (FR-BUD-09)', async () => {
    await setBudget(db.client, { categoryId: food, amountMinor: 1500000 }, NOV);
    await setBudget(db.client, { categoryId: transport, amountMinor: 500000 }, NOV);
    expect((await load()).overAllocated).toBe(false);

    await setBudget(db.client, { categoryId: null, amountMinor: 2000000 }, NOV);
    expect((await load()).overAllocated).toBe(false);
  });

  it('a budget set this month repeats next month and next year (TC-BUD-06)', async () => {
    await setBudget(db.client, { categoryId: null, amountMinor: 2000000 }, NOV);

    const december = await load('2026-12', new Date(2026, 11, 2));
    const january = await load('2027-01', new Date(2027, 0, 2));
    expect([december.overall?.limitMinor, january.overall?.limitMinor]).toEqual([2000000, 2000000]);
    expect([december.editable, january.editable]).toEqual([true, true]);
  });

  it('past months are read-only and keep their own limits (FR-BUD-08, TC-BUD-07)', async () => {
    await setBudget(db.client, { categoryId: food, amountMinor: 800000 }, clock('2026-01'));
    await setBudget(db.client, { categoryId: food, amountMinor: 1000000 }, clock('2026-03'));

    const limitIn = async (month: string) => (await load(month)).categories[0]?.limitMinor;
    expect(await limitIn('2026-01')).toBe(800000);
    expect(await limitIn('2026-02')).toBe(800000);
    expect(await limitIn('2026-03')).toBe(1000000);
    expect(await limitIn('2026-11')).toBe(1000000);

    const february = await load('2026-02');
    expect(february.editable).toBe(false);
    expect(february.availableCategories).toEqual([]);
  });

  it('a past month still shows a category archived since (§5.4)', async () => {
    const gym = await addCustomCategory(db.client, 'Gym');
    await setBudget(db.client, { categoryId: gym, amountMinor: 200000 }, clock('2026-09'));
    await spend(gym, 50000, '2026-09-15');
    await removeBudget(db.client, { categoryId: gym }, clock('2026-10'));
    await setCategoryArchived(db.client, gym, true, FIXED_NOW);

    expect((await load('2026-09')).categories).toEqual([
      expect.objectContaining({ categoryId: gym, categoryArchived: true, spentMinor: 50000 }),
    ]);
    expect((await load()).categories).toEqual([]);
  });

  it('offers neither income, archived nor already-budgeted categories', async () => {
    await setBudget(db.client, { categoryId: food, amountMinor: 800000 }, NOV);
    await setCategoryArchived(db.client, shopping, true, FIXED_NOW);

    const ids = (await load()).availableCategories.map((category) => category.id);
    expect(ids).not.toContain(food);
    expect(ids).not.toContain(shopping);
    expect(ids).not.toContain(salary);
    expect(ids).toContain(transport);
  });

  it.each(['2026-12', '2027-01', '2026-13', 'November'])(
    'rejects the month %p in November 2026',
    async (month) => {
      await expect(load(month)).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    },
  );
});

describe('setBudget', () => {
  it('writes the current month only (BR-06)', async () => {
    await setBudget(db.client, { categoryId: null, amountMinor: 2000000 }, NOV);
    await setBudget(db.client, { categoryId: food, amountMinor: 800000 }, NOV);

    expect(await budgetRows()).toEqual([
      { category_id: null, effective_month: '2026-11', amount_minor: 2000000 },
      { category_id: food, effective_month: '2026-11', amount_minor: 800000 },
    ]);
  });

  it('changing a budget in the same month keeps one record', async () => {
    await setBudget(db.client, { categoryId: food, amountMinor: 800000 }, NOV);
    await setBudget(db.client, { categoryId: food, amountMinor: 900000 }, NOV);

    expect(await budgetRows()).toEqual([
      { category_id: food, effective_month: '2026-11', amount_minor: 900000 },
    ]);
  });

  it.each([
    ['an income category (TC-BUD-03)', () => salary, 'BUDGET_CATEGORY_NOT_EXPENSE'],
    ['a missing category', () => 999, 'CATEGORY_NOT_FOUND'],
  ])('rejects %s and writes nothing', async (_name, id, code) => {
    await expect(
      setBudget(db.client, { categoryId: id(), amountMinor: 100000 }, NOV),
    ).rejects.toMatchObject({ code });
    expect(await budgetRows()).toEqual([]);
  });

  it('rejects an archived category and writes nothing (FR-BUD-02)', async () => {
    await setCategoryArchived(db.client, shopping, true, FIXED_NOW);

    const error = await setBudget(
      db.client,
      { categoryId: shopping, amountMinor: 100000 },
      NOV,
    ).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(BudgetError);
    expect(error).toMatchObject({ code: 'CATEGORY_ARCHIVED' });
    expect(await budgetRows()).toEqual([]);
  });

  it.each([
    { categoryId: null, amountMinor: 0 },
    { categoryId: null, amountMinor: 12.5 },
    { categoryId: null, amountMinor: 10_000_000_000 },
    { categoryId: 0, amountMinor: 100 },
    { categoryId: null },
    null,
  ])('rejects the input %p and writes nothing (FR-BUD-10)', async (input) => {
    await expect(setBudget(db.client, input, NOV)).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    expect(await budgetRows()).toEqual([]);
  });

  it('rejects an invalid clock month and writes nothing', async () => {
    await expect(
      setBudget(db.client, { categoryId: null, amountMinor: 100 }, clock('2026-13')),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(await budgetRows()).toEqual([]);
  });

  it('writes nothing when the write itself fails', async () => {
    jest.spyOn(budgetRepository, 'upsertBudgetRecord').mockRejectedValueOnce(new Error('disk I/O'));

    await expect(
      setBudget(db.client, { categoryId: food, amountMinor: 100000 }, NOV),
    ).rejects.toThrow('disk I/O');
    expect(await budgetRows()).toEqual([]);
  });
});

describe('removeBudget', () => {
  it('ends the budget from this month; earlier months unchanged (TC-BUD-08)', async () => {
    await setBudget(db.client, { categoryId: food, amountMinor: 800000 }, clock('2026-01'));
    await setBudget(db.client, { categoryId: null, amountMinor: 2000000 }, clock('2026-01'));
    await removeBudget(db.client, { categoryId: food }, NOV);
    await removeBudget(db.client, { categoryId: null }, NOV);

    const october = await load('2026-10');
    const november = await load();
    expect([october.overall?.limitMinor, october.categories[0]?.limitMinor]).toEqual([
      2000000, 800000,
    ]);
    expect([november.overall, november.categories]).toEqual([null, []]);
  });

  it('set then removed in the same month keeps the removal marker (§5.3.1, option a)', async () => {
    await setBudget(db.client, { categoryId: food, amountMinor: 800000 }, NOV);
    await removeBudget(db.client, { categoryId: food }, NOV);

    expect(await budgetRows()).toEqual([
      { category_id: food, effective_month: '2026-11', amount_minor: null },
    ]);
  });

  it.each([null, 'food'] as const)(
    'with no budget in effect (%p) throws BUDGET_NOT_FOUND and writes nothing',
    async (which) => {
      await expect(
        removeBudget(db.client, { categoryId: which === null ? null : food }, NOV),
      ).rejects.toMatchObject({ code: 'BUDGET_NOT_FOUND' });
      expect(await budgetRows()).toEqual([]);
    },
  );

  it('a second removal finds no budget and adds no record', async () => {
    await setBudget(db.client, { categoryId: food, amountMinor: 800000 }, clock('2026-01'));
    await removeBudget(db.client, { categoryId: food }, NOV);

    await expect(removeBudget(db.client, { categoryId: food }, NOV)).rejects.toMatchObject({
      code: 'BUDGET_NOT_FOUND',
    });
    expect(await budgetRows()).toHaveLength(2);
  });

  it('rejects invalid input and an invalid clock month, writing nothing', async () => {
    await expect(removeBudget(db.client, { categoryId: -1 }, NOV)).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    await expect(
      removeBudget(db.client, { categoryId: null }, clock('2026-1')),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(await budgetRows()).toEqual([]);
  });
});
