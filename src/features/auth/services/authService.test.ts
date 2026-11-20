import { FirebaseError } from 'firebase/app';

import {
  AUTH_FAILURE_MESSAGES,
  createAuthService,
  type AuthApi,
  type AuthFailure,
} from './authService';

/**
 * The auth service (FR-AUTH-01, FR-AUTH-05; Firebase since D-108) on a fake of its Firebase calls:
 * input is validated before anything is sent, every failure becomes a fixed message, and nothing
 * secret reaches a result or the log. The real Firebase calls are tested in `authSession.test.ts`.
 */

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

const EMAIL = 'hadia@example.com';
const PASSWORD = 'correct horse battery';
const ID_TOKEN = 'id-token-should-never-leak';

/** A Firebase error as the SDK throws it; its message carries server text that must not leak. */
const firebaseError = (code: string, message = `Firebase: Error (${code}).`) =>
  new FirebaseError(code, message);

function fakeApi() {
  let listener: (email: string | null) => void = () => {};
  const api = {
    createAccount: jest.fn(async (email: string, _password: string) => ({ email })),
    signIn: jest.fn(async (email: string, _password: string) => ({ email })),
    signOut: jest.fn(async () => undefined),
    currentEmail: jest.fn(async (): Promise<string | null> => EMAIL),
    onEmailChange: jest.fn((next: (email: string | null) => void) => {
      listener = next;
      return stop;
    }),
  } satisfies AuthApi;
  const stop = jest.fn();
  const service = createAuthService(() => api);
  return { api, service, stop, emit: (email: string | null) => listener(email) };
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
  it('sends the trimmed, lower-cased email; Firebase signs the new account in at once', async () => {
    const { api, service } = fakeApi();

    await expect(
      service.signUp({ email: ' Hadia@Example.com ', password: PASSWORD }),
    ).resolves.toEqual({ ok: true, needsConfirmation: false });
    expect(api.createAccount).toHaveBeenCalledWith(EMAIL, PASSWORD);
  });

  it('sends nothing for invalid input', async () => {
    const { api, service } = fakeApi();

    await expect(service.signUp({ email: 'nope', password: PASSWORD })).resolves.toEqual(
      failure('INVALID_INPUT'),
    );
    await expect(service.signUp({ email: EMAIL, password: 'short' })).resolves.toEqual(
      failure('INVALID_INPUT'),
    );
    expect(api.createAccount).not.toHaveBeenCalled();
  });

  it.each<[string, string, AuthFailure]>([
    ['an address that already has an account', 'auth/email-already-in-use', 'EMAIL_IN_USE'],
    ['a weak password', 'auth/weak-password', 'WEAK_PASSWORD'],
    [
      "a password the project's policy refuses",
      'auth/password-does-not-meet-requirements',
      'WEAK_PASSWORD',
    ],
    ['email sign-up switched off', 'auth/operation-not-allowed', 'SIGNUP_DISABLED'],
    ['sign-ups restricted to admins', 'auth/admin-restricted-operation', 'SIGNUP_DISABLED'],
    ['too many attempts', 'auth/too-many-requests', 'RATE_LIMITED'],
    ['an invalid address', 'auth/invalid-email', 'INVALID_INPUT'],
    ['no network', 'auth/network-request-failed', 'NETWORK'],
    ['a timeout', 'auth/timeout', 'NETWORK'],
  ])('turns %s into its message', async (_name, code, expected) => {
    const { api, service } = fakeApi();
    api.createAccount.mockRejectedValueOnce(firebaseError(code));

    await expect(service.signUp({ email: EMAIL, password: PASSWORD })).resolves.toEqual(
      failure(expected),
    );
  });
});

describe('sign-in', () => {
  it('signs in and returns only the email, never a token', async () => {
    const { api, service } = fakeApi();

    const result = await service.signIn({ email: ' Hadia@Example.com ', password: PASSWORD });

    expect(result).toEqual({ ok: true, email: EMAIL });
    expect(JSON.stringify(result)).not.toMatch(/token/i);
    expect(api.signIn).toHaveBeenCalledWith(EMAIL, PASSWORD);
  });

  it('sends a password longer than the sign-up limit unchanged (D-110)', async () => {
    const { api, service } = fakeApi();
    const long = 'p'.repeat(200);

    await expect(service.signIn({ email: EMAIL, password: long })).resolves.toEqual({
      ok: true,
      email: EMAIL,
    });
    expect(api.signIn).toHaveBeenCalledWith(EMAIL, long);
  });

  it('falls back to the typed email when Firebase returns none', async () => {
    const { api, service } = fakeApi();
    api.signIn.mockResolvedValueOnce({ email: null } as never);

    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual({
      ok: true,
      email: EMAIL,
    });
  });

  it.each<[string, string, AuthFailure]>([
    ['wrong credentials', 'auth/invalid-credential', 'INVALID_CREDENTIALS'],
    ['a wrong password (older projects)', 'auth/wrong-password', 'INVALID_CREDENTIALS'],
    ['an unknown address (older projects)', 'auth/user-not-found', 'INVALID_CREDENTIALS'],
    ['too many attempts', 'auth/too-many-requests', 'RATE_LIMITED'],
    ['a missing password', 'auth/missing-password', 'INVALID_INPUT'],
    ['email sign-in switched off', 'auth/operation-not-allowed', 'NOT_CONFIGURED'],
    ['no network', 'auth/network-request-failed', 'NETWORK'],
    ['a disabled account', 'auth/user-disabled', 'UNKNOWN'],
    ['an unexpected server error', 'auth/internal-error', 'UNKNOWN'],
  ])('turns %s into its message', async (_name, code, expected) => {
    const { api, service } = fakeApi();
    api.signIn.mockRejectedValueOnce(firebaseError(code));

    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual(
      failure(expected),
    );
  });

  it.each<[string, unknown, AuthFailure]>([
    ['a network TypeError', new TypeError('Network request failed'), 'NETWORK'],
    ['anything else', new Error('storage broke'), 'UNKNOWN'],
    ['a value that is not an error', 'nope', 'UNKNOWN'],
  ])('catches %s', async (_name, thrown, expected) => {
    const { api, service } = fakeApi();
    api.signIn.mockRejectedValueOnce(thrown);

    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual(
      failure(expected),
    );
  });

  it('sends nothing when the password is empty', async () => {
    const { api, service } = fakeApi();

    await expect(service.signIn({ email: EMAIL, password: '' })).resolves.toEqual(
      failure('INVALID_INPUT'),
    );
    expect(api.signIn).not.toHaveBeenCalled();
  });
});

describe('sign-out', () => {
  it('signs out of this phone', async () => {
    const { api, service } = fakeApi();

    await expect(service.signOut()).resolves.toEqual({ ok: true });
    expect(api.signOut).toHaveBeenCalledTimes(1);
  });

  it('reports a failure when Firebase cannot remove the session', async () => {
    const { api, service } = fakeApi();
    api.signOut.mockRejectedValueOnce(new Error('storage broke'));

    await expect(service.signOut()).resolves.toEqual(failure('UNKNOWN'));
  });
});

describe('the signed-in account (D-105)', () => {
  it('is available with settings', () => {
    expect(fakeApi().service.isAvailable()).toBe(true);
  });

  it('reads the account from the saved session: only the email, never a token', async () => {
    const { service } = fakeApi();

    const account = await service.getAccount();

    expect(account).toEqual({ email: EMAIL });
    expect(JSON.stringify(account)).not.toMatch(/token/i);
  });

  it('is null when signed out, or when the session cannot be read', async () => {
    const { api, service } = fakeApi();
    api.currentEmail.mockResolvedValueOnce(null);
    await expect(service.getAccount()).resolves.toBeNull();

    api.currentEmail.mockRejectedValueOnce(new Error('Keystore unavailable'));
    await expect(service.getAccount()).resolves.toBeNull();
  });

  it('reports each change of account and stops when asked', () => {
    const { service, stop, emit } = fakeApi();
    const seen: unknown[] = [];

    const stopListening = service.onAccountChange((account) => seen.push(account));
    emit(EMAIL);
    emit(null);
    stopListening();

    expect(seen).toEqual([{ email: EMAIL }, null]);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

describe('without Firebase settings', () => {
  const service = createAuthService(() => null);

  it('is unavailable: no account, no listener', async () => {
    const listener = jest.fn();
    expect(service.isAvailable()).toBe(false);
    await expect(service.getAccount()).resolves.toBeNull();
    service.onAccountChange(listener)();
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

describe('the app service', () => {
  it('with settings, works on the app Firebase instance, set up once', () => {
    const fakeAuth = { kind: 'auth' };
    const getFirebaseAuth = jest.fn(() => fakeAuth);
    let loaded: typeof import('./authService') | undefined;
    jest.isolateModules(() => {
      jest.doMock('./firebaseClient', () => ({ getFirebaseAuth }));
      loaded = jest.requireActual<typeof import('./authService')>('./authService');
    });

    expect(loaded?.authService.isAvailable()).toBe(true);
    expect(loaded?.authService.isAvailable()).toBe(true);
    expect(getFirebaseAuth).toHaveBeenCalledTimes(2);
    jest.dontMock('./firebaseClient');
  });

  it('is unavailable without .env settings and starts nothing', async () => {
    let loaded: typeof import('./authService') | undefined;
    jest.isolateModules(() => {
      loaded = jest.requireActual<typeof import('./authService')>('./authService');
    });
    expect(loaded?.authService.isAvailable()).toBe(false);
    await expect(loaded?.authService.getAccount()).resolves.toBeNull();
  });
});

describe('secrets never reach the log or a message', () => {
  it('logs no password, email, token or server text, even for unexpected errors', async () => {
    const { api, service } = fakeApi();
    const serverText = `server said ${ID_TOKEN}`;
    api.createAccount.mockRejectedValueOnce(firebaseError('auth/internal-error', serverText));
    api.signIn.mockRejectedValueOnce(new Error(`${ID_TOKEN} ${PASSWORD}`));
    api.signOut.mockRejectedValueOnce(firebaseError('auth/internal-error', serverText));

    const results = [
      await service.signUp({ email: EMAIL, password: PASSWORD }),
      await service.signIn({ email: EMAIL, password: PASSWORD }),
      await service.signOut(),
    ];

    const everything = JSON.stringify({ results, consoleCalls });
    for (const secret of [PASSWORD, EMAIL, ID_TOKEN, 'server said']) {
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
