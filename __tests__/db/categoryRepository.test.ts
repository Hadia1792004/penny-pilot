import { getCategoryById, listCategoriesForPicker } from '@/db/repositories/categoryRepository';
import { DEFAULT_CATEGORY_SEED } from '@/db/seed';

import { addCustomCategory, categoryId, openMigratedDb } from './fixtures';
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
