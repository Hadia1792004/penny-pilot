import type { ReactNativeAsyncStorage } from 'firebase/auth';

import type { FirebaseConfig } from './firebaseConfig';
import { FIREBASE_KEY_PREFIX } from './firebaseSessionStorage';

/**
 * Firebase Authentication set-up (D-108, F2): created only on first use and only with valid
 * settings, once; the session goes to SecureStore through the Firebase key adapter; the old
 * Supabase session is removed (decision E2). Firebase is replaced by recording fakes here — the
 * real React Native persistence on this storage is tested in `firebaseSessionStorage.test.ts`.
 */

const mockInitializeApp = jest.fn((..._args: unknown[]) => ({ name: '[DEFAULT]' }));
const mockInitializeAuth = jest.fn((..._args: unknown[]) => ({ kind: 'auth' }));
const mockGetReactNativePersistence = jest.fn((_storage: ReactNativeAsyncStorage) => ({
  kind: 'persistence',
}));

jest.mock('firebase/app', () => ({
  initializeApp: (...args: unknown[]) => mockInitializeApp(...args),
}));
jest.mock('firebase/auth', () => ({
  initializeAuth: (...args: unknown[]) => mockInitializeAuth(...args),
  getReactNativePersistence: (storage: ReactNativeAsyncStorage) =>
    mockGetReactNativePersistence(storage),
}));

/** An in-memory SecureStore with SecureStore's key rule. */
const mockSecureValues = new Map<string, string>();
const mockSecureKey = (key: string) => {
  if (!/^[\w.-]+$/.test(key)) throw new Error('Invalid key provided to SecureStore.');
};
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => {
    mockSecureKey(key);
    return mockSecureValues.get(key) ?? null;
  }),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockSecureKey(key);
    mockSecureValues.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockSecureKey(key);
    mockSecureValues.delete(key);
  }),
}));

const CONFIG: FirebaseConfig = {
  apiKey: 'test-api-key-0123456789abcdef',
  authDomain: 'hisaab-test.firebaseapp.com',
  projectId: 'hisaab-test',
  appId: '1:123456789012:web:0a1b2c3d4e5f',
};

const ENV_NAMES = [
  'EXPO_PUBLIC_FIREBASE_API_KEY',
  'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  'EXPO_PUBLIC_FIREBASE_APP_ID',
] as const;
type EnvName = (typeof ENV_NAMES)[number];
const savedEnv = ENV_NAMES.map((name) => process.env[name]);

const VALID_ENV: Record<EnvName, string> = {
  EXPO_PUBLIC_FIREBASE_API_KEY: CONFIG.apiKey,
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: CONFIG.authDomain,
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: CONFIG.projectId,
  EXPO_PUBLIC_FIREBASE_APP_ID: CONFIG.appId,
};

/** The old Supabase session as D-104 stored it: an index and its chunks, plus a PKCE verifier. */
function storeLegacySupabaseSession() {
  mockSecureValues.set('hisaab-auth.index', '{"chunks":2,"length":4}');
  mockSecureValues.set('hisaab-auth.0', 'ab');
  mockSecureValues.set('hisaab-auth.1', 'cd');
  mockSecureValues.set('hisaab-auth-code-verifier.index', '{"chunks":1,"length":1}');
  mockSecureValues.set('hisaab-auth-code-verifier.0', 'v');
}

/** Lets the clean-up started by `getFirebaseAuth` finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  mockInitializeApp.mockClear();
  mockInitializeAuth.mockClear();
  mockGetReactNativePersistence.mockClear();
  mockSecureValues.clear();
});

afterEach(() => {
  ENV_NAMES.forEach((name, i) => {
    const value = savedEnv[i];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  });
});

/** A fresh copy of the module, so its cached client starts empty. */
function freshModule(env: Partial<Record<EnvName, string>>) {
  for (const name of ENV_NAMES) {
    const value = env[name];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  let loaded: typeof import('./firebaseClient') | undefined;
  jest.isolateModules(() => {
    loaded = jest.requireActual<typeof import('./firebaseClient')>('./firebaseClient');
  });
  if (!loaded) throw new Error('module not loaded');
  return loaded;
}

describe('createFirebaseAuth', () => {
  it('starts Firebase on the settings with React Native persistence on SecureStore', async () => {
    const { createFirebaseAuth } = freshModule({});

    const auth = createFirebaseAuth(CONFIG);

    expect(mockInitializeApp).toHaveBeenCalledWith(CONFIG);
    const persistence = mockGetReactNativePersistence.mock.results[0]?.value;
    expect(mockInitializeAuth).toHaveBeenCalledWith(mockInitializeApp.mock.results[0]?.value, {
      persistence,
    });
    expect(auth).toBe(mockInitializeAuth.mock.results[0]?.value);

    // The storage Firebase gets is the SecureStore adapter with safe keys, nothing else.
    const storage = mockGetReactNativePersistence.mock.calls[0]?.[0];
    expect(Object.keys(storage ?? {}).sort()).toEqual(['getItem', 'removeItem', 'setItem']);
    await storage?.setItem('firebase:authUser:key:[DEFAULT]', 'session');
    expect([...mockSecureValues.keys()].every((key) => key.startsWith(FIREBASE_KEY_PREFIX))).toBe(
      true,
    );
    expect(await storage?.getItem('firebase:authUser:key:[DEFAULT]')).toBe('session');
  });

  it('gives the app a name when asked (used by tests that need several)', () => {
    const { createFirebaseAuth } = freshModule({});
    createFirebaseAuth(CONFIG, { appName: 'second' });
    expect(mockInitializeApp).toHaveBeenCalledWith(CONFIG, 'second');
  });
});

describe('getFirebaseAuth', () => {
  it('returns null and starts nothing when the settings are missing', async () => {
    storeLegacySupabaseSession();
    const { getFirebaseAuth } = freshModule({});

    expect(getFirebaseAuth()).toBeNull();
    await settle();
    expect(mockInitializeApp).not.toHaveBeenCalled();
    expect(mockInitializeAuth).not.toHaveBeenCalled();
    // Without Firebase nothing on the phone is touched, the old session included.
    expect(mockSecureValues.get('hisaab-auth.0')).toBe('ab');
  });

  it('returns null for a service-account key, starting nothing', () => {
    const { getFirebaseAuth } = freshModule({
      ...VALID_ENV,
      EXPO_PUBLIC_FIREBASE_APP_ID: '{"type": "service_account"}',
    });

    expect(getFirebaseAuth()).toBeNull();
    expect(mockInitializeApp).not.toHaveBeenCalled();
  });

  it('starts Firebase once, on first use, from the settings', () => {
    const { getFirebaseAuth } = freshModule(VALID_ENV);
    expect(mockInitializeApp).not.toHaveBeenCalled();

    const first = getFirebaseAuth();
    const second = getFirebaseAuth();

    expect(first).not.toBeNull();
    expect(second).toBe(first);
    expect(mockInitializeApp).toHaveBeenCalledTimes(1);
    expect(mockInitializeApp).toHaveBeenCalledWith(CONFIG);
    expect(mockInitializeAuth).toHaveBeenCalledTimes(1);
  });

  it('removes the old Supabase session on first use and leaves everything else (E2)', async () => {
    storeLegacySupabaseSession();
    mockSecureValues.set('hisaab-fb.other', 'kept');
    const { getFirebaseAuth } = freshModule(VALID_ENV);

    getFirebaseAuth();
    await settle();

    expect([...mockSecureValues.keys()]).toEqual(['hisaab-fb.other']);
  });
});

describe('removeLegacySupabaseSession', () => {
  it('only reads when there is no old session', async () => {
    const SecureStore = jest.requireMock<{ deleteItemAsync: jest.Mock }>('expo-secure-store');
    SecureStore.deleteItemAsync.mockClear();
    const { removeLegacySupabaseSession } = freshModule({});

    await removeLegacySupabaseSession();

    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it('ignores an unreadable Keystore and logs nothing', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { removeLegacySupabaseSession } = freshModule({});
    const failing = {
      getItemAsync: jest.fn(async () => {
        throw new Error('Keystore unavailable');
      }),
      setItemAsync: jest.fn(async () => undefined),
      deleteItemAsync: jest.fn(async () => undefined),
    };

    await expect(removeLegacySupabaseSession(failing)).resolves.toBeUndefined();
    expect(failing.getItemAsync).toHaveBeenCalledTimes(2);
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });
});
