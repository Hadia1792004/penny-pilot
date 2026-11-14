import {
  countTestTransactions,
  removeTestTransactions,
  SEED_COUNT,
  SEED_CREATED_AT,
  SEED_NOTE_PREFIX,
  SeedError,
  seedTestTransactions,
  timeHistoryQueries,
} from '@/dev/historySeed';
import { DEFAULT_HISTORY_FILTERS } from '@/features/transactions/services/query';
import { loadHistory } from '@/features/transactions/services/transactionService';

import { categoryId, FIXED_NOW, insertTransaction, openMigratedDb } from './fixtures';
import type { NodeDb } from './nodeClient';

/**
 * 1,000-transaction performance data (Phase 4 task 6, D-62, D-67) on real SQLite: what is
 * seeded, and that removal deletes only rows with both markers.
 */

/** "Today" for these tests: 13 November 2026, local time. */
const NOW = new Date(2026, 10, 13, 12, 0);

let db: NodeDb;

beforeEach(async () => {
  db = await openMigratedDb();
});

afterEach(() => {
  db.close();
});

const rejection = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('expected a rejection');
    },
    (error: unknown) => error,
  );

const totalCount = async () =>
  (await db.client.getFirst<{ n: number }>('SELECT COUNT(*) AS n FROM transactions'))?.n;

type SeededRow = {
  type: string;
  amount_minor: number;
  date: string;
  note: string;
  created_at: string;
  updated_at: string;
  is_archived: number;
  category_type: string;
};

const seededRows = () =>
  db.client.getAll<SeededRow>(
    `SELECT t.type, t.amount_minor, t.date, t.note, t.created_at, t.updated_at,
            c.is_archived, c.type AS category_type
     FROM transactions t JOIN categories c ON c.id = t.category_id ORDER BY t.id`,
  );

describe('seedTestTransactions', () => {
  it('adds exactly 1,000 marked transactions that pass every constraint', async () => {
    await expect(seedTestTransactions(db.client, NOW)).resolves.toBe(SEED_COUNT);

    const rows = await seededRows();
    expect(rows).toHaveLength(1000);
    for (const row of rows) {
      expect(row.note.startsWith(SEED_NOTE_PREFIX)).toBe(true);
      expect(row.created_at).toBe(SEED_CREATED_AT);
      expect(row.updated_at).toBe(SEED_CREATED_AT);
      expect(row.type).toBe(row.category_type);
      expect(row.is_archived).toBe(0);
    }
    await expect(countTestTransactions(db.client)).resolves.toBe(1000);
    // Inserted through the real schema, so CHECKs and triggers accepted every row.
    expect(await db.client.getFirst('PRAGMA integrity_check')).toEqual({
      integrity_check: 'ok',
    });
  });

  it('spreads the rows over the last 12 months, about 85 % expenses', async () => {
    await seedTestTransactions(db.client, NOW);

    const rows = await seededRows();
    const dates = rows.map((row) => row.date).sort();
    expect(dates.at(-1)).toBe('2026-11-13');
    expect(dates[0]).toBe('2025-11-14');
    const income = rows.filter((row) => row.type === 'income').length;
    expect(income).toBeGreaterThan(100);
    expect(income).toBeLessThan(200);
  });

  it('keeps amounts in the agreed ranges, in whole rupees', async () => {
    await seedTestTransactions(db.client, NOW);

    for (const row of await seededRows()) {
      expect(row.amount_minor % 100).toBe(0);
      if (row.type === 'expense') {
        expect(row.amount_minor).toBeGreaterThanOrEqual(5000);
        expect(row.amount_minor).toBeLessThanOrEqual(2000000);
      } else {
        expect(row.amount_minor).toBeGreaterThanOrEqual(500000);
        expect(row.amount_minor).toBeLessThanOrEqual(10000000);
      }
    }
  });

  it('produces the same data on every run', async () => {
    await seedTestTransactions(db.client, NOW);
    const first = await seededRows();
    await removeTestTransactions(db.client);

    await seedTestTransactions(db.client, NOW);

    expect(await seededRows()).toEqual(first);
  });

  it('refuses to seed twice, so there are never 2,000', async () => {
    await seedTestTransactions(db.client, NOW);

    const error = await rejection(seedTestTransactions(db.client, NOW));

    expect(error).toBeInstanceOf(SeedError);
    expect((error as SeedError).code).toBe('ALREADY_SEEDED');
    expect(await totalCount()).toBe(1000);
  });

  it('skips archived categories', async () => {
    await db.client.run("UPDATE categories SET is_archived = 1 WHERE default_key = 'shopping'");

    await seedTestTransactions(db.client, NOW);

    const shopping = await categoryId(db.client, 'shopping');
    const used = await db.client.getFirst<{ n: number }>(
      'SELECT COUNT(*) AS n FROM transactions WHERE category_id = ?',
      [shopping],
    );
    expect(used?.n).toBe(0);
  });

  it('seeds only expenses when every income category is archived', async () => {
    await db.client.run("UPDATE categories SET is_archived = 1 WHERE type = 'income'");

    await seedTestTransactions(db.client, NOW);

    const rows = await seededRows();
    expect(rows).toHaveLength(1000);
    expect(rows.every((row) => row.type === 'expense')).toBe(true);
  });

  it('refuses when every category is archived, and adds nothing', async () => {
    await db.client.run('UPDATE categories SET is_archived = 1');

    const error = await rejection(seedTestTransactions(db.client, NOW));

    expect((error as SeedError).code).toBe('NO_ACTIVE_CATEGORIES');
    expect(await totalCount()).toBe(0);
  });

  it('never runs in a release build', async () => {
    const globals = globalThis as { __DEV__?: boolean };
    const previous = globals.__DEV__;
    globals.__DEV__ = false;
    try {
      expect(((await rejection(seedTestTransactions(db.client, NOW))) as SeedError).code).toBe(
        'NOT_DEVELOPMENT',
      );
      expect(((await rejection(removeTestTransactions(db.client))) as SeedError).code).toBe(
        'NOT_DEVELOPMENT',
      );
    } finally {
      globals.__DEV__ = previous;
    }
    expect(await totalCount()).toBe(0);
  });
});

describe('removeTestTransactions (only rows with both markers)', () => {
  it('removes the seeded rows and keeps every row that lacks a marker', async () => {
    const food = await categoryId(db.client, 'food_groceries');
    // Ordinary rows, and two that carry only one marker each.
    await insertTransaction(db.client, { categoryId: food, note: 'Lunch' });
    await insertTransaction(db.client, { categoryId: food, note: null });
    await insertTransaction(db.client, { categoryId: food, note: `${SEED_NOTE_PREFIX}Lunch` });
    await db.client.run(
      `INSERT INTO transactions (type, amount_minor, category_id, date, note, created_at, updated_at)
       VALUES ('expense', 100, ?, '2026-11-12', 'Real note', ?, ?)`,
      [food, SEED_CREATED_AT, SEED_CREATED_AT],
    );
    await seedTestTransactions(db.client, NOW);
    expect(await totalCount()).toBe(1004);

    await expect(removeTestTransactions(db.client)).resolves.toBe(1000);

    const kept = await db.client.getAll<{ note: string | null; created_at: string }>(
      'SELECT note, created_at FROM transactions ORDER BY id',
    );
    expect(kept).toEqual([
      { note: 'Lunch', created_at: FIXED_NOW },
      { note: null, created_at: FIXED_NOW },
      { note: `${SEED_NOTE_PREFIX}Lunch`, created_at: FIXED_NOW },
      { note: 'Real note', created_at: SEED_CREATED_AT },
    ]);
    await expect(countTestTransactions(db.client)).resolves.toBe(0);
  });

  it('removes nothing when there are no test transactions', async () => {
    const food = await categoryId(db.client, 'food_groceries');
    await insertTransaction(db.client, { categoryId: food });

    await expect(removeTestTransactions(db.client)).resolves.toBe(0);
    expect(await totalCount()).toBe(1);
  });
});

describe('the history on 1,000 rows (TC-HIS-12 basis)', () => {
  it('returns every seeded row with matching totals', async () => {
    await seedTestTransactions(db.client, NOW);

    const history = await loadHistory(db.client, DEFAULT_HISTORY_FILTERS, NOW);
    const sums = await db.client.getFirst<{ income: number; expense: number }>(
      `SELECT SUM(CASE WHEN type = 'income' THEN amount_minor ELSE 0 END) AS income,
              SUM(CASE WHEN type = 'expense' THEN amount_minor ELSE 0 END) AS expense
       FROM transactions`,
    );

    expect(history.items).toHaveLength(1000);
    expect(history.summary).toEqual({
      count: 1000,
      incomeMinor: sums?.income,
      expenseMinor: sums?.expense,
    });
    // Search finds seeded notes; every seeded note starts with the marker.
    const lunch = await loadHistory(
      db.client,
      { ...DEFAULT_HISTORY_FILTERS, search: 'lunch' },
      NOW,
    );
    expect(lunch.items.length).toBeGreaterThan(0);
  });

  it('times six filter sets three times each', async () => {
    await seedTestTransactions(db.client, NOW);
    let tick = 0;
    // A fake clock that advances 2.5 ms per reading, so each run "takes" 2.5 ms (shown as 3).
    const clock = () => {
      tick += 2.5;
      return tick;
    };

    await expect(timeHistoryQueries(db.client, NOW, clock)).resolves.toEqual({
      slowestMs: 3,
      runs: 18,
    });
  });
});
