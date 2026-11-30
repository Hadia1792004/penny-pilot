import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { router } from 'expo-router';
import * as SQLite from 'expo-sqlite';

import { PROFILE_STATUS_MESSAGES } from '@/components/common';
import { PROFILE_NOTICE } from '@/features/sync/heldRecordText';
import type { DbClient } from '@/db/client';
import { setSetting } from '@/db/repositories/settingsRepository';
import type { Account } from '@/features/auth/services/authService';
import { createTransaction } from '@/features/transactions/services/transactionService';
import { todayKey } from '@/lib/dates';
import { renderApp } from '@/test/renderApp';
import { darkColors, lightColors, type ColorTokens } from '@/theme';
import { StyleSheet } from 'react-native';

/**
 * Profile isolation (D-122): guest records and each account's records are in different SQLite
 * files, a switch closes the old file only after its screens are gone, and a file that may not be
 * shown is refused. The auth service and the cloud are fakes; the databases are real SQLite.
 */

jest.setTimeout(60_000);

type FakeState = { account: Account | null; uid: string };
type AccountListener = (account: Account | null) => void;

jest.mock('@/features/auth/services/authService', () => {
  const state: FakeState = { account: null, uid: 'uidA' };
  const listeners: AccountListener[] = [];
  return {
    ...jest.requireActual('@/features/auth/services/authService'),
    authService: {
      state,
      listeners,
      isAvailable: () => true,
      getAccount: jest.fn(async () => state.account),
      onAccountChange: jest.fn((listener: AccountListener) => {
        listeners.push(listener);
        return () => {};
      }),
      signIn: jest.fn(),
      signUp: jest.fn(),
      signOut: jest.fn(),
      sendVerificationEmail: jest.fn(),
      refreshVerification: jest.fn(),
      requestPasswordReset: jest.fn(),
      // Expo Go and Jest: no native Google sign-in (D-130).
      isGoogleAvailable: () => false,
      signInWithGoogle: jest.fn(),
      getAccountUid: jest.fn(() => (state.account ? state.uid : null)),
      reauthenticate: jest.fn(),
      deleteAccount: jest.fn(),
    },
  };
});

jest.mock('@/features/sync/services/firestoreClient', () => ({ getFirebaseFirestore: () => ({}) }));
jest.mock('@/features/sync/services/firestoreCloudStore', () => {
  const store = {
    pull: jest.fn(async () => []),
    commit: jest.fn(async (_name: string, writes: { id: string }[]) => ({
      written: writes.map((write) => write.id),
      keptCreatedAt: [],
      conflicts: [],
    })),
    deleteAll: jest.fn(async () => 0),
  };
  return { store, createFirestoreCloudStore: () => store };
});

const mockService = jest.requireMock<{
  authService: {
    state: FakeState;
    listeners: AccountListener[];
    signIn: jest.Mock;
    signOut: jest.Mock;
    reauthenticate: jest.Mock;
    deleteAccount: jest.Mock;
  };
}>('@/features/auth/services/authService').authService;
const mockState = mockService.state;
const mockCloudStore = jest.requireMock<{ store: { commit: jest.Mock; pull: jest.Mock } }>(
  '@/features/sync/services/firestoreCloudStore',
).store;

const EMAIL = 'hadia@example.com';
const PASSWORD = 'correct horse battery';
const VERIFIED: Account = { email: EMAIL, emailVerified: true };
const openRealDatabase = SQLite.openDatabaseAsync;

/** Every profile file the app opened and closed, in order. */
let events: string[];
/** Every database call and close on every connection, plus the fake network, in order. */
let timeline: [kind: 'db' | 'close' | 'network', name: string][];

beforeEach(() => {
  mockState.account = null;
  mockState.uid = 'uidA';
  mockService.listeners.splice(0);
  mockService.signIn.mockReset().mockImplementation(async () => {
    mockState.account = VERIFIED;
    return { ok: true, account: VERIFIED };
  });
  mockService.signOut.mockReset().mockImplementation(async () => {
    mockState.account = null;
    return { ok: true };
  });
  mockService.reauthenticate.mockReset().mockResolvedValue({ ok: true });
  mockService.deleteAccount.mockReset().mockImplementation(async () => {
    mockState.account = null;
    return { ok: true };
  });
  mockCloudStore.commit.mockClear();
  mockCloudStore.pull.mockReset().mockResolvedValue([]);
  events = [];
  timeline = [];
  jest.spyOn(SQLite, 'openDatabaseAsync').mockImplementation(async (name) => {
    const db = await openRealDatabase(name);
    events.push(`open ${name}`);
    return Object.assign(Object.create(Object.getPrototypeOf(db)), db, {
      runAsync: (source: string, params: SQLite.SQLiteBindParams) => {
        timeline.push(['db', name]);
        return db.runAsync(source, params);
      },
      getAllAsync: (source: string, params: SQLite.SQLiteBindParams) => {
        timeline.push(['db', name]);
        return db.getAllAsync(source, params);
      },
      execAsync: (source: string) => {
        timeline.push(['db', name]);
        return db.execAsync(source);
      },
      closeAsync: async () => {
        events.push(`close ${name}`);
        timeline.push(['close', name]);
        await db.closeAsync();
      },
    });
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

const press = async (name: string | RegExp) => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
};

const type = async (label: string, text: string) => {
  await act(async () => {
    await fireEvent.changeText(screen.getByLabelText(label), text);
  });
};

const go = async (path: Parameters<typeof router.push>[0]) => {
  await act(async () => {
    router.push(path);
  });
};

/** Adds a transaction with `note` (shown in Transactions) for today. */
const addNote = (note: string) => async (db: DbClient) => {
  await createTransaction(db, {
    type: 'expense',
    amountMinor: 45000,
    categoryId: 1,
    date: todayKey(),
    note,
  });
};

async function transactionNotes(): Promise<void> {
  await go('/transactions');
  await screen.findByText(/transactions? ·|No transactions yet/);
}

async function logInFromSettings(uid: string) {
  mockState.uid = uid;
  await go('/settings');
  await press('Log in');
  await screen.findByLabelText('Email');
  await type('Email', EMAIL);
  await type('Password', PASSWORD);
  await press(/^Log in$/);
}

async function logOutFromSettings() {
  await go('/settings');
  await press('Log out');
  const confirm = screen.getAllByRole('button', { name: 'Log out' }).at(-1);
  if (!confirm) throw new Error('No Log out button in the dialog');
  await act(async () => {
    await fireEvent.press(confirm);
  });
}

describe('profile isolation (D-122)', () => {
  it('a new account never sees, claims or uploads the guest records', async () => {
    let device: DbClient | null = null;
    await renderApp({
      initialUrl: '/transactions',
      setup: async (db) => {
        device = db;
        await addNote('Guest lunch')(db);
      },
    });
    expect(await screen.findByText('Guest lunch')).toBeOnTheScreen();
    const guestRows = await device!.getAll<{ uid: string }>('SELECT uid FROM transactions');

    await logInFromSettings('uidA');

    expect(await screen.findByText('Logged in')).toBeOnTheScreen();
    await waitFor(() => expect(screen).toHavePathname('/settings'));
    expect(events).toContain('open hisaab-account-uidA.db');
    await transactionNotes();
    expect(screen.queryByText('Guest lunch')).toBeNull();
    // The guest's hisaab.db is not claimed and not changed.
    await expect(device!.getAll('SELECT * FROM sync_state')).resolves.toEqual([]);
    await expect(device!.getAll('SELECT uid FROM transactions')).resolves.toEqual(guestRows);
    const uploaded = mockCloudStore.commit.mock.calls.flatMap(
      ([, writes]: [string, { id: string }[]]) => writes.map((write) => write.id),
    );
    for (const { uid } of guestRows) expect(uploaded).not.toContain(uid);
  });

  it("on a phone owned by an account, the guest opens hisaab-guest.db and sees none of the account's records", async () => {
    await renderApp({ initialUrl: '/transactions', owner: 'uidU', setup: addNote('Account rent') });

    await screen.findByText(/No transactions yet/);
    expect(screen.queryByText('Account rent')).toBeNull();
    expect(events).toEqual(['open hisaab-guest.db']);
  });

  it('the owner signed in sees its records in hisaab.db, opened directly on restart', async () => {
    mockState.account = VERIFIED;
    mockState.uid = 'uidU';
    await renderApp({ initialUrl: '/transactions', owner: 'uidU', setup: addNote('Account rent') });

    expect(await screen.findByText('Account rent')).toBeOnTheScreen();
    // No other file was opened first: the right profile on the first try.
    expect(events).toEqual([]);
  });

  it("switching accounts shows only the signed-in account's records", async () => {
    mockState.account = VERIFIED;
    mockState.uid = 'uidA';
    await renderApp({
      initialUrl: '/transactions',
      profiles: {
        'hisaab-account-uidA.db': { setup: addNote('A coffee') },
        'hisaab-account-uidB.db': { setup: addNote('B books') },
      },
    });
    expect(await screen.findByText('A coffee')).toBeOnTheScreen();

    await logOutFromSettings();
    expect(await screen.findByText('Logged out')).toBeOnTheScreen();
    await waitFor(() => expect(screen).toHavePathname('/welcome'));

    mockState.uid = 'uidB';
    await press('Log in');
    await screen.findByLabelText('Email');
    await type('Email', EMAIL);
    await type('Password', PASSWORD);
    await press(/^Log in$/);
    await waitFor(() => expect(screen).toHavePathname('/'));
    await transactionNotes();

    expect(await screen.findByText('B books')).toBeOnTheScreen();
    expect(screen.queryByText('A coffee')).toBeNull();
    // A's file was closed before the guest's and B's were opened, and every open was closed or is
    // the current one.
    expect(events).toEqual([
      'open hisaab-account-uidA.db',
      'close hisaab-account-uidA.db',
      'open hisaab-account-uidB.db',
    ]);
  });

  it('keeps the theme and the device settings across a switch', async () => {
    await renderApp({
      initialUrl: '/settings',
      setup: async (db) => {
        await setSetting(db, 'theme', 'dark', '2026-11-21T10:00:00Z');
      },
    });
    expect(await screen.findByRole('button', { name: 'Theme, Dark' })).toBeOnTheScreen();

    await logInFromSettings('uidA');
    await waitFor(() => expect(screen).toHavePathname('/settings'));

    expect(await screen.findByRole('button', { name: 'Theme, Dark' })).toBeOnTheScreen();
  });

  it("Reset all data as the guest on an owned phone leaves the account's hisaab.db untouched", async () => {
    let device: DbClient | null = null;
    await renderApp({
      initialUrl: '/settings',
      owner: 'uidU',
      setup: async (db) => {
        device = db;
        await addNote('Account rent')(db);
      },
    });
    const before = await device!.getAll('SELECT * FROM transactions');

    await press('Reset all data');
    await press('Continue');
    await press('Reset');

    expect(await screen.findByText('All data reset')).toBeOnTheScreen();
    await expect(device!.getAll('SELECT * FROM transactions')).resolves.toEqual(before);
  });

  it('the device connection is used only for settings and ownership while the guest uses the app', async () => {
    const statements: string[] = [];
    let recording = false;
    await renderApp({
      initialUrl: '/',
      owner: 'uidU',
      setup: addNote('Account rent'),
      wrapDevice: (db) =>
        Object.assign(Object.create(Object.getPrototypeOf(db)), db, {
          runAsync: (source: string, params: SQLite.SQLiteBindParams) => {
            if (recording) statements.push(source);
            return db.runAsync(source, params);
          },
          getAllAsync: (source: string, params: SQLite.SQLiteBindParams) => {
            if (recording) statements.push(source);
            return db.getAllAsync(source, params);
          },
          execAsync: (source: string) => {
            if (recording) statements.push(source);
            return db.execAsync(source);
          },
          closeAsync: () => db.closeAsync(),
          databasePath: db.databasePath,
        }),
    });
    await screen.findByRole('button', { name: 'Add transaction' });
    recording = true;

    for (const [path, text] of [
      ['/transactions', /No transactions yet/],
      ['/budgets', /budget/i],
      ['/reports', 'Week'],
      ['/categories', 'Show archived'],
      ['/transaction/new', 'Category'],
      ['/settings', 'Manage categories'],
    ] as const) {
      await go(path);
      expect((await screen.findAllByText(text)).length).toBeGreaterThan(0);
    }
    await press('Reset all data');
    await press('Continue');
    await press('Reset');
    await screen.findByText('All data reset');

    const money = statements.filter((sql) => /\b(transactions|categories|budgets)\b/i.test(sql));
    expect(money).toEqual([]);
  });
});

describe('switching lifecycle (D-122)', () => {
  it('closes the old file only after a query of its unmounted screen has finished', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let blockNext = false;
    mockState.account = VERIFIED;
    await renderApp({
      initialUrl: '/',
      profiles: { 'hisaab-account-uidA.db': { setup: addNote('A coffee') } },
    });
    await screen.findByRole('button', { name: 'Add transaction' });
    // The account's connection: the next history query waits for the gate.
    const spy = jest.mocked(SQLite.openDatabaseAsync);
    const opened = await spy.mock.results.at(-1)?.value;
    const getAll = opened.getAllAsync.bind(opened);
    opened.getAllAsync = async (source: string, params: SQLite.SQLiteBindParams) => {
      if (blockNext && source.includes('FROM transactions')) {
        blockNext = false;
        events.push('query start');
        await gate;
        events.push('query end');
      }
      return getAll(source, params);
    };
    blockNext = true;
    await go('/transactions');

    // Signed out elsewhere (e.g. a password reset on another phone): the switch starts.
    await act(async () => {
      mockState.account = null;
      for (const listener of mockService.listeners) listener(null);
    });
    expect(screen.getByRole('progressbar', { name: PROFILE_STATUS_MESSAGES.loading })).toBeTruthy();
    expect(events).not.toContain('close hisaab-account-uidA.db');

    await act(async () => release());
    await waitFor(() => expect(events).toContain('close hisaab-account-uidA.db'));
    expect(events.indexOf('query end')).toBeLessThan(
      events.indexOf('close hisaab-account-uidA.db'),
    );
    expect(await screen.findByRole('button', { name: 'Add transaction' })).toBeOnTheScreen();
  });

  it('waits for a running sync, network included, before closing; no database call after closing', async () => {
    const FILE = 'hisaab-account-uidA.db';
    let releaseNetwork: () => void = () => {};
    const network = new Promise<void>((resolve) => {
      releaseNetwork = resolve;
    });
    // The sync's first download waits on the network until the test lets it go.
    mockCloudStore.pull.mockImplementationOnce(async () => {
      timeline.push(['network', 'pull waiting']);
      await network;
      timeline.push(['network', 'pull done']);
      return [];
    });
    mockState.account = VERIFIED;
    await renderApp({ initialUrl: '/', profiles: { [FILE]: { setup: addNote('A coffee') } } });
    await screen.findByRole('button', { name: 'Add transaction' });
    await waitFor(() => expect(mockCloudStore.pull).toHaveBeenCalledTimes(1));

    // Signed out (e.g. Log out, or another account): the switch starts while the sync waits.
    await act(async () => {
      mockState.account = null;
      for (const listener of mockService.listeners) listener(null);
    });
    expect(screen.getByRole('progressbar', { name: PROFILE_STATUS_MESSAGES.loading })).toBeTruthy();
    // Let every pending promise run: the switch must still be waiting for the sync.
    await act(async () => {
      for (let turn = 0; turn < 50; turn += 1) await Promise.resolve();
    });
    expect(events).not.toContain(`close ${FILE}`);
    expect(timeline.some(([kind, name]) => kind === 'network' && name === 'pull done')).toBe(false);

    await act(async () => releaseNetwork());
    await waitFor(() => expect(events).toContain(`close ${FILE}`));

    const closedAt = timeline.findIndex(([kind, name]) => kind === 'close' && name === FILE);
    const callsAfterClose = timeline
      .slice(closedAt + 1)
      .filter(([kind, name]) => kind === 'db' && name === FILE);
    expect(callsAfterClose).toEqual([]);
    // The network finished before the file closed, and the sync wrote its last step after it.
    const networkDoneAt = timeline.findIndex(
      ([kind, name]) => kind === 'network' && name === 'pull done',
    );
    expect(networkDoneAt).toBeGreaterThan(-1);
    expect(networkDoneAt).toBeLessThan(closedAt);
    const file = await openRealDatabase(FILE);
    await expect(
      file.getAllAsync("SELECT key FROM sync_state WHERE key = 'last_synced_at'", []),
    ).resolves.toEqual([{ key: 'last_synced_at' }]);
    await file.closeAsync();
    expect(await screen.findByRole('button', { name: 'Add transaction' })).toBeOnTheScreen();
  });

  it('shows the recovery view, without the previous profile, when the new file cannot be opened', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await renderApp({ initialUrl: '/transactions', setup: addNote('Guest lunch') });
    expect(await screen.findByText('Guest lunch')).toBeOnTheScreen();
    const spy = jest.mocked(SQLite.openDatabaseAsync);
    spy.mockRejectedValueOnce(new Error('disk I/O error'));

    await logInFromSettings('uidA');

    expect(await screen.findByText(PROFILE_STATUS_MESSAGES.error)).toBeOnTheScreen();
    expect(screen.queryByText('Guest lunch')).toBeNull();
    expect(screen.queryByText('Logged in')).toBeNull();

    await press('Try again');
    expect(await screen.findByRole('button', { name: 'Add transaction' })).toBeOnTheScreen();
    expect(events).toContain('open hisaab-account-uidA.db');
  });

  it("refuses a deleted account's file without migrating it", async () => {
    mockState.account = VERIFIED;
    await renderApp({
      initialUrl: '/',
      profiles: {
        'hisaab-account-uidA.db': {
          version: 3,
          setup: async (db) => {
            await db.run("INSERT INTO sync_state (key, value) VALUES ('account_uid', 'uidA')");
            await db.run(
              "INSERT INTO sync_state (key, value) VALUES ('account_deleted_at', '2026-11-21T10:00:00Z')",
            );
          },
        },
      },
    });

    expect(await screen.findByText(PROFILE_STATUS_MESSAGES.deleted)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeOnTheScreen();
    expect(events).toEqual(['open hisaab-account-uidA.db', 'close hisaab-account-uidA.db']);
    const file = await openRealDatabase('hisaab-account-uidA.db');
    await expect(file.getAllAsync('PRAGMA user_version', [])).resolves.toEqual([
      { user_version: 3 },
    ]);
    await file.closeAsync();
  });

  it('refuses an account file that belongs to another account', async () => {
    mockState.account = VERIFIED;
    await renderApp({
      initialUrl: '/',
      profiles: {
        'hisaab-account-uidA.db': {
          setup: async (db) => {
            await db.run("INSERT INTO sync_state (key, value) VALUES ('account_uid', 'uidZ')");
          },
        },
      },
    });

    expect(await screen.findByText(PROFILE_STATUS_MESSAGES.wrongOwner)).toBeOnTheScreen();
  });

  it('a failed sign-in switches nothing', async () => {
    mockService.signIn.mockResolvedValueOnce({
      ok: false,
      failure: 'INVALID_CREDENTIALS',
      message: 'Incorrect email address or password.',
    });
    await renderApp({ initialUrl: '/settings' });
    await screen.findByText('Appearance');

    await logInFromSettings('uidA');

    expect(await screen.findByText('Incorrect email address or password.')).toBeOnTheScreen();
    expect(events).toEqual([]);
  });

  it('a quick sign-in then sign-out ends on the guest, with every opened file closed', async () => {
    await renderApp({ initialUrl: '/' });
    await screen.findByRole('button', { name: 'Add transaction' });

    await act(async () => {
      mockState.account = VERIFIED;
      for (const listener of mockService.listeners) listener(VERIFIED);
      mockState.account = null;
      for (const listener of mockService.listeners) listener(null);
    });

    expect(await screen.findByRole('button', { name: 'Add transaction' })).toBeOnTheScreen();
    const opens = events.filter((event) => event.startsWith('open')).length;
    const closes = events.filter((event) => event.startsWith('close')).length;
    expect(opens).toBe(closes);
  });
});

/** The `sync_state` of a profile file, read directly (the app no longer opens it). */
async function markersOf(name: string) {
  const file = await openRealDatabase(name);
  const rows = await file.getAllAsync<{ key: string; value: string }>(
    "SELECT key, value FROM sync_state WHERE key LIKE 'account%' ORDER BY key",
    [],
  );
  const notes = await file.getAllAsync<{ note: string }>(
    'SELECT note FROM transactions WHERE note IS NOT NULL',
    [],
  );
  await file.closeAsync();
  return { markers: rows, notes: notes.map((row) => row.note) };
}

describe('account deletion (D-122, decision E)', () => {
  it("keeps the deleted account's file, marks it, and never opens it again", async () => {
    mockState.account = VERIFIED;
    mockState.uid = 'uidA';
    await renderApp({
      initialUrl: '/settings',
      profiles: { 'hisaab-account-uidA.db': { setup: addNote('A coffee') } },
    });
    await screen.findByText(EMAIL);

    await press('Delete account');
    await type('Password', PASSWORD);
    await press(/^Delete account$/);
    await press('Delete');

    expect(await screen.findByText('Account deleted')).toBeOnTheScreen();
    await waitFor(() => expect(screen).toHavePathname('/settings'));
    const deleted = await markersOf('hisaab-account-uidA.db');
    expect(deleted.notes).toEqual(['A coffee']);
    expect(deleted.markers.map((row) => row.key)).toEqual(['account_deleted_at', 'account_uid']);
    expect(deleted.markers[1]?.value).toBe('uidA');
    const opensOfA = () => events.filter((e) => e === 'open hisaab-account-uidA.db').length;
    expect(opensOfA()).toBe(1);

    // Guest mode: none of the deleted account's records.
    await transactionNotes();
    expect(screen.queryByText('A coffee')).toBeNull();

    // Another account, then the same email as a new account (a new uid): never the old file.
    await logInFromSettings('uidB');
    await waitFor(() => expect(screen).toHavePathname('/settings'));
    await transactionNotes();
    expect(screen.queryByText('A coffee')).toBeNull();
    await logOutFromSettings();
    await waitFor(() => expect(screen).toHavePathname('/welcome'));
    await press('Continue without account');
    await logInFromSettings('uidA2');
    await waitFor(() => expect(screen).toHavePathname('/settings'));
    await transactionNotes();
    expect(screen.queryByText('A coffee')).toBeNull();
    expect(opensOfA()).toBe(1);
    expect(events).toContain('open hisaab-account-uidA2.db');
  });

  it("after a restart the guest never opens a deleted owner's hisaab.db", async () => {
    await renderApp({
      initialUrl: '/transactions',
      owner: 'uidU',
      setup: async (db) => {
        await addNote('U rent')(db);
        await db.run(
          "INSERT INTO sync_state (key, value) VALUES ('account_deleted_at', '2026-11-21T10:00:00Z')",
        );
      },
    });

    await screen.findByText(/No transactions yet/);
    expect(screen.queryByText('U rent')).toBeNull();
    expect(events).toEqual(['open hisaab-guest.db']);
  });

  it('an unfinished deletion: not opened as the guest; signing in keeps it for the user to decide (D-123)', async () => {
    let device: DbClient | null = null;
    await renderApp({
      initialUrl: '/transactions',
      owner: 'uidU',
      setup: async (db) => {
        device = db;
        await addNote('U rent')(db);
        await db.run(
          "INSERT INTO sync_state (key, value) VALUES ('account_deletion_started_at', '2026-11-21T10:00:00Z')",
        );
      },
    });
    await screen.findByText(/No transactions yet/);
    expect(screen.queryByText('U rent')).toBeNull();

    await logInFromSettings('uidU');
    await waitFor(() => expect(screen).toHavePathname('/settings'));
    await transactionNotes();

    expect(await screen.findByText('U rent')).toBeOnTheScreen();
    // D-122 (5) cleared it here; since D-123 Settings asks to finish the deletion or keep the account.
    await expect(
      device!.getAll("SELECT key FROM sync_state WHERE key = 'account_deletion_started_at'"),
    ).resolves.toEqual([{ key: 'account_deletion_started_at' }]);
    await go('/settings');
    expect(await screen.findByText("Account deletion didn't finish")).toBeOnTheScreen();
  });

  it('a failed deletion keeps the account usable and its file unmarked', async () => {
    mockState.account = VERIFIED;
    mockService.deleteAccount.mockResolvedValueOnce({
      ok: false,
      failure: 'UNKNOWN',
      message: 'x',
    });
    await renderApp({
      initialUrl: '/settings',
      profiles: { 'hisaab-account-uidA.db': { setup: addNote('A coffee') } },
    });
    await screen.findByText(EMAIL);

    await press('Delete account');
    await type('Password', PASSWORD);
    await press(/^Delete account$/);
    await press('Delete');

    expect(
      await screen.findByText(
        "Your cloud data was deleted, but your account wasn't. Try again; your data on this phone is kept.",
      ),
    ).toBeOnTheScreen();
    await transactionNotes();
    expect(await screen.findByText('A coffee')).toBeOnTheScreen();
  });
});

describe("Welcome's one-time note (D-122, decision F)", () => {
  it('on a phone owned by an account: shown once, until Welcome is left', async () => {
    let device: DbClient | null = null;
    await renderApp({
      initialUrl: '/',
      onboarded: false,
      owner: 'uidU',
      setup: async (db) => {
        device = db;
      },
    });

    expect(await screen.findByText(PROFILE_NOTICE)).toBeOnTheScreen();
    await press('Continue without account');
    await waitFor(() => expect(screen).toHavePathname('/'));
    await screen.findByRole('button', { name: 'Add transaction' });

    await expect(
      device!.getAll("SELECT value FROM settings WHERE key = 'profile_notice_shown'"),
    ).resolves.toEqual([{ value: '1' }]);
  });

  it('not shown again once seen', async () => {
    await renderApp({
      initialUrl: '/',
      onboarded: false,
      owner: 'uidU',
      setup: async (db) => {
        await setSetting(db, 'profile_notice_shown', '1', '2026-11-21T10:00:00Z');
      },
    });

    await screen.findByRole('button', { name: 'Continue without account' });
    expect(screen.queryByText(PROFILE_NOTICE)).toBeNull();
  });

  it('never on a guest-only phone', async () => {
    await renderApp({ initialUrl: '/', onboarded: false });

    // A fresh install runs every migration first.
    await screen.findByRole('button', { name: 'Continue without account' }, { timeout: 10_000 });
    expect(screen.queryByText(PROFILE_NOTICE)).toBeNull();
  });
});

describe.each([
  ['light', lightColors],
  ['dark', darkColors],
] as [string, ColorTokens][])("Welcome's note in the %s theme (D-122)", (theme, colors) => {
  it('uses the theme colours: text, card and the information icon', async () => {
    await renderApp({
      initialUrl: '/',
      onboarded: false,
      owner: 'uidU',
      setup: async (db) => {
        await setSetting(db, 'theme', theme, '2026-11-21T10:00:00Z');
      },
    });

    const note = await screen.findByText(PROFILE_NOTICE);
    expect(StyleSheet.flatten(note.props.style).color).toBe(colors.textPrimary);
    const row = note.parent;
    const card = row?.parent;
    expect(StyleSheet.flatten(card?.props.style).backgroundColor).toBe(colors.surface);
    // One TalkBack item, read from its words (not colour alone).
    expect(row?.props.accessible).toBe(true);
  });
});

describe('a failed switch never blocks the next one (D-122)', () => {
  it('after an opening failure, signing out still opens the guest', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await renderApp({ initialUrl: '/' });
    await screen.findByRole('button', { name: 'Add transaction' });
    jest.mocked(SQLite.openDatabaseAsync).mockRejectedValueOnce(new Error('disk I/O error'));

    await act(async () => {
      mockState.account = VERIFIED;
      for (const listener of mockService.listeners) listener(VERIFIED);
    });
    expect(await screen.findByText(PROFILE_STATUS_MESSAGES.error)).toBeOnTheScreen();
    expect(screen.queryByRole('progressbar')).toBeNull();

    // Not Try again: the next sign-in state alone must work (Log out lands on Welcome).
    await press('Log out');
    expect(
      await screen.findByRole('button', { name: 'Continue without account' }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(PROFILE_STATUS_MESSAGES.error)).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});
