import { act, fireEvent, screen } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';

import type { DbClient } from '@/db/client';
import { setBudget } from '@/features/budgets/services/budgetService';
import { monthKey } from '@/lib/dates';
import { renderApp } from '@/test/renderApp';

/** Category budgets above the overall budget show a notice but are allowed (D-22, TC-BUD-11). */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const NOTICE = 'Your category budgets add up to more than your overall budget.';

async function categoryId(db: DbClient, name: string): Promise<number> {
  const row = await db.getFirst<{ id: number }>('SELECT id FROM categories WHERE name = ?', [name]);
  if (!row) throw new Error(`No category ${name}`);
  return row.id;
}

/** Overall Rs 20,000; Food Rs 15,000 and Transportation Rs 10,000 (total Rs 25,000). */
async function seed(db: DbClient) {
  const clock = { now: new Date().toISOString(), month: monthKey(new Date()) };
  await setBudget(db, { categoryId: null, amountMinor: 2000000 }, clock);
  await setBudget(
    db,
    { categoryId: await categoryId(db, 'Food & Groceries'), amountMinor: 1500000 },
    clock,
  );
  await setBudget(
    db,
    { categoryId: await categoryId(db, 'Transportation'), amountMinor: 1000000 },
    clock,
  );
}

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Budgets over-allocation notice', () => {
  it('appears when category budgets exceed the overall budget, and saving is still allowed', async () => {
    await renderApp({ initialUrl: '/budgets', setup: seed });

    expect(await screen.findByText(NOTICE)).toBeOnTheScreen();

    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: /^Food & Groceries budget, / }));
    });
    await act(async () => {
      await fireEvent.changeText(screen.getByLabelText('Monthly limit (Rs)'), '16000');
    });
    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    });

    expect(await screen.findByText('Budget saved')).toBeOnTheScreen();
    expect(
      await screen.findByRole('button', {
        name: 'Food & Groceries budget, 0 rupees of 16,000 rupees, On track',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText(NOTICE)).toBeOnTheScreen();
  });

  it('disappears when the category budgets fit within the overall budget', async () => {
    await renderApp({
      initialUrl: '/budgets',
      setup: async (db) => {
        await seed(db);
        await setBudget(
          db,
          { categoryId: await categoryId(db, 'Transportation'), amountMinor: 500000 },
          { now: new Date().toISOString(), month: monthKey(new Date()) },
        );
      },
    });

    expect(await screen.findByText('Rs 0 of Rs 20,000')).toBeOnTheScreen();
    expect(screen.queryByText(NOTICE)).toBeNull();
  });
});
