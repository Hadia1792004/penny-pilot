import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';

import {
  authService,
  type Account,
  type AuthResult,
  type AuthService,
} from '@/features/auth/services/authService';

/**
 * Account state for the whole app (D-105). Without Supabase settings the status is `unavailable`
 * and nothing is created or sent. Otherwise the saved session is read from secure storage (no
 * network while it is valid) and Supabase's auth events keep the status current; tokens are
 * refreshed only while the app is in the foreground (D-104). Nothing here waits on the network,
 * so the app never waits for an account.
 */

export type AuthStatus =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; account: Account };

type AuthValue = AuthStatus & {
  signIn: (input: unknown) => Promise<AuthResult<{ email: string }>>;
  signUp: (input: unknown) => Promise<AuthResult<{ needsConfirmation: boolean }>>;
  signOut: () => Promise<AuthResult>;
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
    const stopRefresh = service.connectRefresh(AppState);
    return () => {
      active = false;
      stopListening();
      stopRefresh();
    };
  }, [service]);

  const signIn = useCallback(
    async (input: unknown) => {
      const result = await service.signIn(input);
      if (result.ok) setState(statusOf({ email: result.email }));
      return result;
    },
    [service],
  );

  const signUp = useCallback(
    async (input: unknown) => {
      const result = await service.signUp(input);
      // Signed in at once only when Supabase needs no email confirmation.
      if (result.ok && !result.needsConfirmation) setState(statusOf(await service.getAccount()));
      return result;
    },
    [service],
  );

  const signOut = useCallback(async () => {
    const result = await service.signOut();
    if (result.ok) setState({ status: 'signedOut' });
    return result;
  }, [service]);

  const value = useMemo(
    () => ({ ...state, signIn, signUp, signOut }),
    [state, signIn, signUp, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
