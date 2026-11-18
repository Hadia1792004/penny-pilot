/**
 * Supabase settings (D-104). Only the project URL and the public anon (publishable) key may be in
 * the app; both are read from `EXPO_PUBLIC_*` variables in a Git-ignored `.env`. A secret or
 * service-role key would give anyone with the app full access to every user's data, so it is
 * refused here even if someone puts one in `.env` by mistake.
 */

export type SupabaseConfig = { url: string; anonKey: string };

export type SupabaseConfigProblem = 'MISSING' | 'INVALID_URL' | 'SECRET_KEY';

export type SupabaseConfigResult =
  { ok: true; config: SupabaseConfig } | { ok: false; problem: SupabaseConfigProblem };

/** The placeholders in `.env.example`: an unedited copy counts as "not configured". */
export const PLACEHOLDER_URL = 'https://your-project-ref.supabase.co';
export const PLACEHOLDER_ANON_KEY = 'your-anon-or-publishable-key';

/**
 * The raw values. `process.env.EXPO_PUBLIC_…` must be written out in full: Expo replaces exactly
 * these expressions with the values from `.env` when the app is bundled.
 */
export function supabaseEnv(): { url?: string; anonKey?: string } {
  return {
    url: process.env.EXPO_PUBLIC_SUPABASE_URL,
    anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  };
}

/** The `role` claim of a JWT-style key, or `null` when the key is not a readable JWT. */
function jwtRole(key: string): string | null {
  const payload = key.split('.')[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const claims: unknown = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
    return typeof claims === 'object' && claims !== null && 'role' in claims
      ? String(claims.role)
      : null;
  } catch {
    return null;
  }
}

/** A key that must never be in the app: a new-style secret key or a legacy service-role JWT. */
function isSecretKey(key: string): boolean {
  return key.startsWith('sb_secret_') || jwtRole(key) === 'service_role';
}

/** Checks the values without ever returning or showing the key. */
export function readSupabaseConfig(env: { url?: string; anonKey?: string }): SupabaseConfigResult {
  const url = env.url?.trim() ?? '';
  const anonKey = env.anonKey?.trim() ?? '';
  if (!url || !anonKey || url === PLACEHOLDER_URL || anonKey === PLACEHOLDER_ANON_KEY) {
    return { ok: false, problem: 'MISSING' };
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, problem: 'INVALID_URL' };
  }
  // Tokens are sent with every request, so only an encrypted connection is accepted.
  if (parsed.protocol !== 'https:') return { ok: false, problem: 'INVALID_URL' };
  if (isSecretKey(anonKey)) return { ok: false, problem: 'SECRET_KEY' };
  return { ok: true, config: { url: parsed.origin, anonKey } };
}
