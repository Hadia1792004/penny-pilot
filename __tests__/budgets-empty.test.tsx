import { act, fireEvent, screen } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';

import { formatMonthKey, monthKey } from '@/lib/dates';
import { renderApp } from '@/test/renderApp';

/** Budgets with no budget set (§5.6 empty state), then setting the first one (TC-BUD-01). */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const press = async (name: string) => {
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

describe('Budgets with no budgets', () => {
  it('explains budgets and sets the first overall budget from "Set overall budget"', async () => {
    await renderApp({ initialUrl: '/budgets' });

    expect(await screen.findByText('No budgets yet')).toBeOnTheScreen();
    expect(
      screen.getByText('Set a monthly budget to see how your spending compares.'),
    ).toBeOnTheScreen();

    await press('Set overall budget');

    expect(screen.getByRole('header', { name: 'Set budget' })).toBeOnTheScreen();
    expect(screen.getByText('Overall budget')).toBeOnTheScreen();
    expect(screen.getByLabelText('Monthly limit (Rs)').props.value).toBe('');
    expect(
      screen.getByText(
        `Applies from ${formatMonthKey(monthKey(new Date()))} and repeats every month`,
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Remove budget' })).toBeNull();

    await act(async () => {
      await fireEvent.changeText(screen.getByLabelText('Monthly limit (Rs)'), '20000');
    });
    await press('Save');

    expect(await screen.findByText('Budget saved')).toBeOnTheScreen();
    expect(
      await screen.findByRole('button', {
        name: 'Overall budget, 0 rupees of 20,000 rupees, 20,000 rupees remaining, On track',
      }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Rs 0 of Rs 20,000')).toBeOnTheScreen();
    expect(screen.getByText('Rs 20,000 remaining')).toBeOnTheScreen();
    expect(screen.queryByText('No budgets yet')).toBeNull();
  });
});
