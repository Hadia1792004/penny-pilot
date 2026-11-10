import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { iconSize, MIN_TOUCH_TARGET, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';

type ListRowProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  /** Read-only value shown on the right (e.g. the app version). */
  value?: string;
  /** When set, the row is pressable and shows a chevron. */
  onPress?: () => void;
};

/** A single row in a grouped settings-style list. */
export function ListRow({ icon, label, value, onPress }: ListRowProps) {
  const { colors } = useTheme();
  const content = (
    <>
      <Ionicons name={icon} size={iconSize.nav} color={colors.textSecondary} />
      <AppText style={styles.label}>{label}</AppText>
      {value ? <AppText color="textSecondary">{value}</AppText> : null}
      {onPress ? (
        <Ionicons name="chevron-forward" size={iconSize.tile} color={colors.textMuted} />
      ) : null}
    </>
  );

  if (!onPress) {
    return <View style={styles.row}>{content}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: MIN_TOUCH_TARGET + spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  pressed: { opacity: 0.85 },
  label: { flex: 1 },
});
