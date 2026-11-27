import { useRef, useState } from 'react';

import { AppText, Button, Dialog, ErrorBanner, Screen, TextField } from '@/components/ui';
import { APP_NAME } from '@/constants/app';
import { AUTH_FAILURE_MESSAGES } from '@/features/auth/services/authService';
import { useAccountDeletionStage } from '@/features/sync/hooks/useAccountDeletionStage';
import {
  ACCOUNT_DELETION_MESSAGES,
  finishAccountDeletion,
} from '@/features/sync/services/accountDeletion';
import { useAuth } from '@/providers/AuthProvider';
import { useDb } from '@/providers/DatabaseProvider';
import { useDataVersion } from '@/providers/DataVersionProvider';
import { useProfile } from '@/providers/ProfileDatabaseProvider';
import { useSync } from '@/providers/SyncProvider';
import { AUTH_MESSAGES } from '@/validation/auth';

export const DELETE_ACCOUNT_TEXT = {
  unfinished:
    "Your last attempt to delete this account didn't finish. Enter your password to finish deleting it.",
  unfinishedGoogle:
    "Your last attempt to delete this account didn't finish. Confirm with Google to finish deleting it.",
  googleConfirm:
    "After you tap Delete account, choose this account in Google's sign-in to confirm.",
  deleting: "Deleting your account… Keep the app open until it's done.",
} as const;

/**
 * Delete account — UI_UX_AND_BRANDING.md §5.14, FR-AUTH-06, D-114, D-123. The user confirms with
 * their password (Firebase requires a recent sign-in), then once more in a dialog — on every
 * attempt, including Try again after a deletion that did not finish. The account and the cloud
 * copy are deleted; the data on this phone is kept. A running sync finishes first and none starts
 * meanwhile (the sync gate); a failure keeps the deletion's stage for Settings to offer again.
 * A Google-only account has no password: it confirms in Google's account picker (D-130).
 */
export function DeleteAccountForm() {
  const db = useDb();
  const auth = useAuth();
  const sync = useSync();
  const profile = useProfile();
  const { bump } = useDataVersion();
  const stage = useAccountDeletionStage(true);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // Set at once, unlike state: a second tap before the next render does not start a second run,
  // nor cancel the first one's switch.
  const running = useRef(false);
  const withGoogle = auth.status === 'signedIn' && auth.account.signInMethod === 'google';

  const ask = () => {
    setBanner(null);
    if (!withGoogle && password.length === 0) {
      setFieldError(AUTH_MESSAGES.passwordEmpty);
      return;
    }
    setFieldError(null);
    setConfirming(true);
  };

  const remove = async () => {
    setConfirming(false);
    if (running.current) return;
    const store = sync.cloudStore();
    if (!store) {
      setBanner(AUTH_FAILURE_MESSAGES.NOT_CONFIGURED);
      return;
    }
    running.current = true;
    setDeleting(true);
    // Deleting the Firebase account signs out, which switches to the guest's database; the
    // deletion holds this account's database open until its last write (D-122).
    profile.expectSwitch({ route: '/settings', toast: 'Account deleted' });
    try {
      const result = await finishAccountDeletion(
        { db, store, gate: profile.syncGate, holdProfile: profile.holdProfile },
        auth,
        withGoogle ? { method: 'google', confirmed: true } : { password, confirmed: true },
      );
      if (!result.ok) {
        profile.cancelSwitch();
        setBanner(result.message);
      }
    } catch (error) {
      profile.cancelSwitch();
      if (__DEV__) console.error('Account deletion failed.', error);
      setBanner(ACCOUNT_DELETION_MESSAGES.cloudFailed);
    } finally {
      running.current = false;
      setDeleting(false);
      // Settings reads the deletion's stage again.
      bump();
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
      {stage !== null ? (
        <AppText>
          {withGoogle ? DELETE_ACCOUNT_TEXT.unfinishedGoogle : DELETE_ACCOUNT_TEXT.unfinished}
        </AppText>
      ) : null}
      <AppText>
        {`Deleting your account removes it, together with your ${APP_NAME} cloud copy. This can't be undone.`}
      </AppText>
      <AppText color="textSecondary">
        This account&apos;s data on this phone is kept but can&apos;t be opened in the app again.
      </AppText>
      {withGoogle ? (
        <AppText>{DELETE_ACCOUNT_TEXT.googleConfirm}</AppText>
      ) : (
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
      )}
      {deleting ? (
        <AppText color="textSecondary" accessibilityLiveRegion="polite">
          {DELETE_ACCOUNT_TEXT.deleting}
        </AppText>
      ) : null}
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
