import {
  createSecureSessionStorage,
  type SecureKeyValueStore,
  type SessionStorage,
} from './secureSessionStorage';

/**
 * Where Firebase keeps the signed-in session (D-108, F2 decision E3): SecureStore, through the
 * chunked adapter of D-104. Firebase names its entries like `firebase:authUser:<apiKey>:[DEFAULT]`,
 * but SecureStore accepts only letters, digits, `.`, `-` and `_` in a key (and throws otherwise),
 * so every key is first made safe:
 *
 * - `hisaab-fb.` in front, so these entries never meet any other SecureStore entry;
 * - letters, digits, `.` and `-` stay as they are;
 * - every other character becomes `_` and two hex digits (`:` → `_3a`, `[` → `_5b`, `_` → `_5f`),
 *   or `_u` and four hex digits above U+00FF. `u` is not a hex digit, so no two keys can end up the
 *   same.
 *
 * The chunk names the adapter adds (`.index`, `.0`, …) keep the key valid.
 */

export const FIREBASE_KEY_PREFIX = 'hisaab-fb.';

const KEPT = /[A-Za-z0-9.-]/;

/** The SecureStore key for one of Firebase's storage keys. */
export function secureStoreKey(firebaseKey: string): string {
  let key = FIREBASE_KEY_PREFIX;
  for (let i = 0; i < firebaseKey.length; i += 1) {
    const char = firebaseKey.charAt(i);
    const code = firebaseKey.charCodeAt(i);
    if (KEPT.test(char)) key += char;
    else if (code <= 0xff) key += `_${code.toString(16).padStart(2, '0')}`;
    else key += `_u${code.toString(16).padStart(4, '0')}`;
  }
  return key;
}

/** The storage Firebase's React Native persistence is given (`getReactNativePersistence`). */
export function createFirebaseSessionStorage(store?: SecureKeyValueStore): SessionStorage {
  const chunked = createSecureSessionStorage(store);
  return {
    getItem: (key) => chunked.getItem(secureStoreKey(key)),
    setItem: (key, value) => chunked.setItem(secureStoreKey(key), value),
    removeItem: (key) => chunked.removeItem(secureStoreKey(key)),
  };
}
