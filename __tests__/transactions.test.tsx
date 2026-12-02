import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';

import type { DbClient } from '@/db/client';
import * as transactionService from '@/features/transactions/services/transactionService';
import { addDays, formatShortDate, monthRange, todayKey } from '@/lib/dates';
import { formatMinor, formatSignedMinor } from '@/lib/money';
import { touchEvent } from '@/test/press';
import { renderApp } from '@/test/renderApp';
import { opacity } from '@/theme';

/**
 * Transaction history (UI_UX_AND_BRANDING.md §5.5, FR-HIS-01–08, TC-HIS-01–11, D-66) on a real
 * database. The native date picker does not exist in Jest; `open` is replaced to answer it.
 */

jest.mock('@react-native-community/datetimepicker', () => ({
  DateTimePickerAndroid: { open: jest.fn(), dismiss: jest.fn() },
}));

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const openPicker = jest.mocked(DateTimePickerAndroid.open);
const TODAY = todayKey();
const YESTERDAY = addDays(TODAY, -1);
const MONTH_START = monthRange(new Date()).start;
/** Always in the previous calendar month, whatever today is. */
const LAST_MONTH = addDays(MONTH_START, -20);

let db: DbClient;

async function categoryId(name: string): Promise<number> {
  const row = await db.getFirst<{ id: number }>('SELECT id FROM categories WHERE name = ?', [name]);
  if (!row) throw new Error(`No category ${name}`);
  return row.id;
}

/**
 * Five transactions: two today, two yesterday, one last month.
 * Today: −Rs 450 − Rs 300 = −Rs 750. Yesterday: +Rs 50,000 − Rs 1,200 = +Rs 48,800.
 */
async function seed(client: DbClient) {
  db = client;
  const add = async (values: Record<string, unknown>, category: string) =>
    transactionService.createTransaction(client, {
      type: 'expense',
      note: null,
      ...values,
      categoryId: await categoryId(category),
    });
  await add({ amountMinor: 250000, date: LAST_MONTH }, 'Education');
  await add({ amountMinor: 120000, date: YESTERDAY, note: 'uber eats lunch' }, 'Food & Groceries');
  await add({ type: 'income', amountMinor: 5000000, date: YESTERDAY, note: 'Salary' }, 'Salary');
  await add({ amountMinor: 30000, date: TODAY, note: 'Uber to campus' }, 'Transportation');
  await add({ amountMinor: 45000, date: TODAY, note: 'Lunch at office' }, 'Food & Groceries');
}

async function openHistory(setup: (client: DbClient) => Promise<void> = seed) {
  await renderApp({ initialUrl: '/transactions', setup });
  await screen.findByLabelText('Search transactions');
}

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

/** The spoken labels of the transaction rows, top to bottom. */
const rowLabels = () =>
  screen
    .queryAllByRole('button', { name: /rupees/ })
    .map((row) => String(row.props.accessibilityLabel));

/** The notes (or date) shown under the category name, top to bottom. */
const notesShown = () =>
  rowLabels().map((label) => label.split(', ').slice(3).join(', ') || '(no note)');

async function applyFilters(choose: () => Promise<void>) {
  await press('Filter and sort');
  await screen.findByRole('header', { name: 'Filter and sort' });
  await choose();
  await press('Apply');
}

const type = async (text: string) => {
  await act(async () => {
    await fireEvent.changeText(screen.getByLabelText('Search transactions'), text);
  });
};

beforeEach(() => {
  openPicker.mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Transactions history', () => {
  it('groups by date, newest first, with each day’s net and a summary (TC-HIS-01)', async () => {
    await openHistory();

    expect(screen.getByRole('header', { name: `Today ${formatSignedMinor(-75000)}` })).toBeTruthy();
    expect(
      screen.getByRole('header', { name: `Yesterday ${formatSignedMinor(4880000)}` }),
    ).toBeTruthy();
    expect(notesShown().slice(0, 4)).toEqual([
      'Lunch at office',
      'Uber to campus',
      'Salary',
      'uber eats lunch',
    ]);
    expect(
      screen.getByText(
        `5 transactions · Income ${formatMinor(5000000)} · Expenses ${formatMinor(445000)}`,
      ),
    ).toBeOnTheScreen();
  });

  it('opens Edit Transaction when a row is tapped (FR-TXN-07)', async () => {
    await openHistory();

    await press(/Lunch at office/);

    expect(screen).toHavePathname(expect.stringMatching(/^\/transaction\/\d+$/) as never);
  });

  it('searches notes and category names after a short pause (TC-HIS-02, TC-HIS-03)', async () => {
    await openHistory();

    await type('uber');
    await waitFor(() => expect(notesShown()).toEqual(['Uber to campus', 'uber eats lunch']));
    expect(
      screen.getByText(
        `2 transactions · Income ${formatMinor(0)} · Expenses ${formatMinor(150000)}`,
      ),
    ).toBeOnTheScreen();

    await type('Educ');
    await waitFor(() => expect(rowLabels()).toHaveLength(1));
    expect(rowLabels()[0]).toMatch(/Education/);
  });

  it('filters by type and shows a removable chip and the badge (TC-HIS-04)', async () => {
    await openHistory();

    await applyFilters(async () => {
      await act(async () => {
        await fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
      });
    });

    await waitFor(() => expect(notesShown()).toEqual(['Salary']));
    expect(screen.getByRole('button', { name: 'Filter and sort, 1 active' })).toBeOnTheScreen();

    await press('Remove filter: Income');
    await waitFor(() => expect(rowLabels()).toHaveLength(5));
    expect(screen.getByRole('button', { name: 'Filter and sort' })).toBeOnTheScreen();
  });

  it('filters by several categories (TC-HIS-05)', async () => {
    await openHistory();

    await applyFilters(async () => {
      await press('Food & Groceries');
      await press('Transportation');
    });

    await waitFor(() =>
      expect(notesShown()).toEqual(['Lunch at office', 'Uber to campus', 'uber eats lunch']),
    );
    expect(screen.getByRole('button', { name: 'Filter and sort, 2 active' })).toBeOnTheScreen();
  });

  it('filters last month (TC-HIS-06)', async () => {
    await openHistory();

    await applyFilters(() => press('Last month'));

    await waitFor(() => expect(rowLabels().some((label) => /Education/.test(label))).toBe(true));
    expect(notesShown()).not.toContain('Lunch at office');
    expect(screen.getByRole('button', { name: 'Remove filter: Last month' })).toBeOnTheScreen();
  });

  it('the custom-range date fields show the pressed state (D-133)', async () => {
    await openHistory();
    await press('Filter and sort');
    await press('Custom');
    const start = () =>
      screen.getByRole('button', { name: `Start date, ${formatShortDate(MONTH_START)}` });

    await fireEvent(start(), 'responderGrant', touchEvent());
    expect(StyleSheet.flatten(start().props.style).opacity).toBe(opacity.pressed);
    await fireEvent(start(), 'responderRelease', touchEvent());
    // Pressable keeps the pressed state for its minimum press duration.
    await waitFor(() => expect(StyleSheet.flatten(start().props.style).opacity).toBeUndefined());
  });

  it('disables Apply for a custom range that ends before it starts (TC-HIS-07)', async () => {
    await openHistory();
    await press('Filter and sort');

    await press('Custom');
    expect(
      screen.getByRole('button', { name: `Start date, ${formatShortDate(MONTH_START)}` }),
    ).toBeOnTheScreen();
    await press(`End date, ${formatShortDate(TODAY)}`);
    const options = openPicker.mock.calls.at(-1)?.[0];
    expect(options?.minimumDate?.getFullYear()).toBe(2000);
    await act(async () => {
      options?.onChange?.(
        { type: 'set', nativeEvent: { timestamp: 0, utcOffset: 0 } },
        new Date(`${LAST_MONTH}T12:00:00`),
      );
    });

    expect(screen.getByText('Start date must be before end date')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Apply' })).toBeDisabled();
  });

  it('applies a valid custom range and shows it as a chip', async () => {
    await openHistory();

    await applyFilters(async () => {
      await press('Custom');
      await press(`Start date, ${formatShortDate(MONTH_START)}`);
      const options = openPicker.mock.calls.at(-1)?.[0];
      await act(async () => {
        options?.onChange?.(
          { type: 'set', nativeEvent: { timestamp: 0, utcOffset: 0 } },
          new Date(`${LAST_MONTH}T12:00:00`),
        );
      });
    });

    await waitFor(() => expect(rowLabels()).toHaveLength(5));
    expect(
      screen.getByRole('button', {
        name: `Remove filter: ${formatShortDate(LAST_MONTH)} – ${formatShortDate(TODAY)}`,
      }),
    ).toBeOnTheScreen();
  });

  it('sorts by highest amount as one list with the date on each row (TC-HIS-08, D-66)', async () => {
    await openHistory();

    await applyFilters(() => press('Highest amount'));

    await waitFor(() => expect(rowLabels()[0]).toMatch(/^Income, 50,000 rupees/));
    expect(rowLabels().map((label) => label.split(', ')[1])).toEqual([
      '50,000 rupees',
      '2,500 rupees',
      '1,200 rupees',
      '450 rupees',
      '300 rupees',
    ]);
    expect(rowLabels()[0]).toMatch(/Yesterday · Salary$/);
    expect(screen.queryByRole('header', { name: /^Today/ })).toBeNull();
  });

  it('combines search, type, category and sort (TC-HIS-09)', async () => {
    await openHistory();

    await applyFilters(async () => {
      await act(async () => {
        await fireEvent.press(screen.getByRole('tab', { name: 'Expense' }));
      });
      await press('Food & Groceries');
      await press('Oldest');
    });
    await type('lunch');

    await waitFor(() => expect(notesShown()).toEqual(['uber eats lunch', 'Lunch at office']));
  });

  it('Clear all restores the default view, search included (TC-HIS-10)', async () => {
    await openHistory();
    await applyFilters(() => press('Last month'));
    await type('zzz');
    await screen.findByText('No transactions match your search or filters');

    await press('Clear all');

    await waitFor(() => expect(rowLabels()).toHaveLength(5));
    expect(screen.getByLabelText('Search transactions').props.value).toBe('');
    expect(screen.queryByRole('button', { name: /^Remove filter/ })).toBeNull();
  });

  it('shows "no matches" with Clear filters when nothing matches (TC-HIS-11)', async () => {
    await openHistory();

    await type('zzz');

    expect(
      await screen.findByText('No transactions match your search or filters'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Try a different search, or clear the filters.')).toBeOnTheScreen();
    await press('Clear filters');
    await waitFor(() => expect(rowLabels()).toHaveLength(5));
  });

  it('unselects a category on a second tap, and Reset returns the draft to the default', async () => {
    await openHistory();

    await applyFilters(async () => {
      await press('Food & Groceries');
      expect(screen.getByRole('button', { name: 'Food & Groceries' })).toBeSelected();
      await press('Food & Groceries');
      expect(screen.getByRole('button', { name: 'Food & Groceries' })).not.toBeSelected();
      await press('Last month');
      await press('Highest amount');
      await press('Reset');
      expect(screen.getByRole('button', { name: 'All time' })).toBeSelected();
      expect(screen.getByRole('button', { name: 'Newest' })).toBeSelected();
    });

    await waitFor(() => expect(rowLabels()).toHaveLength(5));
    expect(screen.queryByRole('button', { name: /^Remove filter/ })).toBeNull();
  });

  it('marks archived categories in the filter sheet', async () => {
    await openHistory(async (client) => {
      await seed(client);
      await client.run("UPDATE categories SET is_archived = 1 WHERE name = 'Shopping'");
    });

    await press('Filter and sort');

    expect(screen.getByRole('button', { name: 'Shopping (archived)' })).toBeOnTheScreen();
  });

  it('builds 20 rows at once in a long history, not the default 10 (P4-PERF-2)', async () => {
    // One day with 30 expenses; Jest has no layout, so only the first batch is built.
    await openHistory(async (client) => {
      db = client;
      const food = await categoryId('Food & Groceries');
      for (let i = 1; i <= 30; i += 1) {
        await transactionService.createTransaction(client, {
          type: 'expense',
          amountMinor: i * 100,
          date: TODAY,
          note: `Row ${i}`,
          categoryId: food,
        });
      }
    });

    expect(screen.getByRole('header', { name: `Today ${formatSignedMinor(-46500)}` })).toBeTruthy();
    // The day header is one of the 20 list items built at once.
    expect(rowLabels()).toHaveLength(19);
  });

  it('shows the day headers again after sorting by amount and back (P4-PERF-2)', async () => {
    await openHistory();

    await applyFilters(() => press('Highest amount'));
    await waitFor(() => expect(screen.queryByRole('header', { name: /^Today/ })).toBeNull());

    await applyFilters(() => press('Newest'));
    expect(
      await screen.findByRole('header', { name: `Today ${formatSignedMinor(-75000)}` }),
    ).toBeTruthy();
    expect(
      screen.getByRole('header', { name: `Yesterday ${formatSignedMinor(4880000)}` }),
    ).toBeTruthy();
    // Back in date order, rows show the note alone again, without the date prefix.
    expect(notesShown().slice(0, 2)).toEqual(['Lunch at office', 'Uber to campus']);
  });

  it('shows Try again when the history cannot be loaded, and recovers', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(transactionService, 'loadHistory').mockRejectedValueOnce(new Error('disk I/O'));
    await renderApp({ initialUrl: '/transactions', setup: seed });

    expect(await screen.findByText("Couldn't load your transactions.")).toBeOnTheScreen();
    await press('Try again');
    expect(await screen.findByLabelText('Search transactions')).toBeOnTheScreen();
  });
});
