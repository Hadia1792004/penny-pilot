import { screen } from 'expo-router/testing-library';

import type { DbClient } from '@/db/client';
import { createTransaction } from '@/features/transactions/services/transactionService';
import { formatShortDate, todayKey } from '@/lib/dates';
import { renderApp } from '@/test/renderApp';

/** Transactions opened from a Reports category (TC-REP-08, D-89) through its route parameters. */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const TODAY = todayKey();
let foodId = 0;

async function seed(db: DbClient) {
  const ids = await db.getAll<{ id: number; name: string }>(
    "SELECT id, name FROM categories WHERE name IN ('Food & Groceries', 'Shopping')",
  );
  const id = (name: string) => ids.find((row) => row.name === name)?.id ?? 0;
  foodId = id('Food & Groceries');
  for (const [name, amountMinor] of [
    ['Food & Groceries', 120000],
    ['Shopping', 450000],
  ] as const) {
    await createTransaction(db, {
      type: 'expense',
      amountMinor,
      date: TODAY,
      note: null,
      categoryId: id(name),
    });
  }
}

const expenseRows = () => screen.queryAllByRole('button', { name: /^Expense, / });

describe('Transactions from a Reports link', () => {
  it('applies the category and the period from the link', async () => {
    // The category id is only known after seeding, so the first render opens the plain tab.
    await renderApp({ initialUrl: '/transactions', setup: seed });
    await screen.findByRole('button', { name: /^Expense, 4,500 rupees/ });
    screen.unmount();

    await renderApp({
      initialUrl: `/transactions?categoryId=${foodId}&start=${TODAY}&end=${TODAY}`,
      setup: seed,
    });

    expect(
      await screen.findByRole('button', { name: 'Remove filter: Food & Groceries' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: `Remove filter: ${formatShortDate(TODAY)} – ${formatShortDate(TODAY)}`,
      }),
    ).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: /^Expense, 1,200 rupees/ })).toBeOnTheScreen();
    expect(expenseRows()).toHaveLength(1);
    // The parameters are cleared once applied.
    expect(screen).toHavePathname('/transactions');
    expect(screen).toHaveSearchParams({});
  });

  it.each([
    'categoryId=food&start=2026-11-01&end=2026-11-15',
    'categoryId=1&start=2026-02-30&end=2026-03-01',
    'categoryId=1&start=2026-11-15&end=2026-11-01',
    'categoryId=1',
  ])('ignores the malformed link ?%s', async (query) => {
    await renderApp({ initialUrl: `/transactions?${query}`, setup: seed });

    expect(await screen.findByRole('button', { name: /^Expense, 4,500 rupees/ })).toBeOnTheScreen();
    expect(expenseRows()).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /^Remove filter/ })).toBeNull();
    expect(screen).toHaveSearchParams({});
  });
});
