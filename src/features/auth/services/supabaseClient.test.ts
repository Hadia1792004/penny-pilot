import type { SupabaseClient } from '@supabase/supabase-js';

import type { SessionStorage } from './secureSessionStorage';

/**
 * The Supabase client configuration (D-104): secure session storage, no session from URLs,
 * created only on first use and only with valid settings, and token refresh only while the app is
 * in the foreground. `createClient` is replaced by a recording fake.
 */

const mockCreateClient = jest.fn((..._args: unknown[]) => ({ auth: {} }));

jest.mock('@supabase/supabase-js', () => ({
  ...jest.requireActual('@supabase/supabase-js'),
  createClient: (...args: unknown[]) => mockCreateClient(...args),
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

const CONFIG = { url: 'https://abcdefghijklmnop.supabase.co', anonKey: 'sb_publishable_abc' };
const ENV_NAMES = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'] as const;
const savedEnv = ENV_NAMES.map((name) => process.env[name]);

beforeEach(() => {
  mockCreateClient.mockClear();
});

afterEach(() => {
  ENV_NAMES.forEach((name, i) => {
    const value = savedEnv[i];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  });
});

/** A fresh copy of the module, so its cached client starts empty. */
function freshModule(env: Partial<Record<(typeof ENV_NAMES)[number], string>>) {
  for (const name of ENV_NAMES) {
    const value = env[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  let loaded: typeof import('./supabaseClient') | undefined;
  jest.isolateModules(() => {
    loaded = jest.requireActual<typeof import('./supabaseClient')>('./supabaseClient');
  });
  if (!loaded) throw new Error('module not loaded');
  return loaded;
}

describe('createSupabaseClient', () => {
  it('keeps the session in the given storage, refreshes tokens and ignores URLs', () => {
    const { createSupabaseClient, AUTH_STORAGE_KEY } = freshModule({});
    const storage: SessionStorage = {
      getItem: async () => null,
      setItem: async () => undefined,
      removeItem: async () => undefined,
    };

    createSupabaseClient(CONFIG, { storage });

    expect(mockCreateClient).toHaveBeenCalledWith(CONFIG.url, CONFIG.anonKey, {
      auth: {
        storage,
        storageKey: AUTH_STORAGE_KEY,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
    expect(AUTH_STORAGE_KEY).toMatch(/^[\w.-]+$/);
  });

  it('uses the secure SecureStore adapter by default, never another storage', () => {
    const { createSupabaseClient } = freshModule({});

    createSupabaseClient(CONFIG);

    const options = mockCreateClient.mock.calls[0]?.[2] as { auth: { storage: SessionStorage } };
    expect(Object.keys(options.auth.storage).sort()).toEqual(['getItem', 'removeItem', 'setItem']);
  });

  it('passes a replacement fetch through when given one', () => {
    const { createSupabaseClient } = freshModule({});
    const fakeFetch = jest.fn() as unknown as typeof fetch;

    createSupabaseClient(CONFIG, { fetch: fakeFetch });

    expect(mockCreateClient.mock.calls[0]?.[2]).toMatchObject({ global: { fetch: fakeFetch } });
  });
});

describe('getSupabase', () => {
  it('returns null and creates no client when the settings are missing', () => {
    const { getSupabase } = freshModule({});

    expect(getSupabase()).toBeNull();
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it('returns null for a secret key, creating no client', () => {
    const { getSupabase } = freshModule({
      EXPO_PUBLIC_SUPABASE_URL: CONFIG.url,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: 'sb_secret_xyz',
    });

    expect(getSupabase()).toBeNull();
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it('creates the client once, on first use, from the settings', () => {
    const { getSupabase } = freshModule({
      EXPO_PUBLIC_SUPABASE_URL: CONFIG.url,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: CONFIG.anonKey,
    });
    expect(mockCreateClient).not.toHaveBeenCalled();

    const first = getSupabase();
    const second = getSupabase();

    expect(first).not.toBeNull();
    expect(second).toBe(first);
    expect(mockCreateClient).toHaveBeenCalledTimes(1);
    expect(mockCreateClient.mock.calls[0]?.slice(0, 2)).toEqual([CONFIG.url, CONFIG.anonKey]);
  });
});

describe('connectAutoRefresh', () => {
  function fakes(initial: string | null) {
    const calls: string[] = [];
    let listener: (state: string) => void = () => {};
    const client = {
      auth: {
        startAutoRefresh: async () => {
          calls.push('start');
        },
        stopAutoRefresh: async () => {
          calls.push('stop');
        },
      },
    } as unknown as SupabaseClient;
    const appState = {
      currentState: initial,
      addEventListener: (_type: 'change', next: (state: string) => void) => {
        listener = next;
        return { remove: () => calls.push('removed') };
      },
    };
    return { calls, client, appState, change: (state: string) => listener(state) };
  }

  it('refreshes only while the app is in the foreground', () => {
    const { connectAutoRefresh } = freshModule({});
    const { calls, client, appState, change } = fakes('active');

    const disconnect = connectAutoRefresh(client, appState);
    change('background');
    change('active');
    change('inactive');
    disconnect();

    expect(calls).toEqual(['start', 'stop', 'start', 'stop', 'removed', 'stop']);
  });

  it('does not start when the app starts in the background', () => {
    const { connectAutoRefresh } = freshModule({});
    const { calls, client, appState } = fakes('background');

    connectAutoRefresh(client, appState);

    expect(calls).toEqual(['stop']);
  });
});
