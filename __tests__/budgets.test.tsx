import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';

import { formatMonthYear } from '@/lib/dates';

/** Budgets (UI_UX_AND_BRANDING.md §5.6) with Phase 2 sample data for the current month. */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const MONTH = formatMonthYear(new Date());

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Budgets', () => {
  it('shows the current month; next is disabled and previous explains Phase 5', async () => {
    await renderRouter('./app', { initialUrl: '/budgets' });

    expect(screen.getByRole('header', { name: MONTH })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();

    await press('Previous month');
    expect(screen.getByText('Past months arrive in Phase 5.')).toBeOnTheScreen();
  });

  it('shows the overall budget with spent, limit, remaining and status', async () => {
    await renderRouter('./app', { initialUrl: '/budgets' });

    expect(
      screen.getByRole('button', {
        name: 'Overall budget, 11,750 rupees of 20,000 rupees, 8,250 rupees remaining, On track',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Rs 11,750 of Rs 20,000')).toBeOnTheScreen();
    expect(screen.getByText('Rs 8,250 remaining')).toBeOnTheScreen();
  });

  it('lists one category budget per status, with the status as text', async () => {
    await renderRouter('./app', { initialUrl: '/budgets' });

    for (const [name, label] of [
      ['Shopping budget, 4,500 rupees of 4,000 rupees, Over budget', 'Over budget'],
      ['Transportation budget, 450 rupees of 450 rupees, Limit reached', 'Limit reached'],
      ['Food & Groceries budget, 1,250 rupees of 1,500 rupees, Warning', 'Warning'],
      ['Bills & Utilities budget, 3,200 rupees of 5,000 rupees, On track', 'On track'],
    ]) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
      expect(screen.getAllByText(label as string).length).toBeGreaterThan(0);
    }
    // Sample budgets do not exceed the overall budget, so there is no notice.
    expect(screen.queryByText(/add up to more than your overall budget/)).toBeNull();
  });

  it('edits the overall budget in the sheet, with the "applies from" helper', async () => {
    await renderRouter('./app', { initialUrl: '/budgets' });

    await press(/^Overall budget, /);

    expect(screen.getByRole('header', { name: 'Edit budget' })).toBeOnTheScreen();
    // The card behind the sheet and the sheet's fixed category.
    expect(screen.getAllByText('Overall budget')).toHaveLength(2);
    expect(screen.getByLabelText('Monthly limit (Rs)').props.value).toBe('20,000');
    expect(screen.getByText(`Applies from ${MONTH} and repeats every month`)).toBeOnTheScreen();

    await act(async () => {
      await fireEvent.changeText(screen.getByLabelText('Monthly limit (Rs)'), '25000.5');
    });
    expect(screen.getByLabelText('Monthly limit (Rs)').props.value).toBe('25,000.5');

    await press('Save');
    expect(screen.queryByRole('header', { name: 'Edit budget' })).toBeNull();
    expect(screen.getByText('Saving budgets arrives in Phase 5.')).toBeOnTheScreen();
  });

  it('edits a category budget with the category fixed, and confirms before removing', async () => {
    await renderRouter('./app', { initialUrl: '/budgets' });

    await press(/^Shopping budget, /);
    expect(screen.getByLabelText('Monthly limit (Rs)').props.value).toBe('4,000');
    expect(screen.queryByRole('button', { name: 'Education' })).toBeNull();

    await press('Remove budget');
    expect(screen.getByRole('header', { name: 'Remove this budget?' })).toBeOnTheScreen();
    expect(screen.getByText('Earlier months keep their budget.')).toBeOnTheScreen();

    await press('Remove');
    expect(screen.getByText('Removing budgets arrives in Phase 5.')).toBeOnTheScreen();
  });

  it('adds a category budget for an expense category that has none', async () => {
    await renderRouter('./app', { initialUrl: '/budgets' });

    await press('Add category budget');

    expect(screen.getByRole('header', { name: 'Set budget' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Remove budget' })).toBeNull();
    for (const name of [
      'Education',
      'Healthcare',
      'Entertainment',
      'Personal Care',
      'Other Expense',
    ]) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    // Already budgeted, or income categories (TC-BUD-03), are not offered.
    for (const name of ['Shopping', 'Salary']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    await press('Education');
    expect(screen.getByRole('button', { name: 'Education' })).toBeSelected();
  });
});
