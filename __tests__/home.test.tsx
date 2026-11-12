import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';

import { MINUS_SIGN } from '@/lib/money';

/** Home (Dashboard) with Phase 2 sample data — UI_UX_AND_BRANDING.md §5.3. */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Home', () => {
  it('shows the balance, this month’s totals and the budget snapshot', async () => {
    await renderRouter('./app', { initialUrl: '/' });

    // Sample: Rs 62,000 income − Rs 11,750 expenses.
    expect(screen.getByLabelText('Available balance, 50,250 rupees')).toBeOnTheScreen();
    expect(screen.getByLabelText('Income, 62,000 rupees')).toBeOnTheScreen();
    expect(screen.getByLabelText('Expenses, 11,750 rupees')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Monthly budget, 11,750 rupees of 20,000 rupees, 58 percent, On track',
      }),
    ).toBeOnTheScreen();
    expect(
      screen.getByText('Sample data. Real figures arrive with the database in Phase 3.'),
    ).toBeOnTheScreen();
  });

  it('lists exactly the 5 most recent transactions, newest first (FR-DSH-03)', async () => {
    await renderRouter('./app', { initialUrl: '/' });

    const rows = screen.getAllByRole('button', { name: /^(Income|Expense), / });
    expect(rows.map((row) => row.props.accessibilityLabel)).toEqual([
      'Expense, 1,250 rupees, Food & Groceries, Lunch with friends',
      'Expense, 450 rupees, Transportation, Today',
      'Income, 50,000 rupees, Salary, November salary',
      'Expense, 3,200 rupees, Bills & Utilities, Electricity bill',
      'Expense, 4,500 rupees, Shopping, Winter shoes',
    ]);
    expect(screen.getByText(`${MINUS_SIGN}Rs 1,250`)).toBeOnTheScreen();
    expect(screen.getByText('+Rs 50,000')).toBeOnTheScreen();
  });

  it('opens Edit Transaction from a row', async () => {
    await renderRouter('./app', { initialUrl: '/' });

    await act(async () => {
      await fireEvent.press(
        screen.getByRole('button', { name: 'Income, 50,000 rupees, Salary, November salary' }),
      );
    });
    expect(screen).toHavePathname('/transaction/3');
  });

  it('"See all" opens Transactions and the budget snapshot opens Budgets', async () => {
    await renderRouter('./app', { initialUrl: '/' });

    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'See all' }));
    });
    expect(screen).toHavePathname('/transactions');

    await act(async () => {
      await fireEvent.press(screen.getByLabelText(/^Home, tab/));
    });
    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: /^Monthly budget, / }));
    });
    expect(screen).toHavePathname('/budgets');
  });
});
