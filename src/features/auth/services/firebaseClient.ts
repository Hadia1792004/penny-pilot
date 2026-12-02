import { initializeApp } from 'firebase/app';
import { getReactNativePersistence, initializeAuth, type Auth } from 'firebase/auth';
import * as SecureStore from 'expo-secure-store';

import { firebaseEnv, readFirebaseConfig, type FirebaseConfig } from './firebaseConfig';
import { createFirebaseSessionStorage } from './firebaseSessionStorage';
import { createSecureSessionStorage, type SecureKeyValueStore } from './secureSessionStorage';

/**
 * Firebase Authentication (D-108, F2). It is created on first use, not at start-up, so the app
 * opens and works without an account, without settings and without internet (NFR-07); nothing is
 * sent until the user signs up or signs in (NFR-08). The session lives only in SecureStore
 * (`firebaseSessionStorage`), never in AsyncStorage. Firebase refreshes its tokens itself, so
 * there is no foreground-only refresh switch as with Supabase (D-104 point 5, superseded).
 */

/**
 * The SecureStore entries of the Supabase session (D-104): `hisaab-auth` and the PKCE verifier
 * supabase-js keeps beside it. They are removed once Firebase is in use (F2 decision E2), so no
 * old token stays on the phone.
 */
export const LEGACY_SUPABASE_SESSION_KEYS: readonly string[] = [
  'hisaab-auth',
  'hisaab-auth-code-verifier',
];

/** Removes the old Supabase session if one is stored; a failure is ignored and nothing is logged. */
export async function removeLegacySupabaseSession(
  store: SecureKeyValueStore = SecureStore,
): Promise<void> {
  const chunked = createSecureSessionStorage(store);
  for (const key of LEGACY_SUPABASE_SESSION_KEYS) {
    try {
      // Only when it exists, so after the first clean-up this is a single read.
      if ((await store.getItemAsync(`${key}.index`)) !== null) await chunked.removeItem(key);
    } catch {
      // The Keystore may be unreadable; the entry is then of no use to anyone either.
    }
  }
}

/** Firebase Authentication on the given settings, keeping its session in SecureStore. */
export function createFirebaseAuth(
  config: FirebaseConfig,
  { store, appName }: { store?: SecureKeyValueStore; appName?: string } = {},
): Auth {
  const app = appName ? initializeApp(config, appName) : initializeApp(config);
  return initializeAuth(app, {
    persistence: getReactNativePersistence(createFirebaseSessionStorage(store)),
  });
}

let cached: { auth: Auth | null } | null = null;

/** The app's Firebase Authentication, or `null` when `.env` has no valid Firebase settings. */
export function getFirebaseAuth(): Auth | null {
  if (!cached) {
    const result = readFirebaseConfig(firebaseEnv());
    cached = { auth: result.ok ? createFirebaseAuth(result.config) : null };
    if (result.ok) void removeLegacySupabaseSession();
  }
  return cached.auth;
}
