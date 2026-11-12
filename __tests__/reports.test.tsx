import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { formatMonthYear } from '@/lib/dates';

/** Reports (UI_UX_AND_BRANDING.md §5.7) with Phase 2 sample data and chart placeholders. */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const MONTH = formatMonthYear(new Date());

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

const rankedRows = () =>
  screen
    .getAllByLabelText(/percent of expenses$/)
    .map((row) => row.props.accessibilityLabel as string);

describe('Reports', () => {
  it('opens on the current month with income, expenses and net', async () => {
    await renderRouter('./app', { initialUrl: '/reports' });

    expect(screen.getByRole('tab', { name: 'Month' })).toBeSelected();
    expect(screen.getByRole('header', { name: MONTH })).toBeOnTheScreen();
    expect(screen.getByLabelText('Income, 62,000 rupees')).toBeOnTheScreen();
    expect(screen.getByLabelText('Expenses, 11,750 rupees')).toBeOnTheScreen();
    expect(screen.getByLabelText('Net, 50,250 rupees')).toBeOnTheScreen();
    expect(screen.getByText('+Rs 50,250')).toBeOnTheScreen();
  });

  it('gives each chart placeholder a text summary for TalkBack (TC-REP-09)', async () => {
    await renderRouter('./app', { initialUrl: '/reports' });

    expect(
      screen.getByLabelText(
        `Income vs. expenses chart. ${MONTH}: income Rs 62,000, expenses Rs 11,750`,
      ),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Spending by category chart. Total expenses Rs 11,750'),
    ).toBeOnTheScreen();
  });

  it('ranks expense categories with amounts and shares (TC-REP-05 layout)', async () => {
    await renderRouter('./app', { initialUrl: '/reports' });

    expect(rankedRows()).toEqual([
      'Shopping, 4,500 rupees, 38.3 percent of expenses',
      'Bills & Utilities, 3,200 rupees, 27.2 percent of expenses',
      'Education, 1,500 rupees, 12.8 percent of expenses',
      'Food & Groceries, 1,250 rupees, 10.6 percent of expenses',
      'Healthcare, 850 rupees, 7.2 percent of expenses',
      'Transportation, 450 rupees, 3.8 percent of expenses',
    ]);
  });

  it('Week shows the Monday–Sunday week (TC-REP-01) with its own totals', async () => {
    await renderRouter('./app', { initialUrl: '/reports' });

    await act(async () => {
      await fireEvent.press(screen.getByRole('tab', { name: 'Week' }));
    });

    expect(screen.getByRole('header', { name: '9–15 Nov 2026' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Income, 50,000 rupees')).toBeOnTheScreen();
    expect(screen.getByLabelText('Expenses, 10,900 rupees')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Daily expenses chart\./)).toBeOnTheScreen();
    // Sunday 8 November belongs to the previous week.
    expect(rankedRows().some((row) => row.startsWith('Healthcare'))).toBe(false);
  });

  it('cannot move past the current period; earlier periods explain Phase 6 (TC-REP-07)', async () => {
    await renderRouter('./app', { initialUrl: '/reports' });

    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
    await press('Previous month');
    expect(screen.getByText('Earlier periods arrive in Phase 6.')).toBeOnTheScreen();
  });
});
