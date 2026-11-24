import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Card, Dialog, ErrorBanner, ListRow, Screen } from '@/components/ui';
import { APP_NAME, APP_VERSION } from '@/constants/app';
import { EMAIL_RESEND_COOLDOWN_SECONDS } from '@/constants/limits';
import { AccountDeletionNotice } from '@/features/auth/components/AccountDeletionNotice';
import { useCooldown } from '@/features/auth/hooks/useCooldown';
import { HELD_RECORD_MESSAGES, keptOnPhoneText } from '@/features/sync/heldRecordText';
import { useAccountDeletionStage } from '@/features/sync/hooks/useAccountDeletionStage';
import { useKeptOnPhoneCount } from '@/features/sync/hooks/useHeldStatus';
import { SYNC_MESSAGES, syncOutcomeMessage, syncStatusLabel } from '@/features/sync/syncStatusText';
import { THEME_LABELS, ThemeSheet } from '@/features/settings/components/ThemeSheet';
import { useExportCsv } from '@/features/settings/hooks/useExportCsv';
import { useExportJson } from '@/features/settings/hooks/useExportJson';
import { useResetAllData } from '@/features/settings/hooks/useResetAllData';
import { useThemeSetting } from '@/features/settings/hooks/useThemeSetting';
import { ShareUnavailableError } from '@/features/settings/services/shareFile';
import { useAuth } from '@/providers/AuthProvider';
import { useProfile } from '@/providers/ProfileDatabaseProvider';
import { useSync } from '@/providers/SyncProvider';
import { useToast } from '@/providers/ToastProvider';
import { spacing, useTheme, type ThemePreference } from '@/theme';

type ResetStep = 'closed' | 'first' | 'second';

/**
 * Settings — UI_UX_AND_BRANDING.md §5.8. Account comes first and only when accounts are available
 * (D-105); an unverified email gets the resend and check rows (D-111); a signed-in account gets
 * Sync now with the sync status and Delete account (D-115, D-114); an unfinished account deletion
 * shows its notice first (D-123); Developer → Diagnostics shows only in development builds
 * (§5.8, §5.12).
 */
export default function SettingsScreen() {
  const { showToast } = useToast();
  const { colors } = useTheme();
  const auth = useAuth();
  const profile = useProfile();
  const sync = useSync();
  // Records that stay on this phone only (D-122); only an account's database can hold any.
  const keptOnPhone = useKeptOnPhoneCount(profile.selection.role.kind === 'account');
  // An account deletion that did not finish (D-123); only an account's database can have one.
  const deletionStage = useAccountDeletionStage(
    auth.status === 'signedIn' && profile.selection.role.kind === 'account',
  );
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [checkingVerification, setCheckingVerification] = useState(false);
  const resendCooldown = useCooldown(EMAIL_RESEND_COOLDOWN_SECONDS);
  const { preference, choose } = useThemeSetting();
  const [themeOpen, setThemeOpen] = useState(false);
  const resetAllData = useResetAllData();
  const [resetStep, setResetStep] = useState<ResetStep>('closed');
  const [resetting, setResetting] = useState(false);
  const [resetFailed, setResetFailed] = useState(false);
  const exportCsv = useExportCsv();
  const [exporting, setExporting] = useState(false);
  const exportJson = useExportJson();
  const [exportingJson, setExportingJson] = useState(false);

  const selectTheme = async (next: ThemePreference) => {
    if (next === preference) return;
    if (!(await choose(next))) showToast("Couldn't save your theme. Try again.");
  };

  // Export CSV (FR-SET-05, D-94): the share sheet opens; only problems are reported.
  const startExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      if ((await exportCsv()) === 'empty') showToast('No transactions to export.');
    } catch (error) {
      if (error instanceof ShareUnavailableError) {
        showToast("Sharing isn't available on this phone.");
      } else {
        if (__DEV__) console.error('Export CSV failed.', error);
        showToast("Couldn't export your transactions. Try again.");
      }
    } finally {
      setExporting(false);
    }
  };

  // Log out (FR-AUTH-05, D-105, D-121, D-122): works offline and changes no data; the guest's
  // database opens and Welcome shows again. On failure the user stays signed in here.
  const confirmSignOut = async () => {
    setConfirmingSignOut(false);
    if (signingOut) return;
    setSigningOut(true);
    try {
      profile.expectSwitch({ toast: 'Logged out', onboarding: 'restart' });
      const result = await auth.signOut();
      if (!result.ok) {
        profile.cancelSwitch();
        showToast(result.message);
      }
    } finally {
      setSigningOut(false);
    }
  };

  // Email verification (FR-AUTH-04, D-111): both need the internet; nothing runs in the background.
  const resendVerification = async () => {
    if (sendingVerification || resendCooldown.remaining > 0) return;
    setSendingVerification(true);
    try {
      const result = await auth.sendVerificationEmail();
      if (result.ok) resendCooldown.start();
      // Only after Firebase accepted the request; a failure shows its own message (D-124).
      showToast(
        result.ok
          ? `Verification email sent to ${unverifiedEmail ?? 'your address'}. Check your inbox and spam folder.`
          : result.message,
      );
    } finally {
      setSendingVerification(false);
    }
  };

  const checkVerification = async () => {
    if (checkingVerification) return;
    setCheckingVerification(true);
    try {
      const result = await auth.refreshVerification();
      if (!result.ok) showToast(result.message);
      else if (result.account?.emailVerified) showToast('Email verified');
      else showToast('Not verified yet. Open the link in the email first.');
    } finally {
      setCheckingVerification(false);
    }
  };

  // Sync now (FR-SYNC-01, D-115): the status is the row's value; the result is a toast.
  const startSync = async () => {
    const message = syncOutcomeMessage(await sync.syncNow());
    if (message) showToast(message);
  };
  const syncBusy =
    sync.status.state === 'syncing' ||
    sync.status.state === 'needsVerification' ||
    sync.status.state === 'otherAccount';

  const unverifiedEmail =
    auth.status === 'signedIn' && !auth.account.emailVerified ? auth.account.email : null;

  // Export JSON (FR-SET-05, D-116): all data; the same share sheet and error messages as CSV.
  const startJsonExport = async () => {
    if (exportingJson) return;
    setExportingJson(true);
    try {
      await exportJson();
    } catch (error) {
      if (error instanceof ShareUnavailableError) {
        showToast("Sharing isn't available on this phone.");
      } else {
        if (__DEV__) console.error('Export JSON failed.', error);
        showToast("Couldn't export your data. Try again.");
      }
    } finally {
      setExportingJson(false);
    }
  };

  // Two confirmations (§5.8, D-26); the reset itself is one transaction that rolls back on failure.
  const confirmReset = async () => {
    setResetStep('closed');
    if (resetting) return;
    setResetting(true);
    setResetFailed(false);
    try {
      await resetAllData();
      showToast('All data reset');
    } catch (error) {
      if (__DEV__) console.error('Reset all data failed; nothing was deleted.', error);
      setResetFailed(true);
    } finally {
      setResetting(false);
    }
  };

  return (
    <Screen title="Settings">
      {resetFailed ? (
        <ErrorBanner message="Couldn't reset your data. Nothing was deleted." />
      ) : null}

      {auth.status === 'signedOut' || auth.status === 'signedIn' ? (
        <>
          <AppText variant="label" color="textSecondary">
            Account
          </AppText>
          {deletionStage !== null ? <AccountDeletionNotice /> : null}
          <Card>
            {auth.status === 'signedIn' ? (
              <>
                {/* The email on its own line; a short status beside it (D-124). */}
                <ListRow
                  icon="person-circle-outline"
                  label="Signed in as"
                  detail={auth.account.email}
                  value={unverifiedEmail ? 'Not verified' : undefined}
                />
                {unverifiedEmail ? (
                  <>
                    <ListRow
                      icon="mail-outline"
                      label="Resend verification email"
                      value={
                        sendingVerification
                          ? 'Sending…'
                          : resendCooldown.remaining > 0
                            ? `Resend in ${resendCooldown.remaining} s`
                            : undefined
                      }
                      onPress={() => void resendVerification()}
                      disabled={sendingVerification || resendCooldown.remaining > 0}
                    />
                    <ListRow
                      icon="checkmark-circle-outline"
                      label="I've verified my email"
                      value={checkingVerification ? 'Checking…' : undefined}
                      onPress={() => void checkVerification()}
                      disabled={checkingVerification}
                    />
                  </>
                ) : null}
                <ListRow
                  icon="sync-outline"
                  label="Sync now"
                  value={syncStatusLabel(sync.status)}
                  onPress={() => void startSync()}
                  disabled={syncBusy}
                />
                <ListRow
                  icon="log-out-outline"
                  label="Log out"
                  value={signingOut ? 'Logging out…' : undefined}
                  disabled={signingOut}
                  onPress={() => {
                    if (!signingOut) setConfirmingSignOut(true);
                  }}
                />
                {/* Set apart from the other rows; it asks for the password and a confirmation. */}
                <View style={[styles.destructiveGroup, { borderTopColor: colors.border }]}>
                  <ListRow
                    icon="trash-outline"
                    label="Delete account"
                    destructive
                    onPress={() => router.push('/account-delete')}
                  />
                </View>
              </>
            ) : (
              <>
                <ListRow
                  icon="log-in-outline"
                  label="Log in"
                  onPress={() => router.push('/account')}
                />
                <ListRow
                  icon="person-add-outline"
                  label="Create account"
                  onPress={() => router.push('/account?mode=signUp')}
                />
              </>
            )}
          </Card>
          {auth.status === 'signedOut' ? (
            <AppText variant="caption" color="textSecondary">
              Optional. Everything in {APP_NAME} works without an account.
            </AppText>
          ) : null}
          {sync.status.state === 'otherAccount' ? (
            <AppText variant="caption" color="textSecondary">
              {SYNC_MESSAGES.otherAccount}
            </AppText>
          ) : null}
          {keptOnPhone > 0 ? (
            <AppText variant="caption" color="textSecondary">
              {keptOnPhoneText(keptOnPhone)}
            </AppText>
          ) : null}
          {unverifiedEmail ? (
            <AppText variant="caption" color="textSecondary">
              {`We sent a link to ${unverifiedEmail}. Open it, then tap I've verified my email.`}
            </AppText>
          ) : null}
        </>
      ) : null}

      <AppText variant="label" color="textSecondary">
        Appearance
      </AppText>
      <Card>
        <ListRow
          icon="contrast-outline"
          label="Theme"
          value={THEME_LABELS[preference]}
          onPress={() => setThemeOpen(true)}
        />
      </Card>

      <AppText variant="label" color="textSecondary">
        Data
      </AppText>
      <Card>
        <ListRow
          icon="pricetags-outline"
          label="Manage categories"
          onPress={() => router.push('/categories')}
        />
        <ListRow
          icon="share-outline"
          label="Export CSV"
          value={exporting ? 'Exporting…' : undefined}
          onPress={() => void startExport()}
        />
        <ListRow
          icon="document-text-outline"
          label="Export JSON"
          value={exportingJson ? 'Exporting…' : undefined}
          onPress={() => void startJsonExport()}
        />
        <ListRow
          icon="trash-outline"
          label="Reset all data"
          destructive
          value={resetting ? 'Resetting…' : undefined}
          onPress={() => {
            if (!resetting) setResetStep('first');
          }}
        />
      </Card>

      <AppText variant="label" color="textSecondary">
        About
      </AppText>
      <Card>
        <ListRow
          icon="information-circle-outline"
          label={`About ${APP_NAME}`}
          onPress={() => router.push('/about')}
        />
        <ListRow icon="code-outline" label="Version" value={APP_VERSION} />
      </Card>

      {__DEV__ ? (
        <>
          <AppText variant="label" color="textSecondary">
            Developer
          </AppText>
          <Card>
            <ListRow
              icon="pulse-outline"
              label="Diagnostics"
              onPress={() => router.push('/diagnostics')}
            />
          </Card>
        </>
      ) : null}

      <Dialog
        visible={confirmingSignOut}
        title="Log out?"
        message="Your data stays on this phone."
        actions={[
          { label: 'Cancel', onPress: () => setConfirmingSignOut(false) },
          { label: 'Log out', onPress: () => void confirmSignOut(), variant: 'primary' },
        ]}
        onDismiss={() => setConfirmingSignOut(false)}
      />
      <Dialog
        visible={resetStep === 'first'}
        title="Reset all data?"
        message={
          auth.status === 'signedIn'
            ? 'This deletes all transactions, budgets and custom categories on this phone and in your cloud copy.'
            : 'This deletes all transactions, budgets and custom categories.'
        }
        actions={[
          { label: 'Cancel', onPress: () => setResetStep('closed') },
          { label: 'Continue', onPress: () => setResetStep('second'), variant: 'primary' },
        ]}
        onDismiss={() => setResetStep('closed')}
      />
      <Dialog
        visible={resetStep === 'second'}
        title="Are you absolutely sure?"
        message={
          keptOnPhone > 0
            ? `This can't be undone. ${HELD_RECORD_MESSAGES.resetExtra}`
            : "This can't be undone."
        }
        actions={[
          { label: 'Cancel', onPress: () => setResetStep('closed') },
          { label: 'Reset', onPress: () => void confirmReset(), variant: 'destructive' },
        ]}
        onDismiss={() => setResetStep('closed')}
      />
      <ThemeSheet
        visible={themeOpen}
        selected={preference}
        onSelect={(next) => void selectTheme(next)}
        onClose={() => setThemeOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  destructiveGroup: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
  },
});
