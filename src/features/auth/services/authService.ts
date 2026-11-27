import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  getIdToken,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';

import {
  passwordResetSchema,
  reauthenticationSchema,
  signInSchema,
  signUpSchema,
} from '@/validation/auth';

import { getFirebaseAuth } from './firebaseClient';
import { getGoogleSignIn, type GoogleSignInApi, type GoogleTokenResult } from './googleSignIn';

/**
 * Email and password accounts (FR-AUTH-01, FR-AUTH-04, FR-AUTH-05; Firebase since D-108). Every
 * result is a plain value — never a thrown error, never a token — and every message is one of
 * `AUTH_FAILURE_MESSAGES`, so no server text, key or token can reach the screen or a log. Signing
 * out never needs the internet: Firebase removes the session from the phone without the server.
 * Verification and password reset use Firebase's own emails and web page (D-111). Deleting the
 * account asks for the password again first, as Firebase requires a recent sign-in (D-114).
 * Google sign-in (FR-AUTH-02, D-130) hands Google's ID token to Firebase; a Google-only account
 * confirms account deletion with Google instead of a password. It is offered only in a build
 * with the native module and a Web client ID (`googleSignIn.ts`), never in Expo Go.
 */

export type AuthFailure =
  | 'NOT_CONFIGURED'
  | 'INVALID_INPUT'
  | 'NETWORK'
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_IN_USE'
  | 'WEAK_PASSWORD'
  | 'RATE_LIMITED'
  | 'SIGNUP_DISABLED'
  | 'RECENT_SIGN_IN_REQUIRED'
  | 'CANCELLED'
  | 'NO_PLAY_SERVICES'
  | 'ACCOUNT_EXISTS'
  | 'UNKNOWN';

export const AUTH_FAILURE_MESSAGES: Readonly<Record<AuthFailure, string>> = {
  NOT_CONFIGURED: 'Accounts are not available in this version of the app.',
  INVALID_INPUT: 'Check your email address and password.',
  NETWORK: "Couldn't connect. Check your internet connection and try again.",
  INVALID_CREDENTIALS: 'Incorrect email address or password.',
  EMAIL_IN_USE: "Couldn't create an account with this email. If you already have one, sign in.",
  WEAK_PASSWORD: 'Choose a stronger password.',
  RATE_LIMITED: 'Too many attempts. Wait a few minutes and try again.',
  SIGNUP_DISABLED: "New accounts can't be created at the moment.",
  RECENT_SIGN_IN_REQUIRED: 'For your security, sign out, sign in again, then try again.',
  // The user closed Google's account picker: the screens show nothing for it.
  CANCELLED: 'Sign-in was cancelled.',
  NO_PLAY_SERVICES: 'Google sign-in needs Google Play services on this phone.',
  ACCOUNT_EXISTS: 'This email already has an account. Log in with your email and password.',
  UNKNOWN: 'Something went wrong. Please try again.',
};

export type AuthResult<T = object> =
  ({ ok: true } & T) | { ok: false; failure: AuthFailure; message: string };

/** How an account signs in: by email and password (the default), or only with Google (D-130). */
export type SignInMethod = 'password' | 'google';

/** What the service reads about a Firebase user: never a token. */
export type AccountInfo = {
  email: string | null;
  emailVerified: boolean;
  /** Absent: email and password. */
  signInMethod?: SignInMethod;
};

/** The Firebase calls the service uses (`firebaseAuthApi`); replaced by a fake in tests. */
export type AuthApi = {
  createAccount(email: string, password: string): Promise<AccountInfo>;
  signIn(email: string, password: string): Promise<AccountInfo>;
  /** Signs in to Firebase with the ID token from Google's account picker (D-130). */
  signInWithGoogle(idToken: string): Promise<AccountInfo>;
  signOut(): Promise<void>;
  /** The signed-in user once the saved session has been read; no network while it is valid. */
  currentAccount(): Promise<AccountInfo | null>;
  onAccountChange(listener: (info: AccountInfo | null) => void): () => void;
  /** Sends the verification email to the signed-in user. */
  sendVerification(): Promise<void>;
  /** Asks Firebase for the signed-in user again (network), e.g. whether the email is verified. */
  reloadAccount(): Promise<AccountInfo | null>;
  sendPasswordReset(email: string): Promise<void>;
  /** The signed-in user's Firebase id (it names their cloud documents, D-112), or `null`. */
  currentUid(): string | null;
  /** Confirms the signed-in user's password with Firebase (needed before deleting the account). */
  reauthenticate(password: string): Promise<void>;
  /** Confirms a Google account with a fresh ID token from Google (D-130). */
  reauthenticateWithGoogle(idToken: string): Promise<void>;
  /** Deletes the signed-in user's Firebase account; this also signs them out. */
  deleteAccount(): Promise<void>;
};

const infoOf = (user: User): AccountInfo => {
  const providers = user.providerData.map((profile) => profile.providerId);
  const googleOnly = providers.includes('google.com') && !providers.includes('password');
  return {
    email: user.email,
    emailVerified: user.emailVerified,
    ...(googleOnly ? { signInMethod: 'google' as const } : {}),
  };
};

/** The service's calls on a Firebase Authentication instance. */
export function firebaseAuthApi(auth: Auth): AuthApi {
  return {
    createAccount: async (email, password) =>
      infoOf((await createUserWithEmailAndPassword(auth, email, password)).user),
    signIn: async (email, password) =>
      infoOf((await signInWithEmailAndPassword(auth, email, password)).user),
    signInWithGoogle: async (idToken) =>
      infoOf((await signInWithCredential(auth, GoogleAuthProvider.credential(idToken))).user),
    signOut: () => signOut(auth),
    currentAccount: async () => {
      await auth.authStateReady();
      return auth.currentUser ? infoOf(auth.currentUser) : null;
    },
    onAccountChange: (listener) =>
      onAuthStateChanged(auth, (user) => listener(user ? infoOf(user) : null)),
    sendVerification: async () => {
      if (!auth.currentUser) throw new Error('No signed-in account.');
      await sendEmailVerification(auth.currentUser);
    },
    reloadAccount: async () => {
      if (!auth.currentUser) return null;
      await reload(auth.currentUser);
      const user = auth.currentUser;
      if (!user) return null;
      // A fresh token carries the new verification, which the security rules check (D-113).
      if (user.emailVerified) await getIdToken(user, true);
      return infoOf(user);
    },
    sendPasswordReset: (email) => sendPasswordResetEmail(auth, email),
    currentUid: () => auth.currentUser?.uid ?? null,
    reauthenticate: async (password) => {
      const user = auth.currentUser;
      if (!user?.email) throw new Error('No signed-in account.');
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
    },
    reauthenticateWithGoogle: async (idToken) => {
      if (!auth.currentUser) throw new Error('No signed-in account.');
      await reauthenticateWithCredential(auth.currentUser, GoogleAuthProvider.credential(idToken));
    },
    deleteAccount: async () => {
      if (!auth.currentUser) throw new Error('No signed-in account.');
      await deleteUser(auth.currentUser);
    },
  };
}

/** Who is signed in on this phone: the email, whether it is verified and how it signs in. */
export type Account = {
  email: string;
  emailVerified: boolean;
  /** Absent: email and password. 'google': no password, so deletion confirms with Google. */
  signInMethod?: SignInMethod;
};

const toAccount = (info: AccountInfo | null): Account | null =>
  info?.email
    ? {
        email: info.email,
        emailVerified: info.emailVerified,
        ...(info.signInMethod ? { signInMethod: info.signInMethod } : {}),
      }
    : null;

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
    case 'auth/requires-recent-login':
      return 'RECENT_SIGN_IN_REQUIRED';
    // The Google account's email already signs in with a password (D-130).
    case 'auth/account-exists-with-different-credential':
    case 'auth/credential-already-in-use':
      return 'ACCOUNT_EXISTS';
    // Deletion confirmed with a different Google account than the signed-in one.
    case 'auth/user-mismatch':
      return 'INVALID_CREDENTIALS';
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

/** Google's answer as the ID token, or as a failure for the screen. */
function googleToken(
  result: GoogleTokenResult,
): { ok: true; idToken: string } | { ok: false; failure: AuthFailure } {
  if (result.status === 'success') return { ok: true, idToken: result.idToken };
  if (result.status === 'cancelled') return { ok: false, failure: 'CANCELLED' };
  return {
    ok: false,
    failure: result.reason === 'NO_PLAY_SERVICES' ? 'NO_PLAY_SERVICES' : 'UNKNOWN',
  };
}

/** Deletion's confirmation for a Google-only account: `{ method: 'google' }` (D-130). */
const isGoogleConfirmation = (input: unknown): boolean =>
  typeof input === 'object' && input !== null && 'method' in input && input.method === 'google';

export function createAuthService(
  getApi: () => AuthApi | null = appAuthApi,
  getGoogle: () => GoogleSignInApi | null = getGoogleSignIn,
) {
  /** Google sign-in only where both Firebase and Google's native picker are available. */
  const googleApi = () => (getApi() ? getGoogle() : null);

  return {
    /**
     * Creates an account. Firebase signs the new account in at once; the verification email is
     * sent straight after (D-111). If that email fails, the account still exists and the user can
     * resend it from Settings.
     */
    async signUp(input: unknown): Promise<AuthResult> {
      const api = getApi();
      if (!api) return fail('NOT_CONFIGURED');
      const parsed = signUpSchema.safeParse(input);
      if (!parsed.success) return fail('INVALID_INPUT');
      try {
        await api.createAccount(parsed.data.email, parsed.data.password);
      } catch (error) {
        const failure = classify(error);
        report('Sign-up', failure);
        return fail(failure);
      }
      try {
        await api.sendVerification();
      } catch (error) {
        report('Sending the verification email', classify(error));
      }
      return { ok: true };
    },

    /** Signs in; Firebase saves the session in secure storage. */
    async signIn(input: unknown): Promise<AuthResult<{ account: Account }>> {
      const api = getApi();
      if (!api) return fail('NOT_CONFIGURED');
      const parsed = signInSchema.safeParse(input);
      if (!parsed.success) return fail('INVALID_INPUT');
      try {
        const user = await api.signIn(parsed.data.email, parsed.data.password);
        return {
          ok: true,
          account: { email: user.email ?? parsed.data.email, emailVerified: user.emailVerified },
        };
      } catch (error) {
        const classified = classify(error);
        // Email sign-in switched off in the Firebase project: accounts are not available.
        const failure = classified === 'SIGNUP_DISABLED' ? 'NOT_CONFIGURED' : classified;
        report('Sign-in', failure);
        return fail(failure);
      }
    },

    /**
     * Signs in with Google (FR-AUTH-02, D-130): Google's account picker, then Firebase. A new
     * Google account is created by the same call. Closing the picker is `CANCELLED`.
     */
    async signInWithGoogle(): Promise<AuthResult<{ account: Account }>> {
      const api = getApi();
      const google = googleApi();
      if (!api || !google) return fail('NOT_CONFIGURED');
      const token = googleToken(await google.getIdToken());
      if (!token.ok) {
        report('Google sign-in', token.failure);
        return fail(token.failure);
      }
      try {
        const account = toAccount(await api.signInWithGoogle(token.idToken));
        if (!account) {
          // Firebase signed in a user without an email: not a usable account, so no session stays.
          await api.signOut().catch(() => {});
          await google.signOut();
          return fail('UNKNOWN');
        }
        return { ok: true, account };
      } catch (error) {
        const classified = classify(error);
        // Google sign-in switched off in the Firebase project: not available.
        const failure = classified === 'SIGNUP_DISABLED' ? 'NOT_CONFIGURED' : classified;
        report('Google sign-in', failure);
        // Forget the chosen account, so the next attempt can choose another one.
        await google.signOut();
        return fail(failure);
      }
    },

    /** Whether Google sign-in can be offered: a build with the native module and a client ID. */
    isGoogleAvailable(): boolean {
      return googleApi() !== null;
    },

    /** Signs out of this phone only (other phones stay signed in); no network is needed. */
    async signOut(): Promise<AuthResult> {
      const api = getApi();
      if (!api) return { ok: true };
      try {
        await api.signOut();
        // Google forgets the chosen account too, so the picker shows on the next sign-in.
        await googleApi()?.signOut();
        return { ok: true };
      } catch (error) {
        const failure = classify(error);
        report('Sign-out', failure);
        return fail(failure);
      }
    },

    /** Sends the verification email again to the signed-in account (D-111). */
    async sendVerificationEmail(): Promise<AuthResult> {
      const api = getApi();
      if (!api) return fail('NOT_CONFIGURED');
      try {
        await api.sendVerification();
        return { ok: true };
      } catch (error) {
        const failure = classify(error);
        report('Sending the verification email', failure);
        return fail(failure);
      }
    },

    /** Asks Firebase whether the signed-in account's email is verified now (network, D-111). */
    async refreshVerification(): Promise<AuthResult<{ account: Account | null }>> {
      const api = getApi();
      if (!api) return fail('NOT_CONFIGURED');
      try {
        return { ok: true, account: toAccount(await api.reloadAccount()) };
      } catch (error) {
        const failure = classify(error);
        report('Checking verification', failure);
        return fail(failure);
      }
    },

    /**
     * Sends a password-reset email (D-111). The answer is the same whether or not the address has
     * an account, so it never tells anyone which addresses are registered.
     */
    async requestPasswordReset(input: unknown): Promise<AuthResult<{ email: string }>> {
      const api = getApi();
      if (!api) return fail('NOT_CONFIGURED');
      const parsed = passwordResetSchema.safeParse(input);
      if (!parsed.success) return fail('INVALID_INPUT');
      try {
        await api.sendPasswordReset(parsed.data.email);
      } catch (error) {
        // Without email enumeration protection Firebase reports an unknown address; hide it.
        if (codeOf(error) !== 'auth/user-not-found') {
          const failure = classify(error);
          report('Password reset', failure);
          return fail(failure);
        }
      }
      return { ok: true, email: parsed.data.email };
    },

    /** The signed-in user's Firebase id, or `null` (signed out or no settings). */
    getAccountUid(): string | null {
      return getApi()?.currentUid() ?? null;
    },

    /**
     * Confirms the account before it is deleted (D-114): the password, or `{ method: 'google' }`
     * for a Google-only account, which shows Google's account picker (D-130). Nothing else changes.
     */
    async reauthenticate(input: unknown): Promise<AuthResult> {
      const api = getApi();
      if (!api) return fail('NOT_CONFIGURED');
      if (isGoogleConfirmation(input)) {
        const google = googleApi();
        if (!google) return fail('NOT_CONFIGURED');
        const token = googleToken(await google.getIdToken());
        if (!token.ok) {
          report('Re-authentication', token.failure);
          return fail(token.failure);
        }
        try {
          await api.reauthenticateWithGoogle(token.idToken);
          return { ok: true };
        } catch (error) {
          const failure = classify(error);
          report('Re-authentication', failure);
          return fail(failure);
        }
      }
      const parsed = reauthenticationSchema.safeParse(input);
      if (!parsed.success) return fail('INVALID_INPUT');
      try {
        await api.reauthenticate(parsed.data.password);
        return { ok: true };
      } catch (error) {
        const failure = classify(error);
        report('Re-authentication', failure);
        return fail(failure);
      }
    },

    /** Deletes the signed-in Firebase account (D-114); the caller deletes the cloud data first. */
    async deleteAccount(): Promise<AuthResult> {
      const api = getApi();
      if (!api) return fail('NOT_CONFIGURED');
      try {
        await api.deleteAccount();
        await googleApi()?.signOut();
        return { ok: true };
      } catch (error) {
        const failure = classify(error);
        report('Account deletion', failure);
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
        return toAccount(await api.currentAccount());
      } catch {
        return null;
      }
    },

    /** Calls `listener` whenever the account changes (sign-in, sign-out, expiry); returns "stop". */
    onAccountChange(listener: (account: Account | null) => void): () => void {
      const api = getApi();
      if (!api) return () => {};
      return api.onAccountChange((info) => listener(toAccount(info)));
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;

/** The app's auth service, on Firebase from `.env` (or "not configured" without settings). */
export const authService: AuthService = createAuthService();
