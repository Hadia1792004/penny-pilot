import { openDatabaseAsync } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { DatabaseErrorView } from '@/components/common';
import type { DbClient } from '@/db/client';
import { openExpoDb, type ExpoDatabase } from '@/db/expoClient';
import { runMigrations } from '@/db/migrate';
import { backupBeforeMigration } from '@/db/migrationBackup';
import { MIGRATIONS } from '@/db/migrations';

/** The app's only database file (APP_ARCHITECTURE.md §4). */
export const DATABASE_NAME = 'hisaab.db';

/**
 * An open expo-sqlite connection: what the client needs, plus closing it and its file path (the
 * backup copy before a migration is written next to it, D-101).
 */
export type OpenedDatabase = ExpoDatabase & { closeAsync(): Promise<void>; databasePath: string };

type DatabaseState =
  | { status: 'opening'; retrying: boolean }
  | { status: 'ready'; client: DbClient }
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

const DatabaseContext = createContext<DbClient | null>(null);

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
 * Opens the database, runs the start-up PRAGMAs and pending migrations, then provides the single
 * `DbClient` (APP_ARCHITECTURE.md §3.1, D-57). Nothing renders while opening (the splash stays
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
        if (!cancelled) setState({ status: 'ready', client });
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
    return <DatabaseContext.Provider value={state.client}>{children}</DatabaseContext.Provider>;
  }
  if (state.status === 'error' || state.retrying) {
    return <DatabaseErrorView onRetry={retry} retrying={state.status === 'opening'} />;
  }
  return null;
}

/** The app's database client; repositories and services receive it from here. */
export function useDb(): DbClient {
  const client = useContext(DatabaseContext);
  if (!client) throw new Error('useDb must be used inside DatabaseProvider.');
  return client;
}
