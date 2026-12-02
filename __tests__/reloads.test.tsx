import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { AppState } from 'react-native';

import * as budgetService from '@/features/budgets/services/budgetService';
import * as reportService from '@/features/reports/services/reportService';
import * as transactionService from '@/features/transactions/services/transactionService';
import { todayKey } from '@/lib/dates';
import { renderApp } from '@/test/renderApp';

/**
 * PERF-3 (NFR-17, D-102, D-103; TC-NFR-07): after one committed save, edit or delete — and when
 * the app returns to the foreground — each open data screen reloads exactly once
 * (APP_ARCHITECTURE.md §5.1), never twice and never in a loop.
 */

// Rendering the full router and visiting every tab takes a while.
jest.setTimeout(60_000);

type Counts = { home: number; transactions: number; budgets: number; reports: number };

let spies: Record<keyof Counts, jest.SpyInstance>;
// Every listener hears the change (data refresh and sync both listen, D-122).
let appStateListeners: ((state: string) => void)[] = [];
const onAppState = (state: string) => appStateListeners.forEach((listener) => listener(state));

const counts = (): Counts => ({
  home: spies.home.mock.calls.length,
  transactions: spies.transactions.mock.calls.length,
  budgets: spies.budgets.mock.calls.length,
  reports: spies.reports.mock.calls.length,
});

/**
 * Lets pending loads finish until the counts stop changing (a reload loop never settles).
 * `renderRouter` uses fake timers, so the clock is advanced instead of waited for.
 */
async function settle(): Promise<Counts> {
  let previous = counts();
  for (let quiet = 0, rounds = 0; quiet < 3; rounds += 1) {
    if (rounds > 50) throw new Error('The loaders never stopped being called');
    await act(async () => {
      await jest.advanceTimersByTimeAsync(10);
    });
    const now = counts();
    quiet = JSON.stringify(now) === JSON.stringify(previous) ? quiet + 1 : 0;
    previous = now;
  }
  return previous;
}

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

const openTab = async (tab: string) => {
  await act(async () => {
    await fireEvent.press(screen.getByLabelText(new RegExp(`^${tab}, tab`)));
  });
};

/** One more call of every loader since `before`. */
const oneEach = (before: Counts): Counts => ({
  home: before.home + 1,
  transactions: before.transactions + 1,
  budgets: before.budgets + 1,
  reports: before.reports + 1,
});

beforeEach(async () => {
  appStateListeners = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    appStateListeners.push(listener as (state: string) => void);
    return { remove: () => {} };
  });
  spies = {
    home: jest.spyOn(transactionService, 'loadDashboard'),
    transactions: jest.spyOn(transactionService, 'loadHistory'),
    budgets: jest.spyOn(budgetService, 'loadBudgetMonth'),
    reports: jest.spyOn(reportService, 'loadReport'),
  };
  await renderApp({
    initialUrl: '/',
    setup: async (client) => {
      const food = await client.getFirst<{ id: number }>(
        "SELECT id FROM categories WHERE default_key = 'food_groceries'",
      );
      await transactionService.createTransaction(client, {
        type: 'expense',
        amountMinor: 45000,
        categoryId: food?.id,
        date: todayKey(),
        note: 'Reload row',
      });
    },
  });
  await screen.findByLabelText(/^Available balance/);
  // Every data tab stays mounted once visited, so all four reload after a write.
  for (const tab of ['Transactions', 'Budgets', 'Reports', 'Home']) await openTab(tab);
  const opened = await settle();
  expect(Object.values(opened).every((n) => n > 0)).toBe(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('reloads after a write (PERF-3)', () => {
  it('adding a transaction reloads each open data screen exactly once', async () => {
    const before = counts();

    await press('Add transaction');
    await act(async () => {
      await fireEvent.changeText(await screen.findByLabelText('Amount in rupees'), '100');
    });
    await press('Food & Groceries');
    await press('Save');
    await waitFor(() => expect(screen.getByText('Transaction saved')).toBeOnTheScreen());

    expect(await settle()).toEqual(oneEach(before));
  });

  it('editing a transaction reloads each open data screen exactly once', async () => {
    await press(/Reload row/);
    await screen.findByLabelText('Amount in rupees');
    const before = await settle();

    await act(async () => {
      await fireEvent.changeText(screen.getByLabelText('Amount in rupees'), '777');
    });
    await press('Save');
    await waitFor(() => expect(screen.getByText('Transaction saved')).toBeOnTheScreen());

    expect(await settle()).toEqual(oneEach(before));
  });

  it('deleting a transaction reloads each open data screen exactly once', async () => {
    await press(/Reload row/);
    await screen.findByLabelText('Amount in rupees');
    const before = await settle();

    await press('Delete transaction');
    await press(/^Delete$/);
    await waitFor(() => expect(screen.getByText('Transaction deleted')).toBeOnTheScreen());

    expect(await settle()).toEqual(oneEach(before));
  });

  it('returning to the foreground reloads each open data screen exactly once', async () => {
    const before = counts();

    await act(async () => onAppState('background'));
    await act(async () => onAppState('active'));

    expect(await settle()).toEqual(oneEach(before));
  });

  it('opening and closing Add Transaction without saving reloads nothing', async () => {
    const before = counts();

    await press('Add transaction');
    await screen.findByLabelText('Amount in rupees');
    await press('Close');

    expect(await settle()).toEqual(before);
  });
});
