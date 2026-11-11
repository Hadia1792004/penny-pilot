import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { iconSize, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';

type EmptyStateProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  message: string;
  /** Small secondary line, e.g. which phase delivers the feature. */
  footnote?: string;
};

/** Icon · title · one sentence (§3.5). */
export function EmptyState({ icon, title, message, footnote }: EmptyStateProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.container}>
      <Ionicons
        name={icon}
        size={iconSize.emptyState}
        color={colors.textMuted}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
      <AppText variant="title" style={styles.centered}>
        {title}
      </AppText>
      <AppText color="textSecondary" style={styles.centered}>
        {message}
      </AppText>
      {footnote ? (
        <AppText variant="caption" color="textMuted" style={styles.centered}>
          {footnote}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
  },
  centered: { textAlign: 'center' },
});
