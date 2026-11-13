import { escapeLike } from '@/db/repositories/transactionRepository';
import {
  DEFAULT_HISTORY_FILTERS,
  type HistoryFilters,
} from '@/features/transactions/services/query';
import { loadHistory, TransactionError } from '@/features/transactions/services/transactionService';

import { categoryId, insertTransaction, openMigratedDb } from './fixtures';
import type { NodeDb } from './nodeClient';

/**
 * Transaction history search, filters and sort (FR-HIS-01–07, TC-HIS, D-65) on real SQLite.
 * Every expected list below was worked out by hand from the rows in `seed`.
 */

/** "Today" for these tests: 13 November 2026, local time. */
const NOW = new Date(2026, 10, 13, 12, 0);

let db: NodeDb;
/** Transaction ids by the label used in this file. */
const ids: Record<string, number> = {};

/**
 * Nine transactions. Equal amounts (L1/L4 and S11/S10) test the tie-break; dates sit on month
 * boundaries (31 Oct, 1 Oct, 1 Sep, 31 Aug) to test the ranges.
 */
async function seed() {
  const food = await categoryId(db.client, 'food_groceries');
  const transport = await categoryId(db.client, 'transportation');
  const education = await categoryId(db.client, 'education');
  const salary = await categoryId(db.client, 'salary');
  const shopping = await categoryId(db.client, 'shopping');
  const rows: [string, Parameters<typeof insertTransaction>[1]][] = [
    ['L1', { categoryId: food, amountMinor: 45000, date: '2026-11-12', note: 'Lunch at office' }],
    [
      'U1',
      { categoryId: transport, amountMinor: 30000, date: '2026-11-10', note: 'Uber to campus' },
    ],
    ['U2', { categoryId: food, amountMinor: 120000, date: '2026-11-05', note: 'uber eats lunch' }],
    [
      'S11',
      {
        type: 'income',
        categoryId: salary,
        amountMinor: 5000000,
        date: '2026-11-01',
        note: 'November salary',
      },
    ],
    [
      'L4',
      { categoryId: food, amountMinor: 45000, date: '2026-10-31', note: 'Lunch with friends' },
    ],
    ['E1', { categoryId: education, amountMinor: 250000, date: '2026-10-20', note: null }],
    [
      'S10',
      {
        type: 'income',
        categoryId: salary,
        amountMinor: 5000000,
        date: '2026-10-01',
        note: 'October salary',
      },
    ],
    ['P1', { categoryId: shopping, amountMinor: 99900, date: '2026-09-01', note: '50% off sale' }],
    ['B1', { categoryId: food, amountMinor: 10000, date: '2026-08-31', note: 'lunch_box' }],
  ];
  for (const [label, values] of rows) {
    ids[label] = (await insertTransaction(db.client, values)).lastInsertRowId;
  }
}

beforeEach(async () => {
  db = await openMigratedDb();
  await seed();
});

afterEach(() => {
  db.close();
});

/** The labels of the rows `filters` returns, in order. */
async function labels(filters: Partial<HistoryFilters>): Promise<string[]> {
  const history = await loadHistory(db.client, { ...DEFAULT_HISTORY_FILTERS, ...filters }, NOW);
  const byId = Object.fromEntries(Object.entries(ids).map(([label, id]) => [id, label]));
  return history.items.map((item) => byId[item.id] ?? `unknown ${item.id}`);
}

const NEWEST = ['L1', 'U1', 'U2', 'S11', 'L4', 'E1', 'S10', 'P1', 'B1'];

describe('loadHistory: default view and sort (FR-HIS-01, FR-HIS-06)', () => {
  it('lists everything, newest first, with each row’s category', async () => {
    expect(await labels({})).toEqual(NEWEST);

    const history = await loadHistory(db.client, DEFAULT_HISTORY_FILTERS, NOW);
    expect(history.items[0]).toMatchObject({
      note: 'Lunch at office',
      categoryName: 'Food & Groceries',
      categoryIcon: 'fast-food-outline',
      categoryColor: 'cat.orange',
    });
  });

  it('sorts oldest first as the exact reverse', async () => {
    expect(await labels({ sort: 'oldest' })).toEqual([...NEWEST].reverse());
  });

  it('sorts by highest amount, equal amounts newest first (TC-HIS-08, D-65)', async () => {
    expect(await labels({ sort: 'highest' })).toEqual([
      'S11',
      'S10',
      'E1',
      'U2',
      'P1',
      'L1',
      'L4',
      'U1',
      'B1',
    ]);
  });

  it('sorts by lowest amount, equal amounts newest first (D-65)', async () => {
    expect(await labels({ sort: 'lowest' })).toEqual([
      'B1',
      'U1',
      'L1',
      'L4',
      'P1',
      'U2',
      'E1',
      'S11',
      'S10',
    ]);
  });
});

describe('loadHistory: search (FR-HIS-02)', () => {
  it('finds a partial match in notes, ignoring case (TC-HIS-02)', async () => {
    expect(await labels({ search: 'uber' })).toEqual(['U1', 'U2']);
    expect(await labels({ search: 'LUNCH' })).toEqual(['L1', 'U2', 'L4', 'B1']);
  });

  it('finds a category name, also for rows without a note (TC-HIS-03)', async () => {
    expect(await labels({ search: 'Educ' })).toEqual(['E1']);
    expect(await labels({ search: 'groceries' })).toEqual(['L1', 'U2', 'L4', 'B1']);
  });

  it('ignores spaces around the search', async () => {
    expect(await labels({ search: '  uber  ' })).toEqual(['U1', 'U2']);
  });

  it('matches %, _ and \\ literally', async () => {
    expect(await labels({ search: '50%' })).toEqual(['P1']);
    expect(await labels({ search: '%' })).toEqual(['P1']);
    expect(await labels({ search: '_' })).toEqual(['B1']);
    expect(await labels({ search: '\\' })).toEqual([]);
  });

  it('treats SQL in the search as plain text', async () => {
    expect(await labels({ search: "' OR 1=1 --" })).toEqual([]);
    expect(await labels({ search: '%) OR (1=1' })).toEqual([]);
  });

  it('escapes the LIKE special characters', () => {
    expect(escapeLike('50% off_sale\\x')).toBe('50\\% off\\_sale\\\\x');
  });
});

describe('loadHistory: type, categories and dates (FR-HIS-03–05)', () => {
  it('filters by type (TC-HIS-04)', async () => {
    expect(await labels({ type: 'income' })).toEqual(['S11', 'S10']);
    expect(await labels({ type: 'expense' })).toEqual(NEWEST.filter((l) => !l.startsWith('S')));
  });

  it('filters by one or more categories (TC-HIS-05)', async () => {
    const food = await categoryId(db.client, 'food_groceries');
    const transport = await categoryId(db.client, 'transportation');

    expect(await labels({ categoryIds: [food, transport] })).toEqual([
      'L1',
      'U1',
      'U2',
      'L4',
      'B1',
    ]);
  });

  it('still finds transactions of an archived category', async () => {
    const shopping = await categoryId(db.client, 'shopping');
    await db.client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [shopping]);

    expect(await labels({ categoryIds: [shopping] })).toEqual(['P1']);
  });

  it('accepts every category at once', async () => {
    const all = await db.client.getAll<{ id: number }>('SELECT id FROM categories');

    expect(await labels({ categoryIds: all.map((row) => row.id) })).toEqual(NEWEST);
  });

  it('filters this month, last month and the last 3 months (TC-HIS-06, D-65)', async () => {
    expect(await labels({ range: 'thisMonth' })).toEqual(['L1', 'U1', 'U2', 'S11']);
    expect(await labels({ range: 'lastMonth' })).toEqual(['L4', 'E1', 'S10']);
    expect(await labels({ range: 'last3Months' })).toEqual(NEWEST.slice(0, 8));
  });

  it('includes both days of a custom range', async () => {
    expect(await labels({ range: { start: '2026-10-01', end: '2026-10-31' } })).toEqual([
      'L4',
      'E1',
      'S10',
    ]);
    expect(await labels({ range: { start: '2026-08-31', end: '2026-08-31' } })).toEqual(['B1']);
  });

  it('rejects a custom range that starts after it ends (TC-HIS-07)', async () => {
    const error = await loadHistory(
      db.client,
      { ...DEFAULT_HISTORY_FILTERS, range: { start: '2026-11-02', end: '2026-11-01' } },
      NOW,
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(TransactionError);
    expect((error as TransactionError).code).toBe('INVALID_INPUT');
  });
});

describe('loadHistory: combined filters (FR-HIS-07)', () => {
  it('returns exactly the matching rows in order (TC-HIS-09)', async () => {
    const food = await categoryId(db.client, 'food_groceries');

    expect(
      await labels({
        type: 'expense',
        categoryIds: [food],
        range: 'thisMonth',
        search: 'lunch',
        sort: 'oldest',
      }),
    ).toEqual(['U2', 'L1']);
  });

  it.each<[string, Partial<HistoryFilters>, string[]]>([
    ['search + type', { search: 'salary', type: 'income' }, ['S11', 'S10']],
    ['search + last month', { search: 'lunch', range: 'lastMonth' }, ['L4']],
    [
      'type + highest amount',
      { type: 'expense', sort: 'highest' },
      ['E1', 'U2', 'P1', 'L1', 'L4', 'U1', 'B1'],
    ],
    [
      'last 3 months + lowest',
      { range: 'last3Months', sort: 'lowest' },
      ['U1', 'L1', 'L4', 'P1', 'U2', 'E1', 'S11', 'S10'],
    ],
    ['search that nothing matches', { search: 'zzz' }, []],
  ])('%s', async (_case, filters, expected) => {
    expect(await labels(filters)).toEqual(expected);
  });
});

describe('loadHistory: summary and daily totals (§5.5, FR-HIS-01)', () => {
  it('counts and totals the results, worked by hand', async () => {
    const history = await loadHistory(
      db.client,
      { ...DEFAULT_HISTORY_FILTERS, range: 'thisMonth' },
      NOW,
    );

    // 450 + 300 + 1,200 = Rs 1,950 of expenses; Rs 50,000 of income.
    expect(history.summary).toEqual({ count: 4, incomeMinor: 5000000, expenseMinor: 195000 });
  });

  it('gives the net per date, newest date first, including negative days', async () => {
    const history = await loadHistory(
      db.client,
      { ...DEFAULT_HISTORY_FILTERS, range: 'thisMonth' },
      NOW,
    );

    expect(history.dailyNet).toEqual([
      { date: '2026-11-12', netMinor: -45000 },
      { date: '2026-11-10', netMinor: -30000 },
      { date: '2026-11-05', netMinor: -120000 },
      { date: '2026-11-01', netMinor: 5000000 },
    ]);
  });

  it('adds income and expenses of the same day into one net', async () => {
    const salary = await categoryId(db.client, 'salary');
    await insertTransaction(db.client, {
      type: 'income',
      categoryId: salary,
      amountMinor: 20000,
      date: '2026-11-12',
    });

    const history = await loadHistory(
      db.client,
      { ...DEFAULT_HISTORY_FILTERS, range: 'thisMonth' },
      NOW,
    );

    expect(history.dailyNet[0]).toEqual({ date: '2026-11-12', netMinor: -25000 });
  });

  it('uses the same filters as the list', async () => {
    const history = await loadHistory(
      db.client,
      { ...DEFAULT_HISTORY_FILTERS, search: 'uber' },
      NOW,
    );

    expect(history.summary).toEqual({ count: 2, incomeMinor: 0, expenseMinor: 150000 });
    expect(history.dailyNet).toEqual([
      { date: '2026-11-10', netMinor: -30000 },
      { date: '2026-11-05', netMinor: -120000 },
    ]);
  });

  it('is empty and zero when nothing matches', async () => {
    const history = await loadHistory(
      db.client,
      { ...DEFAULT_HISTORY_FILTERS, search: 'zzz' },
      NOW,
    );

    // Transactions exist, so the screen shows "no matches", not "No transactions yet" (D-66).
    expect(history).toEqual({
      items: [],
      summary: { count: 0, incomeMinor: 0, expenseMinor: 0 },
      dailyNet: [],
      anyTransactions: true,
    });
  });

  it('reports when there are no transactions at all', async () => {
    await db.client.run('DELETE FROM transactions');

    const history = await loadHistory(db.client, DEFAULT_HISTORY_FILTERS, NOW);

    expect(history.anyTransactions).toBe(false);
    expect(history.items).toEqual([]);
  });
});
