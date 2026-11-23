import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { deleteDatabaseAsync, openDatabaseAsync, type SQLiteBindParams } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import { AppText } from '@/components/ui';
import { DATABASE_ERROR_MESSAGE } from '@/components/common';
import { openExpoDb } from '@/db/expoClient';
import { getSchemaVersion, runMigrations } from '@/db/migrate';
import { MigrationBackupError } from '@/db/migrationBackup';
import { MIGRATIONS } from '@/db/migrations';
import { AppProviders } from '@/test/providers';

import {
  DatabaseProvider,
  useDb,
  useDeviceDatabase,
  type OpenedDatabase,
} from './DatabaseProvider';

/**
 * Start-up database handling (APP_ARCHITECTURE.md §3.1, UI_UX_AND_BRANDING.md §5.1, D-57).
 * `expo-sqlite` is the Jest stand-in backed by real SQLite (`__tests__/db/expoSqliteMock.ts`).
 */

/** Shows how many categories the provided client can read. */
function CategoryCount() {
  const db = useDeviceDatabase().client;
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    void db
      .getFirst<{ n: number }>('SELECT COUNT(*) AS n FROM categories')
      .then((row) => setCount(row?.n ?? null));
  }, [db]);
  return <AppText>{count === null ? 'Loading' : `${count} categories`}</AppText>;
}

/** A real database whose `closeAsync` is observed (methods wrapped: a class cannot be spread). */
async function openObserved(): Promise<OpenedDatabase & { closeAsync: jest.Mock }> {
  const db = await openDatabaseAsync('hisaab.db');
  return {
    runAsync: (source, params) => db.runAsync(source, params),
    getAllAsync: <T,>(source: string, params: SQLiteBindParams) =>
      db.getAllAsync<T>(source, params),
    execAsync: (source) => db.execAsync(source),
    closeAsync: jest.fn(() => db.closeAsync()),
    databasePath: db.databasePath,
  };
}

/** A promise the test resolves later. */
function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

let consoleError: jest.SpyInstance;

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

describe('DatabaseProvider', () => {
  it('opens and migrates the database, then provides one client (13 seeded categories)', async () => {
    const onSettled = jest.fn();
    await render(
      <DatabaseProvider onSettled={onSettled}>
        <CategoryCount />
      </DatabaseProvider>,
      { wrapper: AppProviders },
    );

    expect(await screen.findByText('13 categories')).toBeOnTheScreen();
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(onSettled).toHaveBeenCalledWith('ready');
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('renders nothing and keeps the splash while the database opens', async () => {
    const opening = deferred<OpenedDatabase>();
    const onSettled = jest.fn();
    await render(
      <DatabaseProvider open={() => opening.promise} onSettled={onSettled}>
        <CategoryCount />
      </DatabaseProvider>,
      { wrapper: AppProviders },
    );

    expect(screen.queryByText(/categories|Loading/)).toBeNull();
    expect(screen.queryByText(DATABASE_ERROR_MESSAGE)).toBeNull();
    expect(onSettled).not.toHaveBeenCalled();

    await act(async () => opening.resolve(await openDatabaseAsync('hisaab.db')));
    expect(await screen.findByText('13 categories')).toBeOnTheScreen();
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('shows the error view with only Try again when opening fails (§5.1)', async () => {
    const onSettled = jest.fn();
    await render(
      <DatabaseProvider
        open={() => Promise.reject(new Error('disk I/O error'))}
        onSettled={onSettled}
      >
        <CategoryCount />
      </DatabaseProvider>,
      { wrapper: AppProviders },
    );

    expect(await screen.findByText(DATABASE_ERROR_MESSAGE)).toBeOnTheScreen();
    expect(screen.getAllByRole('button').map((button) => button.props.accessibilityLabel)).toEqual([
      'Try again',
    ]);
    expect(screen.queryByText(/reset/i)).toBeNull();
    expect(screen.queryByText('13 categories')).toBeNull();
    // The splash hides so the error view is visible; details go to the development log only.
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(onSettled).toHaveBeenCalledWith('error');
    expect(consoleError).toHaveBeenCalledWith(
      'The database could not be opened.',
      expect.any(Error),
    );
  });

  it('closes the connection when a migration fails, and never shows raw errors', async () => {
    const db = await openObserved();
    const broken: OpenedDatabase = {
      ...db,
      execAsync: async (source) => {
        if (source.includes('CREATE TABLE categories')) throw new Error('database or disk is full');
        return db.execAsync(source);
      },
    };
    await render(
      <DatabaseProvider open={async () => broken}>
        <CategoryCount />
      </DatabaseProvider>,
      { wrapper: AppProviders },
    );

    expect(await screen.findByText(DATABASE_ERROR_MESSAGE)).toBeOnTheScreen();
    expect(screen.queryByText(/disk is full/)).toBeNull();
    expect(db.closeAsync).toHaveBeenCalledTimes(1);
  });

  it('refuses a database from a newer app version with the same error view', async () => {
    const db = await openDatabaseAsync('hisaab.db');
    await db.execAsync('PRAGMA user_version = 5');
    await render(
      <DatabaseProvider open={async () => db}>
        <CategoryCount />
      </DatabaseProvider>,
      { wrapper: AppProviders },
    );

    expect(await screen.findByText(DATABASE_ERROR_MESSAGE)).toBeOnTheScreen();
    expect(consoleError).toHaveBeenCalledWith(
      'The database could not be opened.',
      expect.objectContaining({ name: 'SchemaVersionError' }),
    );
  });

  it('Try again shows a spinner, then opens the database on the next attempt', async () => {
    const second = deferred<OpenedDatabase>();
    const open = jest
      .fn<Promise<OpenedDatabase>, []>()
      .mockRejectedValueOnce(new Error('database is locked'))
      .mockReturnValueOnce(second.promise);
    await render(
      <DatabaseProvider open={open}>
        <CategoryCount />
      </DatabaseProvider>,
      { wrapper: AppProviders },
    );
    const tryAgain = await screen.findByRole('button', { name: 'Try again' });

    await fireEvent.press(tryAgain);

    expect(screen.getByRole('button', { name: 'Try again' })).toBeBusy();
    await act(async () => second.resolve(await openDatabaseAsync('hisaab.db')));
    expect(await screen.findByText('13 categories')).toBeOnTheScreen();
    expect(open).toHaveBeenCalledTimes(2);
  });

  it('closes the connection when the app unmounts', async () => {
    const db = await openObserved();
    const view = await render(
      <DatabaseProvider open={async () => db}>
        <CategoryCount />
      </DatabaseProvider>,
      { wrapper: AppProviders },
    );
    await screen.findByText('13 categories');

    await view.unmount();

    await waitFor(() => expect(db.closeAsync).toHaveBeenCalledTimes(1));
  });

  it('closes a connection that finishes opening after the app unmounted', async () => {
    const opening = deferred<OpenedDatabase>();
    const db = await openObserved();
    const view = await render(
      <DatabaseProvider open={() => opening.promise}>
        <CategoryCount />
      </DatabaseProvider>,
      { wrapper: AppProviders },
    );

    await view.unmount();
    await act(async () => opening.resolve(db));

    expect(db.closeAsync).toHaveBeenCalledTimes(1);
  });

  it('the device database outside the provider is a programming error', async () => {
    await expect(render(<CategoryCount />, { wrapper: AppProviders })).rejects.toThrow(
      'useDeviceDatabase must be used inside DatabaseProvider.',
    );
  });

  it('never gives the device database to useDb: that needs ProfileDatabaseProvider (D-122)', async () => {
    function UsesDb() {
      useDb();
      return null;
    }
    await expect(
      render(
        <DatabaseProvider>
          <UsesDb />
        </DatabaseProvider>,
        { wrapper: AppProviders },
      ),
    ).rejects.toThrow('useDb must be used inside ProfileDatabaseProvider.');
  });
});

describe('DatabaseProvider with an existing version-1 database (D-101)', () => {
  /** A version-1 file database, like the phone's after Phase 7. */
  async function version1(name: string) {
    const db = await openDatabaseAsync(name);
    await runMigrations(await openExpoDb(db), MIGRATIONS.slice(0, 1));
    return db;
  }

  it('copies it next to itself under its own name (D-101, D-122), then migrates it', async () => {
    const db = await version1('provider-v1.db');
    await render(
      <DatabaseProvider open={async () => db}>
        <CategoryCount />
      </DatabaseProvider>,
      { wrapper: AppProviders },
    );

    expect(await screen.findByText('13 categories')).toBeOnTheScreen();
    expect(await getSchemaVersion(await openExpoDb(db))).toBe(MIGRATIONS.length);
    // `hisaab.db` gets `hisaab-backup-v1.db`; any other file a name of its own.
    const copy = await openDatabaseAsync('provider-v1-backup-v1.db');
    await expect(copy.getAllAsync('PRAGMA user_version', [])).resolves.toEqual([
      { user_version: 1 },
    ]);
    await copy.closeAsync();
    await deleteDatabaseAsync('provider-v1-backup-v1.db');
  });

  it('shows the error view and keeps version 1 when no copy can be made', async () => {
    const db = await version1('hisaab.db'); // in memory: there is no file to copy
    await render(
      <DatabaseProvider open={async () => db}>
        <CategoryCount />
      </DatabaseProvider>,
      { wrapper: AppProviders },
    );

    expect(await screen.findByText(DATABASE_ERROR_MESSAGE)).toBeOnTheScreen();
    expect(consoleError).toHaveBeenCalledWith(
      'The database could not be opened.',
      expect.any(MigrationBackupError),
    );
  });
});
