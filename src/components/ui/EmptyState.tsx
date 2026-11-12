import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { iconSize, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

type EmptyStateProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  message: string;
  /** Small secondary line, e.g. which phase delivers the feature. */
  footnote?: string;
  /** Optional primary action, e.g. "Set overall budget" (§3.5). */
  action?: { label: string; onPress: () => void };
};

/** Icon · title · one sentence · optional primary action (§3.5). */
export function EmptyState({ icon, title, message, footnote, action }: EmptyStateProps) {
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
      {action ? (
        <View style={styles.action}>
          <Button label={action.label} onPress={action.onPress} />
        </View>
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
  action: { marginTop: spacing.sm },
});
