import {
  isAuthApiError,
  isAuthRetryableFetchError,
  isAuthWeakPasswordError,
  type SupabaseClient,
} from '@supabase/supabase-js';

import { signInSchema, signUpSchema } from '@/validation/auth';

import { connectAutoRefresh, getSupabase, type AppStateSource } from './supabaseClient';

/**
 * Email and password accounts (FR-AUTH-01, FR-AUTH-05, D-104). Every result is a plain value —
 * never a thrown error, never a token — and every message is one of `AUTH_FAILURE_MESSAGES`,
 * so no server text, key or token can reach the screen or a log. Signing out never needs the
 * internet: the session is removed from the phone even when the server cannot be reached.
 */

export type AuthFailure =
  | 'NOT_CONFIGURED'
  | 'INVALID_INPUT'
  | 'NETWORK'
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_NOT_CONFIRMED'
  | 'WEAK_PASSWORD'
  | 'RATE_LIMITED'
  | 'SIGNUP_DISABLED'
  | 'UNKNOWN';

export const AUTH_FAILURE_MESSAGES: Readonly<Record<AuthFailure, string>> = {
  NOT_CONFIGURED: 'Accounts are not available in this version of the app.',
  INVALID_INPUT: 'Check your email address and password.',
  NETWORK: "Couldn't connect. Check your internet connection and try again.",
  INVALID_CREDENTIALS: 'Incorrect email address or password.',
  EMAIL_NOT_CONFIRMED: 'Confirm your email address first, using the link we sent you.',
  WEAK_PASSWORD: 'Choose a stronger password.',
  RATE_LIMITED: 'Too many attempts. Wait a few minutes and try again.',
  SIGNUP_DISABLED: "New accounts can't be created at the moment.",
  UNKNOWN: 'Something went wrong. Please try again.',
};

export type AuthResult<T = object> =
  ({ ok: true } & T) | { ok: false; failure: AuthFailure; message: string };

type AuthApi = Pick<
  SupabaseClient['auth'],
  | 'signUp'
  | 'signInWithPassword'
  | 'signOut'
  | 'getSession'
  | 'onAuthStateChange'
  | 'startAutoRefresh'
  | 'stopAutoRefresh'
>;

/** Who is signed in on this phone: only the email, never a token. */
export type Account = { email: string };

const toAccount = (session: { user: { email?: string } } | null): Account | null =>
  session?.user.email ? { email: session.user.email } : null;

const fail = (failure: AuthFailure): { ok: false; failure: AuthFailure; message: string } => ({
  ok: false,
  failure,
  message: AUTH_FAILURE_MESSAGES[failure],
});

/** Maps a Supabase error to a failure code; the error itself is never passed on. */
function classify(error: unknown): AuthFailure {
  if (isAuthRetryableFetchError(error)) return 'NETWORK';
  if (isAuthWeakPasswordError(error)) return 'WEAK_PASSWORD';
  if (isAuthApiError(error)) {
    switch (error.code) {
      case 'invalid_credentials':
        return 'INVALID_CREDENTIALS';
      case 'email_not_confirmed':
        return 'EMAIL_NOT_CONFIRMED';
      case 'weak_password':
        return 'WEAK_PASSWORD';
      case 'email_address_invalid':
      case 'validation_failed':
        return 'INVALID_INPUT';
      case 'over_request_rate_limit':
      case 'over_email_send_rate_limit':
        return 'RATE_LIMITED';
      case 'signup_disabled':
      case 'email_provider_disabled':
        return 'SIGNUP_DISABLED';
      default:
        return error.status === 429 ? 'RATE_LIMITED' : 'UNKNOWN';
    }
  }
  // A fetch that failed before Supabase could wrap it (e.g. no network at all).
  if (error instanceof TypeError) return 'NETWORK';
  return 'UNKNOWN';
}

/** Only the failure code is logged, in development — never the error, email or anything secret. */
function report(action: string, failure: AuthFailure): void {
  if (__DEV__ && failure === 'UNKNOWN') console.error(`${action} failed (${failure}).`);
}

export function createAuthService(getClient: () => { auth: AuthApi } | null = getSupabase) {
  const auth = () => getClient()?.auth ?? null;

  return {
    /**
     * Creates an account. `needsConfirmation` is true when Supabase sends a confirmation email
     * first (the default). For privacy an existing address gets the same answer.
     */
    async signUp(input: unknown): Promise<AuthResult<{ needsConfirmation: boolean }>> {
      const api = auth();
      if (!api) return fail('NOT_CONFIGURED');
      const parsed = signUpSchema.safeParse(input);
      if (!parsed.success) return fail('INVALID_INPUT');
      try {
        const { data, error } = await api.signUp(parsed.data);
        if (error) {
          const failure = classify(error);
          report('Sign-up', failure);
          return fail(failure);
        }
        return { ok: true, needsConfirmation: data.session === null };
      } catch (error) {
        const failure = classify(error);
        report('Sign-up', failure);
        return fail(failure);
      }
    },

    /** Signs in; the session is saved in secure storage by the client. */
    async signIn(input: unknown): Promise<AuthResult<{ email: string }>> {
      const api = auth();
      if (!api) return fail('NOT_CONFIGURED');
      const parsed = signInSchema.safeParse(input);
      if (!parsed.success) return fail('INVALID_INPUT');
      try {
        const { data, error } = await api.signInWithPassword(parsed.data);
        if (error || !data.session) {
          const failure = error ? classify(error) : 'UNKNOWN';
          report('Sign-in', failure);
          return fail(failure);
        }
        return { ok: true, email: data.user?.email ?? parsed.data.email };
      } catch (error) {
        const failure = classify(error);
        report('Sign-in', failure);
        return fail(failure);
      }
    },

    /**
     * Signs out of this phone only (other phones stay signed in). The session is removed locally
     * even without internet; the server's copy then simply expires.
     */
    async signOut(): Promise<AuthResult> {
      const api = auth();
      if (!api) return { ok: true };
      try {
        const { error } = await api.signOut({ scope: 'local' });
        if (error && !isAuthRetryableFetchError(error)) report('Sign-out', classify(error));
        return { ok: true };
      } catch (error) {
        const failure = classify(error);
        report('Sign-out', failure);
        return fail(failure);
      }
    },

    /** Whether accounts can be used at all (valid Supabase settings in `.env`). */
    isAvailable(): boolean {
      return auth() !== null;
    },

    /**
     * The account signed in on this phone, from the saved session — no network while it is
     * valid. `null` when signed out, unavailable or the session cannot be read.
     */
    async getAccount(): Promise<Account | null> {
      const api = auth();
      if (!api) return null;
      try {
        const { data } = await api.getSession();
        return toAccount(data.session);
      } catch {
        return null;
      }
    },

    /** Calls `listener` whenever the account changes (sign-in, sign-out, expiry); returns "stop". */
    onAccountChange(listener: (account: Account | null) => void): () => void {
      const api = auth();
      if (!api) return () => {};
      const { data } = api.onAuthStateChange((_event, session) => listener(toAccount(session)));
      return () => data.subscription.unsubscribe();
    },

    /** Token refresh only while the app is in the foreground (D-104); returns "stop". */
    connectRefresh(appState: AppStateSource): () => void {
      const api = auth();
      return api ? connectAutoRefresh({ auth: api }, appState) : () => {};
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;

/** The app's auth service, on the client from `.env` (or "not configured" without one). */
export const authService: AuthService = createAuthService();
