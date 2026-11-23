import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { SCHEMA_V1_SQL } from '@/db/migrations/001_initial';
import {
  SCHEMA_V2_COLUMNS_SQL,
  SCHEMA_V2_SQL,
  UUID_V4_SQL,
} from '@/db/migrations/002_sync_groundwork';
import { SCHEMA_V3_SQL } from '@/db/migrations/003_cloud_sync';
import { SCHEMA_V4_SQL } from '@/db/migrations/004_local_only';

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
 * Migration 1's constraints and triggers against real SQLite (DATABASE_DESIGN.md §4, §5, §8, §11).
 * `rejects.toMatchObject({ code })` checks the `DbError` code the app will map to a message.
 */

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

const code = (value: string) => ({ code: value });

describe('migration 1 SQL', () => {
  it('is the SQL documented in DATABASE_DESIGN.md §8', () => {
    const doc = readFileSync(join(__dirname, '..', '..', 'docs', 'DATABASE_DESIGN.md'), 'utf8');
    const section = doc.slice(doc.indexOf('## 8. Schema (migration 1)'));
    const start = section.indexOf('```sql') + '```sql'.length;
    const documented = section.slice(start, section.indexOf('```', start));
    const normalise = (sql: string) => sql.replace(/\s+/g, ' ').trim();

    expect(normalise(SCHEMA_V1_SQL)).toBe(normalise(documented));
  });
});

describe('migration 2 SQL', () => {
  it('is the SQL documented in DATABASE_DESIGN.md §8.3', () => {
    const doc = readFileSync(join(__dirname, '..', '..', 'docs', 'DATABASE_DESIGN.md'), 'utf8');
    const section = doc.slice(doc.indexOf('### 8.3 Migration 2'), doc.indexOf('## 9. Migrations'));
    const blocks = (fence: string) =>
      section
        .split(fence)
        .slice(1)
        .map((part) => part.slice(0, part.indexOf('```')));
    const normalise = (sql: string) => sql.replace(/\s+/g, ' ').trim();
    const [columns = '', body = ''] = blocks('```sql');
    const [uuid = ''] = blocks('```text');

    expect(normalise(UUID_V4_SQL)).toBe(normalise(uuid));
    expect(normalise(SCHEMA_V2_COLUMNS_SQL)).toBe(normalise(columns));
    expect(normalise(SCHEMA_V2_SQL)).toBe(normalise(body.replaceAll('uuid_v4()', UUID_V4_SQL)));
  });
});

describe('migration 3 SQL', () => {
  it('is the SQL documented in DATABASE_DESIGN.md §8.5', () => {
    const doc = readFileSync(join(__dirname, '..', '..', 'docs', 'DATABASE_DESIGN.md'), 'utf8');
    const section = doc.slice(
      doc.indexOf('### 8.5 Migration 3'),
      doc.indexOf('### 8.6 Migration 4'),
    );
    const start = section.indexOf('```sql') + '```sql'.length;
    const documented = section.slice(start, section.indexOf('```', start));
    const normalise = (sql: string) => sql.replace(/\s+/g, ' ').trim();

    expect(normalise(SCHEMA_V3_SQL)).toBe(normalise(documented));
  });
});

describe('migration 4 SQL', () => {
  it('is the SQL documented in DATABASE_DESIGN.md §8.6', () => {
    const doc = readFileSync(join(__dirname, '..', '..', 'docs', 'DATABASE_DESIGN.md'), 'utf8');
    const section = doc.slice(doc.indexOf('### 8.6 Migration 4'), doc.indexOf('## 9. Migrations'));
    const start = section.indexOf('```sql') + '```sql'.length;
    const documented = section.slice(start, section.indexOf('```', start));
    const normalise = (sql: string) => sql.replace(/\s+/g, ' ').trim();

    expect(normalise(SCHEMA_V4_SQL)).toBe(normalise(documented));
  });
});

describe('categories', () => {
  it.each([
    ['empty', ''],
    ['31 characters', 'x'.repeat(31)],
    ['leading space', ' Gym'],
    ['trailing space', 'Gym '],
  ])('rejects a name that is %s (CHECK)', async (_case, name) => {
    await expect(addCustomCategory(db.client, name)).rejects.toMatchObject(code('CHECK'));
  });

  it('accepts a 30-character name', async () => {
    await expect(addCustomCategory(db.client, 'x'.repeat(30))).resolves.toBeGreaterThan(13);
  });

  it('rejects a duplicate name of the same type, ignoring case (UNIQUE)', async () => {
    await expect(addCustomCategory(db.client, 'food & groceries')).rejects.toMatchObject(
      code('UNIQUE'),
    );
  });

  it('allows the same name for the other type', async () => {
    await expect(addCustomCategory(db.client, 'Salary', 'expense')).resolves.toBeGreaterThan(13);
  });

  it('requires default_key exactly when is_default = 1 (CHECK)', async () => {
    await expect(
      db.client.run(
        `INSERT INTO categories (name, type, icon, color, is_default, created_at, updated_at)
         VALUES ('Gym', 'expense', 'barbell-outline', 'cat.teal', 1, ?, ?)`,
        [FIXED_NOW, FIXED_NOW],
      ),
    ).rejects.toMatchObject(code('CHECK'));
  });

  it("rejects changing a category's type (CATEGORY_TYPE_IMMUTABLE)", async () => {
    await expect(
      db.client.run("UPDATE categories SET type = 'income' WHERE id = ?", [food]),
    ).rejects.toMatchObject(code('CATEGORY_TYPE_IMMUTABLE'));
  });

  it('allows renaming, re-iconing, recolouring and archiving a default category', async () => {
    await db.client.run(
      "UPDATE categories SET name = 'Groceries', icon = 'cart-outline', color = 'cat.green', is_archived = 1 WHERE id = ?",
      [food],
    );

    await expect(
      db.client.getFirst('SELECT name, is_archived FROM categories WHERE id = ?', [food]),
    ).resolves.toEqual({ name: 'Groceries', is_archived: 1 });
  });

  it('never deletes a default category (DEFAULT_CATEGORY_NOT_DELETABLE)', async () => {
    await expect(
      db.client.run('DELETE FROM categories WHERE id = ?', [food]),
    ).rejects.toMatchObject(code('DEFAULT_CATEGORY_NOT_DELETABLE'));
  });

  it('deletes an unused custom category (TC-CAT-09)', async () => {
    const gym = await addCustomCategory(db.client, 'Gym');

    await expect(db.client.run('DELETE FROM categories WHERE id = ?', [gym])).resolves.toEqual({
      changes: 1,
      lastInsertRowId: expect.any(Number),
    });
  });

  it('blocks deleting a custom category used by a transaction (TC-CAT-10, FOREIGN_KEY)', async () => {
    const gym = await addCustomCategory(db.client, 'Gym');
    await insertTransaction(db.client, { categoryId: gym });

    await expect(db.client.run('DELETE FROM categories WHERE id = ?', [gym])).rejects.toMatchObject(
      code('FOREIGN_KEY'),
    );
  });

  it('blocks deleting a custom category with budget history (TC-CAT-13, D-53)', async () => {
    const gym = await addCustomCategory(db.client, 'Gym');
    await insertBudget(db.client, gym, '2026-10');

    await expect(db.client.run('DELETE FROM categories WHERE id = ?', [gym])).rejects.toMatchObject(
      code('FOREIGN_KEY'),
    );
    await expect(db.client.getAll('SELECT id FROM budgets')).resolves.toHaveLength(1);
  });
});

describe('transactions', () => {
  it('stores a valid expense and income (DEV-04)', async () => {
    await insertTransaction(db.client, { categoryId: food, note: 'Lunch' });
    await insertTransaction(db.client, {
      type: 'income',
      categoryId: salary,
      amountMinor: 5000000,
      date: '2026-11-01',
    });

    await expect(
      db.client.getAll('SELECT type, amount_minor, date, note FROM transactions ORDER BY id'),
    ).resolves.toEqual([
      { type: 'expense', amount_minor: 125050, date: '2026-11-12', note: 'Lunch' },
      { type: 'income', amount_minor: 5000000, date: '2026-11-01', note: null },
    ]);
  });

  it.each([1, 9999999999])('accepts amount %p paisa', async (amountMinor) => {
    await expect(insertTransaction(db.client, { categoryId: food, amountMinor })).resolves.toEqual(
      expect.objectContaining({ changes: 1 }),
    );
  });

  it.each([0, -500, 10000000000])(
    'rejects amount %p paisa (CHECK, DEV-06)',
    async (amountMinor) => {
      await expect(
        insertTransaction(db.client, { categoryId: food, amountMinor }),
      ).rejects.toMatchObject(code('CHECK'));
    },
  );

  it('rejects a decimal amount because the table is STRICT (DEV-06)', async () => {
    await expect(
      insertTransaction(db.client, { categoryId: food, amountMinor: 12.5 }),
    ).rejects.toMatchObject(code('UNKNOWN'));
  });

  it.each(['2000-01-01', '2024-02-29', '2026-11-12'])('accepts the date %s', async (date) => {
    await expect(insertTransaction(db.client, { categoryId: food, date })).resolves.toEqual(
      expect.objectContaining({ changes: 1 }),
    );
  });

  it.each(['1999-12-31', '2026-02-30', '2026-13-01', '2026-1-5', '12/11/2026'])(
    'rejects the date %s (CHECK, DEV-07)',
    async (date) => {
      await expect(insertTransaction(db.client, { categoryId: food, date })).rejects.toMatchObject(
        code('CHECK'),
      );
    },
  );

  it.each([
    ['empty', ''],
    ['untrimmed', ' Lunch'],
    ['201 characters', 'x'.repeat(201)],
  ])('rejects a note that is %s (CHECK)', async (_case, note) => {
    await expect(insertTransaction(db.client, { categoryId: food, note })).rejects.toMatchObject(
      code('CHECK'),
    );
  });

  it('accepts a 200-character note', async () => {
    await expect(
      insertTransaction(db.client, { categoryId: food, note: 'x'.repeat(200) }),
    ).resolves.toEqual(expect.objectContaining({ changes: 1 }));
  });

  it('rejects an expense in an income category (CATEGORY_TYPE_MISMATCH, TC-TXN-09, DEV-05)', async () => {
    await expect(
      insertTransaction(db.client, { type: 'expense', categoryId: salary }),
    ).rejects.toMatchObject(code('CATEGORY_TYPE_MISMATCH'));
  });

  it('rejects an update that makes type and category disagree', async () => {
    const { lastInsertRowId: id } = await insertTransaction(db.client, { categoryId: food });

    await expect(
      db.client.run('UPDATE transactions SET category_id = ? WHERE id = ?', [salary, id]),
    ).rejects.toMatchObject(code('CATEGORY_TYPE_MISMATCH'));
    await expect(
      db.client.run("UPDATE transactions SET type = 'income' WHERE id = ?", [id]),
    ).rejects.toMatchObject(code('CATEGORY_TYPE_MISMATCH'));
  });

  it('rejects a category that does not exist', async () => {
    await expect(insertTransaction(db.client, { categoryId: 999 })).rejects.toMatchObject(
      code('CATEGORY_TYPE_MISMATCH'),
    );
  });

  it('rejects a new transaction in an archived category (CATEGORY_ARCHIVED, DEV-08)', async () => {
    await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [food]);

    await expect(insertTransaction(db.client, { categoryId: food })).rejects.toMatchObject(
      code('CATEGORY_ARCHIVED'),
    );
  });

  it('allows editing a transaction whose category was archived later (TC-TXN-06)', async () => {
    const { lastInsertRowId: id } = await insertTransaction(db.client, { categoryId: food });
    await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [food]);

    await expect(
      db.client.run('UPDATE transactions SET amount_minor = ?, category_id = ? WHERE id = ?', [
        50000,
        food,
        id,
      ]),
    ).resolves.toEqual(expect.objectContaining({ changes: 1 }));
  });

  it('rejects switching a transaction to an archived category (CATEGORY_ARCHIVED)', async () => {
    const shopping = await categoryId(db.client, 'shopping');
    const { lastInsertRowId: id } = await insertTransaction(db.client, { categoryId: food });
    await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [shopping]);

    await expect(
      db.client.run('UPDATE transactions SET category_id = ? WHERE id = ?', [shopping, id]),
    ).rejects.toMatchObject(code('CATEGORY_ARCHIVED'));
  });
});

describe('budgets', () => {
  it('stores an overall budget, a category budget and a removal marker', async () => {
    await insertBudget(db.client, null, '2026-11', 1000000);
    await insertBudget(db.client, food, '2026-11', 800000);
    await insertBudget(db.client, food, '2026-12', null);

    await expect(db.client.getAll('SELECT id FROM budgets')).resolves.toHaveLength(3);
  });

  it('rejects a budget on an income category (BUDGET_CATEGORY_NOT_EXPENSE)', async () => {
    await expect(insertBudget(db.client, salary, '2026-11')).rejects.toMatchObject(
      code('BUDGET_CATEGORY_NOT_EXPENSE'),
    );
  });

  it('rejects moving a budget to an income category (BUDGET_CATEGORY_NOT_EXPENSE)', async () => {
    const { lastInsertRowId: id } = await insertBudget(db.client, food, '2026-11');

    await expect(
      db.client.run('UPDATE budgets SET category_id = ? WHERE id = ?', [salary, id]),
    ).rejects.toMatchObject(code('BUDGET_CATEGORY_NOT_EXPENSE'));
  });

  it('allows one overall and one budget per category for each month (partial indexes, DEV-12)', async () => {
    await insertBudget(db.client, null, '2026-11');
    await insertBudget(db.client, food, '2026-11');

    await expect(insertBudget(db.client, null, '2026-11')).rejects.toMatchObject(code('UNIQUE'));
    await expect(insertBudget(db.client, food, '2026-11')).rejects.toMatchObject(code('UNIQUE'));
    await expect(insertBudget(db.client, null, '2026-12')).resolves.toEqual(
      expect.objectContaining({ changes: 1 }),
    );
  });

  it.each(['2026-13', '2026-1', '2026-11-01', '26-11'])(
    'rejects the month %s (CHECK)',
    async (month) => {
      await expect(insertBudget(db.client, null, month)).rejects.toMatchObject(code('CHECK'));
    },
  );

  it.each([0, 10000000000])('rejects limit %p paisa (CHECK)', async (amountMinor) => {
    await expect(insertBudget(db.client, null, '2026-11', amountMinor)).rejects.toMatchObject(
      code('CHECK'),
    );
  });
});

describe('settings', () => {
  it('rejects a second row for the same key (UNIQUE)', async () => {
    await expect(
      db.client.run("INSERT INTO settings (key, value, updated_at) VALUES ('theme', 'dark', ?)", [
        FIXED_NOW,
      ]),
    ).rejects.toMatchObject(code('UNIQUE'));
  });
});
