import { screen } from 'expo-router/testing-library';

import { renderApp } from '@/test/renderApp';

/** Category budgets above the overall budget show a notice but are allowed (D-22, TC-BUD-11). */

jest.mock('@/constants/sampleData', () => {
  const actual = jest.requireActual('@/constants/sampleData');
  return {
    ...actual,
    // Overall Rs 5,000 with category budgets totalling Rs 10,950.
    SAMPLE_OVERALL_BUDGET: {
      ...actual.SAMPLE_OVERALL_BUDGET,
      limitMinor: 500000,
      status: 'overBudget',
    },
  };
});

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

describe('Budgets over-allocation notice', () => {
  it('appears when category budgets exceed the overall budget', async () => {
    await renderApp({ initialUrl: '/budgets' });

    expect(
      screen.getByText('Your category budgets add up to more than your overall budget.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Rs 6,750 over')).toBeOnTheScreen();
  });
});
