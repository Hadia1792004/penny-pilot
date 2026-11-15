import { screen } from 'expo-router/testing-library';

import type { DbClient } from '@/db/client';
import { createTransaction } from '@/features/transactions/services/transactionService';
import { todayKey } from '@/lib/dates';
import { renderApp } from '@/test/renderApp';

/** Reports empty states (§5.7, TC-REP-06, FR-REP-07): no data, and income without expenses. */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

async function salaryToday(db: DbClient) {
  const row = await db.getFirst<{ id: number }>("SELECT id FROM categories WHERE name = 'Salary'");
  if (!row) throw new Error('No Salary category');
  await createTransaction(db, {
    type: 'income',
    amountMinor: 1200000,
    date: todayKey(),
    note: null,
    categoryId: row.id,
  });
}

describe('Reports empty states', () => {
  it('says "No transactions in this period" for a period without data', async () => {
    await renderApp({ initialUrl: '/reports' });

    expect(await screen.findByText('No transactions in this period')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Income, /)).toBeNull();
    expect(screen.queryByRole('image')).toBeNull();
  });

  it('says "No expenses in this period" when there is only income', async () => {
    await renderApp({ initialUrl: '/reports', setup: salaryToday });

    expect(await screen.findByLabelText('Income, 12,000 rupees')).toBeOnTheScreen();
    expect(screen.getByText('No expenses in this period')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/percent of expenses$/)).toBeNull();
  });
});
