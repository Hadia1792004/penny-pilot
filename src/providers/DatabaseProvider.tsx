import { openDatabaseAsync } from 'expo-sqlite';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { DatabaseErrorView } from '@/components/common';
import type { DbClient } from '@/db/client';
import { openExpoDb, type ExpoDatabase } from '@/db/expoClient';
import { runMigrations } from '@/db/migrate';
import { backupBeforeMigration } from '@/db/migrationBackup';
import { MIGRATIONS } from '@/db/migrations';
import { DEVICE_DATABASE_NAME } from '@/db/profileDatabase';
import {
  completeOnboarding,
  getThemeSetting,
  isOnboardingComplete,
  isProfileNoticeShown,
  markProfileNoticeShown,
  restartOnboarding,
  saveThemeSetting,
} from '@/features/settings/services/settingsService';
import type { ThemeSetting } from '@/validation/settings';

/**
 * The device database (APP_ARCHITECTURE.md §4, D-122): always opened first, it holds the device
 * settings. Whose records it holds is decided by `ProfileDatabaseProvider`.
 */
export const DATABASE_NAME = DEVICE_DATABASE_NAME;

/**
 * An open expo-sqlite connection: what the client needs, plus closing it and its file path (the
 * backup copy before a migration is written next to it, D-101).
 */
export type OpenedDatabase = ExpoDatabase & { closeAsync(): Promise<void>; databasePath: string };

type DatabaseState =
  | { status: 'opening'; retrying: boolean }
  | { status: 'ready'; device: DeviceDatabase }
  | { status: 'error' };

type DatabaseProviderProps = {
  children: ReactNode;
  /**
   * Called when the database is ready or has failed. The root layout hides the splash on
   * `'error'`; when `'ready'`, it waits for the onboarding flag first (D-58).
   */
  onSettled?: (status: 'ready' | 'error') => void;
  /** Opens the connection; tests pass a fake. */
  open?: () => Promise<OpenedDatabase>;
};

/** The open device database: its client and connection. */
export type DeviceDatabase = { client: DbClient; connection: OpenedDatabase };

const DeviceDatabaseContext = createContext<DeviceDatabase | null>(null);
/** The profile's database (D-122); set only by `ProfileDatabaseProvider`. */
const ProfileDatabaseContext = createContext<DbClient | null>(null);

function openAppDatabase(): Promise<OpenedDatabase> {
  return openDatabaseAsync(DATABASE_NAME);
}

async function closeQuietly(db: OpenedDatabase): Promise<void> {
  try {
    await db.closeAsync();
  } catch {
    // Closing a connection that failed to open may itself fail; nothing more can be done.
  }
}

/**
 * Opens the device database, runs the start-up PRAGMAs and pending migrations, then provides it
 * to the settings providers and `ProfileDatabaseProvider` (APP_ARCHITECTURE.md §3.1, D-57, D-122).
 * Screens never receive it: `useDb()` returns the profile's database. Nothing renders while opening (the splash stays
 * up); a failure shows the full-screen error view with Try again (UI_UX_AND_BRANDING.md §5.1).
 * The app never resets or recreates the data by itself.
 */
export function DatabaseProvider({
  children,
  onSettled,
  open = openAppDatabase,
}: DatabaseProviderProps) {
  const [state, setState] = useState<DatabaseState>({ status: 'opening', retrying: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let current: OpenedDatabase | null = null;

    async function start() {
      let connection: OpenedDatabase | null = null;
      try {
        connection = await open();
        if (cancelled) {
          // Unmounted while opening: close the connection nobody will use.
          await closeQuietly(connection);
          return;
        }
        current = connection;
        const client = await openExpoDb(connection);
        const { databasePath } = connection;
        // An existing database is copied before it is migrated (D-101); a fresh one needs no copy.
        await runMigrations(client, MIGRATIONS, undefined, (fromVersion) =>
          backupBeforeMigration(client, databasePath, fromVersion),
        );
        if (!cancelled) setState({ status: 'ready', device: { client, connection } });
      } catch (error) {
        if (__DEV__) console.error('The database could not be opened.', error);
        current = null;
        if (connection) await closeQuietly(connection);
        if (!cancelled) setState({ status: 'error' });
      }
    }

    void start();
    return () => {
      cancelled = true;
      if (current) void closeQuietly(current);
    };
  }, [attempt, open]);

  const { status } = state;
  useEffect(() => {
    if (status !== 'opening') onSettled?.(status);
  }, [status, onSettled]);

  const retry = useCallback(() => {
    setState({ status: 'opening', retrying: true });
    setAttempt((current) => current + 1);
  }, []);

  if (state.status === 'ready') {
    return (
      <DeviceDatabaseContext.Provider value={state.device}>
        {children}
      </DeviceDatabaseContext.Provider>
    );
  }
  if (state.status === 'error' || state.retrying) {
    return <DatabaseErrorView onRetry={retry} retrying={state.status === 'opening'} />;
  }
  return null;
}

/**
 * The profile's database client (D-122): the guest's or the signed-in account's. Screens, hooks,
 * exports, Reset all data and the sync receive it from here, never the device database.
 */
export function useDb(): DbClient {
  const client = useContext(ProfileDatabaseContext);
  if (!client) throw new Error('useDb must be used inside ProfileDatabaseProvider.');
  return client;
}

/** Provides the profile's database; for `ProfileDatabaseProvider` only (lint rule). */
export const ProfileDatabaseContextProvider = ProfileDatabaseContext.Provider;

/** The open device database; for `ProfileDatabaseProvider` only (lint rule). */
export function useDeviceDatabase(): DeviceDatabase {
  const device = useContext(DeviceDatabaseContext);
  if (!device) throw new Error('useDeviceDatabase must be used inside DatabaseProvider.');
  return device;
}

/** The device settings (theme, onboarding), the only use of the device database outside it. */
export type DeviceSettings = {
  getTheme(): Promise<ThemeSetting>;
  saveTheme(theme: ThemeSetting): Promise<void>;
  isOnboardingComplete(): Promise<boolean>;
  completeOnboarding(): Promise<void>;
  restartOnboarding(): Promise<void>;
  /** Welcome's one-time note about account data (D-122). */
  isProfileNoticeShown(): Promise<boolean>;
  markProfileNoticeShown(): Promise<void>;
};

export function useDeviceSettings(): DeviceSettings {
  const { client } = useDeviceDatabase();
  return useMemo(
    () => ({
      getTheme: () => getThemeSetting(client),
      saveTheme: (theme) => saveThemeSetting(client, theme),
      isOnboardingComplete: () => isOnboardingComplete(client),
      completeOnboarding: () => completeOnboarding(client),
      restartOnboarding: () => restartOnboarding(client),
      isProfileNoticeShown: () => isProfileNoticeShown(client),
      markProfileNoticeShown: () => markProfileNoticeShown(client),
    }),
    [client],
  );
}
