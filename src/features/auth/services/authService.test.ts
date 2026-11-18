import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthWeakPasswordError,
  type SupabaseClient,
} from '@supabase/supabase-js';

import { AUTH_FAILURE_MESSAGES, createAuthService, type AuthFailure } from './authService';

/**
 * The auth service (FR-AUTH-01, FR-AUTH-05, D-104) on a mocked Supabase auth API: input is
 * validated before anything is sent, every failure becomes a fixed message, and nothing secret
 * reaches a result or the log.
 */

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

const EMAIL = 'hadia@example.com';
const PASSWORD = 'correct horse battery';
const ACCESS_TOKEN = 'access-token-should-never-leak';
const REFRESH_TOKEN = 'refresh-token-should-never-leak';

const SESSION = {
  access_token: ACCESS_TOKEN,
  refresh_token: REFRESH_TOKEN,
  expires_in: 3600,
  token_type: 'bearer',
  user: { id: 'user-1', email: EMAIL },
};

type AuthApi = SupabaseClient['auth'];

function fakeAuth() {
  const auth = {
    signUp: jest.fn(async () => ({ data: { user: SESSION.user, session: null }, error: null })),
    signInWithPassword: jest.fn(async () => ({
      data: { user: SESSION.user, session: SESSION },
      error: null,
    })),
    signOut: jest.fn(async () => ({ error: null })),
    getSession: jest.fn(async () => ({ data: { session: SESSION }, error: null })),
    onAuthStateChange: jest.fn(
      (_callback: (event: string, session: typeof SESSION | null) => void) => ({
        data: { subscription: { unsubscribe: jest.fn() } },
      }),
    ),
    startAutoRefresh: jest.fn(async () => undefined),
    stopAutoRefresh: jest.fn(async () => undefined),
  };
  const service = createAuthService(() => ({ auth: auth as unknown as AuthApi }));
  return { auth, service };
}

let consoleCalls: unknown[][];

beforeEach(() => {
  consoleCalls = [];
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    jest.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      consoleCalls.push(args);
    });
  }
});

afterEach(() => {
  jest.restoreAllMocks();
});

const failure = (code: AuthFailure) => ({
  ok: false,
  failure: code,
  message: AUTH_FAILURE_MESSAGES[code],
});

describe('sign-up', () => {
  it('sends the trimmed, lower-cased email and asks the user to confirm it', async () => {
    const { auth, service } = fakeAuth();

    await expect(
      service.signUp({ email: ' Hadia@Example.com ', password: PASSWORD }),
    ).resolves.toEqual({
      ok: true,
      needsConfirmation: true,
    });
    expect(auth.signUp).toHaveBeenCalledWith({ email: EMAIL, password: PASSWORD });
  });

  it('reports no confirmation step when Supabase signs the user in at once', async () => {
    const { auth, service } = fakeAuth();
    auth.signUp.mockResolvedValueOnce({
      data: { user: SESSION.user, session: SESSION },
      error: null,
    } as never);

    await expect(service.signUp({ email: EMAIL, password: PASSWORD })).resolves.toEqual({
      ok: true,
      needsConfirmation: false,
    });
  });

  it('sends nothing for invalid input', async () => {
    const { auth, service } = fakeAuth();

    await expect(service.signUp({ email: 'nope', password: PASSWORD })).resolves.toEqual(
      failure('INVALID_INPUT'),
    );
    await expect(service.signUp({ email: EMAIL, password: 'short' })).resolves.toEqual(
      failure('INVALID_INPUT'),
    );
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it.each<[string, unknown, AuthFailure]>([
    ['a weak password', new AuthWeakPasswordError('weak', 422, ['length']), 'WEAK_PASSWORD'],
    ['a weak-password code', new AuthApiError('weak', 422, 'weak_password'), 'WEAK_PASSWORD'],
    ['disabled sign-ups', new AuthApiError('off', 422, 'signup_disabled'), 'SIGNUP_DISABLED'],
    [
      'too many emails',
      new AuthApiError('slow', 429, 'over_email_send_rate_limit'),
      'RATE_LIMITED',
    ],
    ['an invalid address', new AuthApiError('bad', 400, 'email_address_invalid'), 'INVALID_INPUT'],
    ['no network', new AuthRetryableFetchError('Failed to fetch', 0), 'NETWORK'],
  ])('turns %s into its message', async (_name, error, code) => {
    const { auth, service } = fakeAuth();
    auth.signUp.mockResolvedValueOnce({ data: { user: null, session: null }, error } as never);

    await expect(service.signUp({ email: EMAIL, password: PASSWORD })).resolves.toEqual(
      failure(code),
    );
  });
});

describe('sign-in', () => {
  it('signs in and returns only the email, never a token', async () => {
    const { auth, service } = fakeAuth();

    const result = await service.signIn({ email: EMAIL, password: PASSWORD });

    expect(result).toEqual({ ok: true, email: EMAIL });
    expect(JSON.stringify(result)).not.toMatch(/token/i);
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: EMAIL, password: PASSWORD });
  });

  it.each<[string, unknown, AuthFailure]>([
    [
      'wrong credentials',
      new AuthApiError('Invalid login', 400, 'invalid_credentials'),
      'INVALID_CREDENTIALS',
    ],
    [
      'an unconfirmed email',
      new AuthApiError('not confirmed', 400, 'email_not_confirmed'),
      'EMAIL_NOT_CONFIRMED',
    ],
    [
      'too many requests',
      new AuthApiError('slow down', 429, 'over_request_rate_limit'),
      'RATE_LIMITED',
    ],
    ['an unknown 429', new AuthApiError('slow down', 429, undefined), 'RATE_LIMITED'],
    ['no network', new AuthRetryableFetchError('Failed to fetch', 0), 'NETWORK'],
    ['an unexpected server error', new AuthApiError('boom', 500, 'unexpected_failure'), 'UNKNOWN'],
  ])('turns %s into its message', async (_name, error, code) => {
    const { auth, service } = fakeAuth();
    auth.signInWithPassword.mockResolvedValueOnce({
      data: { user: null, session: null },
      error,
    } as never);

    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual(
      failure(code),
    );
  });

  it('treats a missing session without an error as a failure', async () => {
    const { auth, service } = fakeAuth();
    auth.signInWithPassword.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: null,
    } as never);

    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual(
      failure('UNKNOWN'),
    );
  });

  it.each<[string, unknown, AuthFailure]>([
    ['a network TypeError', new TypeError('Network request failed'), 'NETWORK'],
    ['anything else', new Error('storage broke'), 'UNKNOWN'],
  ])('catches %s thrown by the client', async (_name, thrown, code) => {
    const { auth, service } = fakeAuth();
    auth.signInWithPassword.mockRejectedValueOnce(thrown);

    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual(
      failure(code),
    );
  });

  it('sends nothing when the password is empty', async () => {
    const { auth, service } = fakeAuth();

    await expect(service.signIn({ email: EMAIL, password: '' })).resolves.toEqual(
      failure('INVALID_INPUT'),
    );
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });
});

describe('sign-out', () => {
  it('signs out of this phone only', async () => {
    const { auth, service } = fakeAuth();

    await expect(service.signOut()).resolves.toEqual({ ok: true });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('succeeds without internet (the session is removed from the phone anyway)', async () => {
    const { auth, service } = fakeAuth();
    auth.signOut.mockResolvedValueOnce({
      error: new AuthRetryableFetchError('Failed', 0),
    } as never);

    await expect(service.signOut()).resolves.toEqual({ ok: true });
  });

  it('reports a failure only when the client itself throws', async () => {
    const { auth, service } = fakeAuth();
    auth.signOut.mockRejectedValueOnce(new Error('storage broke'));

    await expect(service.signOut()).resolves.toEqual(failure('UNKNOWN'));
  });
});

describe('the signed-in account (D-105)', () => {
  it('is available with settings', () => {
    expect(fakeAuth().service.isAvailable()).toBe(true);
  });

  it('reads the account from the saved session: only the email, never a token', async () => {
    const { service } = fakeAuth();

    const account = await service.getAccount();

    expect(account).toEqual({ email: EMAIL });
    expect(JSON.stringify(account)).not.toMatch(/token/i);
  });

  it('is null when signed out, or when the session cannot be read', async () => {
    const { auth, service } = fakeAuth();
    auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null } as never);
    await expect(service.getAccount()).resolves.toBeNull();

    auth.getSession.mockRejectedValueOnce(new Error('Keystore unavailable'));
    await expect(service.getAccount()).resolves.toBeNull();
  });

  it('reports each change of account and stops when asked', () => {
    const { auth, service } = fakeAuth();
    const seen: unknown[] = [];

    const stop = service.onAccountChange((account) => seen.push(account));
    const callback = auth.onAuthStateChange.mock.calls[0]?.[0];
    callback?.('SIGNED_IN', SESSION);
    callback?.('SIGNED_OUT', null);
    stop();

    expect(seen).toEqual([{ email: EMAIL }, null]);
    const subscription = auth.onAuthStateChange.mock.results[0]?.value as {
      data: { subscription: { unsubscribe: jest.Mock } };
    };
    expect(subscription.data.subscription.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('connects token refresh to the app state', () => {
    const { auth, service } = fakeAuth();
    const appState = {
      currentState: 'active',
      addEventListener: () => ({ remove: () => {} }),
    };

    const stop = service.connectRefresh(appState);
    stop();

    expect(auth.startAutoRefresh).toHaveBeenCalledTimes(1);
    expect(auth.stopAutoRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('without Supabase settings', () => {
  const service = createAuthService(() => null);

  it('is unavailable: no account, no listener, no refresh', async () => {
    const listener = jest.fn();
    expect(service.isAvailable()).toBe(false);
    await expect(service.getAccount()).resolves.toBeNull();
    service.onAccountChange(listener)();
    service.connectRefresh({
      currentState: 'active',
      addEventListener: () => ({ remove: () => {} }),
    })();
    expect(listener).not.toHaveBeenCalled();
  });

  it('says accounts are unavailable and sends nothing', async () => {
    await expect(service.signUp({ email: EMAIL, password: PASSWORD })).resolves.toEqual(
      failure('NOT_CONFIGURED'),
    );
    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual(
      failure('NOT_CONFIGURED'),
    );
  });

  it('signing out is a harmless no-op', async () => {
    await expect(service.signOut()).resolves.toEqual({ ok: true });
  });
});

describe('secrets never reach the log or a message', () => {
  it('logs no password, email, token or server text, even for unexpected errors', async () => {
    const { auth, service } = fakeAuth();
    const serverText = `server said ${ACCESS_TOKEN}`;
    auth.signUp.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: new AuthApiError(serverText, 500, 'unexpected_failure'),
    } as never);
    auth.signInWithPassword.mockRejectedValueOnce(new Error(`${REFRESH_TOKEN} ${PASSWORD}`));
    auth.signOut.mockResolvedValueOnce({
      error: new AuthApiError(serverText, 500, 'unexpected_failure'),
    } as never);

    const results = [
      await service.signUp({ email: EMAIL, password: PASSWORD }),
      await service.signIn({ email: EMAIL, password: PASSWORD }),
      await service.signOut(),
    ];

    const everything = JSON.stringify({ results, consoleCalls });
    for (const secret of [PASSWORD, EMAIL, ACCESS_TOKEN, REFRESH_TOKEN, 'server said']) {
      expect(everything).not.toContain(secret);
    }
    // Unexpected failures are still visible to the developer, by code only.
    expect(consoleCalls).toEqual([
      ['Sign-up failed (UNKNOWN).'],
      ['Sign-in failed (UNKNOWN).'],
      ['Sign-out failed (UNKNOWN).'],
    ]);
  });
});
