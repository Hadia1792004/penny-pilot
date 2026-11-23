import { router } from 'expo-router';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import * as SQLite from 'expo-sqlite';

import type { DbClient } from '@/db/client';
import { setSetting } from '@/db/repositories/settingsRepository';
import * as resetService from '@/features/settings/services/resetService';
import { createTransaction } from '@/features/transactions/services/transactionService';
import { todayKey } from '@/lib/dates';
import { renderApp } from '@/test/renderApp';

/**
 * Reset all data from Settings (FR-SET-03, D-26, UI_UX_AND_BRANDING.md §5.8, D-92) on a test
 * database in memory: TC-SET-03 and TC-SET-04 (automated parts) and TC-ONB-03.
 */

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

let db: DbClient;

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

/** Presses the last button with this name: the one in the open dialog. */
const pressInDialog = async (name: string) => {
  const button = screen.getAllByRole('button', { name }).at(-1);
  if (!button) throw new Error(`No ${name} button`);
  await act(async () => {
    await fireEvent.press(button);
  });
};

/** Android Back: the open Modal's onRequestClose (§4.1). */
const androidBack = async () => {
  const modal = screen.root
    ?.queryAll(
      (node) => typeof node.props.onRequestClose === 'function' && node.props.visible === true,
    )
    .at(-1);
  if (!modal) throw new Error('No open modal');
  await act(async () => {
    await fireEvent(modal, 'requestClose');
  });
};

const FIRST_TITLE = 'Reset all data?';
const FIRST_MESSAGE = 'This deletes all transactions, budgets and custom categories.';
const SECOND_TITLE = 'Are you absolutely sure?';
const SECOND_MESSAGE = "This can't be undone.";

/** A transaction, a custom category and a budget, and the theme set to Dark. */
async function seed(client: DbClient) {
  db = client;
  const food = await client.getFirst<{ id: number }>(
    "SELECT id FROM categories WHERE default_key = 'food_groceries'",
  );
  await createTransaction(client, {
    type: 'expense',
    amountMinor: 125000,
    categoryId: food?.id ?? 0,
    date: todayKey(),
    note: 'Lunch',
  });
  await client.run(
    `INSERT INTO categories (name, type, icon, color, created_at, updated_at)
     VALUES ('Gym', 'expense', 'barbell-outline', 'cat.teal', '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z')`,
  );
  await client.run(
    `INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at)
     VALUES (NULL, '2026-11', 1000000, '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z')`,
  );
  await setSetting(client, 'theme', 'dark', '2026-11-01T00:00:00Z');
}

const counts = async () =>
  db.getFirst<{ transactions: number; budgets: number; categories: number }>(
    `SELECT (SELECT COUNT(*) FROM transactions) AS transactions,
            (SELECT COUNT(*) FROM budgets) AS budgets,
            (SELECT COUNT(*) FROM categories) AS categories`,
  );

const UNTOUCHED = { transactions: 1, budgets: 1, categories: 14 };

async function openSettings() {
  await renderApp({ initialUrl: '/settings', setup: seed });
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Reset all data', () => {
  it('asks twice with the §5.8 wording', async () => {
    await openSettings();

    await press('Reset all data');
    expect(screen.getByText(FIRST_TITLE)).toBeOnTheScreen();
    expect(screen.getByText(FIRST_MESSAGE)).toBeOnTheScreen();

    await pressInDialog('Continue');
    expect(screen.queryByText(FIRST_TITLE)).toBeNull();
    expect(screen.getByText(SECOND_TITLE)).toBeOnTheScreen();
    expect(screen.getByText(SECOND_MESSAGE)).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Reset' }).length).toBeGreaterThan(0);
  });

  it('Cancel in the first dialog deletes nothing (TC-SET-03)', async () => {
    await openSettings();

    await press('Reset all data');
    await pressInDialog('Cancel');

    expect(screen.queryByText(FIRST_TITLE)).toBeNull();
    await expect(counts()).resolves.toEqual(UNTOUCHED);
  });

  it('Cancel in the second dialog deletes nothing (TC-SET-03)', async () => {
    await openSettings();

    await press('Reset all data');
    await pressInDialog('Continue');
    await pressInDialog('Cancel');

    expect(screen.queryByText(SECOND_TITLE)).toBeNull();
    await expect(counts()).resolves.toEqual(UNTOUCHED);
  });

  it('Android Back closes either dialog and deletes nothing (§4.1)', async () => {
    await openSettings();

    await press('Reset all data');
    await androidBack();
    expect(screen.queryByText(FIRST_TITLE)).toBeNull();

    await press('Reset all data');
    await pressInDialog('Continue');
    await androidBack();
    expect(screen.queryByText(SECOND_TITLE)).toBeNull();

    await expect(counts()).resolves.toEqual(UNTOUCHED);
  });

  it('confirming both resets the data, keeps the theme and onboarding, and shows a toast (TC-SET-04, TC-ONB-03)', async () => {
    await openSettings();

    await press('Reset all data');
    await pressInDialog('Continue');
    await pressInDialog('Reset');

    expect(await screen.findByText('All data reset')).toBeOnTheScreen();
    await expect(counts()).resolves.toEqual({ transactions: 0, budgets: 0, categories: 13 });
    // The theme is kept (D-26) and Welcome does not come back (FR-ONB-02).
    expect(screen.getByRole('button', { name: 'Theme, Dark' })).toBeOnTheScreen();
    await expect(
      db.getAll("SELECT key, value FROM settings WHERE key IN ('theme', 'onboarding_complete')"),
    ).resolves.toEqual(
      expect.arrayContaining([
        { key: 'theme', value: 'dark' },
        { key: 'onboarding_complete', value: '1' },
      ]),
    );
    expect(screen).toHavePathname('/settings');
    expect(screen.queryByText('Continue without account')).toBeNull();
  });

  it('also deletes the pre-migration copy, so reset data does not survive in it (D-101)', async () => {
    const deleteFile = jest.spyOn(SQLite, 'deleteDatabaseAsync');
    await openSettings();
    await press('Reset all data');
    await pressInDialog('Continue');
    await pressInDialog('Reset');

    expect(await screen.findByText('All data reset')).toBeOnTheScreen();
    expect(deleteFile).toHaveBeenCalledWith('hisaab-backup-v1.db');
  });

  it('refreshes screens that were already open (DataVersion)', async () => {
    await renderApp({ initialUrl: '/', setup: seed });
    expect(await screen.findByText('Lunch')).toBeOnTheScreen();

    await act(async () => {
      router.navigate('/settings');
    });
    await press('Reset all data');
    await pressInDialog('Continue');
    await pressInDialog('Reset');
    await screen.findByText('All data reset');

    await act(async () => {
      router.navigate('/');
    });
    expect(await screen.findByText('No transactions yet')).toBeOnTheScreen();
    expect(screen.queryByText('Lunch')).toBeNull();
  });

  it('shows a banner and keeps every record when the reset fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(resetService, 'resetAllData').mockRejectedValueOnce(new Error('disk I/O error'));
    await openSettings();

    await press('Reset all data');
    await pressInDialog('Continue');
    await pressInDialog('Reset');

    expect(
      await screen.findByText("Couldn't reset your data. Nothing was deleted."),
    ).toBeOnTheScreen();
    expect(screen.queryByText('All data reset')).toBeNull();
    await expect(counts()).resolves.toEqual(UNTOUCHED);
  });

  it('shows that it is busy and cannot be started twice while running', async () => {
    let finish: () => void = () => {};
    const running = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const reset = jest.spyOn(resetService, 'resetAllData').mockReturnValueOnce(running);
    await openSettings();

    await press('Reset all data');
    await pressInDialog('Continue');
    await pressInDialog('Reset');

    expect(screen.getByRole('button', { name: 'Reset all data, Resetting…' })).toBeOnTheScreen();
    await press('Reset all data, Resetting…');
    expect(screen.queryByText(FIRST_TITLE)).toBeNull();

    await act(async () => {
      finish();
      await running;
    });
    expect(await screen.findByText('All data reset')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Reset all data' })).toBeOnTheScreen();
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
