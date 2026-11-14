import { DbError } from '@/db/client';
import * as budgetRepository from '@/db/repositories/budgetRepository';
import { getCategoryLimit } from '@/db/repositories/budgetRepository';
import { getCategoryById, listCategoriesForPicker } from '@/db/repositories/categoryRepository';
import {
  archiveCategory,
  CategoryError,
  createCategory,
  deleteCategory,
  getCategoryUsage,
  hasActiveBudget,
  restoreCategory,
  updateCategory,
} from '@/features/categories/services/categoryService';

import {
  addCustomCategory,
  categoryId,
  FIXED_NOW,
  insertBudget,
  insertTransaction,
  openMigratedDb,
} from './fixtures';
import type { NodeDb } from './nodeClient';

/** Category service (APP_ARCHITECTURE.md §3.2, FR-CAT-02–06, D-53) on real SQLite. */

const LATER = '2026-11-13T10:00:00.000Z';

let db: NodeDb;

beforeEach(async () => {
  db = await openMigratedDb();
});

afterEach(() => {
  db.close();
});

const input = (overrides: Record<string, unknown> = {}) => ({
  name: 'Gym',
  type: 'expense',
  icon: 'home-outline',
  color: 'cat.teal',
  ...overrides,
});

const edit = (overrides: Record<string, unknown> = {}) => ({
  name: 'Gym',
  icon: 'home-outline',
  color: 'cat.teal',
  ...overrides,
});

const rejection = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('expected a rejection');
    },
    (error: unknown) => error,
  );

const categoryCount = async () =>
  (await db.client.getFirst<{ n: number }>('SELECT COUNT(*) AS n FROM categories'))?.n;

const names = (categories: { name: string }[]) => categories.map((category) => category.name);

describe('createCategory', () => {
  it('adds a custom category that appears in the picker (TC-CAT-02)', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);

    expect(await getCategoryById(db.client, id)).toMatchObject({
      name: 'Gym',
      type: 'expense',
      icon: 'home-outline',
      color: 'cat.teal',
      isDefault: false,
      isArchived: false,
    });
    expect(names(await listCategoriesForPicker(db.client, 'expense'))).toContain('Gym');
  });

  it('stores the trimmed name (TC-CAT-05)', async () => {
    const id = await createCategory(db.client, input({ name: '  Gym  ' }), FIXED_NOW);

    expect((await getCategoryById(db.client, id))?.name).toBe('Gym');
  });

  it.each([
    ['an empty name', { name: '' }],
    ['a 31-character name', { name: 'x'.repeat(31) }],
    ['an icon outside the curated set', { icon: 'barbell-outline' }],
    ['a raw colour', { color: '#2563EB' }],
    ['an unknown type', { type: 'transfer' }],
  ])('rejects %s before writing (TC-CAT-05)', async (_case, overrides) => {
    const before = await categoryCount();
    const error = await rejection(createCategory(db.client, input(overrides), FIXED_NOW));

    expect(error).toBeInstanceOf(CategoryError);
    expect((error as CategoryError).code).toBe('INVALID_INPUT');
    expect(await categoryCount()).toBe(before);
  });

  it('rejects a duplicate of the same type ignoring case (TC-CAT-03)', async () => {
    await createCategory(db.client, input({ name: 'Gym' }), FIXED_NOW);

    const error = await rejection(createCategory(db.client, input({ name: 'gym' }), FIXED_NOW));

    expect(error).toBeInstanceOf(CategoryError);
    expect((error as CategoryError).code).toBe('DUPLICATE_CATEGORY_NAME');
    expect((error as CategoryError).details.duplicate).toEqual({
      name: 'Gym',
      type: 'expense',
      archived: false,
    });
  });

  it('reports a duplicate that is archived, so the form can offer Restore (§5.10)', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);
    await archiveCategory(db.client, id, FIXED_NOW);

    const error = (await rejection(createCategory(db.client, input(), FIXED_NOW))) as CategoryError;

    expect(error.details.duplicate?.archived).toBe(true);
  });

  it('rejects a duplicate of a default category name', async () => {
    const error = await rejection(
      createCategory(db.client, input({ name: 'food & groceries' }), FIXED_NOW),
    );

    expect((error as CategoryError).details.duplicate?.name).toBe('Food & Groceries');
  });

  it('allows the same name in the other type (TC-CAT-04)', async () => {
    await createCategory(db.client, input({ type: 'expense' }), FIXED_NOW);

    await expect(createCategory(db.client, input({ type: 'income' }), FIXED_NOW)).resolves.toEqual(
      expect.any(Number),
    );
  });

  it('places new categories after the existing ones, in creation order', async () => {
    const first = await createCategory(db.client, input({ name: 'Zoo' }), FIXED_NOW);
    const second = await createCategory(db.client, input({ name: 'Art' }), FIXED_NOW);

    expect((await getCategoryById(db.client, first))?.sortOrder).toBe(14);
    expect((await getCategoryById(db.client, second))?.sortOrder).toBe(15);
  });
});

describe('updateCategory', () => {
  it('changes the name, icon and colour (FR-CAT-04)', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);

    await updateCategory(
      db.client,
      id,
      edit({ name: ' Fitness ', icon: 'heart-outline', color: 'cat.red' }),
      LATER,
    );

    expect(await getCategoryById(db.client, id)).toMatchObject({
      name: 'Fitness',
      type: 'expense',
      icon: 'heart-outline',
      color: 'cat.red',
    });
  });

  it('can rename a default category', async () => {
    const food = await categoryId(db.client, 'food_groceries');

    await updateCategory(db.client, food, edit({ name: 'Groceries' }), LATER);

    expect(await getCategoryById(db.client, food)).toMatchObject({
      name: 'Groceries',
      isDefault: true,
    });
  });

  it('allows a case-only change of its own name', async () => {
    const id = await createCategory(db.client, input({ name: 'Gym' }), FIXED_NOW);

    await updateCategory(db.client, id, edit({ name: 'GYM' }), LATER);

    expect((await getCategoryById(db.client, id))?.name).toBe('GYM');
  });

  it('rejects a name another category of the same type already has', async () => {
    const id = await createCategory(db.client, input({ name: 'Gym' }), FIXED_NOW);

    const error = await rejection(updateCategory(db.client, id, edit({ name: 'shopping' }), LATER));

    expect((error as CategoryError).code).toBe('DUPLICATE_CATEGORY_NAME');
    expect((await getCategoryById(db.client, id))?.name).toBe('Gym');
  });

  it('allows a name used only by the other type', async () => {
    const id = await createCategory(db.client, input({ name: 'Gym' }), FIXED_NOW);

    await updateCategory(db.client, id, edit({ name: 'Salary' }), LATER);

    expect((await getCategoryById(db.client, id))?.name).toBe('Salary');
  });

  it('rejects an attempt to change the type (TC-CAT-06)', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);

    const error = await rejection(updateCategory(db.client, id, edit({ type: 'income' }), LATER));

    expect((error as CategoryError).code).toBe('INVALID_INPUT');
    expect((await getCategoryById(db.client, id))?.type).toBe('expense');
  });

  it('the database also rejects a type change (TC-CAT-06, final safeguard)', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);

    const error = await rejection(
      db.client.run("UPDATE categories SET type = 'income' WHERE id = ?", [id]),
    );

    expect(error).toBeInstanceOf(DbError);
    expect((error as DbError).code).toBe('CATEGORY_TYPE_IMMUTABLE');
  });

  it('rejects invalid input and a category that does not exist', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);

    expect(
      ((await rejection(updateCategory(db.client, id, edit({ name: '' }), LATER))) as CategoryError)
        .code,
    ).toBe('INVALID_INPUT');
    expect(
      ((await rejection(updateCategory(db.client, 999, edit(), LATER))) as CategoryError).code,
    ).toBe('CATEGORY_NOT_FOUND');
  });
});

describe('archiveCategory and restoreCategory (FR-CAT-05)', () => {
  it('hides an archived category from the picker, keeps it on old transactions (TC-CAT-07)', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);
    await insertTransaction(db.client, { categoryId: id });

    await archiveCategory(db.client, id, LATER);

    expect(names(await listCategoriesForPicker(db.client, 'expense'))).not.toContain('Gym');
    const row = await db.client.getFirst<{ name: string }>(
      `SELECT c.name FROM transactions t JOIN categories c ON c.id = t.category_id`,
    );
    expect(row?.name).toBe('Gym');
  });

  it('makes a restored category available again (TC-CAT-08)', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);
    await archiveCategory(db.client, id, LATER);

    await restoreCategory(db.client, id, LATER);

    expect(names(await listCategoriesForPicker(db.client, 'expense'))).toContain('Gym');
  });

  it('can archive a default category', async () => {
    const shopping = await categoryId(db.client, 'shopping');

    await archiveCategory(db.client, shopping, LATER);

    expect((await getCategoryById(db.client, shopping))?.isArchived).toBe(true);
  });

  it('reports a category that does not exist', async () => {
    for (const action of [archiveCategory, restoreCategory]) {
      const error = await rejection(action(db.client, 999, LATER));
      expect((error as CategoryError).code).toBe('CATEGORY_NOT_FOUND');
    }
  });
});

describe('archiving a category with a budget (FR-CAT-07, D-21, D-83)', () => {
  const budgetRows = (id: number) =>
    db.client.getAll<{ effective_month: string; amount_minor: number | null }>(
      'SELECT effective_month, amount_minor FROM budgets WHERE category_id = ? ORDER BY id',
      [id],
    );

  it('ends the budget from the archive month; earlier months keep it (TC-CAT-12, §5.4)', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);
    await insertBudget(db.client, id, '2026-02', 500000);

    await archiveCategory(db.client, id, LATER, '2026-10');

    expect((await getCategoryById(db.client, id))?.isArchived).toBe(true);
    expect(await getCategoryLimit(db.client, id, '2026-09')).toBe(500000);
    expect(await getCategoryLimit(db.client, id, '2026-10')).toBeNull();
    expect(await getCategoryLimit(db.client, id, '2027-03')).toBeNull();
    // No budget record is deleted.
    expect(await budgetRows(id)).toEqual([
      { effective_month: '2026-02', amount_minor: 500000 },
      { effective_month: '2026-10', amount_minor: null },
    ]);

    // Restoring does not bring the budget back.
    await restoreCategory(db.client, id, LATER);
    expect(await getCategoryLimit(db.client, id, '2026-10')).toBeNull();
    expect(await budgetRows(id)).toHaveLength(2);
  });

  it('overwrites a budget set in the archive month with the marker (§5.3.1)', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);
    await insertBudget(db.client, id, '2026-11', 500000);

    await archiveCategory(db.client, id, LATER, '2026-11');

    expect(await budgetRows(id)).toEqual([{ effective_month: '2026-11', amount_minor: null }]);
  });

  it('writes no budget record when there is no active budget (D-53)', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);

    await archiveCategory(db.client, id, LATER, '2026-11');

    expect(await budgetRows(id)).toEqual([]);
    // Never budgeted and unused, so it can still be deleted.
    await deleteCategory(db.client, id);
    expect(await getCategoryById(db.client, id)).toBeNull();
  });

  it('writes no second marker for a budget removed earlier', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);
    await insertBudget(db.client, id, '2026-02', 500000);
    await insertBudget(db.client, id, '2026-06', null);

    await archiveCategory(db.client, id, LATER, '2026-11');

    expect(await budgetRows(id)).toHaveLength(2);
  });

  it('touches no budget when archiving an income category', async () => {
    const salary = await categoryId(db.client, 'salary');

    await archiveCategory(db.client, salary, LATER, '2026-11');

    expect((await getCategoryById(db.client, salary))?.isArchived).toBe(true);
    expect(await db.client.getAll('SELECT id FROM budgets')).toEqual([]);
  });

  it('leaves the category active and the budget unchanged if ending the budget fails', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);
    await insertBudget(db.client, id, '2026-02', 500000);
    jest.spyOn(budgetRepository, 'upsertBudgetRecord').mockRejectedValueOnce(new Error('disk I/O'));

    await expect(archiveCategory(db.client, id, LATER, '2026-11')).rejects.toThrow('disk I/O');

    expect((await getCategoryById(db.client, id))?.isArchived).toBe(false);
    expect(await budgetRows(id)).toEqual([{ effective_month: '2026-02', amount_minor: 500000 }]);
    jest.restoreAllMocks();
  });

  it('hasActiveBudget is true only with a budget in effect that month', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);
    const salary = await categoryId(db.client, 'salary');
    expect(await hasActiveBudget(db.client, id, '2026-11')).toBe(false);
    expect(await hasActiveBudget(db.client, salary, '2026-11')).toBe(false);

    await insertBudget(db.client, id, '2026-02', 500000);
    expect(await hasActiveBudget(db.client, id, '2026-11')).toBe(true);
    expect(await hasActiveBudget(db.client, id, '2026-01')).toBe(false);

    await insertBudget(db.client, id, '2026-06', null);
    expect(await hasActiveBudget(db.client, id, '2026-11')).toBe(false);
    expect(await hasActiveBudget(db.client, id, '2026-05')).toBe(true);
  });
});

describe('getCategoryUsage', () => {
  it('returns the transaction count and budget history', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);
    await insertTransaction(db.client, { categoryId: id });
    await insertBudget(db.client, id, '2026-10');

    await expect(getCategoryUsage(db.client, id)).resolves.toEqual({
      transactionCount: 1,
      hasBudgetHistory: true,
    });
  });

  it('reports a category that does not exist', async () => {
    const error = await rejection(getCategoryUsage(db.client, 999));
    expect((error as CategoryError).code).toBe('CATEGORY_NOT_FOUND');
  });
});

describe('deleteCategory (FR-CAT-06, D-53)', () => {
  it('deletes an unused custom category (TC-CAT-09)', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);

    await deleteCategory(db.client, id);

    await expect(getCategoryById(db.client, id)).resolves.toBeNull();
  });

  it('blocks a category used by transactions and reports the count (TC-CAT-10)', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);
    await insertTransaction(db.client, { categoryId: id });
    await insertTransaction(db.client, { categoryId: id, date: '2026-11-01' });

    const error = (await rejection(deleteCategory(db.client, id))) as CategoryError;

    expect(error.code).toBe('CATEGORY_IN_USE');
    expect(error.details.transactionCount).toBe(2);
    expect(await getCategoryById(db.client, id)).not.toBeNull();
  });

  it('blocks a default category, in the service and the database (TC-CAT-11)', async () => {
    const other = await categoryId(db.client, 'other_expense');

    const error = (await rejection(deleteCategory(db.client, other))) as CategoryError;
    expect(error.code).toBe('DEFAULT_CATEGORY_NOT_DELETABLE');

    const dbError = await rejection(db.client.run('DELETE FROM categories WHERE id = ?', [other]));
    expect((dbError as DbError).code).toBe('DEFAULT_CATEGORY_NOT_DELETABLE');
  });

  it('blocks an unused category that has budget history (TC-CAT-13)', async () => {
    const id = await createCategory(db.client, input(), FIXED_NOW);
    await insertBudget(db.client, id, '2026-09');

    const error = (await rejection(deleteCategory(db.client, id))) as CategoryError;

    expect(error.code).toBe('CATEGORY_HAS_BUDGET_HISTORY');
    expect(await getCategoryById(db.client, id)).not.toBeNull();
  });

  it('the database blocks a used category too (final safeguard)', async () => {
    const id = await addCustomCategory(db.client, 'Gym');
    await insertBudget(db.client, id, '2026-09');

    const error = await rejection(db.client.run('DELETE FROM categories WHERE id = ?', [id]));

    expect((error as DbError).code).toBe('FOREIGN_KEY');
  });

  it('reports a category that does not exist', async () => {
    const error = await rejection(deleteCategory(db.client, 999));
    expect((error as CategoryError).code).toBe('CATEGORY_NOT_FOUND');
  });
});
