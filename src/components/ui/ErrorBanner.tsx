import { StyleSheet, View } from 'react-native';

import { iconSize, radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Icon } from './Icon';

type ErrorBannerProps = {
  message: string;
  /** Shows a "Try again" action (§3.5). */
  onRetry?: () => void;
};

/** Banner for database and unexpected errors, announced to TalkBack as an alert (§3.5). */
export function ErrorBanner({ message, onRetry }: ErrorBannerProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.banner, { backgroundColor: colors.surface, borderColor: colors.error }]}>
      {/* The message is the alert; "Try again" stays a separate control for TalkBack. */}
      <View
        accessible
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={styles.message}
      >
        <Icon name="alert-circle-outline" size={iconSize.nav} color={colors.error} />
        <AppText style={styles.text}>{message}</AppText>
      </View>
      {onRetry ? (
        <View style={styles.action}>
          <Button label="Try again" variant="ghost" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
  message: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  text: { flex: 1 },
  action: { alignSelf: 'flex-end' },
});
