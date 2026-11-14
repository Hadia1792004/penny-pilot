import { DbError } from '@/db/client';
import {
  getCategoryLimit,
  getOverallLimit,
  listCategoryBudgets,
  upsertBudgetRecord,
} from '@/db/repositories/budgetRepository';
import { setCategoryArchived } from '@/db/repositories/categoryRepository';

import { addCustomCategory, categoryId, FIXED_NOW, insertBudget, openMigratedDb } from './fixtures';
import type { NodeDb } from './nodeClient';

/** Effective-dated budget records (DATABASE_DESIGN.md §5.3, §8.1; Phase 5 task 1) on real SQLite. */
describe('budgetRepository', () => {
  let db: NodeDb;
  let food: number;
  let transport: number;

  const LATER = '2026-11-14T10:00:00.000Z';

  beforeEach(async () => {
    db = await openMigratedDb();
    food = await categoryId(db.client, 'food_groceries');
    transport = await categoryId(db.client, 'transportation');
  });

  afterEach(() => {
    db.close();
  });

  const set = (categoryIdValue: number | null, month: string, amountMinor: number | null) =>
    upsertBudgetRecord(db.client, { categoryId: categoryIdValue, month, amountMinor }, FIXED_NOW);

  const overallByMonth = async (months: string[]) =>
    Promise.all(months.map((month) => getOverallLimit(db.client, month)));

  const foodByMonth = async (months: string[]) =>
    Promise.all(months.map((month) => getCategoryLimit(db.client, food, month)));

  const records = () =>
    db.client.getAll<{
      category_id: number | null;
      effective_month: string;
      amount_minor: number | null;
    }>('SELECT category_id, effective_month, amount_minor FROM budgets ORDER BY id');

  describe('the limit in effect for a month (BR-04)', () => {
    it('overall: set Jan, removed Apr, set Rs 30,000 Jul (§5.3.1)', async () => {
      await set(null, '2026-01', 2000000);
      await set(null, '2026-04', null);
      await set(null, '2026-07', 3000000);

      expect(
        await overallByMonth([
          '2025-12',
          '2026-01',
          '2026-03',
          '2026-04',
          '2026-06',
          '2026-07',
          '2027-02',
        ]),
      ).toEqual([null, 2000000, 2000000, null, null, 3000000, 3000000]);
    });

    it('overall: set then removed in the same month ends the earlier budget there (§5.3.1)', async () => {
      await set(null, '2026-07', 3000000);
      await set(null, '2026-09', 4000000);
      await set(null, '2026-09', null);

      expect(await overallByMonth(['2026-08', '2026-09', '2026-12'])).toEqual([
        3000000,
        null,
        null,
      ]);
    });

    it('category: the §5.3 Food example (Rs 8,000 Jan, removed Jun, Rs 11,000 Sep)', async () => {
      await set(food, '2026-01', 800000);
      await set(food, '2026-06', null);
      await set(food, '2026-09', 1100000);

      expect(
        await foodByMonth([
          '2025-12',
          '2026-01',
          '2026-05',
          '2026-06',
          '2026-08',
          '2026-09',
          '2027-01',
        ]),
      ).toEqual([null, 800000, 800000, null, null, 1100000, 1100000]);
    });

    it('category: set Rs 8,000 Jan, removed May, Rs 9,000 Aug (§5.3.1)', async () => {
      await set(food, '2026-01', 800000);
      await set(food, '2026-05', null);
      await set(food, '2026-08', 900000);

      expect(await foodByMonth(['2026-04', '2026-05', '2026-07', '2026-08'])).toEqual([
        800000,
        null,
        null,
        900000,
      ]);
    });

    it('repeats every month across a year end (FR-BUD-03, TC-BUD-06)', async () => {
      await set(null, '2026-11', 2000000);
      await set(food, '2026-11', 800000);

      expect(await overallByMonth(['2026-10', '2026-12', '2027-01'])).toEqual([
        null,
        2000000,
        2000000,
      ]);
      expect(await foodByMonth(['2026-12', '2027-01'])).toEqual([800000, 800000]);
    });

    it('has no budget when there are no records', async () => {
      expect(await getOverallLimit(db.client, '2026-11')).toBeNull();
      expect(await getCategoryLimit(db.client, food, '2026-11')).toBeNull();
      expect(await listCategoryBudgets(db.client, '2026-11')).toEqual([]);
    });
  });

  describe('upsertBudgetRecord', () => {
    it('a change later in the same month overwrites that month only (TC-BUD-07)', async () => {
      await set(food, '2026-01', 800000);
      await set(food, '2026-03', 900000);
      await upsertBudgetRecord(
        db.client,
        { categoryId: food, month: '2026-03', amountMinor: 1000000 },
        LATER,
      );

      expect(await foodByMonth(['2026-01', '2026-02', '2026-03', '2026-04'])).toEqual([
        800000, 800000, 1000000, 1000000,
      ]);
      const march = await db.client.getAll<{
        amount_minor: number;
        created_at: string;
        updated_at: string;
      }>(
        `SELECT amount_minor, created_at, updated_at FROM budgets
         WHERE category_id = ? AND effective_month = '2026-03'`,
        [food],
      );
      expect(march).toEqual([{ amount_minor: 1000000, created_at: FIXED_NOW, updated_at: LATER }]);
    });

    it('removal writes a marker and keeps earlier months (TC-BUD-08)', async () => {
      await set(null, '2026-01', 2000000);
      await set(null, '2026-11', null);

      expect(await overallByMonth(['2026-10', '2026-11'])).toEqual([2000000, null]);
      expect(await records()).toEqual([
        { category_id: null, effective_month: '2026-01', amount_minor: 2000000 },
        { category_id: null, effective_month: '2026-11', amount_minor: null },
      ]);
    });

    it('a budget can be set again after removal, from its own month', async () => {
      await set(food, '2026-01', 800000);
      await set(food, '2026-11', null);
      await set(food, '2026-11', 950000);

      expect(await foodByMonth(['2026-10', '2026-11'])).toEqual([800000, 950000]);
      expect(await records()).toHaveLength(2);
    });

    it('keeps overall and category budgets independent', async () => {
      await set(null, '2026-01', 2000000);
      await set(food, '2026-01', 800000);
      await set(null, '2026-11', null);
      await set(transport, '2026-01', 300000);
      await set(transport, '2026-11', null);

      expect(await getOverallLimit(db.client, '2026-11')).toBeNull();
      expect(await getCategoryLimit(db.client, food, '2026-11')).toBe(800000);
      expect(await getCategoryLimit(db.client, transport, '2026-11')).toBeNull();
      expect(await getCategoryLimit(db.client, transport, '2026-10')).toBe(300000);
    });
  });

  describe('listCategoryBudgets', () => {
    it('lists the budgets in effect, markers excluded, in Manage Categories order', async () => {
      await set(transport, '2026-01', 300000);
      await set(food, '2026-02', 800000);
      const shopping = await categoryId(db.client, 'shopping');
      await set(shopping, '2026-01', 500000);
      await set(shopping, '2026-11', null);

      expect(await listCategoryBudgets(db.client, '2026-11')).toEqual([
        {
          categoryId: food,
          limitMinor: 800000,
          categoryName: 'Food & Groceries',
          categoryIcon: 'fast-food-outline',
          categoryColor: 'cat.orange',
          categoryArchived: false,
        },
        expect.objectContaining({ categoryId: transport, limitMinor: 300000 }),
      ]);
      expect(
        (await listCategoryBudgets(db.client, '2026-10')).map((budget) => budget.categoryId),
      ).toEqual([food, transport, shopping]);
      expect(
        (await listCategoryBudgets(db.client, '2026-01')).map((budget) => budget.categoryId),
      ).toEqual([transport, shopping]);
    });

    it('lists custom categories after the defaults', async () => {
      const gym = await addCustomCategory(db.client, 'Gym');
      await db.client.run('UPDATE categories SET sort_order = 14 WHERE id = ?', [gym]);
      await set(gym, '2026-11', 200000);
      await set(food, '2026-11', 800000);

      expect(
        (await listCategoryBudgets(db.client, '2026-11')).map((budget) => budget.categoryName),
      ).toEqual(['Food & Groceries', 'Gym']);
    });

    it('still shows a category archived since in the months before its marker (§5.4)', async () => {
      const gym = await addCustomCategory(db.client, 'Gym');
      await set(gym, '2026-02', 200000);
      await set(gym, '2026-10', null);
      await setCategoryArchived(db.client, gym, true, FIXED_NOW);

      expect(await listCategoryBudgets(db.client, '2026-09')).toEqual([
        expect.objectContaining({ categoryId: gym, limitMinor: 200000, categoryArchived: true }),
      ]);
      expect(await listCategoryBudgets(db.client, '2026-10')).toEqual([]);
    });
  });

  describe('database safeguards', () => {
    it('rejects a budget on an income category (TC-BUD-03)', async () => {
      const salary = await categoryId(db.client, 'salary');
      await expect(set(salary, '2026-11', 100000)).rejects.toMatchObject({
        code: 'BUDGET_CATEGORY_NOT_EXPENSE',
      });
    });

    it.each([0, 10_000_000_000, -1])('rejects the amount %p', async (amountMinor) => {
      await expect(set(food, '2026-11', amountMinor)).rejects.toBeInstanceOf(DbError);
      await expect(set(null, '2026-11', amountMinor)).rejects.toMatchObject({ code: 'CHECK' });
    });

    it.each(['2026-13', '2026-1', '2026-11-01'])('rejects the month %p', async (month) => {
      await expect(set(null, month, 100000)).rejects.toMatchObject({ code: 'CHECK' });
    });

    it('rejects a category that does not exist', async () => {
      // The trigger runs before the foreign key: a missing category has no type.
      await expect(set(999, '2026-11', 100000)).rejects.toBeInstanceOf(DbError);
    });

    it('keeps one record per budget and month (partial unique indexes)', async () => {
      await insertBudget(db.client, null, '2026-11');
      await expect(insertBudget(db.client, null, '2026-11')).rejects.toMatchObject({
        code: 'UNIQUE',
      });
      await insertBudget(db.client, food, '2026-11');
      await expect(insertBudget(db.client, food, '2026-11')).rejects.toMatchObject({
        code: 'UNIQUE',
      });
    });
  });
});
