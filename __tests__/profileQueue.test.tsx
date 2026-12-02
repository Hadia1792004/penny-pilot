import { act, fireEvent, screen } from 'expo-router/testing-library';

import { PROFILE_STATUS_MESSAGES } from '@/components/common';
import type { Account } from '@/features/auth/services/authService';
import { renderApp } from '@/test/renderApp';

/**
 * The profile switch queue (D-122): an unexpected error anywhere in a switch shows the recovery
 * view — never the loading view for ever — and the next switch still runs. The error is injected
 * where nothing else catches it: waiting for the previous profile's running queries.
 */

jest.setTimeout(60_000);

type AccountListener = (account: Account | null) => void;
const VERIFIED: Account = { email: 'hadia@example.com', emailVerified: true };

jest.mock('@/features/auth/services/authService', () => {
  const state: { account: Account | null } = { account: null };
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
      signOut: jest.fn(async () => {
        state.account = null;
        return { ok: true };
      }),
      sendVerificationEmail: jest.fn(),
      refreshVerification: jest.fn(),
      requestPasswordReset: jest.fn(),
      // Expo Go and Jest: no native Google sign-in (D-130).
      isGoogleAvailable: () => false,
      signInWithGoogle: jest.fn(),
      getAccountUid: jest.fn(() => (state.account ? 'uidA' : null)),
      reauthenticate: jest.fn(),
      deleteAccount: jest.fn(),
    },
  };
});
jest.mock('@/features/sync/services/firestoreClient', () => ({ getFirebaseFirestore: () => null }));

/** `trackClient` as the app has it, except that the next `drain` can be made to fail once. */
jest.mock('@/db/trackedClient', () => {
  const actual = jest.requireActual('@/db/trackedClient');
  const control = { failNextDrain: false };
  return {
    control,
    trackClient: (inner: unknown) => {
      const tracked = actual.trackClient(inner);
      return {
        client: tracked.client,
        drain: () => {
          if (!control.failNextDrain) return tracked.drain();
          control.failNextDrain = false;
          return Promise.reject(new Error('unexpected'));
        },
      };
    },
  };
});

const mockService = jest.requireMock<{
  authService: { state: { account: Account | null }; listeners: AccountListener[] };
}>('@/features/auth/services/authService').authService;
const mockControl = jest.requireMock<{ control: { failNextDrain: boolean } }>(
  '@/db/trackedClient',
).control;

let consoleError: jest.SpyInstance;

beforeEach(() => {
  mockService.state.account = null;
  mockService.listeners.splice(0);
  mockControl.failNextDrain = false;
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

const emit = async (account: Account | null) => {
  await act(async () => {
    mockService.state.account = account;
    for (const listener of mockService.listeners) listener(account);
  });
};

async function failTheNextSwitch() {
  await renderApp({ initialUrl: '/' });
  await screen.findByRole('button', { name: 'Add transaction' });
  mockControl.failNextDrain = true;
  await emit(VERIFIED);
  expect(await screen.findByText(PROFILE_STATUS_MESSAGES.error)).toBeOnTheScreen();
  // The recovery view, not the loading view.
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(consoleError).toHaveBeenCalledWith(
    'The profile could not be switched.',
    expect.any(Error),
  );
}

describe('profile switch queue recovery (D-122)', () => {
  it('Try again after an unexpected failure opens the profile', async () => {
    await failTheNextSwitch();

    await act(async () => {
      await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    });

    expect(await screen.findByRole('button', { name: 'Add transaction' })).toBeOnTheScreen();
    expect(screen.queryByText(PROFILE_STATUS_MESSAGES.error)).toBeNull();
  });

  it('the next sign-in state works without Try again', async () => {
    await failTheNextSwitch();

    // Signed out elsewhere: the guest opens again, although it is the profile that was open.
    await emit(null);

    expect(await screen.findByRole('button', { name: 'Add transaction' })).toBeOnTheScreen();
    expect(screen.queryByText(PROFILE_STATUS_MESSAGES.error)).toBeNull();
  });

  it('a later switch after recovering works normally', async () => {
    await failTheNextSwitch();
    await emit(null);
    await screen.findByRole('button', { name: 'Add transaction' });

    await emit(VERIFIED);

    expect(await screen.findByRole('button', { name: 'Add transaction' })).toBeOnTheScreen();
    expect(screen.queryByText(PROFILE_STATUS_MESSAGES.error)).toBeNull();
  });
});
