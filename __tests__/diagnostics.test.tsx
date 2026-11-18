import { act, fireEvent, screen } from 'expo-router/testing-library';
import * as SQLite from 'expo-sqlite';

import type { DbClient } from '@/db/client';
import { MIGRATIONS } from '@/db/migrations';
import { SELF_TEST_DATABASE_NAME } from '@/dev/expoSelfTestDatabase';
import { createTransaction } from '@/features/transactions/services/transactionService';
import { todayKey } from '@/lib/dates';
import { renderApp } from '@/test/renderApp';

/**
 * Diagnostics (development only) — UI_UX_AND_BRANDING.md §5.12, TESTING_STRATEGY.md §4.4. The
 * self-tests run on the Jest stand-in for expo-sqlite, on a separate temporary file.
 */

// Rendering the full router and running every self-test takes a while.
jest.setTimeout(60_000);

let db: DbClient;

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

const globals = globalThis as { __DEV__?: boolean };

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Diagnostics', () => {
  it('runs every self-test on a temporary database and shows the results', async () => {
    const deleteDatabase = jest.spyOn(SQLite, 'deleteDatabaseAsync');
    await renderApp({
      initialUrl: '/diagnostics',
      setup: async (client) => {
        db = client;
      },
    });
    expect(await screen.findByText(`Schema version: ${MIGRATIONS.length}`)).toBeOnTheScreen();

    await press('Run database self-tests');

    expect(await screen.findByText('31/31 passed')).toBeOnTheScreen();
    expect(screen.getByText(/^SQLite version: 3\.\d+\.\d+$/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^DEV-01 .*, passed$/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^DEV-15 .*, passed$/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^AC-13 .*, passed$/)).toBeOnTheScreen();
    expect(screen.queryByText(/^Failed/)).toBeNull();
    // The temporary file is removed afterwards (and before, in case one was left over).
    expect(deleteDatabase).toHaveBeenLastCalledWith(SELF_TEST_DATABASE_NAME);
    expect(screen.queryByText('The temporary self-test file could not be deleted.')).toBeNull();
  });

  it("never touches the user's data", async () => {
    const opened: string[] = [];
    const open = SQLite.openDatabaseAsync;
    await renderApp({
      initialUrl: '/diagnostics',
      setup: async (client) => {
        db = client;
        await createTransaction(client, {
          type: 'expense',
          amountMinor: 125000,
          categoryId: 1,
          date: todayKey(),
          note: 'Real data',
        });
      },
    });
    jest.spyOn(SQLite, 'openDatabaseAsync').mockImplementation((name) => {
      opened.push(name);
      return open(name);
    });
    await screen.findByText(`Schema version: ${MIGRATIONS.length}`);

    await press('Run database self-tests');
    await screen.findByText('31/31 passed');

    expect(new Set(opened)).toEqual(new Set([SELF_TEST_DATABASE_NAME]));
    await expect(db.getAll('SELECT note FROM transactions')).resolves.toEqual([
      { note: 'Real data' },
    ]);
    await expect(db.getFirst('SELECT COUNT(*) AS n FROM budgets')).resolves.toEqual({ n: 0 });
  });

  it('shows a failed test with its message instead of hiding it', async () => {
    const open = SQLite.openDatabaseAsync;
    await renderApp({ initialUrl: '/diagnostics' });
    await screen.findByText(`Schema version: ${MIGRATIONS.length}`);
    // A broken self-test database: every query after opening fails.
    type Database = Awaited<ReturnType<typeof SQLite.openDatabaseAsync>>;
    jest.spyOn(SQLite, 'openDatabaseAsync').mockImplementation(async (name) => {
      const real = await open(name);
      return {
        runAsync: (source: string, params: SQLite.SQLiteBindParams) =>
          real.runAsync(source, params),
        getAllAsync: () => Promise.reject(new Error('disk I/O error')),
        execAsync: (source: string) => real.execAsync(source),
        closeAsync: () => real.closeAsync(),
        databasePath: real.databasePath,
      } as unknown as Database;
    });

    await press('Run database self-tests');

    expect(await screen.findByText(/^0\/1 passed$/)).toBeOnTheScreen();
    expect(screen.getByText('Failed: UNKNOWN: disk I/O error')).toBeOnTheScreen();
  });

  describe('performance data (TC-HIS-12, D-67)', () => {
    async function openWithOneOwnTransaction() {
      await renderApp({
        initialUrl: '/diagnostics',
        setup: async (client) => {
          db = client;
          const food = await client.getFirst<{ id: number }>(
            "SELECT id FROM categories WHERE default_key = 'food_groceries'",
          );
          await createTransaction(client, {
            type: 'expense',
            amountMinor: 45000,
            categoryId: food?.id,
            date: todayKey(),
            note: 'My own lunch',
          });
        },
      });
      expect(await screen.findByText('Test transactions: 0')).toBeOnTheScreen();
    }

    const transactionCount = async () =>
      (await db.getFirst<{ n: number }>('SELECT COUNT(*) AS n FROM transactions'))?.n;

    it('seeds 1,000, refuses a second seed, times the query, then removes only them', async () => {
      // The refused second seed is logged in development; keep the test output clean.
      jest.spyOn(console, 'error').mockImplementation(() => {});
      await openWithOneOwnTransaction();
      expect(screen.getByRole('button', { name: 'Remove test transactions' })).toBeDisabled();

      await press('Seed 1,000 test transactions');
      expect(await screen.findByText('Test transactions: 1,000')).toBeOnTheScreen();
      expect(await transactionCount()).toBe(1001);

      await press('Seed 1,000 test transactions');
      expect(await screen.findByText('Remove the test transactions first.')).toBeOnTheScreen();
      expect(await transactionCount()).toBe(1001);

      await press('Time history queries');
      expect(
        await screen.findByText(/^Slowest history query: \d+ ms \(18 runs\)$/),
      ).toBeOnTheScreen();

      await press('Remove test transactions');
      expect(screen.getByText('Remove 1,000 test transactions?')).toBeOnTheScreen();
      expect(screen.getByText('Your own transactions are not touched.')).toBeOnTheScreen();
      const confirm = screen.getAllByRole('button', { name: 'Remove' }).at(-1);
      if (!confirm) throw new Error('No Remove button in the dialog');
      await act(async () => {
        await fireEvent.press(confirm);
      });

      expect(await screen.findByText('Test transactions: 0')).toBeOnTheScreen();
      const kept = await db.getAll<{ note: string }>('SELECT note FROM transactions');
      expect(kept).toEqual([{ note: 'My own lunch' }]);
    });

    it('times every screen load and a save (NFR-17, D-102), leaving the data unchanged', async () => {
      await openWithOneOwnTransaction();

      await press('Time screen loads');

      expect(await screen.findByText(/^\d of 8 within 300 ms \(3 runs each\)$/)).toBeOnTheScreen();
      for (const label of [
        'Home (this month)',
        'Home (last month)',
        'Transactions',
        'Budgets (this month)',
        'Reports (Month)',
        'Reports (Week)',
        'Manage Categories',
        'Saving a transaction',
      ]) {
        expect(
          screen.getByText(
            new RegExp(`^${label.replace(/[()]/g, '\\$&')}: \\d+ ms — (within|over) 300 ms$`),
          ),
        ).toBeOnTheScreen();
      }
      const kept = await db.getAll<{ note: string }>('SELECT note FROM transactions');
      expect(kept).toEqual([{ note: 'My own lunch' }]);
    });

    it('explains a failed timing run instead of showing raw errors', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      await renderApp({
        initialUrl: '/diagnostics',
        setup: async (client) => {
          await client.run('UPDATE categories SET is_archived = 1');
        },
      });
      await screen.findByText('Test transactions: 0');

      await press('Time screen loads');

      expect(await screen.findByText('No active categories to use.')).toBeOnTheScreen();
      expect(screen.queryByText(/within 300 ms/)).toBeNull();
    });

    it('Cancel in the confirmation removes nothing', async () => {
      await openWithOneOwnTransaction();
      await press('Seed 1,000 test transactions');
      await screen.findByText('Test transactions: 1,000');

      await press('Remove test transactions');
      await press('Cancel');

      expect(screen.getByText('Test transactions: 1,000')).toBeOnTheScreen();
      expect(await transactionCount()).toBe(1001);
    });

    it('explains when every category is archived', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      await renderApp({
        initialUrl: '/diagnostics',
        setup: async (client) => {
          await client.run('UPDATE categories SET is_archived = 1');
        },
      });
      await screen.findByText('Test transactions: 0');

      await press('Seed 1,000 test transactions');

      expect(await screen.findByText('No active categories to use.')).toBeOnTheScreen();
    });
  });

  it('is reachable from Settings → Developer in development', async () => {
    await renderApp({ initialUrl: '/settings' });

    expect(screen.getByText('Developer')).toBeOnTheScreen();
    await press('Diagnostics');

    expect(screen).toHavePathname('/diagnostics');
  });

  it('is hidden in Settings and redirects to Home in a release build', async () => {
    const previous = globals.__DEV__;
    globals.__DEV__ = false;
    try {
      await renderApp({ initialUrl: '/settings' });
      expect(screen.queryByText('Developer')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Diagnostics' })).toBeNull();

      await renderApp({ initialUrl: '/diagnostics' });
      expect(await screen.findByLabelText(/^Available balance/)).toBeOnTheScreen();
      expect(screen).toHavePathname('/');
      expect(screen.queryByRole('button', { name: 'Run database self-tests' })).toBeNull();
    } finally {
      globals.__DEV__ = previous;
    }
  });
});
