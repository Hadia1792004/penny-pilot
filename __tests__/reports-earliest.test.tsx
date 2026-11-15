import { act, fireEvent, screen } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';

import { renderApp } from '@/test/renderApp';

/** The period switcher stops at January 2000 and the week of 27 Dec 1999 (D-17, D-86). */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

beforeEach(() => {
  // "Today" is Wednesday 5 January 2000: one step back reaches the earliest week.
  jest.useFakeTimers({ now: new Date(2000, 0, 5, 12, 0), advanceTimers: true });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const press = async (name: string) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

describe('Reports earliest period', () => {
  it('disables Previous month at January 2000', async () => {
    await renderApp({ initialUrl: '/reports' });

    expect(await screen.findByRole('header', { name: 'January 2000' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
  });

  it('disables Previous week at the week of 27 Dec 1999', async () => {
    await renderApp({ initialUrl: '/reports' });

    await act(async () => {
      await fireEvent.press(await screen.findByRole('tab', { name: 'Week' }));
    });
    expect(screen.getByRole('header', { name: '3–9 Jan 2000' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Previous week' })).toBeEnabled();

    await press('Previous week');

    expect(
      await screen.findByRole('header', { name: '27 Dec 1999 – 2 Jan 2000' }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Previous week' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next week' })).toBeEnabled();
  });
});
