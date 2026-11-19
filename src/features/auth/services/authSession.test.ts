import { deleteApp, type FirebaseApp } from 'firebase/app';

import { AUTH_FAILURE_MESSAGES, createAuthService, firebaseAuthApi } from './authService';
import { createFirebaseAuth } from './firebaseClient';
import { FIREBASE_KEY_PREFIX } from './firebaseSessionStorage';
import type { SecureKeyValueStore } from './secureSessionStorage';

/**
 * The real Firebase Authentication (React Native build, D-108, F2 decision E5) with an in-memory
 * SecureStore and a fake Identity Toolkit server behind `fetch`: the session is written only to
 * SecureStore, under SecureStore-safe keys and in chunks; it survives a restart, even offline;
 * signing out without internet removes it; failures give the right message and store nothing;
 * and nothing secret is logged.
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

/** A JWT-shaped ID token; Firebase reads its claims on the phone but never checks the signature. */
function idToken(uid: string, email: string): string {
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
    email_verified: false,
    firebase: { identities: { email: [email] }, sign_in_provider: 'password' },
  };
  return `${part({ alg: 'RS256', typ: 'JWT' })}.${part(claims)}.c2lnbmF0dXJl`;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Identity Toolkit's error shape: Firebase turns `message` into an `auth/…` code. */
const serverError = (message: string) => json({ error: { code: 400, message, errors: [] } }, 400);

/**
 * A tiny Identity Toolkit: sign-up, password sign-in and account lookup, with accounts kept in
 * memory. `online = false` makes every request fail like a phone without internet.
 */
function fakeServer() {
  const accounts = new Map<string, { uid: string; password: string }>();
  const server = {
    online: true,
    requests: [] as string[],
    accounts,
    fetch: async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = String(input instanceof Request ? input.url : input);
      if (!server.online) throw new TypeError('Network request failed');
      const endpoint = new URL(url).pathname.split('/').pop() ?? '';
      server.requests.push(endpoint);
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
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
        case 'accounts:lookup': {
          const [email, account] = [...accounts.entries()][0] ?? [];
          if (!email || !account) return serverError('USER_NOT_FOUND');
          return json({
            kind: 'identitytoolkit#GetAccountInfoResponse',
            users: [
              {
                localId: account.uid,
                email,
                emailVerified: false,
                // A long profile, so the saved session is larger than one SecureStore chunk.
                displayName: 'x'.repeat(2500),
                providerUserInfo: [
                  { providerId: 'password', email, federatedId: email, rawId: email },
                ],
                passwordUpdatedAt: Date.now(),
                validSince: String(Math.floor(Date.now() / 1000)),
                lastLoginAt: String(Date.now()),
                createdAt: String(Date.now()),
              },
            ],
          });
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
      needsConfirmation: false,
    });
    await expect(service.getAccount()).resolves.toEqual({ email: EMAIL });

    expect(server.requests).toEqual(['accounts:signUp', 'accounts:lookup']);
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

    await expect(second.service.getAccount()).resolves.toEqual({ email: EMAIL });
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

    expect(seen).toEqual([null, { email: EMAIL }, null]);
  });

  it('signs in to an existing account', async () => {
    const store = memoryStore();
    const { service } = start(store);
    await service.signUp({ email: EMAIL, password: PASSWORD });
    await service.signOut();

    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual({
      ok: true,
      email: EMAIL,
    });
    await expect(service.getAccount()).resolves.toEqual({ email: EMAIL });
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
