import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button, Card, Icon } from '@/components/ui';
import { APP_NAME, APP_TAGLINE } from '@/constants/app';
import { GUEST_DATABASE_NAME } from '@/db/profileDatabase';
import { PROFILE_NOTICE } from '@/features/sync/heldRecordText';
import { useAuth } from '@/providers/AuthProvider';
import { useDeviceSettings } from '@/providers/DatabaseProvider';
import { useOnboarding } from '@/providers/OnboardingProvider';
import { useProfile } from '@/providers/ProfileDatabaseProvider';
import { useToast } from '@/providers/ToastProvider';
import { iconSize, radius, spacing, useTheme } from '@/theme';

// The supplied Penny-Pilot logo (D-120), larger than About's 72 so it leads the screen.
const LOGO_SIZE = spacing.xxxl * 2 + spacing.lg;

/**
 * Welcome (§5.2, D-121): shown while signed out until the user logs in, creates an account or
 * continues without one (FR-ONB-01, 02). Log in and Create account open Account; Continue without
 * account saves `onboarding_complete` and the root stack replaces Welcome with Home, so Back does
 * not return here (D-58). Logging out shows Welcome again. If saving fails, a toast explains and
 * the app still opens. Without Firebase settings only Continue without account is offered.
 * When `hisaab.db` belongs to an account, the guest has a separate database; a one-time note says
 * the account's data is still there for that account (D-122).
 */
export default function WelcomeScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { finish } = useOnboarding();
  const { status } = useAuth();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const accounts = status !== 'unavailable';
  const settings = useDeviceSettings();
  const { selection } = useProfile();
  const guestBesideAccount = selection.name === GUEST_DATABASE_NAME;
  const [showNotice, setShowNotice] = useState(false);

  useEffect(() => {
    if (!guestBesideAccount) return;
    let cancelled = false;
    settings.isProfileNoticeShown().then(
      (shown) => {
        if (!cancelled) setShowNotice(!shown);
      },
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [guestBesideAccount, settings]);

  // Leaving Welcome by any button: the note has been seen. A failed save shows it once more.
  const noticeSeen = () => {
    if (showNotice) void settings.markProfileNoticeShown().catch(() => {});
  };

  const continueAsGuest = async () => {
    noticeSeen();
    setSaving(true);
    const saved = await finish();
    if (!saved) showToast("Couldn't save your progress. Welcome will show again next time.");
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + spacing.xl,
          paddingBottom: insets.bottom + spacing.xl,
        },
      ]}
    >
      <View style={styles.content}>
        <Image
          source={require('@/assets/images/icon.png')}
          style={styles.logo}
          accessibilityIgnoresInvertColors
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
        <AppText variant="h1" accessibilityRole="header">
          {APP_NAME}
        </AppText>
        <AppText color="textSecondary" style={styles.centered}>
          {APP_TAGLINE}
        </AppText>
        {showNotice ? (
          <Card style={styles.notice}>
            <View accessible accessibilityRole="text" style={styles.noticeRow}>
              <Icon name="information-circle-outline" size={iconSize.inline} color={colors.info} />
              <AppText variant="caption" style={styles.noticeText}>
                {PROFILE_NOTICE}
              </AppText>
            </View>
          </Card>
        ) : null}
      </View>

      <View style={styles.actions}>
        {accounts ? (
          <>
            <Button
              label="Log in"
              onPress={() => {
                noticeSeen();
                router.push('/account?from=welcome');
              }}
              disabled={saving}
            />
            <Button
              label="Create account"
              variant="secondary"
              onPress={() => {
                noticeSeen();
                router.push('/account?mode=signUp&from=welcome');
              }}
              disabled={saving}
            />
          </>
        ) : null}
        <Button
          label="Continue without account"
          variant={accounts ? 'ghost' : 'primary'}
          onPress={continueAsGuest}
          loading={saving}
        />
        <AppText variant="caption" color="textMuted" style={styles.centered}>
          {accounts
            ? 'Without an account, your data stays on this phone. You can log in or create an account later in Settings.'
            : 'Your data stays on this phone.'}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: spacing.xl },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.sm },
  logo: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: radius.xl,
    marginBottom: spacing.lg,
  },
  centered: { textAlign: 'center' },
  notice: { alignSelf: 'stretch', marginTop: spacing.lg },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  noticeText: { flex: 1 },
  actions: { gap: spacing.md },
});
