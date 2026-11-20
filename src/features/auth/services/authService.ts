import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
} from 'firebase/auth';

import { signInSchema, signUpSchema } from '@/validation/auth';

import { getFirebaseAuth } from './firebaseClient';

/**
 * Email and password accounts (FR-AUTH-01, FR-AUTH-05; Firebase since D-108). Every result is a
 * plain value — never a thrown error, never a token — and every message is one of
 * `AUTH_FAILURE_MESSAGES`, so no server text, key or token can reach the screen or a log. Signing
 * out never needs the internet: Firebase removes the session from the phone without the server.
 */

export type AuthFailure =
  | 'NOT_CONFIGURED'
  | 'INVALID_INPUT'
  | 'NETWORK'
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_NOT_CONFIRMED'
  | 'EMAIL_IN_USE'
  | 'WEAK_PASSWORD'
  | 'RATE_LIMITED'
  | 'SIGNUP_DISABLED'
  | 'UNKNOWN';

export const AUTH_FAILURE_MESSAGES: Readonly<Record<AuthFailure, string>> = {
  NOT_CONFIGURED: 'Accounts are not available in this version of the app.',
  INVALID_INPUT: 'Check your email address and password.',
  NETWORK: "Couldn't connect. Check your internet connection and try again.",
  INVALID_CREDENTIALS: 'Incorrect email address or password.',
  // Kept for email verification (FR-AUTH-04, F4); Firebase does not refuse an unconfirmed sign-in.
  EMAIL_NOT_CONFIRMED: 'Confirm your email address first, using the link we sent you.',
  EMAIL_IN_USE: "Couldn't create an account with this email. If you already have one, sign in.",
  WEAK_PASSWORD: 'Choose a stronger password.',
  RATE_LIMITED: 'Too many attempts. Wait a few minutes and try again.',
  SIGNUP_DISABLED: "New accounts can't be created at the moment.",
  UNKNOWN: 'Something went wrong. Please try again.',
};

export type AuthResult<T = object> =
  ({ ok: true } & T) | { ok: false; failure: AuthFailure; message: string };

/** The Firebase calls the service uses (`firebaseAuthApi`); replaced by a fake in tests. */
export type AuthApi = {
  createAccount(email: string, password: string): Promise<{ email: string | null }>;
  signIn(email: string, password: string): Promise<{ email: string | null }>;
  signOut(): Promise<void>;
  /** The signed-in email once the saved session has been read; no network while it is valid. */
  currentEmail(): Promise<string | null>;
  onEmailChange(listener: (email: string | null) => void): () => void;
};

/** The service's calls on a Firebase Authentication instance. */
export function firebaseAuthApi(auth: Auth): AuthApi {
  return {
    createAccount: async (email, password) => ({
      email: (await createUserWithEmailAndPassword(auth, email, password)).user.email,
    }),
    signIn: async (email, password) => ({
      email: (await signInWithEmailAndPassword(auth, email, password)).user.email,
    }),
    signOut: () => signOut(auth),
    currentEmail: async () => {
      await auth.authStateReady();
      return auth.currentUser?.email ?? null;
    },
    onEmailChange: (listener) => onAuthStateChanged(auth, (user) => listener(user?.email ?? null)),
  };
}

/** Who is signed in on this phone: only the email, never a token. */
export type Account = { email: string };

const toAccount = (email: string | null): Account | null => (email ? { email } : null);

const fail = (failure: AuthFailure): { ok: false; failure: AuthFailure; message: string } => ({
  ok: false,
  failure,
  message: AUTH_FAILURE_MESSAGES[failure],
});

/** The `auth/…` code of a Firebase error, without touching its message. */
function codeOf(error: unknown): string | null {
  return typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string'
    ? error.code
    : null;
}

/** Maps a Firebase error to a failure code; the error itself is never passed on. */
function classify(error: unknown): AuthFailure {
  switch (codeOf(error)) {
    // With email enumeration protection Firebase reports every wrong sign-in as invalid-credential;
    // older projects report a wrong password or an unknown address separately.
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'INVALID_CREDENTIALS';
    case 'auth/email-already-in-use':
      return 'EMAIL_IN_USE';
    case 'auth/weak-password':
    // The Firebase project's password policy asks for more than the app does (D-110).
    case 'auth/password-does-not-meet-requirements':
      return 'WEAK_PASSWORD';
    case 'auth/invalid-email':
    case 'auth/missing-email':
    case 'auth/missing-password':
      return 'INVALID_INPUT';
    case 'auth/network-request-failed':
    case 'auth/timeout':
      return 'NETWORK';
    case 'auth/too-many-requests':
      return 'RATE_LIMITED';
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'SIGNUP_DISABLED';
  }
  // A fetch that failed before Firebase could wrap it (e.g. no network at all).
  if (error instanceof TypeError) return 'NETWORK';
  return 'UNKNOWN';
}

/** Only the failure code is logged, in development — never the error, email or anything secret. */
function report(action: string, failure: AuthFailure): void {
  if (__DEV__ && failure === 'UNKNOWN') console.error(`${action} failed (${failure}).`);
}

let wrapped: { auth: Auth; api: AuthApi } | null = null;

/** The app's Firebase calls, or `null` when `.env` has no valid Firebase settings. */
function appAuthApi(): AuthApi | null {
  const auth = getFirebaseAuth();
  if (!auth) return null;
  if (wrapped?.auth !== auth) wrapped = { auth, api: firebaseAuthApi(auth) };
  return wrapped.api;
}

export function createAuthService(getApi: () => AuthApi | null = appAuthApi) {
  return {
    /**
     * Creates an account. Firebase signs the new account in at once, so `needsConfirmation` is
     * false; email verification comes with FR-AUTH-04 (F4).
     */
    async signUp(input: unknown): Promise<AuthResult<{ needsConfirmation: boolean }>> {
      const api = getApi();
      if (!api) return fail('NOT_CONFIGURED');
      const parsed = signUpSchema.safeParse(input);
      if (!parsed.success) return fail('INVALID_INPUT');
      try {
        await api.createAccount(parsed.data.email, parsed.data.password);
        return { ok: true, needsConfirmation: false };
      } catch (error) {
        const failure = classify(error);
        report('Sign-up', failure);
        return fail(failure);
      }
    },

    /** Signs in; Firebase saves the session in secure storage. */
    async signIn(input: unknown): Promise<AuthResult<{ email: string }>> {
      const api = getApi();
      if (!api) return fail('NOT_CONFIGURED');
      const parsed = signInSchema.safeParse(input);
      if (!parsed.success) return fail('INVALID_INPUT');
      try {
        const user = await api.signIn(parsed.data.email, parsed.data.password);
        return { ok: true, email: user.email ?? parsed.data.email };
      } catch (error) {
        const classified = classify(error);
        // Email sign-in switched off in the Firebase project: accounts are not available.
        const failure = classified === 'SIGNUP_DISABLED' ? 'NOT_CONFIGURED' : classified;
        report('Sign-in', failure);
        return fail(failure);
      }
    },

    /** Signs out of this phone only (other phones stay signed in); no network is needed. */
    async signOut(): Promise<AuthResult> {
      const api = getApi();
      if (!api) return { ok: true };
      try {
        await api.signOut();
        return { ok: true };
      } catch (error) {
        const failure = classify(error);
        report('Sign-out', failure);
        return fail(failure);
      }
    },

    /** Whether accounts can be used at all (valid Firebase settings in `.env`). */
    isAvailable(): boolean {
      return getApi() !== null;
    },

    /**
     * The account signed in on this phone, from the saved session — no network while it is
     * valid. `null` when signed out, unavailable or the session cannot be read.
     */
    async getAccount(): Promise<Account | null> {
      const api = getApi();
      if (!api) return null;
      try {
        return toAccount(await api.currentEmail());
      } catch {
        return null;
      }
    },

    /** Calls `listener` whenever the account changes (sign-in, sign-out, expiry); returns "stop". */
    onAccountChange(listener: (account: Account | null) => void): () => void {
      const api = getApi();
      if (!api) return () => {};
      return api.onEmailChange((email) => listener(toAccount(email)));
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;

/** The app's auth service, on Firebase from `.env` (or "not configured" without settings). */
export const authService: AuthService = createAuthService();
