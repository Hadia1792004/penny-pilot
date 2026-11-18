import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { createSecureSessionStorage, type SessionStorage } from './secureSessionStorage';
import { readSupabaseConfig, supabaseEnv, type SupabaseConfig } from './supabaseConfig';

/**
 * The Supabase client (D-104). It is created on first use, not at start-up, so the app opens and
 * works without an account, without credentials and without internet (NFR-07); nothing is sent
 * until the user signs up or signs in (NFR-08).
 */

/** The SecureStore key of the session (letters, digits, `.`, `-`, `_` only). */
export const AUTH_STORAGE_KEY = 'hisaab-auth';

/** Options for the client; `fetch` is replaceable for tests. */
type ClientOptions = { storage?: SessionStorage; fetch?: typeof fetch };

export function createSupabaseClient(
  config: SupabaseConfig,
  { storage = createSecureSessionStorage(), fetch: customFetch }: ClientOptions = {},
): SupabaseClient {
  return createClient(config.url, config.anonKey, {
    auth: {
      storage,
      storageKey: AUTH_STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      // There is no browser address bar: sessions never come from a URL.
      detectSessionInUrl: false,
    },
    ...(customFetch ? { global: { fetch: customFetch } } : {}),
  });
}

let cached: { client: SupabaseClient | null } | null = null;

/** The app's client, or `null` when `.env` has no valid Supabase settings (accounts unavailable). */
export function getSupabase(): SupabaseClient | null {
  if (!cached) {
    const result = readSupabaseConfig(supabaseEnv());
    cached = { client: result.ok ? createSupabaseClient(result.config) : null };
  }
  return cached.client;
}

/** The part of React Native's `AppState` used here; passed in so this module stays UI-free. */
export type AppStateSource = {
  currentState: string | null | undefined;
  addEventListener(type: 'change', listener: (state: string) => void): { remove(): void };
};

/**
 * Refreshes tokens only while the app is in the foreground, as Supabase advises for mobile apps:
 * a timer in the background would wake the phone and may run after Android pauses the app.
 * Returns the function that stops it.
 */
export function connectAutoRefresh(
  client: { auth: Pick<SupabaseClient['auth'], 'startAutoRefresh' | 'stopAutoRefresh'> },
  appState: AppStateSource,
): () => void {
  const apply = (state: string | null | undefined) => {
    if (state === 'active') void client.auth.startAutoRefresh();
    else void client.auth.stopAutoRefresh();
  };
  apply(appState.currentState);
  const subscription = appState.addEventListener('change', apply);
  return () => {
    subscription.remove();
    void client.auth.stopAutoRefresh();
  };
}
