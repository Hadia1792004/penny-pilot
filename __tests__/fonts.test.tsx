import { useFonts } from 'expo-font';
import { renderRouter, screen } from 'expo-router/testing-library';
import * as SplashScreen from 'expo-splash-screen';
import { StyleSheet } from 'react-native';

import { fontFamily } from '@/theme';

/** Root layout keeps the splash up until the Inter fonts are ready (DEVELOPMENT_PHASES Phase 2, task 1). */

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: jest.fn(),
}));

jest.mock('expo-splash-screen', () => ({
  ...jest.requireActual('expo-splash-screen'),
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
  hideAsync: jest.fn(() => Promise.resolve(true)),
}));

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const mockUseFonts = jest.mocked(useFonts);

describe('font loading', () => {
  beforeEach(() => {
    jest.mocked(SplashScreen.hideAsync).mockClear();
  });

  it('prevents the splash from hiding automatically', async () => {
    mockUseFonts.mockReturnValue([true, null]);
    await renderRouter('./app', { initialUrl: '/' });

    expect(SplashScreen.preventAutoHideAsync).toHaveBeenCalled();
  });

  it('shows nothing and keeps the splash while the fonts load', async () => {
    mockUseFonts.mockReturnValue([false, null]);
    await renderRouter('./app', { initialUrl: '/' });

    expect(screen.queryByText('Hisaab')).toBeNull();
    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  });

  it('hides the splash and renders Home in Inter once the fonts are loaded', async () => {
    mockUseFonts.mockReturnValue([true, null]);
    await renderRouter('./app', { initialUrl: '/' });

    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
    expect(StyleSheet.flatten(screen.getByText('Hisaab').props.style).fontFamily).toBe(
      fontFamily.semiBold,
    );
  });

  it('still hides the splash and opens the app if the fonts fail to load', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('font load failed');
    mockUseFonts.mockReturnValue([false, error]);

    await renderRouter('./app', { initialUrl: '/' });

    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Hisaab')).toBeOnTheScreen();
    expect(consoleError).toHaveBeenCalledWith(
      'Inter fonts failed to load; using the platform font.',
      error,
    );
    consoleError.mockRestore();
  });
});
