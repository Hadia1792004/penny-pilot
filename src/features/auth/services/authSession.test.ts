import type { SupabaseClient } from '@supabase/supabase-js';

import { AUTH_FAILURE_MESSAGES, createAuthService } from './authService';
import { createSecureSessionStorage, type SecureKeyValueStore } from './secureSessionStorage';
import { AUTH_STORAGE_KEY, createSupabaseClient } from './supabaseClient';

/**
 * The real supabase-js client (D-104) with an in-memory stand-in for SecureStore and a fake
 * network: the session is written only to secure storage, survives a restart, is removed by
 * signing out even without internet, and never appears in a result or the log.
 */

const CONFIG = { url: 'https://abcdefghijklmnop.supabase.co', anonKey: 'sb_publishable_test' };
const EMAIL = 'hadia@example.com';
const PASSWORD = 'correct horse battery';

/** A JWT-shaped token; supabase-js reads its claims but never checks the signature locally. */
function token(claims: Record<string, unknown>): string {
  const part = (value: unknown) =>
    btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${part({ alg: 'HS256', typ: 'JWT' })}.${part(claims)}.c2lnbmF0dXJl`;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);
const ACCESS_TOKEN = token({ sub: 'user-1', role: 'authenticated', exp: nowSeconds() + 3600 });
const REFRESH_TOKEN = 'refresh-token-abcdefghijklmnopqrstuvwxyz';

const USER = {
  id: 'user-1',
  aud: 'authenticated',
  role: 'authenticated',
  email: EMAIL,
  app_metadata: { provider: 'email' },
  user_metadata: {},
  created_at: '2026-11-18T00:00:00Z',
};

/** The response of a successful password sign-in, padded like a real one with a large profile. */
const TOKEN_RESPONSE = {
  access_token: ACCESS_TOKEN,
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: nowSeconds() + 3600,
  refresh_token: REFRESH_TOKEN,
  user: { ...USER, user_metadata: { note: 'x'.repeat(3000) } },
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'X-Supabase-Api-Version': '2024-01-01' },
  });

function memoryStore(): SecureKeyValueStore & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItemAsync: async (key) => values.get(key) ?? null,
    setItemAsync: async (key, value) => {
      values.set(key, value);
    },
    deleteItemAsync: async (key) => {
      values.delete(key);
    },
  };
}

let clients: SupabaseClient[];
let consoleCalls: unknown[][];

function connect(store: SecureKeyValueStore, fetchImpl: typeof fetch) {
  const client = createSupabaseClient(CONFIG, {
    storage: createSecureSessionStorage(store),
    fetch: fetchImpl,
  });
  clients.push(client);
  return { client, service: createAuthService(() => client) };
}

beforeEach(() => {
  clients = [];
  consoleCalls = [];
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    jest.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      consoleCalls.push(args);
    });
  }
});

afterEach(async () => {
  for (const client of clients) await client.auth.stopAutoRefresh();
  jest.restoreAllMocks();
});

const savedSession = (store: { values: Map<string, string> }) =>
  [...store.values.entries()]
    .filter(([key]) => key.startsWith(`${AUTH_STORAGE_KEY}.`) && !key.endsWith('.index'))
    .sort(([a], [b]) => Number(a.split('.').pop()) - Number(b.split('.').pop()))
    .map(([, value]) => value)
    .join('');

describe('the real Supabase client on secure storage', () => {
  it('saves the session only in secure storage, in chunks, and nothing secret is logged', async () => {
    const store = memoryStore();
    const requests: string[] = [];
    const { service } = connect(store, (async (input: RequestInfo | URL) => {
      requests.push(String(input));
      return json(TOKEN_RESPONSE);
    }) as typeof fetch);

    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual({
      ok: true,
      email: EMAIL,
    });

    expect(requests).toEqual([`${CONFIG.url}/auth/v1/token?grant_type=password`]);
    const session = JSON.parse(savedSession(store)) as {
      access_token: string;
      refresh_token: string;
    };
    expect(session.access_token).toBe(ACCESS_TOKEN);
    expect(session.refresh_token).toBe(REFRESH_TOKEN);
    // Larger than one chunk, so it really was split.
    expect(
      Number(JSON.parse(store.values.get(`${AUTH_STORAGE_KEY}.index`) ?? '{}').chunks),
    ).toBeGreaterThan(1);
    const logged = JSON.stringify(consoleCalls);
    for (const secret of [ACCESS_TOKEN, REFRESH_TOKEN, PASSWORD])
      expect(logged).not.toContain(secret);
  });

  it('keeps the user signed in after a restart (a new client on the same storage)', async () => {
    const store = memoryStore();
    const first = connect(store, (async () => json(TOKEN_RESPONSE)) as typeof fetch);
    await first.service.signIn({ email: EMAIL, password: PASSWORD });

    const offline = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });
    const second = connect(store, offline as unknown as typeof fetch);
    const { data } = await second.client.auth.getSession();

    expect(data.session?.user.email).toBe(EMAIL);
    expect(offline).not.toHaveBeenCalled();
  });

  it('signing out without internet still removes the session from the phone', async () => {
    const store = memoryStore();
    let online = true;
    const { service } = connect(store, (async () => {
      if (!online) throw new TypeError('Network request failed');
      return json(TOKEN_RESPONSE);
    }) as typeof fetch);
    await service.signIn({ email: EMAIL, password: PASSWORD });
    expect(store.values.size).toBeGreaterThan(0);

    online = false;
    await expect(service.signOut()).resolves.toEqual({ ok: true });

    expect([...store.values.keys()].filter((key) => key.startsWith(AUTH_STORAGE_KEY))).toEqual([]);
  });

  it('a failed sign-in stores nothing and gives the right message', async () => {
    const store = memoryStore();
    const { service } = connect(store, (async () =>
      json(
        { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' },
        400,
      )) as typeof fetch);

    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual({
      ok: false,
      failure: 'INVALID_CREDENTIALS',
      message: AUTH_FAILURE_MESSAGES.INVALID_CREDENTIALS,
    });
    expect(store.values.size).toBe(0);
  });

  it('no internet during sign-in: "Couldn\'t connect", nothing stored', async () => {
    const store = memoryStore();
    const { service } = connect(store, (async () => {
      throw new TypeError('Network request failed');
    }) as typeof fetch);

    await expect(service.signIn({ email: EMAIL, password: PASSWORD })).resolves.toEqual({
      ok: false,
      failure: 'NETWORK',
      message: AUTH_FAILURE_MESSAGES.NETWORK,
    });
    expect(store.values.size).toBe(0);
  });
});
