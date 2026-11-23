import { useState } from 'react';

import { AppText, Button, Dialog, ErrorBanner, Screen, TextField } from '@/components/ui';
import { APP_NAME } from '@/constants/app';
import { AUTH_FAILURE_MESSAGES } from '@/features/auth/services/authService';
import { deleteAccountAndCloudData } from '@/features/sync/services/accountDeletion';
import { useAuth } from '@/providers/AuthProvider';
import { useDb } from '@/providers/DatabaseProvider';
import { useProfile } from '@/providers/ProfileDatabaseProvider';
import { useSync } from '@/providers/SyncProvider';
import { AUTH_MESSAGES } from '@/validation/auth';

/**
 * Delete account — UI_UX_AND_BRANDING.md §5.14, FR-AUTH-06, D-114. The user confirms with their
 * password (Firebase requires a recent sign-in), then confirms once more in a dialog. The account
 * and the cloud copy are deleted; the data on this phone is kept. Automatic syncs are paused
 * while it runs, so nothing is uploaded halfway through.
 */
export function DeleteAccountForm() {
  const db = useDb();
  const auth = useAuth();
  const sync = useSync();
  const profile = useProfile();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const ask = () => {
    setBanner(null);
    if (password.length === 0) {
      setFieldError(AUTH_MESSAGES.passwordEmpty);
      return;
    }
    setFieldError(null);
    setConfirming(true);
  };

  const remove = async () => {
    setConfirming(false);
    if (deleting) return;
    const store = sync.cloudStore();
    if (!store) {
      setBanner(AUTH_FAILURE_MESSAGES.NOT_CONFIGURED);
      return;
    }
    setDeleting(true);
    const resume = sync.pause();
    // Deleting the Firebase account signs out, which switches to the guest's database; the hold
    // keeps this account's database open until the deletion has finished writing to it (D-122).
    const release = profile.holdProfile();
    profile.expectSwitch({ route: '/settings', toast: 'Account deleted' });
    try {
      const result = await deleteAccountAndCloudData(db, auth, store, password);
      if (!result.ok) {
        profile.cancelSwitch();
        setBanner(result.message);
      }
    } finally {
      resume();
      release();
      setDeleting(false);
    }
  };

  return (
    <Screen
      footer={
        <Button
          label="Delete account"
          variant="destructive"
          onPress={ask}
          loading={deleting}
          disabled={deleting}
        />
      }
    >
      {banner ? <ErrorBanner message={banner} /> : null}
      <AppText>
        {`Deleting your account removes it, together with your ${APP_NAME} cloud copy. This can't be undone.`}
      </AppText>
      <AppText color="textSecondary">
        This account&apos;s data on this phone is kept but can&apos;t be opened in the app again.
      </AppText>
      <TextField
        label="Password"
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          if (fieldError) setFieldError(null);
        }}
        error={fieldError ?? undefined}
        helperText="Enter your password to confirm."
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        autoComplete="password"
        trailingAction={{
          icon: showPassword ? 'eye-off-outline' : 'eye-outline',
          accessibilityLabel: showPassword ? 'Hide password' : 'Show password',
          onPress: () => setShowPassword((shown) => !shown),
        }}
      />
      <Dialog
        visible={confirming}
        title="Delete your account?"
        message="Your account and your cloud copy will be deleted. Your data on this phone is kept."
        actions={[
          { label: 'Cancel', onPress: () => setConfirming(false) },
          { label: 'Delete', onPress: () => void remove(), variant: 'destructive' },
        ]}
        onDismiss={() => setConfirming(false)}
      />
    </Screen>
  );
}
