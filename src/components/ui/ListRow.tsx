import { Pressable, StyleSheet, View } from 'react-native';

import { iconSize, opacity, size, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type ListRowProps = {
  icon: IconName;
  label: string;
  /** Read-only value shown on the right (e.g. the app version). */
  value?: string;
  /** When set, the row is pressable and shows a chevron. */
  onPress?: () => void;
  /** Destructive action such as "Reset all data": label and icon in the error colour (§5.8). */
  destructive?: boolean;
  /** A pressable row that cannot be used right now (e.g. during a resend wait): dimmed, ignored. */
  disabled?: boolean;
};

/**
 * A single row in a grouped settings-style list: at least 64 dp tall (§2.3, D-43). The icons are
 * decorative, so TalkBack reads only the label and value.
 */
export function ListRow({
  icon,
  label,
  value,
  onPress,
  destructive = false,
  disabled = false,
}: ListRowProps) {
  const { colors } = useTheme();
  const accessibilityLabel = value ? `${label}, ${value}` : label;
  const content = (
    <>
      <Icon
        name={icon}
        size={iconSize.nav}
        color={destructive ? colors.error : colors.textSecondary}
      />
      <AppText color={destructive ? 'error' : 'textPrimary'} style={styles.label}>
        {label}
      </AppText>
      {value ? <AppText color="textSecondary">{value}</AppText> : null}
      {onPress ? (
        <Icon name="chevron-forward" size={iconSize.tile} color={colors.textMuted} />
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View style={styles.row} accessible accessibilityLabel={accessibilityLabel}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.listRowMinHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
  label: { flex: 1 },
});
