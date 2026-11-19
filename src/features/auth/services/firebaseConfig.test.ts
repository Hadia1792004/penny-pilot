import {
  firebaseEnv,
  PLACEHOLDERS,
  readFirebaseConfig,
  type FirebaseConfig,
} from './firebaseConfig';

/** Firebase settings (D-108, F2): missing, placeholder, malformed and secret values are refused. */

// The app's type check has no Node types; Jest runs in Node from the project root.
const { readFileSync } = jest.requireActual<{
  readFileSync(path: string, encoding: 'utf8'): string;
}>('fs');

/** Made-up values of the right shape (not a real project; not shaped like a real Google key). */
const VALID: FirebaseConfig = {
  apiKey: 'test-api-key-0123456789abcdef',
  authDomain: 'hisaab-test.firebaseapp.com',
  projectId: 'hisaab-test',
  appId: '1:123456789012:web:0a1b2c3d4e5f',
};

const NAMES = Object.keys(VALID) as (keyof FirebaseConfig)[];

describe('readFirebaseConfig', () => {
  it('accepts the four Web app values, trimming them and lower-casing the domain', () => {
    expect(
      readFirebaseConfig({
        apiKey: ` ${VALID.apiKey} `,
        authDomain: ' Hisaab-Test.FirebaseApp.com ',
        projectId: `${VALID.projectId}\n`,
        appId: ` ${VALID.appId}`,
      }),
    ).toEqual({ ok: true, config: VALID });
  });

  it('accepts a custom auth domain', () => {
    expect(readFirebaseConfig({ ...VALID, authDomain: 'login.example.pk' }).ok).toBe(true);
  });

  it('treats nothing set as not configured', () => {
    expect(readFirebaseConfig({})).toEqual({ ok: false, problem: 'MISSING' });
  });

  it.each(NAMES)('treats a missing or empty %s as not configured', (name) => {
    expect(readFirebaseConfig({ ...VALID, [name]: undefined })).toEqual({
      ok: false,
      problem: 'MISSING',
    });
    expect(readFirebaseConfig({ ...VALID, [name]: '  ' })).toEqual({
      ok: false,
      problem: 'MISSING',
    });
  });

  it.each(NAMES)('treats the placeholder %s as not configured', (name) => {
    expect(readFirebaseConfig({ ...VALID, [name]: PLACEHOLDERS[name] })).toEqual({
      ok: false,
      problem: 'MISSING',
    });
  });

  it('treats an unedited copy of .env.example as not configured', () => {
    const example = readFileSync('.env.example', 'utf8');
    const value = (name: string) => new RegExp(`^${name}=(.*)$`, 'm').exec(example)?.[1];
    const fromExample = {
      apiKey: value('EXPO_PUBLIC_FIREBASE_API_KEY'),
      authDomain: value('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN'),
      projectId: value('EXPO_PUBLIC_FIREBASE_PROJECT_ID'),
      appId: value('EXPO_PUBLIC_FIREBASE_APP_ID'),
    };
    expect(fromExample).toEqual(PLACEHOLDERS);
    expect(readFirebaseConfig(fromExample)).toEqual({ ok: false, problem: 'MISSING' });
  });

  it.each([
    ['an API key with a space', { apiKey: 'test api key 0123456789' }],
    ['a very short API key', { apiKey: 'short' }],
    ['an auth domain with https://', { authDomain: 'https://hisaab-test.firebaseapp.com' }],
    ['an auth domain with a path', { authDomain: 'hisaab-test.firebaseapp.com/login' }],
    ['an auth domain without a dot', { authDomain: 'localhost' }],
    ['an upper-case project id', { projectId: 'Hisaab-Test' }],
    ['a too-short project id', { projectId: 'hsb' }],
    ['the app id of an Android app', { appId: '1:123456789012:android:0a1b2c3d4e5f' }],
    ['an app id of another shape', { appId: 'web-app-1' }],
  ])('refuses %s', (_name, change) => {
    expect(readFirebaseConfig({ ...VALID, ...change })).toEqual({ ok: false, problem: 'INVALID' });
  });

  it.each([
    ['a private key', { apiKey: '-----BEGIN PRIVATE KEY-----MIIEv…' }],
    ['service-account JSON', { appId: '{"type": "service_account", "project_id": "x"}' }],
    ['a "private_key" field', { projectId: '"private_key": "…"' }],
    [
      'a service-account email',
      { authDomain: 'firebase-adminsdk@hisaab-test.iam.gserviceaccount.com' },
    ],
  ])('refuses %s, which must never be in the app', (_name, change) => {
    expect(readFirebaseConfig({ ...VALID, ...change })).toEqual({
      ok: false,
      problem: 'SECRET_KEY',
    });
  });

  it('refuses a secret even when the other settings are missing', () => {
    expect(readFirebaseConfig({ appId: '-----BEGIN RSA PRIVATE KEY-----' })).toEqual({
      ok: false,
      problem: 'SECRET_KEY',
    });
  });

  it('never returns a value in a refusal', () => {
    const secret = '-----BEGIN PRIVATE KEY-----do-not-show-me';
    const results = [
      readFirebaseConfig({ ...VALID, apiKey: secret }),
      readFirebaseConfig({ ...VALID, projectId: 'Not-Valid' }),
      readFirebaseConfig({ ...VALID, appId: '' }),
    ];
    for (const result of results) {
      const text = JSON.stringify(result);
      expect(text).not.toContain('do-not-show-me');
      expect(text).not.toContain(VALID.apiKey);
      expect(text).not.toContain(VALID.authDomain);
    }
  });
});

describe('firebaseEnv', () => {
  const ENV_NAMES = [
    'EXPO_PUBLIC_FIREBASE_API_KEY',
    'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
    'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
    'EXPO_PUBLIC_FIREBASE_APP_ID',
  ] as const;
  const saved = ENV_NAMES.map((name) => process.env[name]);

  afterEach(() => {
    ENV_NAMES.forEach((name, i) => {
      const value = saved[i];
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    });
  });

  it('reads the four EXPO_PUBLIC_FIREBASE_* variables', () => {
    process.env.EXPO_PUBLIC_FIREBASE_API_KEY = VALID.apiKey;
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN = VALID.authDomain;
    process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID = VALID.projectId;
    process.env.EXPO_PUBLIC_FIREBASE_APP_ID = VALID.appId;
    expect(firebaseEnv()).toEqual(VALID);
  });

  it('is empty when nothing is set', () => {
    ENV_NAMES.forEach((name) => delete process.env[name]);
    expect(firebaseEnv()).toEqual({
      apiKey: undefined,
      authDomain: undefined,
      projectId: undefined,
      appId: undefined,
    });
  });
});
