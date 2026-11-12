import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

/** Welcome screen (UI_UX_AND_BRANDING.md §5.2, FR-ONB-01 UI). */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

describe('Welcome', () => {
  it('shows the app name, tagline, three value points and Get Started (FR-ONB-01)', async () => {
    await renderRouter('./app', { initialUrl: '/welcome' });

    expect(screen.getByRole('header', { name: 'Hisaab' })).toBeOnTheScreen();
    expect(screen.getByText('Every rupee, accounted for.')).toBeOnTheScreen();
    for (const point of [
      'Track every rupee in seconds',
      'Stay within your monthly budget',
      'Private — your data stays on this phone',
    ]) {
      expect(screen.getByText(point)).toBeOnTheScreen();
    }
    expect(screen.getByRole('button', { name: 'Get Started' })).toBeOnTheScreen();
  });

  it('Get Started opens Home and leaves nothing to go back to (§5.2, §4.1)', async () => {
    await renderRouter('./app', { initialUrl: '/welcome' });

    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Get Started' }));
    });

    expect(screen).toHavePathname('/');
    expect(screen.queryByText('Every rupee, accounted for.')).toBeNull();
    // Home is the only screen left, so Android Back on Home exits the app (P1-08).
    expect(router.canGoBack()).toBe(false);
  });
});
