import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import type { DbClient } from '@/db/client';
import { setSetting } from '@/db/repositories/settingsRepository';
import { ACCOUNT_PRIVACY_LINE } from '@/features/auth/components/AccountForm';
import type { Account } from '@/features/auth/services/authService';
import { SyncError } from '@/features/sync/services/syncErrors';
import { createTransaction } from '@/features/transactions/services/transactionService';
import { todayKey } from '@/lib/dates';
import { darkColors } from '@/theme';
import { renderApp } from '@/test/renderApp';

/**
 * Settings → Account and the Account screen (FR-AUTH-01, FR-AUTH-05, UI_UX_AND_BRANDING.md §5.8,
 * §5.13, D-105) on the whole app. The app's auth service is replaced by a controllable fake, so no
 * network is involved; the real service and client are tested in src/features/auth/services/.
 */

jest.setTimeout(60_000);

const EMAIL = 'hadia@example.com';
const PASSWORD = 'correct horse battery';
const VERIFIED: Account = { email: EMAIL, emailVerified: true };
/** A Google-only account (D-130): verified by Google, no password. */
const GOOGLE_ACCOUNT: Account = { email: EMAIL, emailVerified: true, signInMethod: 'google' };
const NETWORK_MESSAGE = "Couldn't connect. Check your internet connection and try again.";

type FakeState = { available: boolean; account: Account | null };

/**
 * The fake is built inside the factory: Jest runs it while the imports above load, before any
 * variable of this file is set. Tests reach it through `jest.requireMock`.
 */
jest.mock('@/features/auth/services/authService', () => {
  const state: FakeState = { available: true, account: null };
  return {
    ...jest.requireActual('@/features/auth/services/authService'),
    authService: {
      state,
      isAvailable: () => state.available,
      getAccount: jest.fn(async () => state.account),
      onAccountChange: jest.fn(() => () => {}),
      signIn: jest.fn(),
      signUp: jest.fn(),
      signOut: jest.fn(),
      sendVerificationEmail: jest.fn(),
      refreshVerification: jest.fn(),
      requestPasswordReset: jest.fn(),
      // Expo Go and Jest: no native Google sign-in (D-130).
      isGoogleAvailable: jest.fn(() => false),
      signInWithGoogle: jest.fn(),
      getAccountUid: jest.fn(() => (state.account ? 'uid-1' : null)),
      reauthenticate: jest.fn(),
      deleteAccount: jest.fn(),
    },
  };
});

/**
 * The cloud side of the sync: none by default (as in a build without Firebase settings); tests of
 * account deletion and Sync now switch on a fake that accepts every upload.
 */
jest.mock('@/features/sync/services/firestoreClient', () => {
  const cloud = { enabled: false };
  return { cloud, getFirebaseFirestore: () => (cloud.enabled ? {} : null) };
});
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

/** Home's data hook, wrapped so a test can tell whether Home mounted (P8-D129-04). */
jest.mock('@/features/transactions/hooks/useDashboard', () => {
  const actual = jest.requireActual<typeof import('@/features/transactions/hooks/useDashboard')>(
    '@/features/transactions/hooks/useDashboard',
  );
  return { ...actual, useDashboard: jest.fn(actual.useDashboard) };
});

const mockUseDashboard = jest.requireMock<{ useDashboard: jest.Mock }>(
  '@/features/transactions/hooks/useDashboard',
).useDashboard;

const mockCloud = jest.requireMock<{ cloud: { enabled: boolean } }>(
  '@/features/sync/services/firestoreClient',
).cloud;
const mockCloudStore = jest.requireMock<{
  store: { pull: jest.Mock; commit: jest.Mock; deleteAll: jest.Mock };
}>('@/features/sync/services/firestoreCloudStore').store;

const mockService = jest.requireMock<{
  authService: {
    state: FakeState;
    getAccount: jest.Mock;
    signIn: jest.Mock;
    isGoogleAvailable: jest.Mock;
    signInWithGoogle: jest.Mock;
    signUp: jest.Mock;
    signOut: jest.Mock;
    sendVerificationEmail: jest.Mock;
    refreshVerification: jest.Mock;
    requestPasswordReset: jest.Mock;
    reauthenticate: jest.Mock;
    deleteAccount: jest.Mock;
  };
}>('@/features/auth/services/authService').authService;
const mockState = mockService.state;

let db: DbClient;

beforeEach(() => {
  mockState.available = true;
  mockState.account = null;
  mockService.getAccount.mockClear();
  // Like Firebase: a successful sign-in or sign-out changes the current account.
  mockService.signIn.mockReset().mockImplementation(async () => {
    mockState.account = VERIFIED;
    return { ok: true, account: VERIFIED };
  });
  // As in Expo Go: no native Google sign-in unless a test switches it on (D-130).
  mockService.isGoogleAvailable.mockReset().mockReturnValue(false);
  mockService.signInWithGoogle.mockReset().mockImplementation(async () => {
    mockState.account = GOOGLE_ACCOUNT;
    return { ok: true, account: GOOGLE_ACCOUNT };
  });
  mockService.signUp.mockReset().mockResolvedValue({ ok: true });
  mockService.signOut.mockReset().mockImplementation(async () => {
    mockState.account = null;
    return { ok: true };
  });
  mockService.reauthenticate.mockReset().mockResolvedValue({ ok: true });
  mockService.deleteAccount.mockReset().mockResolvedValue({ ok: true });
  mockCloud.enabled = false;
  mockCloudStore.deleteAll.mockClear();
  mockCloudStore.commit.mockClear();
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

type HostElement = ReturnType<typeof screen.getByText>;

/** The text colour of an element, or of the element showing `text`. */
const colorOf = (target: string | HostElement) =>
  StyleSheet.flatten((typeof target === 'string' ? screen.getByText(target) : target).props.style)
    .color;

async function openSettings() {
  await renderApp({
    initialUrl: '/settings',
    setup: async (client) => {
      db = client;
    },
  });
  await screen.findByText('Appearance');
}

async function openAccount() {
  await openSettings();
  await press('Log in');
  await screen.findByLabelText('Email');
}

/**
 * The form's own button: the Settings or Welcome screen underneath has a "Log in" and a
 * "Create account" button too, and the form is the last one rendered.
 */
const submitButton = (name: string) => {
  const button = screen.getAllByRole('button', { name }).at(-1);
  if (!button) throw new Error(`No ${name} button`);
  return button;
};
const submit = async (name: 'Log in' | 'Create account') => {
  await act(async () => {
    await fireEvent.press(submitButton(name));
  });
};
const TO_CREATE_ACCOUNT = "Don't have an account? Create account";
const TO_LOG_IN = 'Already have an account? Log in';
/** The link at the bottom of Log in (D-124). */
const toCreateAccount = () => press(TO_CREATE_ACCOUNT);

describe('Settings → Account', () => {
  it('is hidden completely when accounts are unavailable', async () => {
    mockState.available = false;
    await openSettings();

    expect(screen.queryByText('Account')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Log in' })).toBeNull();
    expect(mockService.getAccount).not.toHaveBeenCalled();
  });

  it('signed out: Log in, Create account and the caption, first in Settings', async () => {
    await openSettings();

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Create account' })).toBeOnTheScreen();
    expect(
      screen.getByText('Optional. Everything in Penny-Pilot works without an account.'),
    ).toBeOnTheScreen();
    const groups = screen
      .getAllByText(/^(Account|Appearance|Data|About)$/)
      .map((node) => node.props.children);
    expect(groups).toEqual(['Account', 'Appearance', 'Data', 'About']);
  });

  it('signed in: the email and Log out', async () => {
    mockState.account = VERIFIED;
    await openSettings();

    expect(await screen.findByText(EMAIL)).toBeOnTheScreen();
    expect(screen.getByText('Logged in as')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeOnTheScreen();
    expect(screen.queryByText(/Everything in Penny-Pilot works without/)).toBeNull();
  });

  it('Log out asks first; Cancel keeps the account', async () => {
    mockState.account = VERIFIED;
    await openSettings();
    await screen.findByText(EMAIL);

    await press('Log out');
    expect(screen.getByText('Log out?')).toBeOnTheScreen();
    expect(screen.getByText('Your data stays on this phone.')).toBeOnTheScreen();
    await press('Cancel');

    expect(mockService.signOut).not.toHaveBeenCalled();
    expect(screen.getByText(EMAIL)).toBeOnTheScreen();
  });

  it('logging out shows "Logged out", returns to Welcome and changes no data on the phone', async () => {
    mockState.account = VERIFIED;
    await renderApp({
      initialUrl: '/settings',
      setup: async (client) => {
        db = client;
        await createTransaction(client, {
          type: 'expense',
          amountMinor: 45000,
          categoryId: 1,
          date: todayKey(),
          note: 'Kept after sign-out',
        });
      },
    });
    await screen.findByText(EMAIL);
    const before = await db.getAll('SELECT * FROM transactions');
    const categoriesBefore = await db.getAll('SELECT * FROM categories ORDER BY id');

    await press('Log out');
    const confirm = screen.getAllByRole('button', { name: 'Log out' }).at(-1);
    if (!confirm) throw new Error('No Log out button in the dialog');
    await act(async () => {
      await fireEvent.press(confirm);
    });

    expect(await screen.findByText('Logged out')).toBeOnTheScreen();
    expect(mockService.signOut).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByRole('button', { name: 'Continue without account' }),
    ).toBeOnTheScreen();
    expect(screen).toHavePathname('/welcome');
    await expect(
      db.getAll("SELECT value FROM settings WHERE key = 'onboarding_complete'"),
    ).resolves.toEqual([{ value: '0' }]);
    await expect(db.getAll('SELECT * FROM transactions')).resolves.toEqual(before);
    await expect(db.getAll('SELECT * FROM categories ORDER BY id')).resolves.toEqual(
      categoriesBefore,
    );
  });

  // P8-D129-04: after Log out, Welcome must replace Settings without Home showing first (D-121).
  describe.each([
    ['after continuing as the guest (Welcome flag set)', true],
    ['after logging in from Welcome (flag not set)', false],
  ])('logging out %s', (_case, onboarded) => {
    it('opens Welcome without mounting Home first', async () => {
      mockState.account = VERIFIED;
      await renderApp({ initialUrl: '/settings', onboarded });
      await screen.findByText(EMAIL);
      const homeRendersBefore = mockUseDashboard.mock.calls.length;

      await press('Log out');
      const confirm = screen.getAllByRole('button', { name: 'Log out' }).at(-1);
      if (!confirm) throw new Error('No Log out button in the dialog');
      await act(async () => {
        await fireEvent.press(confirm);
      });

      expect(
        await screen.findByRole('button', { name: 'Continue without account' }),
      ).toBeOnTheScreen();
      expect(await screen.findByText('Logged out')).toBeOnTheScreen();
      expect(screen).toHavePathname('/welcome');
      expect(mockUseDashboard.mock.calls.length).toBe(homeRendersBefore);

      // The spy does see Home: continuing as the guest mounts it.
      await press('Continue without account');
      await screen.findByText('Income and expenses');
      expect(mockUseDashboard.mock.calls.length).toBeGreaterThan(homeRendersBefore);
    });
  });
});

describe('Account screen', () => {
  it('opens as Log in only, with the privacy line and no password helper', async () => {
    await openAccount();

    expect(screen).toHavePathname('/account');
    // Log in only: its own button and link, no Create account form (D-124).
    expect(screen.getByRole('button', { name: TO_CREATE_ACCOUNT })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeOnTheScreen();
    expect(screen.queryByRole('tab', { name: 'Create account' })).toBeNull();
    expect(screen.getByText(ACCOUNT_PRIVACY_LINE)).toBeOnTheScreen();
    // One wording for About and both account screens; sign-in and storage named apart (D-124).
    expect(ACCOUNT_PRIVACY_LINE).toBe(
      'Your email and password are handled by Firebase Authentication (Google). After you verify your email, your categories, transactions and budgets are also stored in Cloud Firestore, in the nam5 multi-region (United States — Central).',
    );
    expect(screen.queryByText('At least 8 characters.')).toBeNull();
    expect(screen.getByLabelText('Email').props.autoComplete).toBe('email');
    expect(screen.getByLabelText('Password').props.autoComplete).toBe('password');
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);
  });

  it('shows and hides the password', async () => {
    await openAccount();

    await press('Show password');
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(false);
    await press('Hide password');
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);
  });

  it('checks the fields first and sends nothing when they are wrong', async () => {
    await openAccount();

    await submit('Log in');

    expect(await screen.findByText('Enter a valid email address.')).toBeOnTheScreen();
    expect(screen.getByText('Enter your password.')).toBeOnTheScreen();
    expect(mockService.signIn).not.toHaveBeenCalled();
  });

  it('signs in: toast "Logged in", back to Settings, which shows the email', async () => {
    await openAccount();
    await type('Email', ' Hadia@Example.com ');
    await type('Password', PASSWORD);

    await submit('Log in');

    expect(await screen.findByText('Logged in')).toBeOnTheScreen();
    expect(mockService.signIn).toHaveBeenCalledWith({ email: EMAIL, password: PASSWORD });
    await waitFor(() => expect(screen).toHavePathname('/settings'));
    expect(await screen.findByText(EMAIL)).toBeOnTheScreen();
  });

  it('a failed sign-in shows the message in a banner and keeps what was typed', async () => {
    mockService.signIn.mockResolvedValueOnce({
      ok: false,
      failure: 'INVALID_CREDENTIALS',
      message: 'Incorrect email address or password.',
    });
    await openAccount();
    await type('Email', EMAIL);
    await type('Password', PASSWORD);

    await submit('Log in');

    expect(await screen.findByText('Incorrect email address or password.')).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toBeOnTheScreen();
    expect(screen.getByLabelText('Email').props.value).toBe(EMAIL);
    expect(screen.getByLabelText('Password').props.value).toBe(PASSWORD);
    expect(screen).toHavePathname('/account');
  });

  it('pressing Log in twice at once signs in only once', async () => {
    let finish: (value: unknown) => void = () => {};
    mockService.signIn.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    await openAccount();
    await type('Email', EMAIL);
    await type('Password', PASSWORD);

    await act(async () => {
      const button = submitButton('Log in');
      fireEvent.press(button);
      fireEvent.press(button);
    });
    await act(async () => finish({ ok: true, account: VERIFIED }));

    expect(mockService.signIn).toHaveBeenCalledTimes(1);
  });

  it('create account: the helper, the new-password hint and the 8-character rule', async () => {
    await openAccount();
    await toCreateAccount();

    expect(screen.getByText('At least 8 characters.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Password').props.autoComplete).toBe('new-password');
    await type('Email', EMAIL);
    await type('Password', 'short');
    await submit('Create account');

    expect(await screen.findByText('Password must be at least 8 characters.')).toBeOnTheScreen();
    expect(mockService.signUp).not.toHaveBeenCalled();
  });

  it('create account: toast "Account created", back to Settings (D-111)', async () => {
    await openAccount();
    await toCreateAccount();
    await type('Email', EMAIL);
    await type('Password', PASSWORD);
    mockState.account = VERIFIED;

    await submit('Create account');

    expect(await screen.findByText('Account created')).toBeOnTheScreen();
    await waitFor(() => expect(screen).toHavePathname('/settings'));
  });

  it('a failed sign-up shows the message and stays on Create account', async () => {
    mockService.signUp.mockResolvedValueOnce({
      ok: false,
      failure: 'RATE_LIMITED',
      message: 'Too many attempts. Wait a few minutes and try again.',
    });
    await openAccount();
    await toCreateAccount();
    await type('Email', EMAIL);
    await type('Password', PASSWORD);

    await submit('Create account');

    expect(
      await screen.findByText('Too many attempts. Wait a few minutes and try again.'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: TO_LOG_IN })).toBeOnTheScreen();
    expect(screen.getByLabelText('Email').props.value).toBe(EMAIL);
    expect(screen.getByLabelText('Password').props.value).toBe(PASSWORD);
  });

  it('the link to Create account clears the banner and the field messages', async () => {
    mockService.signIn.mockResolvedValueOnce({
      ok: false,
      failure: 'NETWORK',
      message: "Couldn't connect. Check your internet connection and try again.",
    });
    await openAccount();
    await type('Email', EMAIL);
    await type('Password', PASSWORD);
    await submit('Log in');
    await screen.findByText(/Couldn't connect/);

    await toCreateAccount();

    expect(screen.queryByText(/Couldn't connect/)).toBeNull();
  });

  it('Android Back returns to Settings', async () => {
    await openAccount();

    await act(async () => router.back());

    expect(screen).toHavePathname('/settings');
  });

  it('a link to Account without accounts goes to Settings', async () => {
    mockState.available = false;
    await renderApp({ initialUrl: '/account' });

    await waitFor(() => expect(screen).toHavePathname('/settings'));
    expect(screen.queryByLabelText('Email')).toBeNull();
  });

  it('uses the dark palette in the Dark theme, errors included (NFR-10)', async () => {
    mockService.signIn.mockResolvedValueOnce({
      ok: false,
      failure: 'INVALID_CREDENTIALS',
      message: 'Incorrect email address or password.',
    });
    await renderApp({
      initialUrl: '/settings',
      setup: async (client) => {
        await setSetting(client, 'theme', 'dark', '2026-11-20T10:00:00Z');
      },
    });
    await press('Log in');
    await screen.findByLabelText('Email');

    expect(colorOf(ACCOUNT_PRIVACY_LINE)).toBe(darkColors.textSecondary);
    expect(colorOf('Email')).toBe(darkColors.textSecondary);

    await submit('Log in');
    expect(colorOf(await screen.findByText('Enter a valid email address.'))).toBe(darkColors.error);

    await type('Email', EMAIL);
    await type('Password', PASSWORD);
    await submit('Log in');
    expect(colorOf(await screen.findByText('Incorrect email address or password.'))).toBe(
      darkColors.textPrimary,
    );
  });
});

describe('Settings → Account: email verification (D-111)', () => {
  const UNVERIFIED: Account = { email: EMAIL, emailVerified: false };
  const caption = `We sent a link to ${EMAIL}. Open it, then tap I've verified my email.`;

  it('an unverified email: the note in words, the two rows and the caption', async () => {
    mockState.account = UNVERIFIED;
    await openSettings();

    expect(await screen.findByText(EMAIL)).toBeOnTheScreen();
    expect(screen.getByText('Not verified')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Resend verification email' })).toBeEnabled();
    expect(screen.getByRole('button', { name: "I've verified my email" })).toBeEnabled();
    expect(screen.getByText(caption)).toBeOnTheScreen();
  });

  it('a verified email: none of it', async () => {
    mockState.account = VERIFIED;
    await openSettings();

    expect(await screen.findByText(EMAIL)).toBeOnTheScreen();
    expect(screen.queryByText(/Not verified/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Resend verification email/ })).toBeNull();
    expect(screen.queryByText(caption)).toBeNull();
  });

  it('Resend sends the email, then waits 60 seconds', async () => {
    mockState.account = UNVERIFIED;
    mockService.sendVerificationEmail.mockResolvedValueOnce({ ok: true });
    await openSettings();
    await screen.findByText('Not verified');

    await press('Resend verification email');

    expect(
      await screen.findByText(
        `Verification email sent to ${EMAIL}. Check your inbox and spam folder.`,
      ),
    ).toBeOnTheScreen();
    expect(mockService.sendVerificationEmail).toHaveBeenCalledTimes(1);
    const waiting = screen.getByRole('button', {
      name: 'Resend verification email, Resend in 60 s',
    });
    expect(waiting).toBeDisabled();
    await act(async () => {
      await fireEvent.press(waiting);
    });
    expect(mockService.sendVerificationEmail).toHaveBeenCalledTimes(1);
  });

  it('a failed resend shows its message and does not wait', async () => {
    mockState.account = UNVERIFIED;
    mockService.sendVerificationEmail.mockResolvedValueOnce({
      ok: false,
      failure: 'NETWORK',
      message: NETWORK_MESSAGE,
    });
    await openSettings();
    await screen.findByText('Not verified');

    await press('Resend verification email');

    expect(await screen.findByText(NETWORK_MESSAGE)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Resend verification email' })).toBeEnabled();
  });

  it('checking before the link is opened: not verified yet, the rows stay', async () => {
    mockState.account = UNVERIFIED;
    mockService.refreshVerification.mockResolvedValueOnce({ ok: true, account: UNVERIFIED });
    await openSettings();
    await screen.findByText('Not verified');

    await press("I've verified my email");

    expect(
      await screen.findByText('Not verified yet. Open the link in the email first.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Not verified')).toBeOnTheScreen();
  });

  it('checking after the link: "Email verified", and the rows go away', async () => {
    mockState.account = UNVERIFIED;
    mockService.refreshVerification.mockResolvedValueOnce({ ok: true, account: VERIFIED });
    await openSettings();
    await screen.findByText('Not verified');

    await press("I've verified my email");

    expect(await screen.findByText('Email verified')).toBeOnTheScreen();
    expect(screen.getByText(EMAIL)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Resend verification email/ })).toBeNull();
    expect(screen.queryByText(caption)).toBeNull();
  });

  it('checking offline shows the network message', async () => {
    mockState.account = UNVERIFIED;
    mockService.refreshVerification.mockResolvedValueOnce({
      ok: false,
      failure: 'NETWORK',
      message: NETWORK_MESSAGE,
    });
    await openSettings();
    await screen.findByText('Not verified');

    await press("I've verified my email");

    expect(await screen.findByText(NETWORK_MESSAGE)).toBeOnTheScreen();
    expect(screen.getByText('Not verified')).toBeOnTheScreen();
  });

  it('uses the dark palette for the note and the caption (NFR-10)', async () => {
    mockState.account = UNVERIFIED;
    await renderApp({
      initialUrl: '/settings',
      setup: async (client) => {
        await setSetting(client, 'theme', 'dark', '2026-11-20T10:00:00Z');
      },
    });

    expect(colorOf(await screen.findByText('Not verified'))).toBe(darkColors.textSecondary);
    expect(colorOf(caption)).toBe(darkColors.textSecondary);
  });
});

describe('Account screen: Forgot password (D-111)', () => {
  const resetCard = `If an account exists for ${EMAIL}, we sent a link to reset the password. Open it, set a new password, then log in here.`;

  beforeEach(() => {
    mockService.requestPasswordReset.mockReset().mockResolvedValue({ ok: true, email: EMAIL });
  });

  it('is on Log in only', async () => {
    await openAccount();
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeOnTheScreen();

    await toCreateAccount();
    expect(screen.queryByRole('button', { name: /Forgot password/ })).toBeNull();
  });

  it('checks the email first and sends nothing when it is wrong; no password is needed', async () => {
    await openAccount();
    await type('Email', 'not-an-email');

    await press('Forgot password?');

    expect(await screen.findByText('Enter a valid email address.')).toBeOnTheScreen();
    expect(screen.queryByText('Enter your password.')).toBeNull();
    expect(mockService.requestPasswordReset).not.toHaveBeenCalled();
  });

  it('shows the same card for every address, then waits 60 seconds', async () => {
    await openAccount();
    await type('Email', EMAIL);

    await press('Forgot password?');

    expect(await screen.findByText(resetCard)).toBeOnTheScreen();
    expect(mockService.requestPasswordReset).toHaveBeenCalledWith({ email: EMAIL });
    expect(screen.getByRole('button', { name: 'Forgot password? (60 s)' })).toBeDisabled();
    expect(screen).toHavePathname('/account');
  });

  it('switching to Create account hides the card', async () => {
    await openAccount();
    await type('Email', EMAIL);
    await press('Forgot password?');
    await screen.findByText(resetCard);

    await toCreateAccount();

    expect(screen.queryByText(resetCard)).toBeNull();
  });

  it('a failure shows the message in the banner and does not wait', async () => {
    mockService.requestPasswordReset.mockResolvedValueOnce({
      ok: false,
      failure: 'RATE_LIMITED',
      message: 'Too many attempts. Wait a few minutes and try again.',
    });
    await openAccount();
    await type('Email', EMAIL);

    await press('Forgot password?');

    expect(
      await screen.findByText('Too many attempts. Wait a few minutes and try again.'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(resetCard)).toBeNull();
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeEnabled();
  });

  it('uses the dark palette for the card (NFR-10)', async () => {
    await renderApp({
      initialUrl: '/settings',
      setup: async (client) => {
        await setSetting(client, 'theme', 'dark', '2026-11-20T10:00:00Z');
      },
    });
    await press('Log in');
    await type('Email', EMAIL);

    await press('Forgot password?');

    expect(colorOf(await screen.findByText(resetCard))).toBe(darkColors.textPrimary);
  });
});

describe('Settings → Account: sync and account deletion (D-114, D-115)', () => {
  it('a signed-in account has Sync now and Delete account', async () => {
    mockState.account = VERIFIED;
    await openSettings();

    expect(await screen.findByRole('button', { name: /^Sync now/ })).toBeOnTheScreen();
    await press('Delete account');
    await waitFor(() => expect(screen).toHavePathname('/account-delete'));
  });

  it('Sync now uploads and says so', async () => {
    mockState.account = VERIFIED;
    mockCloud.enabled = true;
    await openSettings();
    await screen.findByRole('button', { name: /^Sync now/ });
    await waitFor(() => expect(mockCloudStore.commit).toHaveBeenCalled());

    await press(/^Sync now/);

    expect(await screen.findByText('Synced')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Sync now, Synced / })).toBeOnTheScreen();
  });

  it('an unverified email cannot sync yet, in words', async () => {
    mockState.account = { email: EMAIL, emailVerified: false };
    mockCloud.enabled = true;
    await openSettings();

    const row = await screen.findByRole('button', { name: 'Sync now, Verify your email to sync' });
    expect(row).toBeDisabled();
    expect(mockCloudStore.commit).not.toHaveBeenCalled();
  });

  it('Reset all data says the cloud copy is cleared too while signed in', async () => {
    mockState.account = VERIFIED;
    await openSettings();
    await press('Reset all data');

    expect(
      screen.getByText(
        'This deletes all transactions, budgets and custom categories on this phone and in your cloud copy.',
      ),
    ).toBeOnTheScreen();
  });
});

describe('Delete account screen (FR-AUTH-06, D-114)', () => {
  async function openDelete() {
    mockState.account = VERIFIED;
    await openSettings();
    await press('Delete account');
    await screen.findByLabelText('Password');
  }

  it('says what is deleted and what is kept, and asks for the password first', async () => {
    await openDelete();

    expect(screen.getByText(/This can't be undone/)).toBeOnTheScreen();
    expect(
      screen.getByText(
        "This account's data on this phone is kept but can't be opened in the app again.",
      ),
    ).toBeOnTheScreen();
    await press(/^Delete account$/);
    expect(await screen.findByText('Enter your password.')).toBeOnTheScreen();
    expect(screen.queryByText('Delete your account?')).toBeNull();
  });

  it('Cancel in the confirmation deletes nothing', async () => {
    mockCloud.enabled = true;
    await openDelete();
    await type('Password', PASSWORD);
    await press(/^Delete account$/);
    await press('Cancel');

    expect(mockService.reauthenticate).not.toHaveBeenCalled();
    expect(mockCloudStore.deleteAll).not.toHaveBeenCalled();
  });

  it('deletes the cloud copy and the account, then goes back to Settings', async () => {
    mockCloud.enabled = true;
    await openDelete();
    await type('Password', PASSWORD);
    await press(/^Delete account$/);
    expect(screen.getByText('Delete your account?')).toBeOnTheScreen();

    await press('Delete');

    expect(await screen.findByText('Account deleted')).toBeOnTheScreen();
    expect(mockService.reauthenticate).toHaveBeenCalledWith({ password: PASSWORD });
    // The deletion pass, then the last check right before the account goes (D-123).
    expect(mockCloudStore.deleteAll).toHaveBeenCalledTimes(2);
    expect(mockService.deleteAccount).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen).toHavePathname('/settings'));
  });

  it('a wrong password shows the message and deletes nothing', async () => {
    mockCloud.enabled = true;
    mockService.reauthenticate.mockResolvedValueOnce({
      ok: false,
      failure: 'INVALID_CREDENTIALS',
      message: 'Incorrect email address or password.',
    });
    await openDelete();
    await type('Password', 'wrong password');
    await press(/^Delete account$/);
    await press('Delete');

    expect(await screen.findByText('Incorrect email address or password.')).toBeOnTheScreen();
    expect(mockCloudStore.deleteAll).not.toHaveBeenCalled();
    expect(mockService.deleteAccount).not.toHaveBeenCalled();
    expect(screen).toHavePathname('/account-delete');
  });

  it('without the cloud (no Firebase settings) it says accounts are unavailable', async () => {
    await openDelete();
    await type('Password', PASSWORD);
    await press(/^Delete account$/);
    await press('Delete');

    expect(
      await screen.findByText('Accounts are not available in this version of the app.'),
    ).toBeOnTheScreen();
    expect(mockService.reauthenticate).not.toHaveBeenCalled();
  });
});

describe('Google sign-in (FR-AUTH-02, D-130)', () => {
  const GOOGLE = 'Continue with Google';

  it('is not offered where native Google sign-in is missing (Expo Go)', async () => {
    await openAccount();

    expect(screen.queryByRole('button', { name: GOOGLE })).toBeNull();
  });

  it('signs in with Google: toast "Logged in", back to Settings, which shows the email', async () => {
    mockService.isGoogleAvailable.mockReturnValue(true);
    await openAccount();

    await press(GOOGLE);

    expect(await screen.findByText('Logged in')).toBeOnTheScreen();
    expect(mockService.signInWithGoogle).toHaveBeenCalledTimes(1);
    expect(mockService.signIn).not.toHaveBeenCalled();
    await waitFor(() => expect(screen).toHavePathname('/settings'));
    expect(await screen.findByText(EMAIL)).toBeOnTheScreen();
  });

  it('closing the picker shows nothing and stays on the form', async () => {
    mockService.isGoogleAvailable.mockReturnValue(true);
    mockService.signInWithGoogle.mockResolvedValueOnce({
      ok: false,
      failure: 'CANCELLED',
      message: 'Sign-in was cancelled.',
    });
    await openAccount();

    await press(GOOGLE);

    expect(screen.queryByText('Sign-in was cancelled.')).toBeNull();
    expect(screen.queryByText('Logged in')).toBeNull();
    expect(screen).toHavePathname('/account');
    expect(screen.getByRole('button', { name: GOOGLE })).toBeEnabled();
  });

  it('a failure shows its message in a banner', async () => {
    mockService.isGoogleAvailable.mockReturnValue(true);
    mockService.signInWithGoogle.mockResolvedValueOnce({
      ok: false,
      failure: 'ACCOUNT_EXISTS',
      message: 'This email already has an account. Log in with your email and password.',
    });
    await openAccount();

    await press(GOOGLE);

    expect(
      await screen.findByText(
        'This email already has an account. Log in with your email and password.',
      ),
    ).toBeOnTheScreen();
    expect(screen).toHavePathname('/account');
  });

  it('a Google-only account confirms deletion with Google, without a password field', async () => {
    mockCloud.enabled = true;
    mockService.isGoogleAvailable.mockReturnValue(true);
    mockState.account = GOOGLE_ACCOUNT;
    await openSettings();
    await press('Delete account');
    await screen.findByText(/choose this account in Google's sign-in to confirm/);

    expect(screen.queryByLabelText('Password')).toBeNull();
    await press(/^Delete account$/);
    await press('Delete');

    expect(await screen.findByText('Account deleted')).toBeOnTheScreen();
    expect(mockService.reauthenticate).toHaveBeenCalledWith({ method: 'google' });
    expect(mockService.deleteAccount).toHaveBeenCalledTimes(1);
  });
});

describe('An account deletion that did not finish (D-123)', () => {
  const NOTICE = "Account deletion didn't finish";
  const stageOf = async () =>
    (
      await db.getAll<{ key: string; value: string }>(
        "SELECT key, value FROM sync_state WHERE key LIKE 'account_deletion%' ORDER BY key",
      )
    ).map((row) => row.key);

  /** Settings for an account whose deletion stopped at `stage`, on its own `hisaab.db`. */
  async function openUnfinished(
    stage: 'cloud_deleting' | 'cloud_deleted' = 'cloud_deleting',
    theme: 'dark' | null = null,
  ) {
    mockState.account = VERIFIED;
    mockCloud.enabled = true;
    // Downloads of earlier tests are not counted (the shared fake is cleared here).
    mockCloudStore.pull.mockClear();
    await renderApp({
      initialUrl: '/settings',
      owner: 'uid-1',
      setup: async (client) => {
        db = client;
        await client.run(
          `INSERT INTO sync_state (key, value) VALUES
             ('account_deletion_started_at', '2026-11-21T10:00:00.000Z'),
             ('account_deletion_stage', ?)`,
          [stage],
        );
        if (theme) await setSetting(client, 'theme', theme, '2026-11-21T10:00:00Z');
      },
    });
    await screen.findByText(NOTICE);
  }

  it('Settings shows the notice, and the sync stays paused', async () => {
    await openUnfinished();

    expect(screen.getByRole('header', { name: NOTICE })).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Your account deletion was interrupted. Choose whether to finish deleting your account or keep your account and restore its cloud data.',
      ),
    ).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Sync now, Paused' })).toBeOnTheScreen();
    expect(mockCloudStore.commit).not.toHaveBeenCalled();
    expect(mockCloudStore.pull).not.toHaveBeenCalled();

    await press(/^Sync now/);
    expect(
      await screen.findByText(/Sync is paused because your account deletion/),
    ).toBeOnTheScreen();
    expect(mockCloudStore.commit).not.toHaveBeenCalled();
    // Opening the app or signing in never clears it.
    expect(await stageOf()).toEqual(['account_deletion_stage', 'account_deletion_started_at']);
  });

  it('Try again asks for the password and the confirmation again, then finishes', async () => {
    await openUnfinished('cloud_deleted');
    await press('Try again');
    await waitFor(() => expect(screen).toHavePathname('/account-delete'));
    expect(
      await screen.findByText(
        "Your last attempt to delete this account didn't finish. Enter your password to finish deleting it.",
      ),
    ).toBeOnTheScreen();

    await press(/^Delete account$/);
    expect(await screen.findByText('Enter your password.')).toBeOnTheScreen();
    expect(mockService.reauthenticate).not.toHaveBeenCalled();

    await type('Password', PASSWORD);
    await press(/^Delete account$/);
    await press('Delete');

    expect(await screen.findByText('Account deleted')).toBeOnTheScreen();
    expect(mockService.reauthenticate).toHaveBeenCalledWith({ password: PASSWORD });
    // Resumed at the last check: the cloud was already empty.
    expect(mockCloudStore.deleteAll).toHaveBeenCalledTimes(1);
    expect(mockService.deleteAccount).toHaveBeenCalledTimes(1);
  });

  it('a failed Try again keeps the stage, and Settings still offers both choices', async () => {
    mockService.deleteAccount.mockResolvedValue({ ok: false, failure: 'NETWORK', message: 'x' });
    await openUnfinished('cloud_deleted');
    await press('Try again');
    await screen.findByLabelText('Password');
    await type('Password', PASSWORD);
    await press(/^Delete account$/);
    await press('Delete');

    expect(
      await screen.findByText(
        "Your cloud data was deleted, but your account wasn't. Try again; your data on this phone is kept.",
      ),
    ).toBeOnTheScreen();
    expect(await stageOf()).toEqual(['account_deletion_stage', 'account_deletion_started_at']);
  });

  it('Keep my account restores the cloud copy behind a dialog Back cannot close', async () => {
    let finish: () => void = () => {};
    mockCloudStore.pull.mockImplementationOnce(
      () => new Promise((resolve) => (finish = () => resolve([]))),
    );
    await openUnfinished();

    await press('Keep my account');
    expect(screen.getByText('Keep your account?')).toBeOnTheScreen();
    await press('Keep account');

    expect(await screen.findByText('Restoring your cloud copy…')).toBeOnTheScreen();
    // Nothing behind it can be used meanwhile, and Android Back does not close it.
    expect(screen.getByRole('button', { name: 'Try again' })).toBeDisabled();
    // Android Back calls the open Modal's onRequestClose: the top-most one is the progress dialog.
    const progress = screen.root
      ?.queryAll(
        (node) => typeof node.props.onRequestClose === 'function' && node.props.visible === true,
      )
      .at(-1);
    if (!progress) throw new Error('No open dialog');
    await act(async () => {
      await fireEvent(progress, 'requestClose');
    });
    expect(screen.getByText('Restoring your cloud copy…')).toBeOnTheScreen();

    await act(async () => finish());

    expect(await screen.findByText('Account kept. Your cloud copy is restored.')).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByText(NOTICE)).toBeNull());
    expect(screen.queryByText('Restoring your cloud copy…')).toBeNull();
    expect(await stageOf()).toEqual([]);
    expect(mockCloudStore.commit).toHaveBeenCalled();
  });

  it('a failed restore keeps the notice and says why', async () => {
    mockCloudStore.pull.mockRejectedValueOnce(new SyncError('offline'));
    await openUnfinished();

    await press('Keep my account');
    await press('Keep account');

    expect(
      await screen.findByText("Couldn't connect. Check your internet connection and try again."),
    ).toBeOnTheScreen();
    expect(screen.getByText(NOTICE)).toBeOnTheScreen();
    expect(await stageOf()).toEqual(['account_deletion_stage', 'account_deletion_started_at']);
  });

  it('Keep my account while Try again is still deleting is refused; the deletion finishes', async () => {
    let finish: () => void = () => {};
    mockCloudStore.deleteAll.mockImplementationOnce(
      () => new Promise((resolve) => (finish = () => resolve(0))),
    );
    await openUnfinished();
    await press('Try again');
    await screen.findByLabelText('Password');
    await type('Password', PASSWORD);
    await press(/^Delete account$/);
    await press('Delete');
    await waitFor(() => expect(mockCloudStore.deleteAll).toHaveBeenCalledTimes(1));

    // Android Back to Settings while the deletion waits for the cloud, then Keep my account.
    await act(async () => router.back());
    await screen.findByText(NOTICE);
    await press('Keep my account');
    await press('Keep account');

    expect(
      await screen.findByText(
        'Your account deletion or restore is still running. Wait for it to finish.',
      ),
    ).toBeOnTheScreen();
    expect(mockCloudStore.pull).not.toHaveBeenCalled();
    expect(mockCloudStore.commit).not.toHaveBeenCalled();

    await act(async () => finish());
    expect(await screen.findByText('Account deleted')).toBeOnTheScreen();
    expect(mockService.deleteAccount).toHaveBeenCalledTimes(1);
    expect(mockCloudStore.commit).not.toHaveBeenCalled();
  });

  it('Cancel in the Keep dialog changes nothing', async () => {
    await openUnfinished();
    await press('Keep my account');
    await press('Cancel');

    expect(mockCloudStore.pull).not.toHaveBeenCalled();
    expect(screen.getByText(NOTICE)).toBeOnTheScreen();
  });

  it('uses the dark palette in the Dark theme (NFR-10)', async () => {
    await openUnfinished('cloud_deleting', 'dark');
    expect(colorOf(NOTICE)).toBe(darkColors.textPrimary);
    expect(colorOf(screen.getByText(/^Your account deletion was interrupted/))).toBe(
      darkColors.textSecondary,
    );
  });
});

describe('Welcome and the account (D-121)', () => {
  const onboardingFlag = async () =>
    (
      await db.getAll<{ value: string }>(
        "SELECT value FROM settings WHERE key = 'onboarding_complete'",
      )
    )[0]?.value;

  async function openWelcome() {
    await renderApp({
      initialUrl: '/',
      onboarded: false,
      setup: async (client) => {
        db = client;
      },
    });
    await screen.findByRole('button', { name: 'Continue without account' });
  }

  it('signed out: the logo, name, tagline and the three choices', async () => {
    await openWelcome();

    expect(screen).toHavePathname('/welcome');
    expect(screen.getByRole('header', { name: 'Penny-Pilot' })).toBeOnTheScreen();
    expect(screen.getByText('Every rupee, accounted for.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Log in' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Create account' })).toBeOnTheScreen();
  });

  it('without Firebase settings only Continue without account is offered', async () => {
    mockState.available = false;
    await openWelcome();

    expect(screen.queryByRole('button', { name: 'Log in' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Create account' })).toBeNull();
  });

  it('Log in opens the Log in screen; signing in opens Home with nothing to go back to', async () => {
    await openWelcome();
    await press('Log in');
    await screen.findByLabelText('Email');
    // Log in only: its own button and link, no Create account form (D-124).
    expect(screen.getByRole('button', { name: TO_CREATE_ACCOUNT })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeOnTheScreen();
    expect(screen.queryByRole('tab', { name: 'Create account' })).toBeNull();

    await type('Email', EMAIL);
    await type('Password', PASSWORD);
    await submit('Log in');

    expect(await screen.findByText('Logged in')).toBeOnTheScreen();
    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(await screen.findByRole('button', { name: 'Add transaction' })).toBeOnTheScreen();
    expect(router.canGoBack()).toBe(false);
    await expect(onboardingFlag()).resolves.toBe('1');
  });

  it('Create account opens the Create account screen; signing up opens Home', async () => {
    await openWelcome();
    await press('Create account');
    await screen.findByLabelText('Email');
    expect(screen.getByRole('button', { name: TO_LOG_IN })).toBeOnTheScreen();

    await type('Email', EMAIL);
    await type('Password', PASSWORD);
    mockState.account = VERIFIED;
    await submit('Create account');

    expect(await screen.findByText('Account created')).toBeOnTheScreen();
    await waitFor(() => expect(screen).toHavePathname('/'));
  });

  it('Back from Account returns to Welcome', async () => {
    await openWelcome();
    await press('Log in');
    await screen.findByLabelText('Email');

    await act(async () => {
      router.back();
    });

    expect(screen).toHavePathname('/welcome');
  });

  it('a restored session opens Home, even if Welcome was never left', async () => {
    mockState.account = VERIFIED;
    await renderApp({ initialUrl: '/', onboarded: false });

    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(await screen.findByRole('button', { name: 'Add transaction' })).toBeOnTheScreen();
  });

  it('Continue without account keeps the phone-only data and offers the account in Settings', async () => {
    await openWelcome();
    await press('Continue without account');

    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(mockService.signIn).not.toHaveBeenCalled();
    await act(async () => {
      router.push('/settings');
    });
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeOnTheScreen();

    await press('Create account');
    await screen.findByLabelText('Email');
    expect(screen.getByRole('button', { name: TO_LOG_IN })).toBeOnTheScreen();
  });

  it('a failed log out keeps the account and stays in Settings', async () => {
    mockState.account = VERIFIED;
    mockService.signOut.mockResolvedValueOnce({
      ok: false,
      failure: 'UNKNOWN',
      message: 'Something went wrong. Please try again.',
    });
    await openSettings();
    await screen.findByText(EMAIL);

    await press('Log out');
    const confirm = screen.getAllByRole('button', { name: 'Log out' }).at(-1);
    if (!confirm) throw new Error('No Log out button in the dialog');
    await act(async () => {
      await fireEvent.press(confirm);
    });

    expect(await screen.findByText('Something went wrong. Please try again.')).toBeOnTheScreen();
    expect(screen).toHavePathname('/settings');
    expect(screen.getByText(EMAIL)).toBeOnTheScreen();
    await expect(onboardingFlag()).resolves.toBe('1');
  });
});
