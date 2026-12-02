import { deleteApp, initializeApp } from 'firebase/app';
import {
  getReactNativePersistence,
  initializeAuth,
  type ReactNativeAsyncStorage,
} from 'firebase/auth';

import {
  createFirebaseSessionStorage,
  FIREBASE_KEY_PREFIX,
  secureStoreKey,
} from './firebaseSessionStorage';
import type { SecureKeyValueStore } from './secureSessionStorage';

/**
 * Firebase's session in SecureStore (D-108, F2 decision E3): Firebase's own key names are made
 * safe for SecureStore, no two keys can collide, and Firebase's React Native persistence works on
 * top of it. SecureStore is native, so an in-memory fake stands in for it; it applies SecureStore's
 * own key rule and throws like SecureStore does.
 */

const SECURE_STORE_KEY = /^[\w.-]+$/;

type FakeStore = SecureKeyValueStore & { values: Map<string, string>; used: string[] };

function fakeStore(): FakeStore {
  const values = new Map<string, string>();
  const used: string[] = [];
  const checkKey = (key: string) => {
    used.push(key);
    if (!SECURE_STORE_KEY.test(key)) throw new Error('Invalid key provided to SecureStore.');
  };
  return {
    values,
    used,
    async getItemAsync(key) {
      checkKey(key);
      return values.get(key) ?? null;
    },
    async setItemAsync(key, value) {
      checkKey(key);
      values.set(key, value);
    },
    async deleteItemAsync(key) {
      checkKey(key);
      values.delete(key);
    },
  };
}

/** Undoes `secureStoreKey` — only here, to prove that no information is lost. */
function firebaseKeyOf(storeKey: string): string {
  const body = storeKey.slice(FIREBASE_KEY_PREFIX.length);
  return body.replace(/_u([0-9a-f]{4})|_([0-9a-f]{2})/g, (_match, wide?: string, narrow?: string) =>
    String.fromCharCode(parseInt(wide ?? narrow ?? '', 16)),
  );
}

const API_KEY = 'test-api-key-0123456789abcdef';

/** The key shapes Firebase 13.1.0 uses (`_persistenceKeyName` and the availability check). */
const FIREBASE_KEYS = [
  `firebase:authUser:${API_KEY}:[DEFAULT]`,
  `firebase:persistence:${API_KEY}:[DEFAULT]`,
  `firebase:redirectUser:${API_KEY}:[DEFAULT]`,
  '__sak',
];

describe('secureStoreKey', () => {
  it('turns Firebase key names into valid SecureStore keys, with the prefix', () => {
    for (const key of FIREBASE_KEYS) {
      const storeKey = secureStoreKey(key);
      expect(storeKey.startsWith(FIREBASE_KEY_PREFIX)).toBe(true);
      expect(storeKey).toMatch(SECURE_STORE_KEY);
      // The chunk names the secure adapter adds stay valid too.
      expect(`${storeKey}.index`).toMatch(SECURE_STORE_KEY);
      expect(`${storeKey}.12`).toMatch(SECURE_STORE_KEY);
    }
    expect(secureStoreKey(`firebase:authUser:${API_KEY}:[DEFAULT]`)).toBe(
      `hisaab-fb.firebase_3aauthUser_3a${API_KEY}_3a_5bDEFAULT_5d`,
    );
    expect(secureStoreKey('__sak')).toBe('hisaab-fb._5f_5fsak');
  });

  it('keeps letters, digits, "." and "-" and escapes everything else, "_" included', () => {
    expect(secureStoreKey('Ab9.-')).toBe('hisaab-fb.Ab9.-');
    expect(secureStoreKey('a_b')).toBe('hisaab-fb.a_5fb');
    expect(secureStoreKey(' /é€')).toBe('hisaab-fb._20_2f_e9_u20ac');
    expect(secureStoreKey('')).toBe('hisaab-fb.');
  });

  it('never maps two keys to the same SecureStore key, and loses nothing', () => {
    // Pairs that would collide under a careless escape.
    const keys = [
      ...FIREBASE_KEYS,
      'a:',
      'a_3a',
      'a_',
      'a_5f',
      '_u20ac',
      '€',
      'a.b',
      'a-b',
      'a b',
      '',
    ];
    const storeKeys = keys.map(secureStoreKey);
    expect(new Set(storeKeys).size).toBe(keys.length);
    keys.forEach((key, i) => expect(firebaseKeyOf(storeKeys[i] ?? '')).toBe(key));
  });
});

describe('createFirebaseSessionStorage', () => {
  it('is the storage shape Firebase expects', () => {
    const storage: ReactNativeAsyncStorage = createFirebaseSessionStorage(fakeStore());
    expect(typeof storage.getItem).toBe('function');
  });

  it('stores a long session under safe keys and reads it back whole', async () => {
    const store = fakeStore();
    const storage = createFirebaseSessionStorage(store);
    const key = FIREBASE_KEYS[0] ?? '';
    // About the size of a signed-in Firebase user with its tokens.
    const session = JSON.stringify({
      uid: 'u1',
      stsTokenManager: { accessToken: 'a'.repeat(3000) },
    });

    await storage.setItem(key, session);
    expect(await storage.getItem(key)).toBe(session);
    expect(store.values.size).toBeGreaterThan(2); // the index and at least two chunks
    for (const storeKey of store.values.keys()) {
      expect(storeKey.startsWith(secureStoreKey(key))).toBe(true);
      expect(storeKey).toMatch(SECURE_STORE_KEY);
    }

    await storage.removeItem(key);
    expect(await storage.getItem(key)).toBeNull();
    expect(store.values.size).toBe(0);
  });

  it('keeps the entries of different Firebase keys apart', async () => {
    const storage = createFirebaseSessionStorage(fakeStore());
    await storage.setItem('a:', 'first');
    await storage.setItem('a_3a', 'second');
    expect(await storage.getItem('a:')).toBe('first');
    expect(await storage.getItem('a_3a')).toBe('second');
  });

  it('never touches an entry outside its prefix (such as the old Supabase session)', async () => {
    const store = fakeStore();
    store.values.set('hisaab-auth.index', '{"chunks":1,"length":2}');
    store.values.set('hisaab-auth.0', '{}');
    const storage = createFirebaseSessionStorage(store);
    await storage.setItem(FIREBASE_KEYS[0] ?? '', 'session');
    await storage.removeItem(FIREBASE_KEYS[0] ?? '');
    expect(store.values.get('hisaab-auth.0')).toBe('{}');
    expect(store.used.every((key) => key.startsWith(FIREBASE_KEY_PREFIX))).toBe(true);
  });

  it('logs nothing', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const storage = createFirebaseSessionStorage(fakeStore());
    await storage.setItem(FIREBASE_KEYS[0] ?? '', 'secret-session');
    await storage.getItem(FIREBASE_KEYS[0] ?? '');
    expect(log).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });
});

describe("Firebase's React Native persistence on this storage", () => {
  it('starts with SecureStore-safe keys only and sends nothing over the network', async () => {
    const store = fakeStore();
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    const app = initializeApp(
      {
        apiKey: API_KEY,
        authDomain: 'hisaab-test.firebaseapp.com',
        projectId: 'hisaab-test',
        appId: '1:123456789012:web:0a1b2c3d4e5f',
      },
      'session-storage-test',
    );
    try {
      const auth = initializeAuth(app, {
        persistence: getReactNativePersistence(createFirebaseSessionStorage(store)),
      });
      await auth.authStateReady();

      expect(auth.currentUser).toBeNull();
      // Firebase checked that the storage works and looked for a saved user, through safe keys.
      expect(store.used).toContain(`${secureStoreKey('__sak')}.index`);
      expect(store.used).toContain(
        `${secureStoreKey(`firebase:authUser:${API_KEY}:session-storage-test`)}.index`,
      );
      expect(store.used.every((key) => SECURE_STORE_KEY.test(key))).toBe(true);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      await deleteApp(app);
      fetchSpy.mockRestore();
    }
  });
});
