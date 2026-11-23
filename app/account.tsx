import { Redirect, useLocalSearchParams } from 'expo-router';

import { AccountForm } from '@/features/auth/components/AccountForm';
import { useAuth } from '@/providers/AuthProvider';

/**
 * Account — UI_UX_AND_BRANDING.md §5.13, D-105, D-121, D-122. Opened from Settings while signed
 * out, or from Welcome's Log in / Create account (`?mode=signUp&from=welcome`). A build without
 * Firebase settings has no accounts, so a link here goes to Settings instead. A successful
 * sign-in opens the account's own database; the app then lands on Settings, or on Home when
 * opened from Welcome.
 */
export default function AccountScreen() {
  const { status } = useAuth();
  const { mode, from } = useLocalSearchParams<{ mode?: string; from?: string }>();

  if (status === 'unavailable') return <Redirect href="/settings" />;
  return (
    <AccountForm
      initialMode={mode === 'signUp' ? 'signUp' : 'signIn'}
      arrival={from === 'welcome' ? 'home' : 'settings'}
    />
  );
}
