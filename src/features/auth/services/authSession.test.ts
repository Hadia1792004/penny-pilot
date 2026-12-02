import { deleteApp, type FirebaseApp } from 'firebase/app';

import { AUTH_FAILURE_MESSAGES, createAuthService, firebaseAuthApi } from './authService';
import { createFirebaseAuth } from './firebaseClient';
import type { GoogleTokenResult } from './googleSignIn';
import { FIREBASE_KEY_PREFIX } from './firebaseSessionStorage';
import type { SecureKeyValueStore } from './secureSessionStorage';

/**
 * The real Firebase Authentication (React Native build, D-108, F2 decision E5) with an in-memory
 * SecureStore and a fake Identity Toolkit server behind `fetch`: the session is written only to
 * SecureStore, under SecureStore-safe keys and in chunks; it survives a restart, even offline;
 * signing out without internet removes it; failures give the right message and store nothing;
 * and nothing secret is logged. Verification and password-reset emails (D-111) go through the same
 * fake server. Google sign-in (D-130) is a Google credential through `signInWithIdp`.
 */

const CONFIG = {
  apiKey: 'test-api-key-0123456789abcdef',
  authDomain: 'hisaab-test.firebaseapp.com',
  projectId: 'hisaab-test',
  appId: '1:123456789012:web:0a1b2c3d4e5f',
};
const EMAIL = 'hadia@example.com';
const PASSWORD = 'correct horse battery';
const REFRESH_TOKEN = 'refresh-token-abcdefghijklmnopqrstuvwxyz';
const UNVERIFIED = { email: EMAIL, emailVerified: false };
const VERIFIED = { email: EMAIL, emailVerified: true };

/** A JWT-shaped ID token; Firebase reads its claims on the phone but never checks the signature. */
function idToken(uid: string, email: string, emailVerified = false): string {
  const part = (value: unknown) =>
    btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: `https://securetoken.google.com/${CONFIG.projectId}`,
    aud: CONFIG.projectId,
    auth_time: now,
    user_id: uid,
    sub: uid,
    iat: now,
    exp: now + 3600,
    email,
    email_verified: emailVerified,
    firebase: { identities: { email: [email] }, sign_in_provider: 'password' },
  };
  return `${part({ alg: 'RS256', typ: 'JWT' })}.${part(claims)}.c2lnbmF0dXJl`;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Identity Toolkit's error shape: Firebase turns `message` into an `auth/…` code. */
const serverError = (message: string) => json({ error: { code: 400, message, errors: [] } }, 400);

/**
 * A tiny Identity Toolkit: sign-up, password sign-in, account lookup and the verification and
 * reset emails, with accounts kept in memory. `online = false` makes every request fail like a
 * phone without internet. `emails` lists the emails "sent", by type and address.
 */
function fakeServer() {
  const accounts = new Map<
    string,
    { uid: string; password: string; verified?: boolean; provider?: 'google.com' }
  >();
  const server = {
    online: true,
    requests: [] as string[],
    /** What `signInWithIdp` received (D-130): the provider and the Google ID token. */
    idpPosts: [] as URLSearchParams[],
    emails: [] as { type: string; email: string }[],
    accounts,
    fetch: async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = String(input instanceof Request ? input.url : input);
      if (!server.online) throw new TypeError('Network request failed');
      const endpoint = new URL(url).pathname.split('/').pop() ?? '';
      server.requests.push(endpoint);
      // The token endpoint is sent form-encoded; every other one as JSON.
      const text = String(init?.body ?? '{}');
      const body = (text.startsWith('{') ? JSON.parse(text) : {}) as Record<string, unknown>;
      const signedIn = (email: string, uid: string) =>
        json({
          kind: 'identitytoolkit#VerifyPasswordResponse',
          localId: uid,
          email,
          idToken: idToken(uid, email),
          refreshToken: REFRESH_TOKEN,
          expiresIn: '3600',
          registered: true,
        });
      switch (endpoint) {
        case 'accounts:signUp': {
          const email = String(body.email);
          if (accounts.has(email)) return serverError('EMAIL_EXISTS');
          if (String(body.password).length < 6) {
            return serverError('WEAK_PASSWORD : Password should be at least 6 characters');
          }
          const uid = `uid-${accounts.size + 1}`;
          accounts.set(email, { uid, password: String(body.password) });
          return signedIn(email, uid);
        }
        case 'accounts:signInWithPassword': {
          const email = String(body.email);
          const account = accounts.get(email);
          if (!account || account.password !== body.password) {
            return serverError('INVALID_LOGIN_CREDENTIALS');
          }
          return signedIn(email, account.uid);
        }
        case 'accounts:signInWithIdp': {
          // A Google credential (D-130): Google's ID token names the email, as `google-id:<email>`.
          const post = new URLSearchParams(String(body.postBody));
          server.idpPosts.push(post);
          const email = String(post.get('id_token')).replace(/^google-id:/, '');
          const existing = accounts.get(email);
          const uid = existing?.uid ?? `uid-${accounts.size + 1}`;
          accounts.set(email, { uid, password: '', verified: true, provider: 'google.com' });
          return json({
            kind: 'identitytoolkit#VerifyAssertionResponse',
            providerId: 'google.com',
            federatedId: `https://accounts.google.com/${email}`,
            localId: uid,
            email,
            emailVerified: true,
            idToken: idToken(uid, email, true),
            refreshToken: REFRESH_TOKEN,
            expiresIn: '3600',
          });
        }
        case 'accounts:lookup': {
          const [email, account] = [...accounts.entries()][0] ?? [];
          if (!email || !account) return serverError('USER_NOT_FOUND');
          return json({
            kind: 'identitytoolkit#GetAccountInfoResponse',
            users: [
              {
                localId: account.uid,
                email,
                emailVerified: account.verified ?? false,
                // A long profile, so the saved session is larger than one SecureStore chunk.
                displayName: 'x'.repeat(2500),
                providerUserInfo: [
                  {
                    providerId: account.provider ?? 'password',
                    email,
                    federatedId: email,
                    rawId: email,
                  },
                ],
                passwordUpdatedAt: Date.now(),
                validSince: String(Math.floor(Date.now() / 1000)),
                lastLoginAt: String(Date.now()),
                createdAt: String(Date.now()),
              },
            ],
          });
        }
        case 'token': {
          // Refreshing the ID token (after a verification check, D-113).
          const [email, account] = [...accounts.entries()][0] ?? [];
          if (!email || !account) return serverError('USER_NOT_FOUND');
          const token = idToken(account.uid, email, account.verified ?? false);
          return json({
            access_token: token,
            expires_in: '3600',
            token_type: 'Bearer',
            refresh_token: REFRESH_TOKEN,
            id_token: token,
            user_id: account.uid,
            project_id: CONFIG.projectId,
          });
        }
        case 'accounts:delete': {
          const [email] = [...accounts.keys()];
          if (email) accounts.delete(email);
          return json({ kind: 'identitytoolkit#DeleteAccountResponse' });
        }
        case 'accounts:sendOobCode': {
          if (body.requestType === 'VERIFY_EMAIL') {
            const [email] = [...accounts.keys()];
            if (!email || typeof body.idToken !== 'string') return serverError('INVALID_ID_TOKEN');
            server.emails.push({ type: 'VERIFY_EMAIL', email });
            return json({ kind: 'identitytoolkit#GetOobConfirmationCodeResponse', email });
          }
          const email = String(body.email);
          // Email enumeration protection: the same answer whether or not the address exists.
          if (accounts.has(email)) server.emails.push({ type: 'PASSWORD_RESET', email });
          return json({ kind: 'identitytoolkit#GetOobConfirmationCodeResponse', email });
        }
        default:
          return serverError('UNEXPECTED_REQUEST');
      }
    },
  };
  return server;
}

/** An in-memory SecureStore that applies SecureStore's key rule, as the phone does. */
function memoryStore(): SecureKeyValueStore & { values: Map<string, string> } {
  const values = new Map<string, string>();
  const checkKey = (key: string) => {
    if (!/^[\w.-]+$/.test(key)) throw new Error('Invalid key provided to SecureStore.');
  };
  return {
    values,
    getItemAsync: async (key) => {
      checkKey(key);
      return values.get(key) ?? null;
    },
    setItemAsync: async (key, value) => {
      checkKey(key);
      values.set(key, value);
    },
    deleteItemAsync: async (key) => {
      checkKey(key);
      values.delete(key);
    },
  };
}

let apps: FirebaseApp[];
let consoleCalls: unknown[][];
let appCount = 0;

/** Starts Firebase on `store`, like the app does; `appName` stands for one run of the app. */
function start(store: SecureKeyValueStore, appName = `session-${(appCount += 1)}`) {
  const auth = createFirebaseAuth(CONFIG, { store, appName });
  apps.push(auth.app);
  return { auth, service: createAuthService(() => firebaseAuthApi(auth)) };
}

/** Ends a run of the app (as when the phone closes it), keeping what is in SecureStore. */
async function stop(app: FirebaseApp) {
  apps = apps.filter((other) => other !== app);
  await deleteApp(app);
}

let server: ReturnType<typeof fakeServer>;

beforeEach(() => {
  apps = [];
  consoleCalls = [];
  server = fakeServer();
  jest.spyOn(globalThis, 'fetch').mockImplementation(server.fetch);
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    jest.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      consoleCalls.push(args);
    });
  }
});

afterEach(async () => {
  for (const app of apps) await deleteApp(app);
  jest.restoreAllMocks();
});

const sessionKeys = (store: { values: Map<string, string> }) =>
  [...store.values.keys()].filter((key) => key.includes('authUser'));

/** The saved session, put back together from its chunks. */
const savedSession = (store: { values: Map<string, string> }) => {
  const base = sessionKeys(store)
    .find((key) => key.endsWith('.index'))
    ?.slice(0, -'.index'.length);
  const index = JSON.parse(store.values.get(`${base}.index`) ?? '{"chunks":0}') as {
    chunks: number;
  };
  return Array.from({ length: index.chunks }, (_, n) => store.values.get(`${base}.${n}`)).join('');
};

describe('the real Firebase Authentication on secure storage', () => {
  it('creates an account and saves the session only in SecureStore, in chunks, logging nothing', async () => {
    const store = memoryStore();
    const { service } = start(store);

    await expect(service.signUp({ email: EMAIL, password: PASSWORD })).resolves.toEqual({
      ok: true,
    });
    await expect(service.getAccount()).resolves.toEqual(UNVERIFIED);

    expect(server.requests).toEqual(['accounts:signUp', 'accounts:lookup', 'accounts:sendOobCode']);
    expect(server.emails).toEqual([{ type: 'VERIFY_EMAIL', email: EMAIL }]);
    expect(server.accounts.has(EMAIL)).toBe(true);
    for (const key of store.values.keys()) {
      expect(key.startsWith(FIREBASE_KEY_PREFIX)).toBe(true);
      expect(key).toMatch(/^[\w.-]+$/);
    }
    const session = JSON.parse(savedSession(store)) as {
      email: string;
      stsTokenManager: { refreshToken: string };
    };
    expect(session.email).toBe(EMAIL);
    expect(session.stsTokenManager.refreshToken).toBe(REFRESH_TOKEN);
    // Larger than one chunk, so it really was split.
    expect(sessionKeys(store).length).toBeGreaterThan(2);
    const logged = JSON.stringify(consoleCalls);
    for (const secret of [REFRESH_TOKEN, PASSWORD, 'eyJ']) expect(logged).not.toContain(secret);
  });

  it('keeps the user signed in after a restart, even without internet', async () => {
    const store = memoryStore();
    const first = start(store, 'restart');
    await first.service.signUp({ email: EMAIL, password: PASSWORD });
    await stop(first.auth.app);

    server.online = false;
    const second = start(store, 'restart');

    await expect(second.service.getAccount()).resolves.toEqual(UNVERIFIED);
    expect(sessionKeys(store).length).toBeGreaterThan(0);
  });

  it('tells a listener about sign-in and sign-out (what AuthProvider follows)', async () => {
    const { service } = start(memoryStore());
    const seen: unknown[] = [];

    const stopListening = service.onAccountChange((account) => seen.push(account));
    await service.getAccount(); // Firebase reports the state it starts in once it is known.
    await service.signUp({ email: EMAIL, password: PASSWORD });
    await service.signOut();
    stopListening();
    await service.signIn({ email: EMAIL, password: PASSWORD });

    expect(seen).toEqual([null, UNVERIFIED, null]);
  });

  it('signs in to an existing account', async () => {
    const store = memoryStore();
    const { service } = start(store);
    await service.signUp({ email: EMAIL, password: PASSWORD });
    await service.signOut();

    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual({
      ok: true,
      account: UNVERIFIED,
    });
    await expect(service.getAccount()).resolves.toEqual(UNVERIFIED);
  });

  it('signing out without internet still removes the session from the phone', async () => {
    const store = memoryStore();
    const { service } = start(store);
    await service.signUp({ email: EMAIL, password: PASSWORD });
    expect(sessionKeys(store).length).toBeGreaterThan(0);

    server.online = false;
    await expect(service.signOut()).resolves.toEqual({ ok: true });

    expect(sessionKeys(store)).toEqual([]);
    await expect(service.getAccount()).resolves.toBeNull();
  });

  it('a wrong password stores nothing and gives the right message', async () => {
    server.accounts.set(EMAIL, { uid: 'uid-1', password: 'another password' });
    const store = memoryStore();
    const { service } = start(store);

    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual({
      ok: false,
      failure: 'INVALID_CREDENTIALS',
      message: AUTH_FAILURE_MESSAGES.INVALID_CREDENTIALS,
    });
    expect(sessionKeys(store)).toEqual([]);
  });

  it('an address that already has an account: the agreed message, nothing stored', async () => {
    server.accounts.set(EMAIL, { uid: 'uid-1', password: PASSWORD });
    const store = memoryStore();
    const { service } = start(store);

    await expect(service.signUp({ email: EMAIL, password: PASSWORD })).resolves.toEqual({
      ok: false,
      failure: 'EMAIL_IN_USE',
      message: AUTH_FAILURE_MESSAGES.EMAIL_IN_USE,
    });
    expect(sessionKeys(store)).toEqual([]);
  });

  it('no internet during sign-in: "Couldn\'t connect", nothing stored', async () => {
    server.online = false;
    const store = memoryStore();
    const { service } = start(store);

    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual({
      ok: false,
      failure: 'NETWORK',
      message: AUTH_FAILURE_MESSAGES.NETWORK,
    });
    expect(sessionKeys(store)).toEqual([]);
  });
});

describe('verification and password reset on the real Firebase (D-111)', () => {
  it('sees the verification once Firebase is asked again, and keeps it after a restart offline', async () => {
    const store = memoryStore();
    const first = start(store, 'verify');
    await first.service.signUp({ email: EMAIL, password: PASSWORD });

    await expect(first.service.refreshVerification()).resolves.toEqual({
      ok: true,
      account: UNVERIFIED,
    });
    const account = server.accounts.get(EMAIL);
    if (account) account.verified = true; // The user opened the link on Firebase's page.
    await expect(first.service.refreshVerification()).resolves.toEqual({
      ok: true,
      account: VERIFIED,
    });
    await expect(first.service.getAccount()).resolves.toEqual(VERIFIED);
    await stop(first.auth.app);

    server.online = false;
    const second = start(store, 'verify');
    await expect(second.service.getAccount()).resolves.toEqual(VERIFIED);
  });

  it('sends the verification email again; offline it gives the network message', async () => {
    const { service } = start(memoryStore());
    await service.signUp({ email: EMAIL, password: PASSWORD });

    await expect(service.sendVerificationEmail()).resolves.toEqual({ ok: true });
    expect(server.emails).toEqual([
      { type: 'VERIFY_EMAIL', email: EMAIL },
      { type: 'VERIFY_EMAIL', email: EMAIL },
    ]);

    server.online = false;
    await expect(service.sendVerificationEmail()).resolves.toEqual({
      ok: false,
      failure: 'NETWORK',
      message: AUTH_FAILURE_MESSAGES.NETWORK,
    });
    await expect(service.refreshVerification()).resolves.toEqual({
      ok: false,
      failure: 'NETWORK',
      message: AUTH_FAILURE_MESSAGES.NETWORK,
    });
  });

  it('signed out: nothing to verify, no email sent', async () => {
    const { service } = start(memoryStore());

    await expect(service.sendVerificationEmail()).resolves.toEqual({
      ok: false,
      failure: 'UNKNOWN',
      message: AUTH_FAILURE_MESSAGES.UNKNOWN,
    });
    await expect(service.refreshVerification()).resolves.toEqual({ ok: true, account: null });
    expect(server.emails).toEqual([]);
  });

  it('asks for a reset email while signed out: same answer for every address, nothing stored', async () => {
    server.accounts.set(EMAIL, { uid: 'uid-1', password: PASSWORD });
    const store = memoryStore();
    const { service } = start(store);

    await expect(service.requestPasswordReset({ email: EMAIL })).resolves.toEqual({
      ok: true,
      email: EMAIL,
    });
    await expect(service.requestPasswordReset({ email: 'nobody@example.com' })).resolves.toEqual({
      ok: true,
      email: 'nobody@example.com',
    });

    expect(server.emails).toEqual([{ type: 'PASSWORD_RESET', email: EMAIL }]);
    expect(sessionKeys(store)).toEqual([]);
    await expect(service.getAccount()).resolves.toBeNull();
  });
});

describe('account deletion on the real Firebase (D-114)', () => {
  it('confirms the password, then deletes the account and its session on the phone', async () => {
    const store = memoryStore();
    const { service } = start(store);
    await service.signUp({ email: EMAIL, password: PASSWORD });
    expect(service.getAccountUid()).toBe('uid-1');

    await expect(service.reauthenticate({ password: 'not the password' })).resolves.toEqual({
      ok: false,
      failure: 'INVALID_CREDENTIALS',
      message: AUTH_FAILURE_MESSAGES.INVALID_CREDENTIALS,
    });
    await expect(service.reauthenticate({ password: PASSWORD })).resolves.toEqual({ ok: true });
    await expect(service.deleteAccount()).resolves.toEqual({ ok: true });

    expect(server.accounts.size).toBe(0);
    expect(sessionKeys(store)).toEqual([]);
    await expect(service.getAccount()).resolves.toBeNull();
    expect(service.getAccountUid()).toBeNull();
  });

  it('signed out: nothing to confirm or delete', async () => {
    const { service } = start(memoryStore());
    expect((await service.reauthenticate({ password: PASSWORD })).ok).toBe(false);
    expect((await service.deleteAccount()).ok).toBe(false);
  });

  // D-123 (8), the automated half of P8-D123-07: the account is deleted on another phone while
  // this one is closed. The app has no "account deleted" signal of its own; Firebase's lookup
  // when the app opens is what signs this phone out.
  it('an account deleted elsewhere: opened offline it stays signed in', async () => {
    const store = memoryStore();
    const first = start(store, 'deleted-elsewhere');
    await first.service.signUp({ email: EMAIL, password: PASSWORD });
    await stop(first.auth.app);
    server.accounts.clear();

    server.online = false;
    const offline = start(store, 'deleted-elsewhere');

    await expect(offline.service.getAccount()).resolves.toEqual(UNVERIFIED);
    expect(sessionKeys(store).length).toBeGreaterThan(0);
  });

  it('an account deleted elsewhere: opened online, Firebase signs the phone out by itself', async () => {
    const store = memoryStore();
    const first = start(store, 'deleted-elsewhere');
    await first.service.signUp({ email: EMAIL, password: PASSWORD });
    await stop(first.auth.app);
    server.accounts.clear();
    server.requests.length = 0;

    const online = start(store, 'deleted-elsewhere');
    const seen: unknown[] = [];
    const stopListening = online.service.onAccountChange((account) => seen.push(account));

    await expect(online.service.getAccount()).resolves.toBeNull();
    stopListening();
    expect(server.requests).toContain('accounts:lookup');
    expect(online.service.getAccountUid()).toBeNull();
    expect(seen).toEqual([null]);
    expect(sessionKeys(store)).toEqual([]);
  });
});

describe('Google sign-in on the real Firebase (FR-AUTH-02, D-130)', () => {
  /** Google's picker, faked: it answers with a token that names the chosen email. */
  const google = (email = EMAIL) => ({
    getIdToken: jest.fn(async (): Promise<GoogleTokenResult> => ({
      status: 'success',
      idToken: `google-id:${email}`,
    })),
    signOut: jest.fn(async () => undefined),
  });

  function startWithGoogle(store: SecureKeyValueStore, picker = google()) {
    const auth = createFirebaseAuth(CONFIG, { store, appName: `google-${(appCount += 1)}` });
    apps.push(auth.app);
    return {
      auth,
      picker,
      service: createAuthService(
        () => firebaseAuthApi(auth),
        () => picker,
      ),
    };
  }

  it("signs in with Google's token as a Google credential; the session is saved", async () => {
    const store = memoryStore();
    const { auth, service } = startWithGoogle(store);

    await expect(service.signInWithGoogle()).resolves.toEqual({
      ok: true,
      account: { email: EMAIL, emailVerified: true, signInMethod: 'google' },
    });

    const [post] = server.idpPosts;
    expect(post?.get('providerId')).toBe('google.com');
    expect(post?.get('id_token')).toBe(`google-id:${EMAIL}`);
    expect(auth.currentUser?.uid).toBe('uid-1');
    expect(sessionKeys(store).length).toBeGreaterThan(0);
    expect(JSON.stringify(consoleCalls)).not.toContain('google-id:');
  });

  it('a closed picker sends nothing to Firebase and signs nobody in', async () => {
    const picker = google();
    picker.getIdToken.mockResolvedValueOnce({ status: 'cancelled' });
    const store = memoryStore();
    const { auth, service } = startWithGoogle(store, picker);

    expect((await service.signInWithGoogle()).ok).toBe(false);
    expect(server.idpPosts).toEqual([]);
    expect(auth.currentUser).toBeNull();
    expect(sessionKeys(store)).toEqual([]);
  });

  it('a Google-only account confirms with Google, then is deleted with its session', async () => {
    const store = memoryStore();
    const { auth, picker, service } = startWithGoogle(store);
    await service.signInWithGoogle();

    await expect(service.reauthenticate({ method: 'google' })).resolves.toEqual({ ok: true });
    expect(server.idpPosts).toHaveLength(2);
    await expect(service.deleteAccount()).resolves.toEqual({ ok: true });

    expect(server.requests).toContain('accounts:delete');
    expect(auth.currentUser).toBeNull();
    expect(sessionKeys(store)).toEqual([]);
    expect(picker.signOut).toHaveBeenCalledTimes(1);
  });

  it('confirming with a different Google account deletes nothing', async () => {
    const store = memoryStore();
    const { picker, service } = startWithGoogle(store);
    await service.signInWithGoogle();
    picker.getIdToken.mockResolvedValueOnce({
      status: 'success',
      idToken: 'google-id:someone.else@example.com',
    });

    await expect(service.reauthenticate({ method: 'google' })).resolves.toEqual({
      ok: false,
      failure: 'INVALID_CREDENTIALS',
      message: AUTH_FAILURE_MESSAGES.INVALID_CREDENTIALS,
    });
    expect(server.requests).not.toContain('accounts:delete');
  });
});
