import { Redirect } from 'expo-router';

import { DeleteAccountForm } from '@/features/auth/components/DeleteAccountForm';
import { useAuth } from '@/providers/AuthProvider';

/**
 * Delete account — UI_UX_AND_BRANDING.md §5.14, D-114. Opened from Settings while signed in; a
 * link here while signed out or without accounts goes to Settings instead.
 */
export default function DeleteAccountScreen() {
  const { status } = useAuth();
  if (status === 'unavailable' || status === 'signedOut') return <Redirect href="/settings" />;
  return <DeleteAccountForm />;
}
