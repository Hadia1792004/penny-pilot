import { useEffect } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button } from '@/components/ui';
import { spacing, useTheme } from '@/theme';

export type ProfileStatus = 'loading' | 'error' | 'deleted' | 'wrongOwner';

/** What each status says (D-122); never a raw error. */
export const PROFILE_STATUS_MESSAGES: Record<ProfileStatus, string> = {
  loading: 'Opening your data…',
  error: "Your data couldn't be opened. Nothing was changed or deleted.",
  deleted: "This account was deleted on this phone. Its data can't be opened in the app.",
  wrongOwner: "This data belongs to another account, so it can't be opened here.",
};

type ProfileStatusViewProps = {
  status: ProfileStatus;
  /** Opens the profile's database again (not shown while loading). */
  onRetry?: () => void;
  /** Signs out (offered when an account is signed in and its data cannot be opened). */
  onLogOut?: () => void;
};

/**
 * Full-screen view while a profile's database is opened or switched, or when it cannot be shown
 * (D-122). It replaces every screen, so nothing of the previous profile is visible. Android Back
 * does nothing while loading: there is no screen to go back to.
 */
export function ProfileStatusView({ status, onRetry, onLogOut }: ProfileStatusViewProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const loading = status === 'loading';

  useEffect(() => {
    if (!loading) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [loading]);

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + spacing.lg,
          paddingBottom: insets.bottom + spacing.lg,
        },
      ]}
    >
      {loading ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={PROFILE_STATUS_MESSAGES.loading}
          style={styles.loading}
        >
          <ActivityIndicator color={colors.primary} />
          <AppText color="textSecondary">{PROFILE_STATUS_MESSAGES.loading}</AppText>
        </View>
      ) : (
        <>
          <View accessible accessibilityRole="alert">
            <AppText style={styles.message}>{PROFILE_STATUS_MESSAGES[status]}</AppText>
          </View>
          {onRetry ? <Button label="Try again" onPress={onRetry} /> : null}
          {onLogOut ? <Button label="Log out" variant="secondary" onPress={onLogOut} /> : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  loading: { alignItems: 'center', gap: spacing.md },
  message: { textAlign: 'center' },
});
