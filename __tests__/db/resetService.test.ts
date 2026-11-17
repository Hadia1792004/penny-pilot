import type { DbClient } from '@/db/client';
import * as categoryRepository from '@/db/repositories/categoryRepository';
import { DEFAULT_CATEGORY_SEED } from '@/db/seed';
import { ResetError, resetAllData } from '@/features/settings/services/resetService';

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
 * Reset all data (FR-SET-03, D-26, DATABASE_DESIGN.md §8.2, NFR-05) on real SQLite in memory:
 * TC-SET-04 and TC-SET-05 (automated parts). Never touches a real database.
 */

const RESET_AT = '2026-11-16T12:00:00.000Z';

let db: NodeDb;

beforeEach(async () => {
  db = await openMigratedDb();
});

afterEach(() => {
  db.close();
  jest.restoreAllMocks();
});

const count = async (client: DbClient, table: 'transactions' | 'budgets' | 'categories') =>
  (await client.getFirst<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))?.n;

/** Every category as the reset should leave it, in Manage Categories order. */
const categories = (client: DbClient) =>
  client.getAll<Record<string, unknown>>(
    `SELECT default_key AS defaultKey, name, type, icon, color, sort_order AS sortOrder,
            is_archived AS archived
     FROM categories ORDER BY sort_order, id`,
  );

const settings = (client: DbClient) =>
  client.getAll('SELECT key, value, updated_at FROM settings ORDER BY key');

const DEFAULTS_RESTORED = DEFAULT_CATEGORY_SEED.map((seed) => ({ ...seed, archived: 0 }));

/** A database in use: transactions of both types, budget history, custom and changed defaults. */
async function useTheApp(client: DbClient) {
  const food = await categoryId(client, 'food_groceries');
  const salary = await categoryId(client, 'salary');
  const gym = await addCustomCategory(client, 'Gym');
  const tutoring = await addCustomCategory(client, 'Tutoring', 'income');
  await insertTransaction(client, { categoryId: food });
  await insertTransaction(client, { categoryId: gym, amountMinor: 300000 });
  await insertTransaction(client, { type: 'income', categoryId: salary, amountMinor: 5000000 });
  await insertTransaction(client, { type: 'income', categoryId: tutoring, amountMinor: 800000 });
  // Budget history on a custom category blocks deleting it until the budgets are gone (D-53).
  await insertBudget(client, gym, '2026-09', 400000);
  await insertBudget(client, gym, '2026-11', null);
  await insertBudget(client, null, '2026-10', 9000000);
  await insertBudget(client, food, '2026-11', 2000000);
  await client.run('UPDATE categories SET is_archived = 1 WHERE default_key = ?', ['healthcare']);
  await client.run(
    "UPDATE categories SET icon = 'gift-outline', color = 'cat.red' WHERE default_key = ?",
    ['education'],
  );
  await client.run("UPDATE settings SET value = 'dark' WHERE key = 'theme'");
  await client.run("UPDATE settings SET value = '1' WHERE key = 'onboarding_complete'");
}

describe('resetAllData', () => {
  it('deletes all transactions, budgets and custom categories and restores the 13 defaults (TC-SET-04)', async () => {
    await useTheApp(db.client);

    await resetAllData(db.client, RESET_AT);

    expect(await count(db.client, 'transactions')).toBe(0);
    expect(await count(db.client, 'budgets')).toBe(0);
    expect(await categories(db.client)).toEqual(DEFAULTS_RESTORED);
  });

  it('keeps every setting, so the theme stays and Welcome is not shown again (D-26, FR-ONB-02)', async () => {
    await useTheApp(db.client);
    const settingsBefore = await settings(db.client);

    await resetAllData(db.client, RESET_AT);

    expect(await settings(db.client)).toEqual(settingsBefore);
    expect(settingsBefore).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'theme', value: 'dark' }),
        expect.objectContaining({ key: 'onboarding_complete', value: '1' }),
      ]),
    );
  });

  it('restores defaults renamed to each other, archived or restyled (TC-SET-05)', async () => {
    const transportation = await categoryId(db.client, 'transportation');
    const shopping = await categoryId(db.client, 'shopping');
    const salary = await categoryId(db.client, 'salary');
    const allowance = await categoryId(db.client, 'allowance');
    const rename = (id: number, name: string) =>
      db.client.run('UPDATE categories SET name = ? WHERE id = ?', [name, id]);
    // Shopping takes Transportation's original name, and two income defaults swap names.
    await rename(transportation, 'Commute');
    await rename(shopping, 'Transportation');
    await rename(salary, 'Temp');
    await rename(allowance, 'Salary');
    await rename(salary, 'Allowance');
    await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [shopping]);

    await resetAllData(db.client, RESET_AT);

    expect(await categories(db.client)).toEqual(DEFAULTS_RESTORED);
  });

  it('keeps the ids and creation times of the defaults and marks them updated at the reset', async () => {
    const before = await db.client.getAll('SELECT id, default_key, created_at FROM categories');

    await resetAllData(db.client, RESET_AT);

    expect(await db.client.getAll('SELECT id, default_key, created_at FROM categories')).toEqual(
      before,
    );
    expect(
      await db.client.getAll('SELECT DISTINCT updated_at FROM categories WHERE is_default = 1'),
    ).toEqual([{ updated_at: RESET_AT }]);
  });

  it('works on a fresh database and can run again', async () => {
    await resetAllData(db.client, RESET_AT);
    await resetAllData(db.client, RESET_AT);

    expect(await categories(db.client)).toEqual(DEFAULTS_RESTORED);
  });

  it('leaves a working database: constraints and triggers still apply', async () => {
    await useTheApp(db.client);
    await resetAllData(db.client, RESET_AT);

    const food = await categoryId(db.client, 'food_groceries');
    await insertTransaction(db.client, { categoryId: food });
    expect(await count(db.client, 'transactions')).toBe(1);
    await expect(
      insertTransaction(db.client, { type: 'income', categoryId: food }),
    ).rejects.toMatchObject({ code: 'CATEGORY_TYPE_MISMATCH' });
    await expect(
      db.client.run('DELETE FROM categories WHERE id = ?', [food]),
    ).rejects.toMatchObject({ code: 'DEFAULT_CATEGORY_NOT_DELETABLE' });
    expect(await db.client.getAll('PRAGMA foreign_key_check')).toEqual([]);
  });

  describe('rolls back completely on failure (NFR-05)', () => {
    /** Everything the reset would change, for before/after comparison. */
    const snapshot = async (client: DbClient) => ({
      transactions: await client.getAll('SELECT * FROM transactions ORDER BY id'),
      budgets: await client.getAll('SELECT * FROM budgets ORDER BY id'),
      categories: await client.getAll('SELECT * FROM categories ORDER BY id'),
      settings: await settings(client),
    });

    it('when a step fails part-way through restoring the defaults', async () => {
      await useTheApp(db.client);
      const before = await snapshot(db.client);
      const restore = categoryRepository.restoreDefaultCategory;
      let calls = 0;
      jest.spyOn(categoryRepository, 'restoreDefaultCategory').mockImplementation((...args) => {
        calls += 1;
        if (calls === 5) return Promise.reject(new Error('disk I/O error'));
        return restore(...args);
      });

      await expect(resetAllData(db.client, RESET_AT)).rejects.toThrow('disk I/O error');

      expect(await snapshot(db.client)).toEqual(before);
    });

    it('when a default category cannot be found by its key', async () => {
      await useTheApp(db.client);
      await db.client.run("UPDATE categories SET default_key = 'mystery' WHERE default_key = ?", [
        'food_groceries',
      ]);
      const before = await snapshot(db.client);

      await expect(resetAllData(db.client, RESET_AT)).rejects.toThrow(ResetError);

      expect(await snapshot(db.client)).toEqual(before);
    });

    it('when more than the 13 defaults would remain', async () => {
      await db.client.run(
        `INSERT INTO categories (name, type, icon, color, is_default, default_key, sort_order,
                                 created_at, updated_at)
         VALUES ('Extra', 'expense', 'cart-outline', 'cat.blue', 1, 'extra', 14, ?, ?)`,
        [FIXED_NOW, FIXED_NOW],
      );
      const before = await snapshot(db.client);

      await expect(resetAllData(db.client, RESET_AT)).rejects.toThrow(
        'Expected 13 categories, found 14.',
      );

      expect(await snapshot(db.client)).toEqual(before);
    });
  });

  it('defaults the time to now', async () => {
    const before = new Date().toISOString();

    await resetAllData(db.client);

    const row = await db.client.getFirst<{ updated_at: string }>(
      "SELECT updated_at FROM categories WHERE default_key = 'food_groceries'",
    );
    expect(row?.updated_at && row.updated_at >= before).toBe(true);
  });
});
