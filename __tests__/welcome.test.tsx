import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import * as SQLite from 'expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';

import { DATABASE_ERROR_MESSAGE } from '@/components/common';
import { renderApp } from '@/test/renderApp';

/**
 * Welcome and first-launch logic (UI_UX_AND_BRANDING.md §5.2, FR-ONB-01–03, TC-ONB-01/02, D-58).
 * The app runs on the Jest stand-in for expo-sqlite, so every check reads the real database.
 */

jest.mock('expo-splash-screen', () => ({
  ...jest.requireActual('expo-splash-screen'),
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
  hideAsync: jest.fn(() => Promise.resolve(true)),
}));

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

type Database = Awaited<ReturnType<typeof SQLite.openDatabaseAsync>>;
const openRealDatabase = SQLite.openDatabaseAsync;

/** Opens the app's next database through `change` and keeps a handle on the real one. */
function captureNextDatabase(change: (db: Database) => Record<string, unknown> = () => ({})) {
  const captured: { db: Database | null } = { db: null };
  jest.spyOn(SQLite, 'openDatabaseAsync').mockImplementationOnce(async (name) => {
    const db = await openRealDatabase(name);
    captured.db = db;
    return {
      runAsync: (source: string, params: SQLite.SQLiteBindParams) => db.runAsync(source, params),
      getAllAsync: (source: string, params: SQLite.SQLiteBindParams) =>
        db.getAllAsync(source, params),
      execAsync: (source) => db.execAsync(source),
      closeAsync: () => db.closeAsync(),
      ...change(db),
    } as Database;
  });
  return captured;
}

async function onboardingFlag(db: Database | null): Promise<string | undefined> {
  const rows = await db?.getAllAsync<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'onboarding_complete'",
    [],
  );
  return rows?.[0]?.value;
}

const pressGetStarted = async () => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Get Started' }));
  });
};

let consoleError: jest.SpyInstance;

beforeEach(() => {
  jest.mocked(SplashScreen.hideAsync).mockClear();
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Welcome', () => {
  it('TC-ONB-01: a fresh install opens Welcome, with the 13 default categories seeded', async () => {
    const opened = captureNextDatabase();
    await renderApp({ initialUrl: '/', onboarded: false });

    expect(await screen.findByRole('header', { name: 'Hisaab' })).toBeOnTheScreen();
    expect(screen).toHavePathname('/welcome');
    expect(screen.getByText('Every rupee, accounted for.')).toBeOnTheScreen();
    for (const point of [
      'Track every rupee in seconds',
      'Stay within your monthly budget',
      'Private — your data stays on this phone',
    ]) {
      expect(screen.getByText(point)).toBeOnTheScreen();
    }
    expect(screen.getByRole('button', { name: 'Get Started' })).toBeOnTheScreen();
    await expect(
      opened.db?.getAllAsync('SELECT COUNT(*) AS n FROM categories WHERE is_default = 1', []),
    ).resolves.toEqual([{ n: 13 }]);
  });

  it('keeps the splash until the onboarding flag has been read', async () => {
    captureNextDatabase((db) => ({
      getAllAsync: (source: string, params: SQLite.SQLiteBindParams) =>
        source.includes('FROM settings') ? new Promise(() => {}) : db.getAllAsync(source, params),
    }));
    await renderRouter('./app', { initialUrl: '/' });

    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
    expect(screen.queryByText('Get Started')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add transaction' })).toBeNull();
  });

  it('TC-ONB-02: Get Started saves the flag and opens Home with nothing to go back to', async () => {
    const opened = captureNextDatabase();
    await renderApp({ initialUrl: '/', onboarded: false });
    await screen.findByRole('button', { name: 'Get Started' });
    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);

    await pressGetStarted();

    expect(screen).toHavePathname('/');
    expect(screen.queryByText('Every rupee, accounted for.')).toBeNull();
    // Home is the only screen left, so Android Back on Home exits the app (P1-08, defect #12).
    expect(router.canGoBack()).toBe(false);
    await expect(onboardingFlag(opened.db)).resolves.toBe('1');
  });

  it('TC-ONB-02: after Get Started, the next start opens Home directly', async () => {
    // Closing keeps the data, like the real database file (the stand-in is in memory).
    const opened = captureNextDatabase(() => ({ closeAsync: async () => {} }));
    const first = await renderApp({ initialUrl: '/', onboarded: false });
    await screen.findByRole('button', { name: 'Get Started' });
    await pressGetStarted();
    await first.unmount();

    // Start the app again on the same database file.
    jest
      .spyOn(SQLite, 'openDatabaseAsync')
      .mockResolvedValueOnce(opened.db ?? (await openRealDatabase('hisaab.db')));
    await renderRouter('./app', { initialUrl: '/' });

    expect(await screen.findByRole('button', { name: 'Add transaction' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Get Started' })).toBeNull();
  });

  it('a link to /welcome after onboarding opens Home instead', async () => {
    await renderApp({ initialUrl: '/welcome' });

    expect(await screen.findByRole('button', { name: 'Add transaction' })).toBeOnTheScreen();
    expect(screen).toHavePathname('/');
    expect(screen.queryByRole('button', { name: 'Get Started' })).toBeNull();
  });

  it('before onboarding, other screens are not reachable (Welcome opens instead)', async () => {
    await renderApp({ initialUrl: '/transactions', onboarded: false });

    expect(await screen.findByRole('button', { name: 'Get Started' })).toBeOnTheScreen();
    expect(screen).toHavePathname('/welcome');
  });

  it('if saving the flag fails, shows a toast and still opens Home (§5.2)', async () => {
    const opened = captureNextDatabase((db) => ({
      runAsync: (source: string, params: SQLite.SQLiteBindParams) =>
        // Only the Get Started update (an upsert), not migration 1's seed inserts.
        source.includes('ON CONFLICT')
          ? Promise.reject(new Error('database is locked'))
          : db.runAsync(source, params),
    }));
    await renderApp({ initialUrl: '/', onboarded: false });
    await screen.findByRole('button', { name: 'Get Started' });

    await pressGetStarted();

    expect(
      screen.getByText("Couldn't save your progress. Welcome will show again next time."),
    ).toBeOnTheScreen();
    expect(screen).toHavePathname('/');
    await expect(onboardingFlag(opened.db)).resolves.toBe('0');
    expect(consoleError).toHaveBeenCalledWith(
      'The onboarding setting could not be saved.',
      expect.anything(),
    );
  });

  it('if reading the flag fails, shows the error view; Try again reads it again', async () => {
    let failRead = true;
    captureNextDatabase((db) => ({
      getAllAsync: (source: string, params: SQLite.SQLiteBindParams) =>
        failRead && source.includes('FROM settings')
          ? Promise.reject(new Error('disk I/O error'))
          : db.getAllAsync(source, params),
    }));
    await renderApp({ initialUrl: '/', onboarded: false });

    expect(await screen.findByText(DATABASE_ERROR_MESSAGE)).toBeOnTheScreen();
    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);

    failRead = false;
    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    });

    expect(await screen.findByRole('button', { name: 'Get Started' })).toBeOnTheScreen();
  });
});
