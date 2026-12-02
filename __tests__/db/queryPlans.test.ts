import { openDb, type DbDriver } from '@/db/client';
import { runMigrations } from '@/db/migrate';
import { MIGRATIONS } from '@/db/migrations';
import { listCategoriesForPicker } from '@/db/repositories/categoryRepository';
import { seedTestTransactions } from '@/dev/historySeed';
import { loadBudgetMonth } from '@/features/budgets/services/budgetService';
import { listCategories } from '@/features/categories/services/categoryService';
import { currentPeriod, loadReport } from '@/features/reports/services/reportService';
import { DEFAULT_HISTORY_FILTERS } from '@/features/transactions/services/query';
import { loadDashboard, loadHistory } from '@/features/transactions/services/transactionService';
import { addMonths, monthKey } from '@/lib/dates';

import { FIXED_NOW } from './fixtures';
import { createNodeDriver, openRawNodeDatabase } from './nodeClient';

/**
 * PERF-4 (NFR-17, D-102, D-103; TC-NFR-08): every query of a screen's loader that limits
 * `transactions` by a date range or a category is answered through an index — `EXPLAIN QUERY
 * PLAN` shows a SEARCH, never a full SCAN of `transactions` — on 1,000 test transactions.
 *
 * Reads without a range or category read every row by definition and are exempt, but only from
 * the screens named in `ALL_TIME_SCREENS`.
 */

/** "Today" for this test: 18 November 2026, local time. */
const NOW = new Date(2026, 10, 18, 12, 0);

/**
 * Screens that read all of `transactions` on purpose: Home's all-time balance (BR-01), its
 * 5 most recent transactions overall (FR-DSH-03) and its first-transaction check; and the
 * Transactions history over all time, with or without a search (FR-HIS-01). The CSV export also
 * reads every row but is not a screen load, so it is not part of PERF-4.
 */
const ALL_TIME_SCREENS = new Set([
  'Home (this month)',
  'Home (last month)',
  'Transactions (all time)',
]);

/**
 * "Are there any transactions at all?" — Home and the history use it to choose their empty state
 * (FR-HIS-01). `EXISTS` stops at the first live row, so it never reads the whole table.
 */
const ANY_TRANSACTIONS =
  'SELECT EXISTS (SELECT 1 FROM transactions t WHERE t.deleted_at IS NULL) AS found';

type Statement = { screen: string; sql: string; params: unknown[] };

/** A date-range or category condition on `transactions` (alias `t`). */
const LIMITED = /\bt\.date\s*(>=|>|<=|<)\s*\?|\bt\.category_id\s+IN\s*\(|\bt\.category_id\s*=\s*\?/;

/** A full scan of `transactions`: `SCAN t`, also `SCAN t USING INDEX …` (every index entry). */
const FULL_SCAN = /^SCAN t\b/;

const SEARCH = /^SEARCH t USING (COVERING )?INDEX /;

let statements: Statement[];
let plan: (statement: Statement) => string[];
let close: () => void;

beforeAll(async () => {
  const raw = openRawNodeDatabase();
  close = () => raw.close();
  const recorded: Statement[] = [];
  let screen = 'setup';
  const node = createNodeDriver(raw);
  // Records every read with its parameters, tagged with the screen whose loader made it.
  const driver: DbDriver = {
    ...node,
    getAll: (sql, params) => {
      recorded.push({ screen, sql, params: [...params] });
      return node.getAll(sql, params);
    },
  };
  const client = await openDb(driver);
  await runMigrations(client, MIGRATIONS, () => FIXED_NOW);
  await seedTestTransactions(client, NOW);
  const expenseIds = (await listCategoriesForPicker(client, 'expense'))
    .slice(0, 3)
    .map((category) => category.id);
  const thisMonth = monthKey(NOW);

  const screens: [string, () => Promise<unknown>][] = [
    ['Home (this month)', () => loadDashboard(client, NOW, thisMonth)],
    ['Home (last month)', () => loadDashboard(client, NOW, addMonths(thisMonth, -1))],
    ['Transactions (all time)', () => loadHistory(client, DEFAULT_HISTORY_FILTERS, NOW)],
    [
      'Transactions (all time)',
      () => loadHistory(client, { ...DEFAULT_HISTORY_FILTERS, search: 'lunch' }, NOW),
    ],
    [
      'Transactions (this month)',
      () => loadHistory(client, { ...DEFAULT_HISTORY_FILTERS, range: 'thisMonth' }, NOW),
    ],
    [
      'Transactions (last 3 months, highest)',
      () =>
        loadHistory(
          client,
          { ...DEFAULT_HISTORY_FILTERS, range: 'last3Months', sort: 'highest' },
          NOW,
        ),
    ],
    [
      'Transactions (three categories)',
      () =>
        loadHistory(
          client,
          { ...DEFAULT_HISTORY_FILTERS, type: 'expense', categoryIds: expenseIds },
          NOW,
        ),
    ],
    [
      'Transactions (every filter)',
      () =>
        loadHistory(
          client,
          {
            search: 'uber',
            type: 'expense',
            categoryIds: expenseIds,
            range: 'last3Months',
            sort: 'oldest',
          },
          NOW,
        ),
    ],
    ['Budgets (this month)', () => loadBudgetMonth(client, thisMonth, NOW)],
    ['Reports (Month)', () => loadReport(client, currentPeriod('month', NOW), NOW)],
    ['Reports (Week)', () => loadReport(client, currentPeriod('week', NOW), NOW)],
    [
      'Manage Categories',
      async () => {
        await listCategories(client, 'expense', false);
        await listCategories(client, 'income', false);
      },
    ],
  ];
  for (const [name, load] of screens) {
    screen = name;
    await load();
  }

  statements = recorded.filter(
    (statement) => statement.screen !== 'setup' && /\btransactions\b/.test(statement.sql),
  );
  plan = (statement) =>
    raw
      .prepare(`EXPLAIN QUERY PLAN ${statement.sql}`)
      .all(...(statement.params as (string | number | null)[]))
      .map((row) => String((row as { detail: unknown }).detail));
});

afterAll(() => {
  close();
});

const oneLine = (sql: string) => sql.replace(/\s+/g, ' ').trim();

describe('query plans of the screen loaders (PERF-4)', () => {
  it('reads transactions for every screen except Manage Categories', () => {
    const screens = new Set(statements.map((statement) => statement.screen));
    expect(screens).toEqual(
      new Set([
        'Home (this month)',
        'Home (last month)',
        'Transactions (all time)',
        'Transactions (this month)',
        'Transactions (last 3 months, highest)',
        'Transactions (three categories)',
        'Transactions (every filter)',
        'Budgets (this month)',
        'Reports (Month)',
        'Reports (Week)',
      ]),
    );
  });

  it('answers every query limited by a date range or a category through an index', () => {
    const limited = statements.filter((statement) => LIMITED.test(statement.sql));
    expect(limited.length).toBeGreaterThan(10);
    const problems = limited
      .map((statement) => ({ statement, steps: plan(statement) }))
      .filter(
        ({ steps }) =>
          steps.some((step) => FULL_SCAN.test(step)) || !steps.some((step) => SEARCH.test(step)),
      )
      .map(
        ({ statement, steps }) =>
          `${statement.screen}: ${oneLine(statement.sql)} → ${steps.join(' | ')}`,
      );
    expect(problems).toEqual([]);
  });

  it('reads all of transactions only for the screens that show all-time figures', () => {
    const allTime = statements.filter((statement) => !LIMITED.test(statement.sql));
    expect(allTime.length).toBeGreaterThan(0);
    const elsewhere = allTime
      .filter(
        (statement) =>
          !ALL_TIME_SCREENS.has(statement.screen) && oneLine(statement.sql) !== ANY_TRANSACTIONS,
      )
      .map((statement) => `${statement.screen}: ${oneLine(statement.sql)}`);
    expect(elsewhere).toEqual([]);
  });

  it('checks for any transactions with EXISTS, which stops at the first row', () => {
    const check = statements.find((statement) => oneLine(statement.sql) === ANY_TRANSACTIONS);
    if (!check) throw new Error('The any-transactions check was not run');
    expect(plan(check)).toEqual(['SCAN CONSTANT ROW', 'SCALAR SUBQUERY 1', 'SCAN t']);
  });

  it('recognises a full scan (the check itself works)', () => {
    expect(FULL_SCAN.test('SCAN t')).toBe(true);
    expect(FULL_SCAN.test('SCAN t USING INDEX ix_transactions_date')).toBe(true);
    expect(FULL_SCAN.test('SEARCH t USING INDEX ix_transactions_date (date>? AND date<?)')).toBe(
      false,
    );
    expect(LIMITED.test('WHERE t.deleted_at IS NULL AND t.date >= ? AND t.date < ?')).toBe(true);
    expect(LIMITED.test('WHERE t.deleted_at IS NULL AND t.category_id IN (?, ?)')).toBe(true);
    expect(
      LIMITED.test('JOIN categories c ON c.id = t.category_id WHERE t.deleted_at IS NULL'),
    ).toBe(false);
  });
});
