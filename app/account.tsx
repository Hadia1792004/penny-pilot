import { Redirect } from 'expo-router';

import { AccountForm } from '@/features/auth/components/AccountForm';
import { useAuth } from '@/providers/AuthProvider';

/**
 * Account — UI_UX_AND_BRANDING.md §5.13, D-105. Opened from Settings only while signed out; a
 * build without Firebase settings has no accounts, so a link here goes to Settings instead. After
 * a successful sign-in the form itself shows the toast and goes back.
 */
export default function AccountScreen() {
  const { status } = useAuth();
  if (status === 'unavailable') return <Redirect href="/settings" />;
  return <AccountForm />;
}
