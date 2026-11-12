import { act, fireEvent, screen } from 'expo-router/testing-library';

import { renderApp } from '@/test/renderApp';

/** Home empty states (§5.3, FR-DSH-06): no transactions and no overall budget. */

jest.mock('@/constants/sampleData', () => ({
  ...jest.requireActual('@/constants/sampleData'),
  SAMPLE_TRANSACTIONS: [],
  SAMPLE_OVERALL_BUDGET: null,
}));

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

describe('Home with no data', () => {
  it('shows Rs 0 and the first-transaction tip, without "See all"', async () => {
    await renderApp({ initialUrl: '/' });

    expect(screen.getByLabelText('Available balance, 0 rupees')).toBeOnTheScreen();
    expect(screen.getByText('No transactions yet')).toBeOnTheScreen();
    expect(screen.getByText('Tap + to add your first income or expense.')).toBeOnTheScreen();
    expect(
      screen.getByText('Tip: add the money you already have as income under Other Income.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'See all' })).toBeNull();
  });

  it('prompts to set a monthly budget and links to Budgets', async () => {
    await renderApp({ initialUrl: '/' });

    expect(screen.getByText('Set a monthly budget')).toBeOnTheScreen();
    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Go to Budgets' }));
    });
    expect(screen).toHavePathname('/budgets');
  });
});
