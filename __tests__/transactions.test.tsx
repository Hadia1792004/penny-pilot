import { act, fireEvent, screen } from 'expo-router/testing-library';

import { MINUS_SIGN } from '@/lib/money';
import { renderApp } from '@/test/renderApp';

/** Transaction history (UI_UX_AND_BRANDING.md §5.5) with Phase 2 sample data. */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

describe('Transactions', () => {
  it('groups transactions by date with the daily net, newest first (TC-HIS-01 layout)', async () => {
    await renderApp({ initialUrl: '/transactions' });

    // The screen title, then one header per day with its daily net.
    const headers = screen.getAllByRole('header');
    expect(headers).toHaveLength(5);
    expect(headers[0]).toHaveTextContent('Transactions');
    const days = [
      ['Today', `${MINUS_SIGN}Rs 1,700`],
      ['Yesterday', '+Rs 46,800'],
      ['Mon, 9 Nov', `${MINUS_SIGN}Rs 6,000`],
      ['Sun, 8 Nov', '+Rs 11,150'],
    ];
    days.forEach(([title, net], index) => {
      expect(headers[index + 1]).toHaveTextContent(`${title}${net}`);
    });
    expect(screen.getAllByRole('button', { name: /^(Income|Expense), / })).toHaveLength(8);
  });

  it('shows the summary line and a search field', async () => {
    await renderApp({ initialUrl: '/transactions' });

    expect(
      screen.getByText('8 transactions · Income Rs 62,000 · Expenses Rs 11,750'),
    ).toBeOnTheScreen();
    await act(async () => {
      await fireEvent.changeText(screen.getByLabelText('Search transactions'), 'uber');
    });
    expect(screen.getByLabelText('Search transactions').props.value).toBe('uber');
    expect(
      screen.getByText('Sample data. Search, filters and sorting arrive in Phase 4.'),
    ).toBeOnTheScreen();
  });

  it('sample rows explain that opening them arrives in Phase 4 (D-59)', async () => {
    await renderApp({ initialUrl: '/transactions' });

    await press('Expense, 850 rupees, Healthcare, Pharmacy');
    expect(screen).toHavePathname('/transactions');
    expect(
      screen.getByText('Opening transactions from the history arrives in Phase 4.'),
    ).toBeOnTheScreen();
  });

  it('opens the filter and sort sheet with its four groups', async () => {
    await renderApp({ initialUrl: '/transactions' });

    await press('Filter and sort');

    expect(screen.getByRole('header', { name: 'Filter and sort' })).toBeOnTheScreen();
    for (const group of ['Type', 'Categories', 'Date range', 'Sort']) {
      expect(screen.getByRole('header', { name: group })).toBeOnTheScreen();
    }
    expect(screen.getByRole('tab', { name: 'All' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'All time' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Newest' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Food & Groceries' })).not.toBeSelected();
  });

  it('selects several categories, and Reset restores the default view', async () => {
    await renderApp({ initialUrl: '/transactions' });
    await press('Filter and sort');

    await press('Food & Groceries');
    await press('Transportation');
    await press('Last month');
    await press('Highest amount');
    await act(async () => {
      await fireEvent.press(screen.getByRole('tab', { name: 'Expense' }));
    });
    expect(screen.getByRole('button', { name: 'Food & Groceries' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Transportation' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Last month' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'All time' })).not.toBeSelected();

    await press('Reset');

    expect(screen.getByRole('tab', { name: 'All' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Food & Groceries' })).not.toBeSelected();
    expect(screen.getByRole('button', { name: 'All time' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Newest' })).toBeSelected();
  });

  it('Custom date range explains that start and end dates arrive in Phase 4', async () => {
    await renderApp({ initialUrl: '/transactions' });
    await press('Filter and sort');

    await press('Custom');
    expect(screen.getByText('Choosing start and end dates arrives in Phase 4.')).toBeOnTheScreen();
  });

  it('Apply closes the sheet and explains that filtering arrives in Phase 4', async () => {
    await renderApp({ initialUrl: '/transactions' });
    await press('Filter and sort');

    await press('Apply');

    expect(screen.queryByRole('header', { name: 'Filter and sort' })).toBeNull();
    expect(screen.getByText('Filters arrive in Phase 4.')).toBeOnTheScreen();
  });
});
