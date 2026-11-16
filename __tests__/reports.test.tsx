import { act, fireEvent, screen } from 'expo-router/testing-library';

import type { DbClient } from '@/db/client';
import * as reportService from '@/features/reports/services/reportService';
import { createTransaction } from '@/features/transactions/services/transactionService';
import {
  addDays,
  addMonths,
  formatMonthKey,
  formatMonthName,
  formatWeekday,
  formatShortDate,
  formatWeekRange,
  monthKey,
  monthKeyRange,
  todayKey,
  weekStart,
} from '@/lib/dates';
import { renderApp } from '@/test/renderApp';

/** Reports (UI_UX_AND_BRANDING.md §5.7, FR-REP-01–07) on the real database (D-88). */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const TODAY = todayKey();
const CURRENT = monthKey(new Date());
const MONDAY = weekStart(TODAY);

afterEach(() => {
  jest.restoreAllMocks();
});

async function categoryId(db: DbClient, name: string): Promise<number> {
  const row = await db.getFirst<{ id: number }>('SELECT id FROM categories WHERE name = ?', [name]);
  if (!row) throw new Error(`No category ${name}`);
  return row.id;
}

async function add(
  db: DbClient,
  type: 'income' | 'expense',
  category: string,
  amountMinor: number,
  date = TODAY,
  note: string | null = null,
) {
  await createTransaction(db, {
    type,
    amountMinor,
    date,
    note,
    categoryId: await categoryId(db, category),
  });
}

/** TC-REP-05: Food Rs 5,000, Transport Rs 3,000, Bills Rs 2,000, all today. */
async function threeCategories(db: DbClient) {
  await add(db, 'expense', 'Food & Groceries', 500000);
  await add(db, 'expense', 'Transportation', 300000);
  await add(db, 'expense', 'Bills & Utilities', 200000);
}

const openReports = (setup?: (db: DbClient) => Promise<void>) =>
  renderApp({ initialUrl: '/reports', setup });

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

const pressTab = async (name: 'Week' | 'Month') => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('tab', { name }));
  });
};

const rankedRows = () =>
  screen
    .getAllByLabelText(/percent of expenses$/)
    .map((row) => row.props.accessibilityLabel as string);

describe('Reports', () => {
  it('opens on the current month with income, expenses and net (TC-REP-02)', async () => {
    await openReports(async (db) => {
      await add(db, 'income', 'Salary', 5000000);
      await add(db, 'expense', 'Shopping', 3245000);
    });

    expect(screen.getByRole('tab', { name: 'Month' })).toBeSelected();
    expect(screen.getByRole('header', { name: formatMonthKey(CURRENT) })).toBeOnTheScreen();
    expect(await screen.findByLabelText('Income, 50,000 rupees')).toBeOnTheScreen();
    expect(screen.getByLabelText('Expenses, 32,450 rupees')).toBeOnTheScreen();
    expect(screen.getByLabelText('Net, 17,550 rupees')).toBeOnTheScreen();
    expect(screen.getByText('+Rs 17,550')).toBeOnTheScreen();
  });

  it('ranks categories with amounts and shares that add up (TC-REP-05)', async () => {
    await openReports(threeCategories);

    await screen.findByLabelText('Expenses, 10,000 rupees');
    expect(rankedRows()).toEqual([
      'Food & Groceries, 5,000 rupees, 50 percent of expenses',
      'Transportation, 3,000 rupees, 30 percent of expenses',
      'Bills & Utilities, 2,000 rupees, 20 percent of expenses',
    ]);
    expect(screen.getByText('50 %')).toBeOnTheScreen();
    expect(screen.getByText('30 %')).toBeOnTheScreen();
    expect(screen.getByText('20 %')).toBeOnTheScreen();
  });

  it('gives each chart a text summary for TalkBack (TC-REP-09)', async () => {
    await openReports(threeCategories);

    expect(
      await screen.findByRole('image', {
        name: new RegExp(
          `^Income vs\\. expenses, .*${formatMonthName(CURRENT)}: income Rs 0, expenses Rs 10,000\\.$`,
        ),
      }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('image', {
        name:
          'Spending by category, total Rs 10,000. Food & Groceries Rs 5,000, 50 percent; ' +
          'Transportation Rs 3,000, 30 percent; Bills & Utilities Rs 2,000, 20 percent.',
      }),
    ).toBeOnTheScreen();
  });

  it('Week shows the Monday–Sunday week with its own totals (TC-REP-01)', async () => {
    await openReports(async (db) => {
      await add(db, 'expense', 'Food & Groceries', 120000);
      // The Sunday before this week's Monday belongs to the previous week.
      await add(db, 'expense', 'Healthcare', 85000, addDays(MONDAY, -1));
    });

    await pressTab('Week');

    expect(screen.getByRole('header', { name: formatWeekRange(MONDAY) })).toBeOnTheScreen();
    expect(await screen.findByLabelText('Expenses, 1,200 rupees')).toBeOnTheScreen();
    expect(
      screen.getByRole('image', {
        name: new RegExp(`^Daily expenses, .*${formatWeekday(TODAY)} Rs 1,200[;.]`),
      }),
    ).toBeOnTheScreen();
    expect(rankedRows()).toEqual(['Food & Groceries, 1,200 rupees, 100 percent of expenses']);
  });

  it('switching Week/Month starts again at the current period', async () => {
    await openReports(threeCategories);

    await press('Previous month');
    expect(
      screen.getByRole('header', { name: formatMonthKey(addMonths(CURRENT, -1)) }),
    ).toBeOnTheScreen();

    await pressTab('Week');
    expect(screen.getByRole('header', { name: formatWeekRange(MONDAY) })).toBeOnTheScreen();
    await pressTab('Month');
    expect(screen.getByRole('header', { name: formatMonthKey(CURRENT) })).toBeOnTheScreen();
  });

  it('moves between periods but never past the current one (TC-REP-07)', async () => {
    await openReports(threeCategories);

    await screen.findByLabelText('Expenses, 10,000 rupees');
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();

    await press('Previous month');
    expect(
      screen.getByRole('header', { name: formatMonthKey(addMonths(CURRENT, -1)) }),
    ).toBeOnTheScreen();
    // Nothing was spent last month (TC-REP-06).
    expect(await screen.findByText('No transactions in this period')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeEnabled();

    await press('Next month');
    expect(await screen.findByLabelText('Expenses, 10,000 rupees')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();

    await pressTab('Week');
    expect(screen.getByRole('button', { name: 'Next week' })).toBeDisabled();
    await press('Previous week');
    expect(
      screen.getByRole('header', { name: formatWeekRange(addDays(MONDAY, -7)) }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next week' })).toBeEnabled();
  });

  it('a category opens Transactions filtered by it and the period (TC-REP-08)', async () => {
    const monthStart = monthKeyRange(CURRENT).start;
    await openReports(async (db) => {
      await add(db, 'expense', 'Food & Groceries', 500000, TODAY, 'this month');
      await add(db, 'expense', 'Transportation', 300000, TODAY, 'bus');
      // The day before this month: same category, outside the period.
      await add(db, 'expense', 'Food & Groceries', 70000, addDays(monthStart, -1), 'last month');
    });

    await press(/^Food & Groceries, 5,000 rupees/);

    expect(screen).toHavePathname('/transactions');
    expect(
      await screen.findByRole('button', { name: 'Remove filter: Food & Groceries' }),
    ).toBeOnTheScreen();
    const range = `${formatShortDate(monthStart)} – ${formatShortDate(TODAY)}`;
    expect(screen.getByRole('button', { name: `Remove filter: ${range}` })).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: /^Expense, 5,000 rupees/ })).toBeOnTheScreen();
    expect(screen.queryAllByRole('button', { name: /^Expense, / })).toHaveLength(1);

    // Back on Reports, another category replaces the filters again.
    await act(async () => {
      await fireEvent.press(screen.getByLabelText(/^Reports, tab/));
    });
    await press(/^Transportation, 3,000 rupees/);

    expect(
      await screen.findByRole('button', { name: 'Remove filter: Transportation' }),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Remove filter: Food & Groceries' })).toBeNull();
    expect(await screen.findByRole('button', { name: /^Expense, 3,000 rupees/ })).toBeOnTheScreen();
  });

  it('the same category applies again after Clear all', async () => {
    await openReports(threeCategories);

    await press(/^Food & Groceries, 5,000 rupees/);
    await screen.findByRole('button', { name: 'Remove filter: Food & Groceries' });
    await press('Clear all');
    expect(screen.queryByRole('button', { name: /^Remove filter/ })).toBeNull();

    await act(async () => {
      await fireEvent.press(screen.getByLabelText(/^Reports, tab/));
    });
    await press(/^Food & Groceries, 5,000 rupees/);

    expect(
      await screen.findByRole('button', { name: 'Remove filter: Food & Groceries' }),
    ).toBeOnTheScreen();
  });

  it('a category in a week view filters by that week (TC-REP-08)', async () => {
    await openReports(threeCategories);

    await pressTab('Week');
    await press(/^Bills & Utilities, 2,000 rupees/);

    const range = `${formatShortDate(MONDAY)} – ${formatShortDate(TODAY)}`;
    expect(
      await screen.findByRole('button', { name: `Remove filter: ${range}` }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Remove filter: Bills & Utilities' }),
    ).toBeOnTheScreen();
  });

  it('shows a banner with Try again when the report cannot be loaded', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(reportService, 'loadReport').mockRejectedValueOnce(new Error('disk I/O'));
    await openReports(threeCategories);

    expect(await screen.findByText("Couldn't load your reports.")).toBeOnTheScreen();
    await press('Try again');
    expect(await screen.findByLabelText('Expenses, 10,000 rupees')).toBeOnTheScreen();
    expect(screen.queryByText("Couldn't load your reports.")).toBeNull();
  });
});

describe('Spending trend (FR-REP-08, TC-REP-10, D-95)', () => {
  const PREVIOUS = addMonths(CURRENT, -1);

  /** Rs 2,500 on the 15th of last month, plus TC-REP-05's Rs 10,000 today. */
  const twoMonths = async (db: DbClient) => {
    await add(db, 'expense', 'Shopping', 250000, `${PREVIOUS}-15`);
    await threeCategories(db);
  };

  const chartOrder = () =>
    screen
      .getAllByRole('image')
      .map((chart) => String(chart.props.accessibilityLabel).split(',')[0]);

  it('shows a Spending trend card between Income vs. expenses and Spending by category', async () => {
    await openReports(twoMonths);

    expect(await screen.findByText('Spending trend')).toBeOnTheScreen();
    expect(chartOrder()).toEqual(['Income vs. expenses', 'Spending trend', 'Spending by category']);
  });

  it("reads the six months' expenses, ending with the selected month", async () => {
    await openReports(twoMonths);

    expect(
      await screen.findByRole('image', {
        name: new RegExp(
          `^Spending trend, .*; ${formatMonthName(PREVIOUS)} Rs 2,500; ${formatMonthName(
            CURRENT,
          )} Rs 10,000\.$`,
        ),
      }),
    ).toBeOnTheScreen();
  });

  it('follows the selected month', async () => {
    await openReports(twoMonths);
    await screen.findByText('Spending trend');

    await press('Previous month');

    expect(
      await screen.findByRole('image', {
        name: new RegExp(`^Spending trend, .*; ${formatMonthName(PREVIOUS)} Rs 2,500\.$`),
      }),
    ).toBeOnTheScreen();
  });

  it('is not shown in the Week view', async () => {
    await openReports(twoMonths);
    await screen.findByText('Spending trend');

    await pressTab('Week');

    await screen.findByLabelText('Expenses, 10,000 rupees');
    expect(screen.queryByText('Spending trend')).toBeNull();
    expect(screen.queryByRole('image', { name: /^Spending trend/ })).toBeNull();
  });

  it('is hidden with the rest when the selected month has no transactions (N2)', async () => {
    await openReports(async (db) => {
      await add(db, 'expense', 'Shopping', 250000, `${PREVIOUS}-15`);
    });

    expect(await screen.findByText('No transactions in this period')).toBeOnTheScreen();
    expect(screen.queryByText('Spending trend')).toBeNull();
  });
});
