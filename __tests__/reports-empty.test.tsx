import { act, fireEvent, screen } from 'expo-router/testing-library';

import { renderApp } from '@/test/renderApp';

/** Reports empty states (§5.7, TC-REP-06): a period with no data, and income without expenses. */

jest.mock('@/constants/sampleData', () => ({
  ...jest.requireActual('@/constants/sampleData'),
  // One income transaction last week: the month has income only, this week has nothing.
  SAMPLE_TRANSACTIONS: [
    {
      id: '7',
      type: 'income',
      amountMinor: 1200000,
      categoryName: 'Freelancing',
      dateLabel: 'Sun, 8 Nov',
      inCurrentWeek: false,
    },
  ],
}));

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

describe('Reports empty states', () => {
  it('says "No expenses in this period" when there is only income', async () => {
    await renderApp({ initialUrl: '/reports' });

    expect(screen.getByLabelText('Income, 12,000 rupees')).toBeOnTheScreen();
    expect(screen.getByText('No expenses in this period')).toBeOnTheScreen();
  });

  it('says "No transactions in this period" for an empty period', async () => {
    await renderApp({ initialUrl: '/reports' });

    await act(async () => {
      await fireEvent.press(screen.getByRole('tab', { name: 'Week' }));
    });

    expect(screen.getByText('No transactions in this period')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Income, /)).toBeNull();
  });
});
