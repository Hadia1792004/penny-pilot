import {
  deleteCategory,
  findCategoryByName,
  getCategoryById,
  getCategoryUsage,
  insertCategory,
  listCategoriesForPicker,
  setCategoryArchived,
  updateCategoryDetails,
} from '@/db/repositories/categoryRepository';
import { DEFAULT_CATEGORY_SEED } from '@/db/seed';

import {
  addCustomCategory,
  categoryId,
  FIXED_NOW,
  insertBudget,
  insertTransaction,
  openMigratedDb,
} from './fixtures';
import type { NodeDb } from './nodeClient';

/** Category reads for the transaction form (Phase 3 task 6) against real SQLite. */
describe('categoryRepository', () => {
  let db: NodeDb;

  beforeEach(async () => {
    db = await openMigratedDb();
  });

  afterEach(() => {
    db.close();
  });

  const names = (categories: { name: string }[]) => categories.map((category) => category.name);

  it('maps a row to a typed category', async () => {
    const food = await categoryId(db.client, 'food_groceries');

    await expect(getCategoryById(db.client, food)).resolves.toEqual({
      id: food,
      name: 'Food & Groceries',
      type: 'expense',
      icon: 'fast-food-outline',
      color: 'cat.orange',
      isDefault: true,
      isArchived: false,
      sortOrder: 1,
    });
  });

  it('returns null for an id that does not exist', async () => {
    await expect(getCategoryById(db.client, 999)).resolves.toBeNull();
  });

  it('lists the 9 expense and 4 income defaults in display order (FR-TXN-03)', async () => {
    const seededNames = (type: string) =>
      DEFAULT_CATEGORY_SEED.filter((seed) => seed.type === type).map((seed) => seed.name);

    expect(names(await listCategoriesForPicker(db.client, 'expense'))).toEqual(
      seededNames('expense'),
    );
    expect(names(await listCategoriesForPicker(db.client, 'income'))).toEqual(
      seededNames('income'),
    );
  });

  it('leaves out archived categories', async () => {
    const shopping = await categoryId(db.client, 'shopping');
    await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [shopping]);

    expect(names(await listCategoriesForPicker(db.client, 'expense'))).not.toContain('Shopping');
  });

  it("keeps an edited transaction's archived category selectable (FR-TXN-07)", async () => {
    const shopping = await categoryId(db.client, 'shopping');
    await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [shopping]);

    const categories = await listCategoriesForPicker(db.client, 'expense', shopping);

    expect(names(categories)).toContain('Shopping');
    expect(categories.find((category) => category.id === shopping)?.isArchived).toBe(true);
  });

  it('does not add a current category of the other type', async () => {
    const salary = await categoryId(db.client, 'salary');

    expect(names(await listCategoriesForPicker(db.client, 'expense', salary))).not.toContain(
      'Salary',
    );
  });

  it('sorts categories with the same sort order by name, ignoring case', async () => {
    await addCustomCategory(db.client, 'zoo');
    await addCustomCategory(db.client, 'Art');

    const custom = (await listCategoriesForPicker(db.client, 'expense')).filter(
      (category) => !category.isDefault,
    );

    expect(names(custom)).toEqual(['Art', 'zoo']);
  });

  it('returns an empty list when a type has no active categories', async () => {
    await db.client.run("UPDATE categories SET is_archived = 1 WHERE type = 'income'");

    await expect(listCategoriesForPicker(db.client, 'income')).resolves.toEqual([]);
  });
});

/** Category writes and look-ups for the category service (Phase 4 task 1) against real SQLite. */
describe('categoryRepository writes', () => {
  let db: NodeDb;

  beforeEach(async () => {
    db = await openMigratedDb();
  });

  afterEach(() => {
    db.close();
  });

  const LATER = '2026-11-13T10:00:00.000Z';
  const gym = { name: 'Gym', type: 'expense', icon: 'home-outline', color: 'cat.teal' } as const;

  const timestamps = (id: number) =>
    db.client.getFirst<{ created_at: string; updated_at: string; is_default: number }>(
      'SELECT created_at, updated_at, is_default FROM categories WHERE id = ?',
      [id],
    );

  it('inserts a custom category after every existing one', async () => {
    const id = await insertCategory(db.client, gym, FIXED_NOW);

    await expect(getCategoryById(db.client, id)).resolves.toEqual({
      id,
      ...gym,
      isDefault: false,
      isArchived: false,
      sortOrder: DEFAULT_CATEGORY_SEED.length + 1,
    });
    await expect(timestamps(id)).resolves.toEqual({
      created_at: FIXED_NOW,
      updated_at: FIXED_NOW,
      is_default: 0,
    });
  });

  it('gives each new category the next position, also across types', async () => {
    const first = await insertCategory(db.client, gym, FIXED_NOW);
    const second = await insertCategory(db.client, { ...gym, type: 'income' }, FIXED_NOW);

    expect((await getCategoryById(db.client, first))?.sortOrder).toBe(14);
    expect((await getCategoryById(db.client, second))?.sortOrder).toBe(15);
  });

  it('updates name, icon and colour and keeps the creation time and type', async () => {
    const id = await insertCategory(db.client, gym, FIXED_NOW);

    const changes = await updateCategoryDetails(
      db.client,
      id,
      { name: 'Fitness', icon: 'heart-outline', color: 'cat.red' },
      LATER,
    );

    expect(changes).toBe(1);
    expect(await getCategoryById(db.client, id)).toMatchObject({
      name: 'Fitness',
      type: 'expense',
      icon: 'heart-outline',
      color: 'cat.red',
    });
    await expect(timestamps(id)).resolves.toMatchObject({
      created_at: FIXED_NOW,
      updated_at: LATER,
    });
  });

  it('archives and restores a category', async () => {
    const id = await insertCategory(db.client, gym, FIXED_NOW);

    expect(await setCategoryArchived(db.client, id, true, LATER)).toBe(1);
    expect((await getCategoryById(db.client, id))?.isArchived).toBe(true);
    await expect(timestamps(id)).resolves.toMatchObject({ updated_at: LATER });

    expect(await setCategoryArchived(db.client, id, false, LATER)).toBe(1);
    expect((await getCategoryById(db.client, id))?.isArchived).toBe(false);
  });

  it('reports 0 changes for an id that does not exist', async () => {
    const details = { name: 'X', icon: 'home-outline', color: 'cat.teal' };
    expect(await updateCategoryDetails(db.client, 999, details, LATER)).toBe(0);
    expect(await setCategoryArchived(db.client, 999, true, LATER)).toBe(0);
    expect(await deleteCategory(db.client, 999, LATER)).toBe(0);
  });

  it('deletes an unused custom category', async () => {
    const id = await insertCategory(db.client, gym, FIXED_NOW);

    expect(await deleteCategory(db.client, id, LATER)).toBe(1);
    await expect(getCategoryById(db.client, id)).resolves.toBeNull();
  });

  describe('findCategoryByName (FR-CAT-03)', () => {
    it('finds a name of the same type ignoring case, archived ones included', async () => {
      const id = await addCustomCategory(db.client, 'Gym');
      await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [id]);

      expect(await findCategoryByName(db.client, 'expense', 'gYM')).toMatchObject({
        id,
        name: 'Gym',
        isArchived: true,
      });
    });

    it('ignores the other type and the excepted category', async () => {
      const id = await addCustomCategory(db.client, 'Gym');

      await expect(findCategoryByName(db.client, 'income', 'Gym')).resolves.toBeNull();
      await expect(findCategoryByName(db.client, 'expense', 'GYM', id)).resolves.toBeNull();
    });

    it('compares exactly like the unique index (NOCASE folds only A–Z)', async () => {
      await addCustomCategory(db.client, 'Café');

      await expect(findCategoryByName(db.client, 'expense', 'CAFÉ')).resolves.toBeNull();
      // …and the database accepts that second name too, so both layers agree.
      await expect(addCustomCategory(db.client, 'CAFÉ')).resolves.toEqual(expect.any(Number));
    });

    it('binds the name as a parameter', async () => {
      await expect(findCategoryByName(db.client, 'expense', "x' OR '1'='1")).resolves.toBeNull();
    });
  });

  describe('getCategoryUsage (FR-CAT-06, D-53)', () => {
    it('is zero for an unused category', async () => {
      const id = await addCustomCategory(db.client, 'Gym');

      await expect(getCategoryUsage(db.client, id)).resolves.toEqual({
        transactionCount: 0,
        hasBudgetHistory: false,
      });
    });

    it('counts transactions and sees budget records, including removal markers', async () => {
      const id = await addCustomCategory(db.client, 'Gym');
      await insertTransaction(db.client, { categoryId: id });
      await insertTransaction(db.client, { categoryId: id, date: '2026-11-01' });
      await insertBudget(db.client, id, '2026-10', null);

      await expect(getCategoryUsage(db.client, id)).resolves.toEqual({
        transactionCount: 2,
        hasBudgetHistory: true,
      });
    });

    it('does not count other categories', async () => {
      const id = await addCustomCategory(db.client, 'Gym');
      const food = await categoryId(db.client, 'food_groceries');
      await insertTransaction(db.client, { categoryId: food });
      await insertBudget(db.client, food, '2026-11');
      await insertBudget(db.client, null, '2026-11');

      await expect(getCategoryUsage(db.client, id)).resolves.toEqual({
        transactionCount: 0,
        hasBudgetHistory: false,
      });
    });
  });
});
