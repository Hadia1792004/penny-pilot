import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  authService,
  type Account,
  type AuthResult,
  type AuthService,
} from '@/features/auth/services/authService';

/**
 * Account state for the whole app (D-105; Firebase since D-108). Without Firebase settings the
 * status is `unavailable` and nothing is created or sent. Otherwise the saved session is read from
 * secure storage (no network while it is valid) and Firebase's auth events keep the status
 * current; Firebase refreshes its tokens itself. Nothing here waits on the network, so the app
 * never waits for an account.
 */

export type AuthStatus =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; account: Account };

type AuthValue = AuthStatus & {
  signIn: (input: unknown) => Promise<AuthResult<{ account: Account }>>;
  /** Google sign-in (D-130); offered only when `googleAvailable`. */
  signInWithGoogle: () => Promise<AuthResult<{ account: Account }>>;
  /** A build with Google's native sign-in and a Web client ID (never Expo Go). */
  googleAvailable: boolean;
  signUp: (input: unknown) => Promise<AuthResult>;
  signOut: () => Promise<AuthResult>;
  /** Email verification and password reset (D-111). */
  sendVerificationEmail: () => Promise<AuthResult>;
  refreshVerification: () => Promise<AuthResult<{ account: Account | null }>>;
  requestPasswordReset: (input: unknown) => Promise<AuthResult<{ email: string }>>;
  /** The signed-in user's Firebase id (names their cloud documents), or `null`. */
  getAccountUid: () => string | null;
  /** Account deletion (D-114): confirm the password, then delete the Firebase account. */
  reauthenticate: (input: unknown) => Promise<AuthResult>;
  deleteAccount: () => Promise<AuthResult>;
};

const AuthContext = createContext<AuthValue | null>(null);

type AuthProviderProps = {
  children: ReactNode;
  /** The auth service; replaceable in tests. */
  service?: AuthService;
};

const statusOf = (account: Account | null): AuthStatus =>
  account ? { status: 'signedIn', account } : { status: 'signedOut' };

export function AuthProvider({ children, service = authService }: AuthProviderProps) {
  const [state, setState] = useState<AuthStatus>(() =>
    service.isAvailable() ? { status: 'loading' } : { status: 'unavailable' },
  );

  useEffect(() => {
    if (!service.isAvailable()) return;
    let active = true;
    const stopListening = service.onAccountChange((account) => {
      if (active) setState(statusOf(account));
    });
    void service.getAccount().then((account) => {
      if (active) setState(statusOf(account));
    });
    return () => {
      active = false;
      stopListening();
    };
  }, [service]);

  const signIn = useCallback(
    async (input: unknown) => {
      const result = await service.signIn(input);
      if (result.ok) setState(statusOf(result.account));
      return result;
    },
    [service],
  );

  const signInWithGoogle = useCallback(async () => {
    const result = await service.signInWithGoogle();
    if (result.ok) setState(statusOf(result.account));
    return result;
  }, [service]);

  const signUp = useCallback(
    async (input: unknown) => {
      const result = await service.signUp(input);
      // Firebase signs a new account in at once, unverified (D-111).
      if (result.ok) setState(statusOf(await service.getAccount()));
      return result;
    },
    [service],
  );

  const signOut = useCallback(async () => {
    const result = await service.signOut();
    if (result.ok) setState({ status: 'signedOut' });
    return result;
  }, [service]);

  const refreshVerification = useCallback(async () => {
    const result = await service.refreshVerification();
    if (result.ok) setState(statusOf(result.account));
    return result;
  }, [service]);

  const deleteAccount = useCallback(async () => {
    const result = await service.deleteAccount();
    if (result.ok) setState({ status: 'signedOut' });
    return result;
  }, [service]);

  const value = useMemo(
    () => ({
      ...state,
      signIn,
      signInWithGoogle,
      googleAvailable: service.isGoogleAvailable(),
      signUp,
      signOut,
      sendVerificationEmail: service.sendVerificationEmail,
      refreshVerification,
      requestPasswordReset: service.requestPasswordReset,
      getAccountUid: service.getAccountUid,
      reauthenticate: service.reauthenticate,
      deleteAccount,
    }),
    [state, signIn, signInWithGoogle, signUp, signOut, service, refreshVerification, deleteAccount],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
