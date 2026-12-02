import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import * as SQLite from 'expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';

import { DATABASE_ERROR_MESSAGE } from '@/components/common';
import { renderApp } from '@/test/renderApp';

/**
 * App start with the database (APP_ARCHITECTURE.md §3.1, UI_UX_AND_BRANDING.md §5.1): the splash
 * stays until the database is ready; if it cannot open, the error view replaces the app.
 */

jest.mock('expo-splash-screen', () => ({
  ...jest.requireActual('expo-splash-screen'),
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
  hideAsync: jest.fn(() => Promise.resolve(true)),
}));

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

let openDatabase: jest.SpyInstance<ReturnType<typeof SQLite.openDatabaseAsync>>;
let consoleError: jest.SpyInstance;

beforeEach(() => {
  jest.mocked(SplashScreen.hideAsync).mockClear();
  // A fresh spy per test: it calls the real (Jest stand-in) expo-sqlite unless a test overrides it.
  openDatabase = jest.spyOn(SQLite, 'openDatabaseAsync');
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  openDatabase.mockRestore();
  consoleError.mockRestore();
});

describe('app start with the database', () => {
  it('keeps the splash and shows nothing while the database is opening', async () => {
    openDatabase.mockReturnValue(new Promise(() => {}));
    await renderRouter('./app', { initialUrl: '/' });

    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
    expect(screen.queryByText('Penny-Pilot')).toBeNull();
  });

  it('hides the splash and opens Home once the database is ready', async () => {
    await renderApp();

    expect(await screen.findByText('Penny-Pilot')).toBeOnTheScreen();
    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
    expect(openDatabase).toHaveBeenCalledWith('hisaab.db');
  });

  it('replaces the app with the error view, and Try again recovers', async () => {
    openDatabase.mockRejectedValueOnce(new Error('unable to open database file'));
    // The retry then gets an onboarded database, so Try again shows Home.
    await renderApp();

    expect(await screen.findByText(DATABASE_ERROR_MESSAGE)).toBeOnTheScreen();
    expect(screen.queryByText('Penny-Pilot')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add transaction' })).toBeNull();
    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);

    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    });

    expect(await screen.findByText('Penny-Pilot')).toBeOnTheScreen();
    expect(screen.queryByText(DATABASE_ERROR_MESSAGE)).toBeNull();
  });
});
