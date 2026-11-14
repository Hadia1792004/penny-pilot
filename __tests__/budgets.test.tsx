import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';

import type { DbClient } from '@/db/client';
import * as budgetService from '@/features/budgets/services/budgetService';
import { createTransaction } from '@/features/transactions/services/transactionService';
import { addMonths, formatMonthKey, monthKey, monthRange, todayKey } from '@/lib/dates';
import { renderApp } from '@/test/renderApp';

/** Budgets (UI_UX_AND_BRANDING.md §5.6, FR-BUD-01–10) on the real database (Phase 5 task 4). */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const CURRENT = monthKey(new Date());
const PREVIOUS = addMonths(CURRENT, -1);
const MONTH = formatMonthKey(CURRENT);
const PREVIOUS_LABEL = formatMonthKey(PREVIOUS);
const TODAY = todayKey();
/** The first day of the previous month: a valid past date in every month of the year. */
const PREVIOUS_START = monthRange(
  new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1),
).start;

const clock = (month: string) => ({ now: new Date().toISOString(), month });

async function categoryId(db: DbClient, name: string): Promise<number> {
  const row = await db.getFirst<{ id: number }>('SELECT id FROM categories WHERE name = ?', [name]);
  if (!row) throw new Error(`No category ${name}`);
  return row.id;
}

async function spend(db: DbClient, category: string, amountMinor: number, date = TODAY) {
  await createTransaction(db, {
    type: 'expense',
    amountMinor,
    date,
    note: null,
    categoryId: await categoryId(db, category),
  });
}

/** Overall Rs 20,000 and Food Rs 8,000, both set last month, with Rs 7,000 of food this month. */
async function seed(db: DbClient) {
  await budgetService.setBudget(db, { categoryId: null, amountMinor: 2000000 }, clock(PREVIOUS));
  await budgetService.setBudget(
    db,
    { categoryId: await categoryId(db, 'Food & Groceries'), amountMinor: 800000 },
    clock(PREVIOUS),
  );
  await spend(db, 'Food & Groceries', 700000);
  await spend(db, 'Food & Groceries', 300000, PREVIOUS_START);
}

const openBudgets = (setup: (db: DbClient) => Promise<void> = seed) =>
  renderApp({ initialUrl: '/budgets', setup });

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

/** Waits for a button (the data loads after the first render), then presses it. */
const pressWhenShown = async (name: string | RegExp) => {
  await screen.findByRole('button', { name });
  await press(name);
};

/** Android Back: calls the onRequestClose of the top-most open Modal (sheet or dialog). */
const androidBack = async () => {
  const modal = screen.root
    ?.queryAll(
      (node) => typeof node.props.onRequestClose === 'function' && node.props.visible === true,
    )
    .at(-1);
  if (!modal) throw new Error('No open modal');
  await act(async () => {
    await fireEvent(modal, 'requestClose');
  });
};

const typeLimit = async (text: string) => {
  await act(async () => {
    await fireEvent.changeText(screen.getByLabelText('Monthly limit (Rs)'), text);
  });
};

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Budgets', () => {
  it('shows the current month; next is disabled (§5.6)', async () => {
    await openBudgets();

    expect(await screen.findByRole('header', { name: MONTH })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeEnabled();
    expect(screen.queryByText("Past months can't be edited")).toBeNull();
  });

  it('shows the overall budget with spent, limit, remaining and status (TC-BUD-01)', async () => {
    await openBudgets();

    expect(
      await screen.findByRole('button', {
        name: 'Overall budget, 7,000 rupees of 20,000 rupees, 13,000 rupees remaining, On track',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Rs 7,000 of Rs 20,000')).toBeOnTheScreen();
    expect(screen.getByText('Rs 13,000 remaining')).toBeOnTheScreen();
  });

  it('lists a category budget with its status as text (TC-BUD-02, TC-BUD-04)', async () => {
    await openBudgets();

    expect(
      await screen.findByRole('button', {
        name: 'Food & Groceries budget, 7,000 rupees of 8,000 rupees, Warning',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Warning')).toBeOnTheScreen();
    expect(screen.queryByText(/add up to more than your overall budget/)).toBeNull();
  });

  it('shows "Rs 1,000 over" and Over budget (TC-BUD-05)', async () => {
    await openBudgets(async (db) => {
      await budgetService.setBudget(db, { categoryId: null, amountMinor: 800000 }, clock(CURRENT));
      await spend(db, 'Shopping', 900000);
    });

    expect(await screen.findByText('Rs 1,000 over')).toBeOnTheScreen();
    expect(screen.getByText('Over budget')).toBeOnTheScreen();
  });

  it('edits the overall budget from this month; last month keeps its limit (TC-BUD-07)', async () => {
    await openBudgets();

    await pressWhenShown(/^Overall budget, /);
    expect(screen.getByRole('header', { name: 'Edit budget' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Monthly limit (Rs)').props.value).toBe('20,000');
    expect(screen.getByText(`Applies from ${MONTH} and repeats every month`)).toBeOnTheScreen();

    await typeLimit('25000.5');
    await press('Save');

    expect(await screen.findByText('Budget saved')).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Edit budget' })).toBeNull();
    expect(await screen.findByText('Rs 7,000 of Rs 25,000.50')).toBeOnTheScreen();

    await press('Previous month');
    expect(await screen.findByText('Rs 3,000 of Rs 20,000')).toBeOnTheScreen();
  });

  it('edits a category budget with the category fixed', async () => {
    await openBudgets();

    await pressWhenShown(/^Food & Groceries budget, /);
    expect(screen.getByLabelText('Monthly limit (Rs)').props.value).toBe('8,000');
    expect(screen.queryByRole('button', { name: 'Education' })).toBeNull();

    await typeLimit('10000');
    await press('Save');

    expect(
      await screen.findByRole('button', {
        name: 'Food & Groceries budget, 7,000 rupees of 10,000 rupees, On track',
      }),
    ).toBeOnTheScreen();
  });

  it('confirms before removing; Cancel keeps it; earlier months keep it (TC-BUD-08)', async () => {
    await openBudgets();

    await pressWhenShown(/^Food & Groceries budget, /);
    await press('Remove budget');
    expect(screen.getByRole('header', { name: 'Remove this budget?' })).toBeOnTheScreen();
    expect(screen.getByText('Earlier months keep their budget.')).toBeOnTheScreen();

    await press('Cancel');
    expect(screen.queryByRole('header', { name: 'Remove this budget?' })).toBeNull();
    expect(screen.getByRole('header', { name: 'Edit budget' })).toBeOnTheScreen();

    await press('Remove budget');
    await press('Remove');

    expect(await screen.findByText('Budget removed')).toBeOnTheScreen();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^Food & Groceries budget, / })).toBeNull(),
    );

    await press('Previous month');
    expect(
      await screen.findByLabelText(
        'Food & Groceries budget, 3,000 rupees of 8,000 rupees, On track',
      ),
    ).toBeOnTheScreen();
  });

  it('adds a category budget for an active expense category without one (TC-BUD-02, 03)', async () => {
    await openBudgets();

    await pressWhenShown('Add category budget');
    expect(screen.getByRole('header', { name: 'Set budget' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Remove budget' })).toBeNull();
    for (const name of ['Transportation', 'Education', 'Other Expense']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    // Already budgeted, or income categories (TC-BUD-03), are not offered.
    for (const name of ['Food & Groceries', 'Salary']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }

    await typeLimit('3000');
    await press('Save');
    expect(screen.getByText('Choose a category.')).toBeOnTheScreen();

    await press('Transportation');
    expect(screen.getByRole('button', { name: 'Transportation' })).toBeSelected();
    await press('Save');

    expect(
      await screen.findByRole('button', {
        name: 'Transportation budget, 0 rupees of 3,000 rupees, On track',
      }),
    ).toBeOnTheScreen();
  });

  it.each([
    ['', 'Enter an amount.'],
    ['0', 'Amount must be more than Rs 0.'],
    ['100000000', "Amount can't be more than Rs 99,999,999.99."],
  ])('rejects the limit %p with the transaction message (TC-BUD-12)', async (text, message) => {
    const set = jest.spyOn(budgetService, 'setBudget');
    await openBudgets(async () => {});

    await pressWhenShown('Set overall budget');
    await typeLimit(text);
    await press('Save');

    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Set budget' })).toBeOnTheScreen();
    expect(set).not.toHaveBeenCalled();
  });

  it('shows past months read-only, and next returns to this month (FR-BUD-08, TC-BUD-10)', async () => {
    await openBudgets();
    await screen.findByRole('header', { name: MONTH });

    await press('Previous month');

    expect(await screen.findByRole('header', { name: PREVIOUS_LABEL })).toBeOnTheScreen();
    expect(screen.getByText("Past months can't be edited")).toBeOnTheScreen();
    expect(
      await screen.findByLabelText(
        'Food & Groceries budget, 3,000 rupees of 8,000 rupees, On track',
      ),
    ).toBeOnTheScreen();
    // Read-only: no buttons on the budgets, and nothing to add or set.
    expect(screen.queryByRole('button', { name: /^Food & Groceries budget, / })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Overall budget, / })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add category budget' })).toBeNull();

    await press('Next month');
    expect(await screen.findByRole('header', { name: MONTH })).toBeOnTheScreen();
    expect(screen.queryByText("Past months can't be edited")).toBeNull();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
  });

  it('shows the past-month empty state without a button', async () => {
    await openBudgets(async () => {});
    await screen.findByText('No budgets yet');

    await press('Previous month');

    expect(await screen.findByText(`No budgets in ${PREVIOUS_LABEL}`)).toBeOnTheScreen();
    expect(screen.getByText('No budget was set for this month.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Set overall budget' })).toBeNull();
  });

  it('keeps the sheet open with the amount when saving fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await openBudgets();
    // After the seed, which saves through the same service.
    jest.spyOn(budgetService, 'setBudget').mockRejectedValueOnce(new Error('disk I/O'));

    await pressWhenShown(/^Overall budget, /);
    await typeLimit('30000');
    await press('Save');

    expect(
      await screen.findByText("Couldn't save. Your entry is still here — try again."),
    ).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Edit budget' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Monthly limit (Rs)').props.value).toBe('30,000');

    await press('Save');
    expect(await screen.findByText('Budget saved')).toBeOnTheScreen();
  });

  it('shows the service message when the category was archived meanwhile', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await openBudgets();
    jest
      .spyOn(budgetService, 'setBudget')
      .mockRejectedValueOnce(new budgetService.BudgetError('CATEGORY_ARCHIVED', 'archived'));

    await pressWhenShown(/^Food & Groceries budget, /);
    await press('Save');

    expect(
      await screen.findByText('This category is archived. Choose another one.'),
    ).toBeOnTheScreen();
  });

  it('shows a banner in the sheet when removing fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(budgetService, 'removeBudget').mockRejectedValueOnce(new Error('disk I/O'));
    await openBudgets();

    await pressWhenShown(/^Food & Groceries budget, /);
    await press('Remove budget');
    await press('Remove');

    expect(await screen.findByText("Couldn't remove the budget. Try again.")).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Edit budget' })).toBeOnTheScreen();
  });

  it('Android Back closes the remove dialog, then the sheet, without changes (§4.1)', async () => {
    const remove = jest.spyOn(budgetService, 'removeBudget');
    await openBudgets();
    const set = jest.spyOn(budgetService, 'setBudget');

    await pressWhenShown(/^Food & Groceries budget, /);
    await press('Remove budget');
    await androidBack();
    expect(screen.queryByRole('header', { name: 'Remove this budget?' })).toBeNull();
    expect(screen.getByRole('header', { name: 'Edit budget' })).toBeOnTheScreen();

    await androidBack();
    expect(screen.queryByRole('header', { name: 'Edit budget' })).toBeNull();
    expect(remove).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it('shows Try again when the budgets cannot be loaded, and recovers', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(budgetService, 'loadBudgetMonth').mockRejectedValueOnce(new Error('disk I/O'));
    await openBudgets();

    expect(await screen.findByText("Couldn't load your budgets.")).toBeOnTheScreen();
    await press('Try again');

    expect(await screen.findByText('Rs 7,000 of Rs 20,000')).toBeOnTheScreen();
    expect(screen.queryByText("Couldn't load your budgets.")).toBeNull();
  });
});
