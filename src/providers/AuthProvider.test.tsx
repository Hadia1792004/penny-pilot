import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import type { Account, AuthService } from '@/features/auth/services/authService';

import { AuthProvider, useAuth } from './AuthProvider';

/**
 * Account state (D-105): unavailable without settings, otherwise read from the saved session and
 * kept current by auth events; sign-in, sign-up and sign-out update it; listening and token
 * refresh stop when the provider goes away. The auth service is a recording fake.
 */

const EMAIL = 'hadia@example.com';

function fakeService(options: { available?: boolean; account?: Account | null } = {}) {
  let listener: (account: Account | null) => void = () => {};
  const calls: string[] = [];
  const service: AuthService = {
    isAvailable: () => options.available ?? true,
    getAccount: jest.fn(async () => options.account ?? null),
    onAccountChange: jest.fn((next: (account: Account | null) => void) => {
      listener = next;
      return () => calls.push('stopListening');
    }),
    connectRefresh: jest.fn(() => () => calls.push('stopRefresh')),
    signIn: jest.fn(async () => ({ ok: true as const, email: EMAIL })),
    signUp: jest.fn(async () => ({ ok: true as const, needsConfirmation: true })),
    signOut: jest.fn(async () => ({ ok: true as const })),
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
    expect(service.connectRefresh).not.toHaveBeenCalled();
  });

  it('reads a saved session: signed in with the email', async () => {
    const { service } = fakeService({ account: { email: EMAIL } });

    const { result } = await renderAuth(service);

    expect(result.current).toMatchObject({ status: 'signedIn', account: { email: EMAIL } });
    expect(service.connectRefresh).toHaveBeenCalledTimes(1);
  });

  it('without a saved session: signed out', async () => {
    const { result } = await renderAuth(fakeService().service);
    expect(result.current.status).toBe('signedOut');
  });

  it('follows auth events (e.g. a session that expired elsewhere)', async () => {
    const { service, emit } = fakeService({ account: { email: EMAIL } });
    const { result } = await renderAuth(service);

    await act(async () => emit(null));
    expect(result.current.status).toBe('signedOut');

    await act(async () => emit({ email: 'other@example.com' }));
    expect(result.current).toMatchObject({ account: { email: 'other@example.com' } });
  });

  it('signing in shows the account at once', async () => {
    const { service } = fakeService();
    const { result } = await renderAuth(service);

    await act(async () => {
      await result.current.signIn({ email: EMAIL, password: 'password1' });
    });

    expect(result.current).toMatchObject({ status: 'signedIn', account: { email: EMAIL } });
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

  it('creating an account that needs confirmation stays signed out', async () => {
    const { service } = fakeService();
    const { result } = await renderAuth(service);

    await act(async () => {
      await result.current.signUp({ email: EMAIL, password: 'password1' });
    });

    expect(result.current.status).toBe('signedOut');
  });

  it('creating an account without confirmation reads the new session', async () => {
    const { service } = fakeService();
    jest.mocked(service.signUp).mockResolvedValueOnce({ ok: true, needsConfirmation: false });
    const { result } = await renderAuth(service);
    jest.mocked(service.getAccount).mockResolvedValueOnce({ email: EMAIL });

    await act(async () => {
      await result.current.signUp({ email: EMAIL, password: 'password1' });
    });

    expect(result.current).toMatchObject({ status: 'signedIn', account: { email: EMAIL } });
  });

  it('signing out shows signed out', async () => {
    const { service } = fakeService({ account: { email: EMAIL } });
    const { result } = await renderAuth(service);

    await act(async () => {
      await result.current.signOut();
    });

    expect(result.current.status).toBe('signedOut');
  });

  it('stops listening and refreshing when it goes away', async () => {
    const { service, calls } = fakeService();
    const { unmount } = await renderAuth(service);

    await act(async () => unmount());

    expect(calls.sort()).toEqual(['stopListening', 'stopRefresh']);
  });

  it('useAuth outside the provider is a programming error', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(renderHook(() => useAuth())).rejects.toThrow('useAuth must be used inside');
    jest.restoreAllMocks();
  });
});
