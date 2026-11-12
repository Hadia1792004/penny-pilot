import { act, fireEvent, screen } from 'expo-router/testing-library';

import { renderApp } from '@/test/renderApp';

/** Budgets with no budget set (§5.6 empty state). */

jest.mock('@/constants/sampleData', () => ({
  ...jest.requireActual('@/constants/sampleData'),
  SAMPLE_OVERALL_BUDGET: null,
  SAMPLE_CATEGORY_BUDGETS: [],
}));

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

describe('Budgets with no budgets', () => {
  it('explains budgets and offers "Set overall budget", which opens the sheet', async () => {
    await renderApp({ initialUrl: '/budgets' });

    expect(screen.getByText('No budgets yet')).toBeOnTheScreen();
    expect(
      screen.getByText('Set a monthly budget to see how your spending compares.'),
    ).toBeOnTheScreen();

    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Set overall budget' }));
    });

    expect(screen.getByRole('header', { name: 'Set budget' })).toBeOnTheScreen();
    expect(screen.getByText('Overall budget')).toBeOnTheScreen();
    expect(screen.getByLabelText('Monthly limit (Rs)').props.value).toBe('');
    expect(screen.queryByRole('button', { name: 'Remove budget' })).toBeNull();
  });
});
