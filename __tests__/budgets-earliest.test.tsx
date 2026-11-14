import { act, fireEvent, screen } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';

import { renderApp } from '@/test/renderApp';

/** The month switcher stops at January 2000, the earliest date the app accepts (D-17, D-82). */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

beforeEach(() => {
  // "Today" is 10 February 2000, so one step back reaches the earliest month.
  jest.useFakeTimers({ now: new Date(2000, 1, 10, 12, 0), advanceTimers: true });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Budgets earliest month', () => {
  it('disables Previous month at January 2000', async () => {
    await renderApp({ initialUrl: '/budgets' });

    expect(await screen.findByRole('header', { name: 'February 2000' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeEnabled();

    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Previous month' }));
    });

    expect(await screen.findByRole('header', { name: 'January 2000' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeEnabled();
  });
});
