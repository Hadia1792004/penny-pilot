import { act, fireEvent, screen } from 'expo-router/testing-library';

import { renderApp } from '@/test/renderApp';

/** Transactions with no data at all (§5.5 empty state, TC-HIS-11). */

jest.mock('@/constants/sampleData', () => ({
  ...jest.requireActual('@/constants/sampleData'),
  SAMPLE_TRANSACTIONS: [],
}));

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

describe('Transactions with no data', () => {
  it('shows "No transactions yet" with an Add button instead of search and lists', async () => {
    await renderApp({ initialUrl: '/transactions' });

    expect(screen.getByText('No transactions yet')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Search transactions')).toBeNull();

    // The empty state's Add button (§5.5) comes before the floating Add button; both open Add.
    const [emptyStateAdd, floatingAdd] = screen.getAllByRole('button', { name: 'Add transaction' });
    expect(floatingAdd).toBeDefined();
    await act(async () => {
      if (emptyStateAdd) await fireEvent.press(emptyStateAdd);
    });
    expect(screen).toHavePathname('/transaction/new');
  });
});
