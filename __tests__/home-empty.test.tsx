import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';

import { renderApp } from '@/test/renderApp';

/** Home with no transactions (UI_UX_AND_BRANDING.md §5.3, TC-DSH-01, FR-DSH-06). */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

describe('Home with no transactions', () => {
  it('shows Rs 0 and the first-transaction tip, without "See all" (TC-DSH-01)', async () => {
    await renderApp({ initialUrl: '/' });

    expect(await screen.findByLabelText('Available balance, 0 rupees')).toBeOnTheScreen();
    expect(screen.getByText('No transactions yet')).toBeOnTheScreen();
    expect(screen.getByText('Tap + to add your first income or expense.')).toBeOnTheScreen();
    expect(
      screen.getByText('Tip: add the money you already have as income under Other Income.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'See all' })).toBeNull();
  });

  it('prompts to set a monthly budget and links to Budgets', async () => {
    await renderApp({ initialUrl: '/' });

    expect(await screen.findByText('Set a monthly budget')).toBeOnTheScreen();
    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Go to Budgets' }));
    });
    expect(screen).toHavePathname('/budgets');
  });

  it('the floating Add button opens Add Transaction as a modal (TC-DSH-07)', async () => {
    await renderApp({ initialUrl: '/' });
    await screen.findByText('No transactions yet');

    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Add transaction' }));
    });

    await waitFor(() => expect(screen).toHavePathname('/transaction/new'));
  });
});
