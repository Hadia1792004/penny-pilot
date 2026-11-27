import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';

import type { DbClient } from '@/db/client';
import { SAVE_FAILED_MESSAGE } from '@/features/transactions/components/TransactionForm';
import { createTransaction } from '@/features/transactions/services/transactionService';
import { addDays, todayKey } from '@/lib/dates';
import { touchEvent } from '@/test/press';
import { renderApp } from '@/test/renderApp';
import { opacity } from '@/theme';

/**
 * Add and Edit Transaction on a real database (UI_UX_AND_BRANDING.md §5.4; TC-TXN-01–11).
 * The native date picker does not exist in Jest; `open` is replaced to inspect and answer it.
 */

jest.mock('@react-native-community/datetimepicker', () => ({
  DateTimePickerAndroid: { open: jest.fn(), dismiss: jest.fn() },
}));

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const openPicker = jest.mocked(DateTimePickerAndroid.open);
const TODAY = todayKey();
const YESTERDAY = addDays(TODAY, -1);

let db: DbClient;
const keepDb = async (client: DbClient) => {
  db = client;
};

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

const type = async (label: string, text: string) => {
  await act(async () => {
    await fireEvent.changeText(screen.getByLabelText(label), text);
  });
};

const selectedCategories = () =>
  screen
    .getAllByRole('button')
    .filter((button) => button.props.accessibilityState?.selected)
    .map((button) => button.props.accessibilityLabel);

const categoryId = async (name: string) =>
  (await db.getFirst<{ id: number }>('SELECT id FROM categories WHERE name = ?', [name]))?.id ?? 0;

const rows = () =>
  db.getAll<Record<string, unknown>>(
    'SELECT type, amount_minor, category_id, date, note FROM transactions ORDER BY id',
  );

/** Opens Add Transaction and waits for the categories from the database. */
async function openAdd() {
  await renderApp({ initialUrl: '/transaction/new', setup: keepDb });
  await screen.findByRole('button', { name: 'Food & Groceries' });
}

/** Adds a transaction through the service, then opens it in Edit Transaction. */
async function openEdit(values: Record<string, unknown>) {
  let id = 0;
  await renderApp({
    initialUrl: '/transaction/1',
    setup: async (client) => {
      db = client;
      const food = await categoryId('Food & Groceries');
      id = await createTransaction(client, {
        type: 'expense',
        amountMinor: 125000,
        categoryId: food,
        date: TODAY,
        note: 'Lunch with friends',
        ...values,
      });
    },
  });
  expect(id).toBe(1);
  await screen.findByLabelText('Amount in rupees');
}

beforeEach(() => {
  openPicker.mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Add Transaction', () => {
  it('opens as Expense with today and the 9 active expense categories (TC-TXN-01)', async () => {
    await openAdd();

    expect(screen.getByRole('tab', { name: 'Expense' })).toBeSelected();
    expect(screen.getByLabelText('Date, Today')).toBeOnTheScreen();
    for (const name of ['Food & Groceries', 'Transportation', 'Other Expense']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    expect(screen.queryByRole('button', { name: 'Salary' })).toBeNull();
    expect(screen.getByText('0/200')).toBeOnTheScreen();
  });

  it('the date field shows the pressed state like the other rows (D-133)', async () => {
    await openAdd();
    const date = () => screen.getByRole('button', { name: 'Date, Today' });
    const dateOpacity = () => StyleSheet.flatten(date().props.style).opacity;

    await fireEvent(date(), 'responderGrant', touchEvent());
    expect(dateOpacity()).toBe(opacity.pressed);
    await fireEvent(date(), 'responderRelease', touchEvent());
    // Pressable keeps the pressed state for its minimum press duration.
    await waitFor(() => expect(dateOpacity()).toBeUndefined());
  });

  it('formats the amount while typing and counts note characters', async () => {
    await openAdd();

    await type('Amount in rupees', '1250.5');
    await type('Note', 'Lunch');

    expect(screen.getByLabelText('Amount in rupees').props.value).toBe('1,250.5');
    expect(screen.getByText('5/200')).toBeOnTheScreen();
  });

  it('Save with nothing entered shows the field messages and saves nothing (TC-VAL-01, 09)', async () => {
    await openAdd();

    await press('Save');

    expect(await screen.findByText('Enter an amount.')).toBeOnTheScreen();
    expect(screen.getByText('Choose a category.')).toBeOnTheScreen();
    expect(screen).toHavePathname('/transaction/new');
    await expect(rows()).resolves.toEqual([]);
  });

  it('stops typing after two decimals (TC-VAL-05: "input stops")', async () => {
    await openAdd();

    await type('Amount in rupees', '12.345');

    expect(screen.getByLabelText('Amount in rupees').props.value).toBe('12.34');
  });

  it.each([
    ['0', 'Amount must be more than Rs 0.'],
    ['100000000', "Amount can't be more than Rs 99,999,999.99."],
  ])('rejects the amount %p with "%s"', async (amount, message) => {
    await openAdd();
    await type('Amount in rupees', amount);
    await press('Food & Groceries');

    await press('Save');

    expect(await screen.findByText(message)).toBeOnTheScreen();
    await expect(rows()).resolves.toEqual([]);
  });

  it('saves an income, shows a toast and closes (TC-TXN-02, TC-TXN-10)', async () => {
    await openAdd();
    await act(async () => {
      await fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    });
    await screen.findByRole('button', { name: 'Salary' });
    await type('Amount in rupees', '25000');
    await press('Salary');
    await type('Note', '  November salary ');

    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(screen.getByText('Transaction saved')).toBeOnTheScreen();
    await expect(rows()).resolves.toEqual([
      {
        type: 'income',
        amount_minor: 2500000,
        category_id: await categoryId('Salary'),
        date: TODAY,
        note: 'November salary',
      },
    ]);
  });

  it('picks yesterday (max today, min 1 Jan 2000) and stores no note as NULL (TC-TXN-03)', async () => {
    await openAdd();
    await type('Amount in rupees', '450');
    await press('Transportation');

    await press('Date, Today');
    const options = openPicker.mock.calls[0]?.[0];
    expect(options?.mode).toBe('date');
    expect(options?.minimumDate?.getFullYear()).toBe(2000);
    expect(options?.maximumDate?.getTime() ?? Infinity).toBeLessThanOrEqual(Date.now());
    await act(async () => {
      options?.onChange?.(
        { type: 'set', nativeEvent: { timestamp: 0, utcOffset: 0 } },
        new Date(`${YESTERDAY}T12:00:00`),
      );
    });
    expect(screen.getByLabelText('Date, Yesterday')).toBeOnTheScreen();

    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/'));
    await expect(rows()).resolves.toEqual([
      expect.objectContaining({ amount_minor: 45000, date: YESTERDAY, note: null }),
    ]);
  });

  it('keeps the date when the picker is dismissed', async () => {
    await openAdd();
    await press('Date, Today');

    await act(async () => {
      openPicker.mock.calls[0]?.[0].onChange?.(
        { type: 'dismissed', nativeEvent: { timestamp: 0, utcOffset: 0 } },
        undefined,
      );
    });

    expect(screen.getByLabelText('Date, Today')).toBeOnTheScreen();
  });

  it('switching type clears the category and shows a hint (TC-TXN-04)', async () => {
    await openAdd();
    await press('Food & Groceries');
    expect(selectedCategories()).toEqual(['Food & Groceries']);

    await act(async () => {
      await fireEvent.press(screen.getByRole('tab', { name: 'Income' }));
    });

    expect(await screen.findByRole('button', { name: 'Salary' })).toBeOnTheScreen();
    expect(selectedCategories()).toEqual([]);
    expect(screen.getByText('Choose an income category')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Food & Groceries' })).toBeNull();
  });

  it('pressing Save twice saves only once', async () => {
    await openAdd();
    await type('Amount in rupees', '100');
    await press('Food & Groceries');

    await act(async () => {
      const save = screen.getByRole('button', { name: 'Save' });
      fireEvent.press(save);
      fireEvent.press(save);
    });

    await waitFor(() => expect(screen).toHavePathname('/'));
    await expect(rows()).resolves.toHaveLength(1);
  });

  it('keeps the entry and shows the specific message for a known cause (§11)', async () => {
    await openAdd();
    await type('Amount in rupees', '100');
    await press('Food & Groceries');
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    // Archived after the form loaded: the service refuses the save.
    await db.run("UPDATE categories SET is_archived = 1 WHERE name = 'Food & Groceries'");

    await press('Save');

    expect(
      await screen.findByText('This category is archived. Choose another one.'),
    ).toBeOnTheScreen();
    expect(screen).toHavePathname('/transaction/new');
    expect(screen.getByLabelText('Amount in rupees').props.value).toBe('100');
    await expect(rows()).resolves.toEqual([]);
    expect(consoleError).toHaveBeenCalledWith(
      'The transaction could not be saved.',
      { code: 'CATEGORY_ARCHIVED', detail: undefined },
      expect.objectContaining({ code: 'CATEGORY_ARCHIVED' }),
    );
  });

  it('keeps the entry and shows the §5.4 banner for an unexpected failure', async () => {
    await openAdd();
    await type('Amount in rupees', '100');
    await press('Food & Groceries');
    jest.spyOn(console, 'error').mockImplementation(() => {});
    // A damaged database: the insert fails with a raw SQLite error.
    await db.exec('ALTER TABLE transactions RENAME TO transactions_broken');

    await press('Save');

    expect(await screen.findByText(SAVE_FAILED_MESSAGE)).toBeOnTheScreen();
    expect(screen.queryByText(/no such table|SQL/i)).toBeNull();
    expect(screen.getByLabelText('Amount in rupees').props.value).toBe('100');
  });

  it('Close without changes returns to Home at once', async () => {
    await openAdd();

    await press('Close');

    expect(screen).toHavePathname('/');
  });

  it('Close with changes asks "Discard changes?" (TC-TXN-11)', async () => {
    await openAdd();
    await type('Amount in rupees', '500');

    await press('Close');
    expect(screen.getByText('Discard changes?')).toBeOnTheScreen();
    await press('Keep editing');
    expect(screen).toHavePathname('/transaction/new');
    expect(screen.getByLabelText('Amount in rupees').props.value).toBe('500');

    await press('Close');
    await press('Discard');
    expect(screen).toHavePathname('/');
    await expect(rows()).resolves.toEqual([]);
  });

  it('Manage opens Manage Categories', async () => {
    await openAdd();

    await press('Manage');

    expect(screen).toHavePathname('/categories');
  });
});

describe('Edit Transaction', () => {
  it('is filled in from the stored transaction (TC-TXN-05 layout)', async () => {
    await openEdit({});

    expect(screen.getByLabelText('Amount in rupees').props.value).toBe('1,250');
    expect(await screen.findByRole('button', { name: 'Food & Groceries' })).toBeOnTheScreen();
    expect(selectedCategories()).toEqual(['Food & Groceries']);
    expect(screen.getByLabelText('Note').props.value).toBe('Lunch with friends');
    expect(screen.getByLabelText('Date, Today')).toBeOnTheScreen();
  });

  it('shows an income transaction as Income, dated yesterday', async () => {
    await openEdit({ type: 'income', categoryId: 10, date: YESTERDAY, note: null });

    expect(screen.getByRole('tab', { name: 'Income' })).toBeSelected();
    expect(await screen.findByRole('button', { name: 'Salary' })).toBeOnTheScreen();
    expect(selectedCategories()).toEqual(['Salary']);
    expect(screen.getByLabelText('Date, Yesterday')).toBeOnTheScreen();
  });

  it('saves a changed amount and keeps the rest (TC-TXN-05)', async () => {
    await openEdit({});
    await screen.findByRole('button', { name: 'Food & Groceries' });
    await type('Amount in rupees', '500');

    await press('Save');

    await waitFor(() => expect(screen.getByText('Transaction saved')).toBeOnTheScreen());
    await expect(rows()).resolves.toEqual([
      expect.objectContaining({ amount_minor: 50000, note: 'Lunch with friends', date: TODAY }),
    ]);
  });

  it('keeps an archived category selected and saves (TC-TXN-06)', async () => {
    let food = 0;
    await renderApp({
      initialUrl: '/transaction/1',
      setup: async (client) => {
        db = client;
        food = await categoryId('Food & Groceries');
        await createTransaction(client, {
          type: 'expense',
          amountMinor: 125000,
          categoryId: food,
          date: TODAY,
          note: null,
        });
        await client.run('UPDATE categories SET is_archived = 1 WHERE id = ?', [food]);
      },
    });
    await screen.findByRole('button', { name: 'Food & Groceries' });
    expect(selectedCategories()).toEqual(['Food & Groceries']);
    await type('Amount in rupees', '990');

    await press('Save');

    await waitFor(() => expect(screen.getByText('Transaction saved')).toBeOnTheScreen());
    await expect(rows()).resolves.toEqual([
      expect.objectContaining({ amount_minor: 99000, category_id: food }),
    ]);
  });

  it('asks before deleting: Cancel keeps it, Delete removes it (TC-TXN-07, TC-TXN-08)', async () => {
    await openEdit({});

    await press('Delete transaction');
    expect(screen.getByRole('header', { name: 'Delete this transaction?' })).toBeOnTheScreen();
    expect(screen.getByText("This can't be undone.")).toBeOnTheScreen();
    await press('Cancel');
    expect(screen.queryByText('Delete this transaction?')).toBeNull();
    await expect(rows()).resolves.toHaveLength(1);

    await press('Delete transaction');
    await press(/^Delete$/);

    await waitFor(() => expect(screen.getByText('Transaction deleted')).toBeOnTheScreen());
    await expect(rows()).resolves.toEqual([]);
  });

  it('deletes without asking "Discard changes?" even after editing a field', async () => {
    await openEdit({});
    await type('Amount in rupees', '777');

    await press('Delete transaction');
    await press(/^Delete$/);

    await waitFor(() => expect(screen.getByText('Transaction deleted')).toBeOnTheScreen());
    expect(screen.queryByText('Discard changes?')).toBeNull();
  });

  it('explains when the transaction was deleted elsewhere (NOT_FOUND)', async () => {
    await openEdit({});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await db.run('DELETE FROM transactions');

    await press('Delete transaction');
    await press(/^Delete$/);

    expect(await screen.findByText('This transaction no longer exists.')).toBeOnTheScreen();
  });

  it.each(['42', 'abc', '0', '-1'])('shows "not found" for the id %p', async (id) => {
    await renderApp({ initialUrl: `/transaction/${id}` });

    expect(await screen.findByText('Transaction not found')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });
});
