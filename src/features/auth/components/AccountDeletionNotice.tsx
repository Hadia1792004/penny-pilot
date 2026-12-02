import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Dialog, ErrorBanner } from '@/components/ui';
import { AUTH_FAILURE_MESSAGES } from '@/features/auth/services/authService';
import { keepAccount } from '@/features/sync/services/accountDeletion';
import { useAuth } from '@/providers/AuthProvider';
import { useDb } from '@/providers/DatabaseProvider';
import { useDataVersion } from '@/providers/DataVersionProvider';
import { useProfile } from '@/providers/ProfileDatabaseProvider';
import { useSync } from '@/providers/SyncProvider';
import { useToast } from '@/providers/ToastProvider';
import { spacing } from '@/theme';

export const DELETION_NOTICE_TEXT = {
  title: "Account deletion didn't finish",
  message:
    'Your account deletion was interrupted. Choose whether to finish deleting your account or keep your account and restore its cloud data.',
  keepTitle: 'Keep your account?',
  keepMessage: 'Your cloud copy is restored from the data on this phone, and syncing starts again.',
  restoringTitle: 'Restoring your cloud copy…',
  restoringMessage: 'Keep the app open. You can use it again when this finishes.',
  kept: 'Account kept. Your cloud copy is restored.',
} as const;

/**
 * Settings notice for an unfinished account deletion (UI_UX_AND_BRANDING.md §5.8, D-123). It
 * cannot be dismissed: the sync stays off until the user finishes the deletion (Try again: the
 * password and the confirmation again) or keeps the account (the cloud copy is restored). While
 * the restore runs, a dialog without buttons covers the app, so nothing can be edited.
 */
export function AccountDeletionNotice() {
  const db = useDb();
  const auth = useAuth();
  const profile = useProfile();
  const sync = useSync();
  const { bump } = useDataVersion();
  const { showToast } = useToast();
  const [confirmingKeep, setConfirmingKeep] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set at once, unlike state: a second tap before the next render does not start a second run.
  const running = useRef(false);

  const keep = async () => {
    setConfirmingKeep(false);
    if (running.current) return;
    const store = sync.cloudStore();
    if (!store) {
      setError(AUTH_FAILURE_MESSAGES.NOT_CONFIGURED);
      return;
    }
    running.current = true;
    setRestoring(true);
    setError(null);
    try {
      const verified = auth.status === 'signedIn' && auth.account.emailVerified;
      const result = await keepAccount(
        { db, store, gate: profile.syncGate, holdProfile: profile.holdProfile },
        { verified },
      );
      if (result.ok) {
        showToast(DELETION_NOTICE_TEXT.kept);
        // The status row shows the sync again.
        void sync.syncNow();
      } else {
        setError(result.message);
      }
    } catch (failure) {
      if (__DEV__) console.error('Keeping the account failed.', failure);
      setError("Couldn't restore your cloud copy. Try again.");
    } finally {
      running.current = false;
      setRestoring(false);
      // The notice and the screens read the database again (the stage, restored records).
      bump();
    }
  };

  return (
    <Card style={styles.card}>
      <AppText variant="title" accessibilityRole="header" accessible>
        {DELETION_NOTICE_TEXT.title}
      </AppText>
      <AppText color="textSecondary">{DELETION_NOTICE_TEXT.message}</AppText>
      {error ? <ErrorBanner message={error} /> : null}
      <View style={styles.actions}>
        <Button
          label="Try again"
          variant="destructive"
          disabled={restoring}
          onPress={() => router.push('/account-delete')}
        />
        <Button
          label="Keep my account"
          variant="secondary"
          loading={restoring}
          disabled={restoring}
          onPress={() => {
            if (!restoring) setConfirmingKeep(true);
          }}
        />
      </View>
      <Dialog
        visible={confirmingKeep}
        title={DELETION_NOTICE_TEXT.keepTitle}
        message={DELETION_NOTICE_TEXT.keepMessage}
        actions={[
          { label: 'Cancel', onPress: () => setConfirmingKeep(false) },
          { label: 'Keep account', onPress: () => void keep(), variant: 'primary' },
        ]}
        onDismiss={() => setConfirmingKeep(false)}
      />
      <Dialog
        visible={restoring}
        title={DELETION_NOTICE_TEXT.restoringTitle}
        message={DELETION_NOTICE_TEXT.restoringMessage}
        actions={[]}
        // Android Back does not close it: the restore must finish first.
        onDismiss={() => {}}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
