import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { AppState } from 'react-native';

import type { DbClient } from '@/db/client';
import { setBudget } from '@/features/budgets/services/budgetService';
import { createTransaction } from '@/features/transactions/services/transactionService';
import { addDays, monthKey, monthRange, todayKey } from '@/lib/dates';
import { MINUS_SIGN } from '@/lib/money';
import { renderApp } from '@/test/renderApp';

/** Home on a real database (UI_UX_AND_BRANDING.md §5.3, FR-DSH-01–07, TC-DSH). */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const TODAY = todayKey();
/** A date in the previous calendar month (for "this month" totals). */
const LAST_MONTH = addDays(monthRange(new Date()).start, -1);

let db: DbClient;

async function id(name: string) {
  return (await db.getFirst<{ id: number }>('SELECT id FROM categories WHERE name = ?', [name]))
    ?.id;
}

async function add(values: Record<string, unknown>) {
  return createTransaction(db, {
    type: 'expense',
    amountMinor: 100,
    categoryId: await id('Food & Groceries'),
    date: TODAY,
    note: null,
    ...values,
  });
}

/** Renders Home after `seed` has written transactions. */
async function openHome(seed: () => Promise<unknown> = async () => {}) {
  await renderApp({
    initialUrl: '/',
    setup: async (client) => {
      db = client;
      await seed();
    },
  });
  await screen.findByLabelText(/^Available balance/);
}

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Home', () => {
  it('shows the balance and this month’s totals worked by hand (TC-DSH-02)', async () => {
    await openHome(async () => {
      await add({ type: 'income', amountMinor: 5000000, categoryId: await id('Salary') });
      await add({ amountMinor: 125050 });
      await add({ amountMinor: 300000, date: LAST_MONTH });
    });

    expect(screen.getByLabelText('Available balance, 45,749.50 rupees')).toBeOnTheScreen();
    expect(screen.getByText('Rs 45,749.50')).toBeOnTheScreen();
    expect(screen.getByLabelText('Income, 50,000 rupees')).toBeOnTheScreen();
    expect(screen.getByLabelText('Expenses, 1,250.50 rupees')).toBeOnTheScreen();
  });

  it('shows a negative balance with the U+2212 minus (TC-DSH-03)', async () => {
    await openHome(async () => {
      await add({ type: 'income', amountMinor: 100000, categoryId: await id('Salary') });
      await add({ amountMinor: 150000 });
    });

    expect(screen.getByText(`${MINUS_SIGN}Rs 500`)).toBeOnTheScreen();
  });

  it('lists exactly the 5 most recent transactions, newest first (TC-DSH-04)', async () => {
    await openHome(async () => {
      for (let day = 7; day >= 1; day -= 1) {
        await add({ amountMinor: day * 100, date: addDays(TODAY, -day), note: `Day ${day}` });
      }
    });

    const notes = screen.getAllByText(/^Day \d$/).map((text) => text.props.children);
    expect(notes).toEqual(['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5']);
  });

  it('shows the date when a transaction has no note', async () => {
    await openHome(async () => {
      await add({ date: TODAY });
      await add({ date: addDays(TODAY, -1) });
    });

    expect(screen.getByText('Today')).toBeOnTheScreen();
    expect(screen.getByText('Yesterday')).toBeOnTheScreen();
  });

  it('opens Edit Transaction from a row, and Home updates after the edit (TC-DSH-06)', async () => {
    let transactionId = 0;
    await openHome(async () => {
      transactionId = await add({ amountMinor: 125000, note: 'Lunch' });
    });
    expect(screen.getByLabelText('Expenses, 1,250 rupees')).toBeOnTheScreen();

    await press(/Lunch/);
    expect(screen).toHavePathname(`/transaction/${transactionId}`);
    await screen.findByRole('button', { name: 'Food & Groceries' });
    await act(async () => {
      await fireEvent.changeText(screen.getByLabelText('Amount in rupees'), '2000');
    });
    await press('Save');

    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(await screen.findByLabelText('Expenses, 2,000 rupees')).toBeOnTheScreen();
    expect(screen.getByLabelText('Available balance, minus 2,000 rupees')).toBeOnTheScreen();
  });

  it('"See all" opens Transactions and the budget prompt opens Budgets', async () => {
    await openHome(() => add({}));

    await press('See all');
    expect(screen).toHavePathname('/transactions');

    await act(async () => {
      await fireEvent.press(screen.getByLabelText(/^Home, tab/));
    });
    expect(screen.getByText('Set a monthly budget')).toBeOnTheScreen();
    await press('Go to Budgets');
    expect(screen).toHavePathname('/budgets');
  });

  it('re-reads the figures when the app returns to the foreground (§5.1)', async () => {
    // Every listener hears the change (data refresh and sync both listen, D-122).
    const listeners: ((state: string) => void)[] = [];
    const onChange = (state: string) => listeners.forEach((listener) => listener(state));
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      listeners.push(listener as (state: string) => void);
      return { remove: () => {} };
    });
    await openHome();
    expect(screen.getByLabelText('Available balance, 0 rupees')).toBeOnTheScreen();

    // Written while the app is in the background (e.g. by another part of the app).
    await add({ type: 'income', amountMinor: 70000, categoryId: await id('Salary') });
    await act(async () => onChange('background'));
    await act(async () => onChange('active'));

    expect(await screen.findByLabelText('Available balance, 700 rupees')).toBeOnTheScreen();
  });

  it('shows placeholders and Try again when the figures cannot be loaded (§5.3)', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    await renderApp({
      initialUrl: '/',
      setup: async (client) => {
        db = client;
        // Break the totals query, as a damaged database would.
        await client.exec('ALTER TABLE transactions RENAME TO transactions_broken');
      },
    });

    expect(await screen.findByText("Couldn't load your figures.")).toBeOnTheScreen();
    expect(screen.getByLabelText('Loading')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Available balance/)).toBeNull();
    expect(consoleError).toHaveBeenCalledWith('Home could not be loaded.', expect.anything());

    await db.exec('ALTER TABLE transactions_broken RENAME TO transactions');
    await press('Try again');

    expect(await screen.findByLabelText(/^Available balance/)).toBeOnTheScreen();
    expect(screen.queryByText("Couldn't load your figures.")).toBeNull();
  });
});

describe('Home budget snapshot (FR-DSH-04, D-84)', () => {
  const overall = (amountMinor: number) =>
    setBudget(
      db,
      { categoryId: null, amountMinor },
      { now: new Date().toISOString(), month: monthKey(new Date()) },
    );

  it('shows Rs 8,500 of Rs 10,000, 85 %, Warning and opens Budgets (TC-DSH-05)', async () => {
    await openHome(async () => {
      await overall(1000000);
      await add({ amountMinor: 850000 });
    });

    const card = await screen.findByRole('button', {
      name: 'Monthly budget, 8,500 rupees of 10,000 rupees, 85 percent, Warning',
    });
    expect(screen.getByText('Rs 8,500 of Rs 10,000')).toBeOnTheScreen();
    expect(screen.getByText('85%')).toBeOnTheScreen();
    expect(screen.getByText('Warning')).toBeOnTheScreen();
    expect(screen.queryByText('Set a monthly budget')).toBeNull();

    await act(async () => {
      await fireEvent.press(card);
    });
    expect(screen).toHavePathname('/budgets');
  });

  it('shows the snapshot after a budget is set on the Budgets tab', async () => {
    await openHome(() => add({ amountMinor: 500000 }));
    expect(screen.getByText('Set a monthly budget')).toBeOnTheScreen();

    await press('Go to Budgets');
    await screen.findByRole('button', { name: 'Set overall budget' });
    await press('Set overall budget');
    await act(async () => {
      await fireEvent.changeText(screen.getByLabelText('Monthly limit (Rs)'), '20000');
    });
    await press('Save');
    await screen.findByText('Budget saved');

    await act(async () => {
      await fireEvent.press(screen.getByLabelText(/^Home, tab/));
    });
    expect(
      await screen.findByRole('button', {
        name: 'Monthly budget, 5,000 rupees of 20,000 rupees, 25 percent, On track',
      }),
    ).toBeOnTheScreen();
  });
});
