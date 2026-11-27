import { router } from 'expo-router';
import { act, fireEvent, screen, within } from 'expo-router/testing-library';

import type { DbClient } from '@/db/client';
import { setSetting } from '@/db/repositories/settingsRepository';
import type { Account } from '@/features/auth/services/authService';
import { HELD_RECORD_MESSAGES } from '@/features/sync/heldRecordText';
import { createTransaction } from '@/features/transactions/services/transactionService';
import { monthKey, todayKey } from '@/lib/dates';
import { renderApp } from '@/test/renderApp';
import { darkColors, lightColors, type ColorTokens } from '@/theme';
import { StyleSheet } from 'react-native';

/**
 * Held records in the screens (D-122): a held record says its changes stay on this phone, and
 * deleting one that has a cloud copy says it is deleted on this phone only — never that it left
 * every phone. Settings counts the records kept on the phone. The phone is owned by account
 * `uidU`, signed in; held rows are made the way migration 4 makes them.
 */

jest.setTimeout(60_000);

const ACCOUNT: Account = { email: 'hadia@example.com', emailVerified: true };

jest.mock('@/features/auth/services/authService', () => {
  const state: { account: Account | null } = { account: null };
  return {
    ...jest.requireActual('@/features/auth/services/authService'),
    authService: {
      state,
      isAvailable: () => true,
      getAccount: jest.fn(async () => state.account),
      onAccountChange: jest.fn(() => () => {}),
      signIn: jest.fn(),
      signUp: jest.fn(),
      signOut: jest.fn(),
      sendVerificationEmail: jest.fn(),
      refreshVerification: jest.fn(),
      requestPasswordReset: jest.fn(),
      // Expo Go and Jest: no native Google sign-in (D-130).
      isGoogleAvailable: () => false,
      signInWithGoogle: jest.fn(),
      getAccountUid: jest.fn(() => (state.account ? 'uidU' : null)),
      reauthenticate: jest.fn(),
      deleteAccount: jest.fn(),
    },
  };
});
// No cloud: nothing syncs while the screens are tested.
jest.mock('@/features/sync/services/firestoreClient', () => ({ getFirebaseFirestore: () => null }));

const mockState = jest.requireMock<{ authService: { state: { account: Account | null } } }>(
  '@/features/auth/services/authService',
).authService.state;

beforeEach(() => {
  mockState.account = ACCOUNT;
});

afterEach(() => {
  jest.restoreAllMocks();
});

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

const pressInDialog = async (dialogTitle: string, name: string) => {
  const dialog = screen.getByText(dialogTitle).parent?.parent;
  if (!dialog) throw new Error(`No dialog "${dialogTitle}"`);
  await act(async () => {
    await fireEvent.press(within(dialog).getByRole('button', { name }));
  });
};

/** Marks a row uploaded once (it has a cloud copy) and/or held, as a sync and migration 4 do. */
async function mark(db: DbClient, table: string, id: number, { inCloud = false } = {}) {
  if (inCloud) {
    await db.run(`UPDATE ${table} SET synced_rev = change_rev, cloud_version = 1 WHERE id = ?`, [
      id,
    ]);
  }
  await db.run(`UPDATE ${table} SET local_only = 1 WHERE id = ?`, [id]);
}

async function addExpense(db: DbClient, note: string): Promise<number> {
  await createTransaction(db, {
    type: 'expense',
    amountMinor: 45000,
    categoryId: 1,
    date: todayKey(),
    note,
  });
  const row = await db.getFirst<{ id: number }>('SELECT id FROM transactions WHERE note = ?', [
    note,
  ]);
  return row?.id ?? 0;
}

async function addCategory(db: DbClient, name: string): Promise<number> {
  const result = await db.run(
    `INSERT INTO categories (name, type, icon, color, created_at, updated_at)
     VALUES (?, 'expense', 'home-outline', 'cat.teal', '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z')`,
    [name],
  );
  return result.lastInsertRowId;
}

describe('held transactions (D-122)', () => {
  it('with a cloud copy: the caption, and a delete that says "this phone only"', async () => {
    let id = 0;
    await renderApp({
      owner: 'uidU',
      setup: async (db) => {
        id = await addExpense(db, 'Held, uploaded once');
        await mark(db, 'transactions', id, { inCloud: true });
      },
      initialUrl: '/',
    });
    await screen.findByRole('button', { name: 'Add transaction' });
    await act(async () => {
      router.push(`/transaction/${id}`);
    });

    expect(await screen.findByText(HELD_RECORD_MESSAGES.caption)).toBeOnTheScreen();
    await press('Delete transaction');
    expect(screen.getByText(HELD_RECORD_MESSAGES.deleteMessage)).toBeOnTheScreen();
    expect(screen.queryByText("This can't be undone.")).toBeNull();
    await pressInDialog('Delete this transaction?', 'Delete');

    expect(await screen.findByText(HELD_RECORD_MESSAGES.deletedToast)).toBeOnTheScreen();
    expect(screen.queryByText(/all (your )?(devices|phones)/i)).toBeNull();
  });

  it('never uploaded: the caption, and the usual delete', async () => {
    let id = 0;
    await renderApp({
      owner: 'uidU',
      setup: async (db) => {
        id = await addExpense(db, 'Held, phone only');
        await mark(db, 'transactions', id);
      },
      initialUrl: '/',
    });
    await screen.findByRole('button', { name: 'Add transaction' });
    await act(async () => {
      router.push(`/transaction/${id}`);
    });

    expect(await screen.findByText(HELD_RECORD_MESSAGES.caption)).toBeOnTheScreen();
    await press('Delete transaction');
    expect(screen.getByText("This can't be undone.")).toBeOnTheScreen();
    await pressInDialog('Delete this transaction?', 'Delete');
    expect(await screen.findByText('Transaction deleted')).toBeOnTheScreen();
  });

  it('a record that is not held has no caption', async () => {
    let id = 0;
    await renderApp({
      owner: 'uidU',
      setup: async (db) => {
        id = await addExpense(db, 'Normal');
      },
      initialUrl: '/',
    });
    await screen.findByRole('button', { name: 'Add transaction' });
    await act(async () => {
      router.push(`/transaction/${id}`);
    });

    expect(await screen.findByDisplayValue('Normal')).toBeOnTheScreen();
    expect(screen.queryByText(HELD_RECORD_MESSAGES.caption)).toBeNull();
  });
});

describe('held categories and budgets (D-122)', () => {
  it('a held category with a cloud copy: the caption, and "this phone only" on delete', async () => {
    let id = 0;
    await renderApp({
      owner: 'uidU',
      setup: async (db) => {
        id = await addCategory(db, 'Gym');
        await mark(db, 'categories', id, { inCloud: true });
      },
      initialUrl: '/',
    });
    await screen.findByRole('button', { name: 'Add transaction' });
    await act(async () => {
      router.push(`/categories/${id}`);
    });

    expect(await screen.findByText(HELD_RECORD_MESSAGES.caption)).toBeOnTheScreen();
    await press(/^Delete$/);
    expect(screen.getByText(HELD_RECORD_MESSAGES.deleteMessage)).toBeOnTheScreen();
    await pressInDialog("Delete 'Gym'?", 'Delete');
    expect(await screen.findByText(HELD_RECORD_MESSAGES.deletedToast)).toBeOnTheScreen();
  });

  it('a held budget with a cloud copy: the sheet\'s caption, and "this phone only" on remove', async () => {
    await renderApp({
      owner: 'uidU',
      setup: async (db) => {
        const result = await db.run(
          `INSERT INTO budgets (category_id, effective_month, amount_minor, created_at, updated_at)
           VALUES (NULL, ?, 3000000, '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z')`,
          [monthKey(new Date())],
        );
        await mark(db, 'budgets', result.lastInsertRowId, { inCloud: true });
      },
      initialUrl: '/budgets',
    });

    await press(/^Overall budget/);
    expect(await screen.findByText(HELD_RECORD_MESSAGES.caption)).toBeOnTheScreen();
    await press('Remove budget');
    expect(screen.getByText(HELD_RECORD_MESSAGES.deleteMessage)).toBeOnTheScreen();
    await pressInDialog('Remove this budget?', 'Remove');
    expect(await screen.findByText(HELD_RECORD_MESSAGES.deletedToast)).toBeOnTheScreen();
  });
});

describe('Settings and held records (D-122)', () => {
  it('counts the records kept on this phone, and the Reset dialog says what happens to them', async () => {
    await renderApp({
      owner: 'uidU',
      setup: async (db) => {
        await mark(db, 'transactions', await addExpense(db, 'One'));
        await mark(db, 'transactions', await addExpense(db, 'Two'), { inCloud: true });
      },
      initialUrl: '/settings',
    });

    expect(await screen.findByText('2 records stay on this phone only.')).toBeOnTheScreen();
    await press('Reset all data');
    await pressInDialog('Reset all data?', 'Continue');
    expect(
      screen.getByText(`This can't be undone. ${HELD_RECORD_MESSAGES.resetExtra}`),
    ).toBeOnTheScreen();
  });

  it('shows no count when nothing is held, and none for the guest', async () => {
    await renderApp({ owner: 'uidU', initialUrl: '/settings' });
    await screen.findByText('Appearance');
    expect(screen.queryByText(/stays? on this phone only\./)).toBeNull();

    await press('Reset all data');
    await pressInDialog('Reset all data?', 'Continue');
    expect(screen.getByText("This can't be undone.")).toBeOnTheScreen();
  });
});

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
] as [string, ColorTokens][])('held-record texts in the %s theme (D-122)', (theme, colors) => {
  const colorOf = (text: string) =>
    StyleSheet.flatten(screen.getByText(text).props.style).color as string;
  const withTheme = async (db: DbClient) => {
    await setSetting(db, 'theme', theme, '2026-11-21T10:00:00Z');
  };

  it('the caption and the "this phone only" message use the theme colours', async () => {
    let id = 0;
    await renderApp({
      owner: 'uidU',
      setup: async (db) => {
        await withTheme(db);
        id = await addExpense(db, 'Held, uploaded once');
        await mark(db, 'transactions', id, { inCloud: true });
      },
      initialUrl: '/',
    });
    await screen.findByRole('button', { name: 'Add transaction' });
    await act(async () => {
      router.push(`/transaction/${id}`);
    });

    expect(await screen.findByText(HELD_RECORD_MESSAGES.caption)).toBeOnTheScreen();
    expect(colorOf(HELD_RECORD_MESSAGES.caption)).toBe(colors.textSecondary);
    await press('Delete transaction');
    expect(colorOf(HELD_RECORD_MESSAGES.deleteMessage)).toBe(colors.textSecondary);
  });

  it('the Settings count uses the theme colours', async () => {
    await renderApp({
      owner: 'uidU',
      setup: async (db) => {
        await withTheme(db);
        await mark(db, 'transactions', await addExpense(db, 'One'));
      },
      initialUrl: '/settings',
    });

    expect(await screen.findByText('1 record stays on this phone only.')).toBeOnTheScreen();
    expect(colorOf('1 record stays on this phone only.')).toBe(colors.textSecondary);
  });
});
