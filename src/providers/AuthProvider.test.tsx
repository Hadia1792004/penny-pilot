import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import type { Account, AuthService } from '@/features/auth/services/authService';

import { AuthProvider, useAuth } from './AuthProvider';

/**
 * Account state (D-105; Firebase since D-108): unavailable without settings, otherwise read from
 * the saved session and kept current by auth events; sign-in, sign-up, sign-out and the
 * verification check (D-111) update it; listening stops when the provider goes away. The auth
 * service is a recording fake.
 */

const EMAIL = 'hadia@example.com';
const ACCOUNT: Account = { email: EMAIL, emailVerified: false };

const GOOGLE_ACCOUNT: Account = { email: EMAIL, emailVerified: true, signInMethod: 'google' };

function fakeService(
  options: { available?: boolean; account?: Account | null; google?: boolean } = {},
) {
  let listener: (account: Account | null) => void = () => {};
  const calls: string[] = [];
  const service: AuthService = {
    isAvailable: () => options.available ?? true,
    getAccount: jest.fn(async () => options.account ?? null),
    onAccountChange: jest.fn((next: (account: Account | null) => void) => {
      listener = next;
      return () => calls.push('stopListening');
    }),
    signIn: jest.fn(async () => ({ ok: true as const, account: ACCOUNT })),
    signInWithGoogle: jest.fn(async () => ({ ok: true as const, account: GOOGLE_ACCOUNT })),
    isGoogleAvailable: () => options.google ?? false,
    signUp: jest.fn(async () => ({ ok: true as const })),
    signOut: jest.fn(async () => ({ ok: true as const })),
    sendVerificationEmail: jest.fn(async () => ({ ok: true as const })),
    refreshVerification: jest.fn(async () => ({
      ok: true as const,
      account: { email: EMAIL, emailVerified: true },
    })),
    requestPasswordReset: jest.fn(async () => ({ ok: true as const, email: EMAIL })),
    getAccountUid: jest.fn(() => 'uid-1'),
    reauthenticate: jest.fn(async () => ({ ok: true as const })),
    deleteAccount: jest.fn(async () => ({ ok: true as const })),
  };
  return { service, calls, emit: (account: Account | null) => listener(account) };
}

async function renderAuth(service: AuthService) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthProvider service={service}>{children}</AuthProvider>
  );
  return renderHook(() => useAuth(), { wrapper });
}

describe('AuthProvider', () => {
  it('is unavailable without settings and touches nothing', async () => {
    const { service } = fakeService({ available: false });

    const { result } = await renderAuth(service);

    expect(result.current.status).toBe('unavailable');
    expect(service.getAccount).not.toHaveBeenCalled();
    expect(service.onAccountChange).not.toHaveBeenCalled();
  });

  it('reads a saved session: signed in with the email', async () => {
    const { service } = fakeService({ account: ACCOUNT });

    const { result } = await renderAuth(service);

    expect(result.current).toMatchObject({ status: 'signedIn', account: ACCOUNT });
    expect(service.onAccountChange).toHaveBeenCalledTimes(1);
  });

  it('without a saved session: signed out', async () => {
    const { result } = await renderAuth(fakeService().service);
    expect(result.current.status).toBe('signedOut');
  });

  it('follows auth events (e.g. a session that expired elsewhere)', async () => {
    const { service, emit } = fakeService({ account: ACCOUNT });
    const { result } = await renderAuth(service);

    await act(async () => emit(null));
    expect(result.current.status).toBe('signedOut');

    await act(async () => emit({ email: 'other@example.com', emailVerified: true }));
    expect(result.current).toMatchObject({ account: { email: 'other@example.com' } });
  });

  it('signing in shows the account at once', async () => {
    const { service } = fakeService();
    const { result } = await renderAuth(service);

    await act(async () => {
      await result.current.signIn({ email: EMAIL, password: 'password1' });
    });

    expect(result.current).toMatchObject({ status: 'signedIn', account: ACCOUNT });
  });

  it('a failed sign-in leaves the user signed out', async () => {
    const { service } = fakeService();
    jest.mocked(service.signIn).mockResolvedValueOnce({
      ok: false,
      failure: 'NETWORK',
      message: 'offline',
    });
    const { result } = await renderAuth(service);

    await act(async () => {
      await result.current.signIn({ email: EMAIL, password: 'password1' });
    });

    expect(result.current.status).toBe('signedOut');
  });

  it('creating an account reads the new, unverified session (D-111)', async () => {
    const { service } = fakeService();
    const { result } = await renderAuth(service);
    jest.mocked(service.getAccount).mockResolvedValueOnce(ACCOUNT);

    await act(async () => {
      await result.current.signUp({ email: EMAIL, password: 'password1' });
    });

    expect(result.current).toMatchObject({ status: 'signedIn', account: ACCOUNT });
  });

  it('a failed sign-up leaves the user signed out', async () => {
    const { service } = fakeService();
    jest.mocked(service.signUp).mockResolvedValueOnce({
      ok: false,
      failure: 'EMAIL_IN_USE',
      message: 'in use',
    });
    const { result } = await renderAuth(service);

    await act(async () => {
      await result.current.signUp({ email: EMAIL, password: 'password1' });
    });

    expect(result.current.status).toBe('signedOut');
    expect(service.getAccount).toHaveBeenCalledTimes(1);
  });

  it('a verification check that finds the email verified updates the account (D-111)', async () => {
    const { service } = fakeService({ account: ACCOUNT });
    const { result } = await renderAuth(service);

    await act(async () => {
      await result.current.refreshVerification();
    });

    expect(result.current).toMatchObject({
      status: 'signedIn',
      account: { email: EMAIL, emailVerified: true },
    });
  });

  it('a failed verification check changes nothing', async () => {
    const { service } = fakeService({ account: ACCOUNT });
    jest.mocked(service.refreshVerification).mockResolvedValueOnce({
      ok: false,
      failure: 'NETWORK',
      message: 'offline',
    });
    const { result } = await renderAuth(service);

    await act(async () => {
      await result.current.refreshVerification();
    });

    expect(result.current).toMatchObject({ status: 'signedIn', account: ACCOUNT });
  });

  it('passes the verification email and the password reset through to the service', async () => {
    const { service } = fakeService({ account: ACCOUNT });
    const { result } = await renderAuth(service);

    await act(async () => {
      await result.current.sendVerificationEmail();
      await result.current.requestPasswordReset({ email: EMAIL });
    });

    expect(service.sendVerificationEmail).toHaveBeenCalledTimes(1);
    expect(service.requestPasswordReset).toHaveBeenCalledWith({ email: EMAIL });
  });

  it('signing out shows signed out', async () => {
    const { service } = fakeService({ account: ACCOUNT });
    const { result } = await renderAuth(service);

    await act(async () => {
      await result.current.signOut();
    });

    expect(result.current.status).toBe('signedOut');
  });

  it('offers Google sign-in only when the service can (D-130), and signs in with it', async () => {
    const without = await renderAuth(fakeService().service);
    expect(without.result.current.googleAvailable).toBe(false);

    const { service } = fakeService({ google: true });
    const { result } = await renderAuth(service);
    expect(result.current.googleAvailable).toBe(true);

    await act(async () => {
      await result.current.signInWithGoogle();
    });

    expect(result.current).toMatchObject({ status: 'signedIn', account: GOOGLE_ACCOUNT });
  });

  it('stops listening when it goes away', async () => {
    const { service, calls } = fakeService();
    const { unmount } = await renderAuth(service);

    await act(async () => unmount());

    expect(calls).toEqual(['stopListening']);
  });

  it('useAuth outside the provider is a programming error', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(renderHook(() => useAuth())).rejects.toThrow('useAuth must be used inside');
    jest.restoreAllMocks();
  });
});
