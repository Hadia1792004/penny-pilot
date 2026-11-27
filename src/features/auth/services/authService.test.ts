import { FirebaseError } from 'firebase/app';

import {
  AUTH_FAILURE_MESSAGES,
  createAuthService,
  type AccountInfo,
  type AuthApi,
  type AuthFailure,
} from './authService';
import type { GoogleSignInApi, GoogleTokenResult } from './googleSignIn';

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

const UNVERIFIED: AccountInfo = { email: EMAIL, emailVerified: false };

/** Google's account picker (D-130): returns the given answer. */
function fakeGoogle(answer: GoogleTokenResult = { status: 'success', idToken: ID_TOKEN }) {
  return {
    getIdToken: jest.fn(async (): Promise<GoogleTokenResult> => answer),
    signOut: jest.fn(async () => undefined),
  } satisfies GoogleSignInApi;
}

function fakeApi(google: GoogleSignInApi | null = null) {
  let listener: (info: AccountInfo | null) => void = () => {};
  const api = {
    createAccount: jest.fn(async (email: string, _password: string): Promise<AccountInfo> => ({
      email,
      emailVerified: false,
    })),
    signIn: jest.fn(async (email: string, _password: string): Promise<AccountInfo> => ({
      email,
      emailVerified: false,
    })),
    signInWithGoogle: jest.fn(async (_idToken: string): Promise<AccountInfo> => ({
      email: EMAIL,
      emailVerified: true,
      signInMethod: 'google',
    })),
    signOut: jest.fn(async () => undefined),
    currentAccount: jest.fn(async (): Promise<AccountInfo | null> => UNVERIFIED),
    onAccountChange: jest.fn((next: (info: AccountInfo | null) => void) => {
      listener = next;
      return stop;
    }),
    sendVerification: jest.fn(async () => undefined),
    reloadAccount: jest.fn(async (): Promise<AccountInfo | null> => UNVERIFIED),
    sendPasswordReset: jest.fn(async (_email: string) => undefined),
    currentUid: jest.fn((): string | null => 'uid-1'),
    reauthenticate: jest.fn(async (_password: string) => undefined),
    reauthenticateWithGoogle: jest.fn(async (_idToken: string) => undefined),
    deleteAccount: jest.fn(async () => undefined),
  } satisfies AuthApi;
  const stop = jest.fn();
  const service = createAuthService(
    () => api,
    () => google,
  );
  return { api, service, stop, emit: (info: AccountInfo | null) => listener(info) };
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
  it('sends the trimmed, lower-cased email, then the verification email (D-111)', async () => {
    const { api, service } = fakeApi();

    await expect(
      service.signUp({ email: ' Hadia@Example.com ', password: PASSWORD }),
    ).resolves.toEqual({ ok: true });
    expect(api.createAccount).toHaveBeenCalledWith(EMAIL, PASSWORD);
    expect(api.sendVerification).toHaveBeenCalledTimes(1);
  });

  it('still creates the account when the verification email fails (D-111)', async () => {
    const { api, service } = fakeApi();
    api.sendVerification.mockRejectedValueOnce(firebaseError('auth/too-many-requests'));

    await expect(service.signUp({ email: EMAIL, password: PASSWORD })).resolves.toEqual({
      ok: true,
    });
  });

  it('sends no verification email when the account was not created', async () => {
    const { api, service } = fakeApi();
    api.createAccount.mockRejectedValueOnce(firebaseError('auth/email-already-in-use'));

    await service.signUp({ email: EMAIL, password: PASSWORD });

    expect(api.sendVerification).not.toHaveBeenCalled();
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
    expect(api.sendVerification).not.toHaveBeenCalled();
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
  it('signs in and returns only the email and its verification, never a token', async () => {
    const { api, service } = fakeApi();

    const result = await service.signIn({ email: ' Hadia@Example.com ', password: PASSWORD });

    expect(result).toEqual({ ok: true, account: UNVERIFIED });
    expect(JSON.stringify(result)).not.toMatch(/token/i);
    expect(api.signIn).toHaveBeenCalledWith(EMAIL, PASSWORD);
  });

  it('sends a password longer than the sign-up limit unchanged (D-110)', async () => {
    const { api, service } = fakeApi();
    const long = 'p'.repeat(200);

    await expect(service.signIn({ email: EMAIL, password: long })).resolves.toEqual({
      ok: true,
      account: UNVERIFIED,
    });
    expect(api.signIn).toHaveBeenCalledWith(EMAIL, long);
  });

  it('falls back to the typed email when Firebase returns none', async () => {
    const { api, service } = fakeApi();
    api.signIn.mockResolvedValueOnce({ email: null, emailVerified: true });

    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual({
      ok: true,
      account: { email: EMAIL, emailVerified: true },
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

  it('reads the account from the saved session: the email and its verification, no token', async () => {
    const { service } = fakeApi();

    const account = await service.getAccount();

    expect(account).toEqual(UNVERIFIED);
    expect(JSON.stringify(account)).not.toMatch(/token/i);
  });

  it('is null when signed out, or when the session cannot be read', async () => {
    const { api, service } = fakeApi();
    api.currentAccount.mockResolvedValueOnce(null);
    await expect(service.getAccount()).resolves.toBeNull();

    api.currentAccount.mockRejectedValueOnce(new Error('Keystore unavailable'));
    await expect(service.getAccount()).resolves.toBeNull();
  });

  it('reports each change of account and stops when asked', () => {
    const { service, stop, emit } = fakeApi();
    const seen: unknown[] = [];

    const stopListening = service.onAccountChange((account) => seen.push(account));
    emit(UNVERIFIED);
    emit({ email: null, emailVerified: false });
    emit(null);
    stopListening();

    expect(seen).toEqual([UNVERIFIED, null, null]);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

describe('email verification (D-111)', () => {
  it('sends the verification email again', async () => {
    const { api, service } = fakeApi();

    await expect(service.sendVerificationEmail()).resolves.toEqual({ ok: true });
    expect(api.sendVerification).toHaveBeenCalledTimes(1);
  });

  it.each<[string, unknown, AuthFailure]>([
    ['too many emails', firebaseError('auth/too-many-requests'), 'RATE_LIMITED'],
    ['no network', firebaseError('auth/network-request-failed'), 'NETWORK'],
    ['no signed-in account', new Error('No signed-in account.'), 'UNKNOWN'],
  ])('turns %s into its message when sending', async (_name, thrown, expected) => {
    const { api, service } = fakeApi();
    api.sendVerification.mockRejectedValueOnce(thrown);

    await expect(service.sendVerificationEmail()).resolves.toEqual(failure(expected));
  });

  it('asks Firebase again and returns the account with its verification', async () => {
    const { api, service } = fakeApi();
    api.reloadAccount.mockResolvedValueOnce({ email: EMAIL, emailVerified: true });

    await expect(service.refreshVerification()).resolves.toEqual({
      ok: true,
      account: { email: EMAIL, emailVerified: true },
    });
  });

  it('returns no account when nobody is signed in', async () => {
    const { api, service } = fakeApi();
    api.reloadAccount.mockResolvedValueOnce(null);

    await expect(service.refreshVerification()).resolves.toEqual({ ok: true, account: null });
  });

  it('offline, the check gives the network message', async () => {
    const { api, service } = fakeApi();
    api.reloadAccount.mockRejectedValueOnce(new TypeError('Network request failed'));

    await expect(service.refreshVerification()).resolves.toEqual(failure('NETWORK'));
  });
});

describe('password reset (D-111)', () => {
  it('sends the reset email to the trimmed, lower-cased address', async () => {
    const { api, service } = fakeApi();

    await expect(service.requestPasswordReset({ email: ' Hadia@Example.com ' })).resolves.toEqual({
      ok: true,
      email: EMAIL,
    });
    expect(api.sendPasswordReset).toHaveBeenCalledWith(EMAIL);
  });

  it('sends nothing for an invalid address', async () => {
    const { api, service } = fakeApi();

    await expect(service.requestPasswordReset({ email: 'nope' })).resolves.toEqual(
      failure('INVALID_INPUT'),
    );
    expect(api.sendPasswordReset).not.toHaveBeenCalled();
  });

  it('answers the same for an address without an account', async () => {
    const { api, service } = fakeApi();
    api.sendPasswordReset.mockRejectedValueOnce(firebaseError('auth/user-not-found'));

    await expect(service.requestPasswordReset({ email: EMAIL })).resolves.toEqual({
      ok: true,
      email: EMAIL,
    });
  });

  it.each<[string, string, AuthFailure]>([
    ['too many emails', 'auth/too-many-requests', 'RATE_LIMITED'],
    ['no network', 'auth/network-request-failed', 'NETWORK'],
    ['an address Firebase refuses', 'auth/invalid-email', 'INVALID_INPUT'],
  ])('turns %s into its message', async (_name, code, expected) => {
    const { api, service } = fakeApi();
    api.sendPasswordReset.mockRejectedValueOnce(firebaseError(code));

    await expect(service.requestPasswordReset({ email: EMAIL })).resolves.toEqual(
      failure(expected),
    );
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
    await expect(service.sendVerificationEmail()).resolves.toEqual(failure('NOT_CONFIGURED'));
    await expect(service.refreshVerification()).resolves.toEqual(failure('NOT_CONFIGURED'));
    await expect(service.requestPasswordReset({ email: EMAIL })).resolves.toEqual(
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
    api.sendVerification.mockRejectedValueOnce(firebaseError('auth/internal-error', serverText));
    api.reloadAccount.mockRejectedValueOnce(firebaseError('auth/internal-error', serverText));
    api.sendPasswordReset.mockRejectedValueOnce(firebaseError('auth/internal-error', serverText));

    const results = [
      await service.signUp({ email: EMAIL, password: PASSWORD }),
      await service.signIn({ email: EMAIL, password: PASSWORD }),
      await service.signOut(),
      await service.sendVerificationEmail(),
      await service.refreshVerification(),
      await service.requestPasswordReset({ email: EMAIL }),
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
      ['Sending the verification email failed (UNKNOWN).'],
      ['Checking verification failed (UNKNOWN).'],
      ['Password reset failed (UNKNOWN).'],
    ]);
  });
});

describe('account deletion calls (D-114)', () => {
  it('gives the signed-in user id, or none without settings', () => {
    expect(fakeApi().service.getAccountUid()).toBe('uid-1');
    expect(createAuthService(() => null).getAccountUid()).toBeNull();
  });

  it('confirms the password; an empty one is never sent', async () => {
    const { api, service } = fakeApi();

    await expect(service.reauthenticate({ password: PASSWORD })).resolves.toEqual({ ok: true });
    expect(api.reauthenticate).toHaveBeenCalledWith(PASSWORD);
    await expect(service.reauthenticate({ password: '' })).resolves.toEqual(
      failure('INVALID_INPUT'),
    );
    expect(api.reauthenticate).toHaveBeenCalledTimes(1);
  });

  it.each<[string, string, AuthFailure]>([
    ['a wrong password', 'auth/invalid-credential', 'INVALID_CREDENTIALS'],
    ['too many attempts', 'auth/too-many-requests', 'RATE_LIMITED'],
    ['no network', 'auth/network-request-failed', 'NETWORK'],
  ])('re-authentication: %s', async (_name, code, expected) => {
    const { api, service } = fakeApi();
    api.reauthenticate.mockRejectedValueOnce(firebaseError(code));
    await expect(service.reauthenticate({ password: PASSWORD })).resolves.toEqual(
      failure(expected),
    );
  });

  it('deletes the account; a stale sign-in asks to sign in again', async () => {
    const { api, service } = fakeApi();
    await expect(service.deleteAccount()).resolves.toEqual({ ok: true });

    api.deleteAccount.mockRejectedValueOnce(firebaseError('auth/requires-recent-login'));
    await expect(service.deleteAccount()).resolves.toEqual(failure('RECENT_SIGN_IN_REQUIRED'));
  });

  it('without settings nothing is sent', async () => {
    const service = createAuthService(() => null);
    await expect(service.reauthenticate({ password: PASSWORD })).resolves.toEqual(
      failure('NOT_CONFIGURED'),
    );
    await expect(service.deleteAccount()).resolves.toEqual(failure('NOT_CONFIGURED'));
  });

  it('logs only the failure code', async () => {
    const { api, service } = fakeApi();
    api.reauthenticate.mockRejectedValueOnce(new Error(`${PASSWORD} ${ID_TOKEN}`));
    api.deleteAccount.mockRejectedValueOnce(new Error(ID_TOKEN));

    await service.reauthenticate({ password: PASSWORD });
    await service.deleteAccount();

    expect(consoleCalls).toEqual([
      ['Re-authentication failed (UNKNOWN).'],
      ['Account deletion failed (UNKNOWN).'],
    ]);
  });
});

describe('Google sign-in (FR-AUTH-02, D-130)', () => {
  it('is offered only with Firebase settings and native Google sign-in', async () => {
    expect(fakeApi().service.isGoogleAvailable()).toBe(false);
    expect(fakeApi(fakeGoogle()).service.isGoogleAvailable()).toBe(true);

    const noFirebase = createAuthService(
      () => null,
      () => fakeGoogle(),
    );
    expect(noFirebase.isGoogleAvailable()).toBe(false);
    await expect(noFirebase.signInWithGoogle()).resolves.toEqual(failure('NOT_CONFIGURED'));

    const { api, service } = fakeApi();
    await expect(service.signInWithGoogle()).resolves.toEqual(failure('NOT_CONFIGURED'));
    expect(api.signInWithGoogle).not.toHaveBeenCalled();
  });

  it("signs in to Firebase with Google's token; the account has no password", async () => {
    const google = fakeGoogle();
    const { api, service } = fakeApi(google);

    const result = await service.signInWithGoogle();

    expect(api.signInWithGoogle).toHaveBeenCalledWith(ID_TOKEN);
    expect(result).toEqual({
      ok: true,
      account: { email: EMAIL, emailVerified: true, signInMethod: 'google' },
    });
    expect(JSON.stringify(result)).not.toContain(ID_TOKEN);
    expect(google.signOut).not.toHaveBeenCalled();
  });

  it('a Firebase user without an email is a failure, and no session is left behind', async () => {
    const google = fakeGoogle();
    const { api, service } = fakeApi(google);
    api.signInWithGoogle.mockResolvedValueOnce({ email: null, emailVerified: true });

    await expect(service.signInWithGoogle()).resolves.toEqual(failure('UNKNOWN'));
    expect(api.signOut).toHaveBeenCalledTimes(1);
    expect(google.signOut).toHaveBeenCalledTimes(1);
  });

  it('closing the picker is CANCELLED and sends nothing to Firebase', async () => {
    const { api, service } = fakeApi(fakeGoogle({ status: 'cancelled' }));

    await expect(service.signInWithGoogle()).resolves.toEqual(failure('CANCELLED'));
    expect(api.signInWithGoogle).not.toHaveBeenCalled();
  });

  it('explains a phone without Google Play services', async () => {
    const { service } = fakeApi(fakeGoogle({ status: 'failed', reason: 'NO_PLAY_SERVICES' }));

    await expect(service.signInWithGoogle()).resolves.toEqual(failure('NO_PLAY_SERVICES'));
  });

  it.each<[string, AuthFailure]>([
    ['auth/account-exists-with-different-credential', 'ACCOUNT_EXISTS'],
    ['auth/credential-already-in-use', 'ACCOUNT_EXISTS'],
    ['auth/network-request-failed', 'NETWORK'],
    ['auth/operation-not-allowed', 'NOT_CONFIGURED'],
    ['auth/internal-error', 'UNKNOWN'],
  ])('a Firebase %s becomes %s and Google forgets the choice', async (code, expected) => {
    const google = fakeGoogle();
    const { api, service } = fakeApi(google);
    api.signInWithGoogle.mockRejectedValueOnce(firebaseError(code, `${EMAIL} ${ID_TOKEN}`));

    await expect(service.signInWithGoogle()).resolves.toEqual(failure(expected));
    expect(google.signOut).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(consoleCalls)).not.toContain(ID_TOKEN);
    expect(JSON.stringify(consoleCalls)).not.toContain(EMAIL);
  });

  it('signing out and deleting the account also make Google forget the account', async () => {
    const google = fakeGoogle();
    const { service } = fakeApi(google);

    await expect(service.signOut()).resolves.toEqual({ ok: true });
    expect(google.signOut).toHaveBeenCalledTimes(1);
    await expect(service.deleteAccount()).resolves.toEqual({ ok: true });
    expect(google.signOut).toHaveBeenCalledTimes(2);
  });

  it('a Google-only account confirms deletion with Google instead of a password', async () => {
    const { api, service } = fakeApi(fakeGoogle());

    await expect(service.reauthenticate({ method: 'google' })).resolves.toEqual({ ok: true });
    expect(api.reauthenticateWithGoogle).toHaveBeenCalledWith(ID_TOKEN);
    expect(api.reauthenticate).not.toHaveBeenCalled();

    api.reauthenticateWithGoogle.mockRejectedValueOnce(firebaseError('auth/user-mismatch'));
    await expect(service.reauthenticate({ method: 'google' })).resolves.toEqual(
      failure('INVALID_CREDENTIALS'),
    );
  });

  it('a closed picker or no Google sign-in confirms nothing', async () => {
    const cancelled = fakeApi(fakeGoogle({ status: 'cancelled' }));
    await expect(cancelled.service.reauthenticate({ method: 'google' })).resolves.toEqual(
      failure('CANCELLED'),
    );
    expect(cancelled.api.reauthenticateWithGoogle).not.toHaveBeenCalled();

    const { api, service } = fakeApi();
    await expect(service.reauthenticate({ method: 'google' })).resolves.toEqual(
      failure('NOT_CONFIGURED'),
    );
    expect(api.reauthenticate).not.toHaveBeenCalled();
  });
});
