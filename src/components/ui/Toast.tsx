import { StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';

/**
 * Short confirmation message (§3.5), e.g. "Transaction saved". Shown by `ToastProvider`.
 * Uses the inverse of the screen colours, so it stands out in both themes.
 */
export function Toast({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.toast, { backgroundColor: colors.textPrimary }]}
    >
      <AppText color="background">{message}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
});
