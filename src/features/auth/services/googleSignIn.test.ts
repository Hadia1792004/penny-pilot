import {
  createGoogleSignIn,
  getGoogleSignIn,
  GOOGLE_CLIENT_ID_PLACEHOLDER,
  googleWebClientId,
} from './googleSignIn';

/**
 * Google's account picker (FR-AUTH-02, D-130) on a fake of the native package: offered only with a
 * valid Web client ID and the native module (never in Expo Go or Jest), configured once, and every
 * answer turned into success, cancelled or a fixed failure reason.
 */

// The app's type check has no Node types; Jest runs in Node from the project root.
const { readFileSync } = jest.requireActual<{
  readFileSync(path: string, encoding: 'utf8'): string;
}>('fs');

// Made-up values in the shape of a Google OAuth client ID (not a real project's).
const CLIENT_ID = '123456789012-abcdefghijklmnop0123456789qrstuv.apps.googleusercontent.com';
const ID_TOKEN = 'google-id-token';

const STATUS = {
  SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
  IN_PROGRESS: 'IN_PROGRESS',
  PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
  SIGN_IN_REQUIRED: 'SIGN_IN_REQUIRED',
} as const;

const codeError = (code: string) => Object.assign(new Error(`native ${code}`), { code });

type SignInResponse = { type: 'success'; data: { idToken: string | null } } | { type: 'cancelled' };

function fakeModule(signIn: () => Promise<SignInResponse>) {
  const GoogleSignin = {
    configure: jest.fn(),
    hasPlayServices: jest.fn(async () => true),
    signIn: jest.fn(signIn),
    signOut: jest.fn(async () => null),
  };
  const module = {
    GoogleSignin,
    statusCodes: STATUS,
    isErrorWithCode: (error: unknown): error is { code: string } =>
      error instanceof Error && 'code' in error,
    isSuccessResponse: (response: SignInResponse) => response.type === 'success',
  };
  // Only the members the wrapper uses; the real package has many more.
  return { GoogleSignin, load: () => module as unknown as GoogleSignInModule };
}

// The package's type, for the fake's cast; never imported at run time.
type GoogleSignInModule = typeof import('@react-native-google-signin/google-signin');

const success = async (): Promise<SignInResponse> => ({
  type: 'success',
  data: { idToken: ID_TOKEN },
});

describe('googleWebClientId', () => {
  it('accepts a Google OAuth client ID, trimmed', () => {
    expect(googleWebClientId(CLIENT_ID)).toBe(CLIENT_ID);
    expect(googleWebClientId(`  ${CLIENT_ID}\n`)).toBe(CLIENT_ID);
  });

  it('treats the unedited value in .env.example as not configured', () => {
    const example = readFileSync('.env.example', 'utf8');
    const value = /^EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=(.*)$/m.exec(example)?.[1];

    expect(value).toBe(GOOGLE_CLIENT_ID_PLACEHOLDER);
    expect(googleWebClientId(value)).toBeNull();
  });

  it.each([
    ['missing', undefined],
    ['empty', '  '],
    ['the .env.example placeholder', GOOGLE_CLIENT_ID_PLACEHOLDER],
    ['not a client ID', 'my-web-client'],
    ['another domain', '123-abc.apps.example.com'],
  ])('refuses a value that is %s', (_case, value) => {
    expect(googleWebClientId(value)).toBeNull();
  });
});

describe('createGoogleSignIn', () => {
  it('is not offered without a client ID or without the native module', () => {
    const { load } = fakeModule(success);
    expect(createGoogleSignIn(load, null)).toBeNull();
    expect(createGoogleSignIn(() => null, CLIENT_ID)).toBeNull();
  });

  it('is not offered in Jest or Expo Go, where the native module is missing', () => {
    expect(getGoogleSignIn()).toBeNull();
  });

  it("returns the chosen account's ID token, configured once with the Web client ID", async () => {
    const { GoogleSignin, load } = fakeModule(success);
    const google = createGoogleSignIn(load, CLIENT_ID);
    if (!google) throw new Error('Google sign-in not offered');

    await expect(google.getIdToken()).resolves.toEqual({ status: 'success', idToken: ID_TOKEN });
    await google.getIdToken();

    expect(GoogleSignin.configure).toHaveBeenCalledTimes(1);
    expect(GoogleSignin.configure).toHaveBeenCalledWith({ webClientId: CLIENT_ID });
    expect(GoogleSignin.hasPlayServices).toHaveBeenCalledWith({
      showPlayServicesUpdateDialog: true,
    });
  });

  it.each<[string, () => Promise<SignInResponse>, unknown]>([
    ['a closed picker', async () => ({ type: 'cancelled' }), { status: 'cancelled' }],
    [
      'SIGN_IN_CANCELLED',
      async () => Promise.reject(codeError(STATUS.SIGN_IN_CANCELLED)),
      { status: 'cancelled' },
    ],
    [
      'a second tap while the picker is open',
      async () => Promise.reject(codeError(STATUS.IN_PROGRESS)),
      { status: 'cancelled' },
    ],
    [
      'no Google Play services',
      async () => Promise.reject(codeError(STATUS.PLAY_SERVICES_NOT_AVAILABLE)),
      { status: 'failed', reason: 'NO_PLAY_SERVICES' },
    ],
    [
      'an unknown native error',
      async () => Promise.reject(new Error('native failure')),
      { status: 'failed', reason: 'UNKNOWN' },
    ],
    [
      'a success without a token',
      async () => ({ type: 'success', data: { idToken: null } }),
      { status: 'failed', reason: 'UNKNOWN' },
    ],
  ])('turns %s into a plain answer', async (_case, signIn, expected) => {
    const { load } = fakeModule(signIn);
    const google = createGoogleSignIn(load, CLIENT_ID);

    await expect(google?.getIdToken()).resolves.toEqual(expected);
  });

  it('signing out never throws', async () => {
    const { GoogleSignin, load } = fakeModule(success);
    GoogleSignin.signOut.mockRejectedValueOnce(new Error('nothing to forget'));
    const google = createGoogleSignIn(load, CLIENT_ID);

    await expect(google?.signOut()).resolves.toBeUndefined();
    await expect(google?.signOut()).resolves.toBeUndefined();
    expect(GoogleSignin.signOut).toHaveBeenCalledTimes(2);
  });
});
