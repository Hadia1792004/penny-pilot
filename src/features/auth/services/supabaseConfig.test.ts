import { PLACEHOLDER_ANON_KEY, PLACEHOLDER_URL, readSupabaseConfig } from './supabaseConfig';

/** Supabase settings (D-104): missing, placeholder, insecure and secret values are refused. */

// The app's type check has no Node types; Jest runs in Node from the project root.
const { readFileSync } = jest.requireActual<{
  readFileSync(path: string, encoding: 'utf8'): string;
}>('fs');

const URL_OK = 'https://abcdefghijklmnop.supabase.co';

/** A JWT-shaped key with the given claims (the signature is irrelevant to the app's check). */
function jwt(claims: Record<string, unknown>): string {
  const part = (value: unknown) =>
    btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${part({ alg: 'HS256', typ: 'JWT' })}.${part(claims)}.signature`;
}

describe('readSupabaseConfig', () => {
  it('accepts an https project URL and a public key, trimming both', () => {
    expect(readSupabaseConfig({ url: ` ${URL_OK}/ `, anonKey: ' sb_publishable_abc123 ' })).toEqual(
      { ok: true, config: { url: URL_OK, anonKey: 'sb_publishable_abc123' } },
    );
  });

  it('accepts a legacy anon JWT', () => {
    const anonKey = jwt({ iss: 'supabase', role: 'anon' });
    expect(readSupabaseConfig({ url: URL_OK, anonKey })).toEqual({
      ok: true,
      config: { url: URL_OK, anonKey },
    });
  });

  it.each([
    ['nothing set', {}],
    ['an empty URL', { url: ' ', anonKey: 'sb_publishable_abc' }],
    ['an empty key', { url: URL_OK, anonKey: '' }],
    ['the placeholder URL', { url: PLACEHOLDER_URL, anonKey: 'sb_publishable_abc' }],
    ['the placeholder key', { url: URL_OK, anonKey: PLACEHOLDER_ANON_KEY }],
  ])('treats %s as not configured', (_name, env) => {
    expect(readSupabaseConfig(env)).toEqual({ ok: false, problem: 'MISSING' });
  });

  it('treats an unedited copy of .env.example as not configured', () => {
    const example = readFileSync('.env.example', 'utf8');
    const value = (name: string) => new RegExp(`^${name}=(.*)$`, 'm').exec(example)?.[1];
    expect(
      readSupabaseConfig({
        url: value('EXPO_PUBLIC_SUPABASE_URL'),
        anonKey: value('EXPO_PUBLIC_SUPABASE_ANON_KEY'),
      }),
    ).toEqual({ ok: false, problem: 'MISSING' });
  });

  it.each(['not a url', 'http://abcdefghijklmnop.supabase.co', 'ftp://example.com'])(
    'refuses the URL %p (only https)',
    (url) => {
      expect(readSupabaseConfig({ url, anonKey: 'sb_publishable_abc' })).toEqual({
        ok: false,
        problem: 'INVALID_URL',
      });
    },
  );

  it.each([
    ['a new-style secret key', 'sb_secret_abc123'],
    ['a service-role JWT', jwt({ iss: 'supabase', role: 'service_role' })],
  ])('refuses %s, which must never be in the app', (_name, anonKey) => {
    expect(readSupabaseConfig({ url: URL_OK, anonKey })).toEqual({
      ok: false,
      problem: 'SECRET_KEY',
    });
  });

  it('never returns the key in a refusal', () => {
    const anonKey = 'sb_secret_do-not-show-me';
    expect(JSON.stringify(readSupabaseConfig({ url: URL_OK, anonKey }))).not.toContain(anonKey);
  });

  it('treats a key that only looks like a JWT as an ordinary key', () => {
    expect(readSupabaseConfig({ url: URL_OK, anonKey: 'abc.%%%.def' }).ok).toBe(true);
  });
});
