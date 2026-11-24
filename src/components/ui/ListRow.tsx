import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { listRowStacksValue } from '@/lib/fontScale';
import { iconSize, opacity, size, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type ListRowProps = {
  icon: IconName;
  label: string;
  /** A second line under the label, e.g. the signed-in email (D-124). */
  detail?: string;
  /**
   * Read-only value shown on the right (e.g. the app version); under the label at large font
   * sizes, so a long value never squeezes the label (D-124).
   */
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
  detail,
  value,
  onPress,
  destructive = false,
  disabled = false,
}: ListRowProps) {
  const { colors } = useTheme();
  const stacked = listRowStacksValue(useWindowDimensions().fontScale);
  const accessibilityLabel = [label, detail, value].filter(Boolean).join(', ');
  const valueText = value ? (
    <AppText color="textSecondary" style={stacked ? undefined : styles.value}>
      {value}
    </AppText>
  ) : null;
  const content = (
    <>
      <Icon
        name={icon}
        size={iconSize.nav}
        color={destructive ? colors.error : colors.textSecondary}
      />
      <View style={styles.text}>
        <AppText color={destructive ? 'error' : 'textPrimary'}>{label}</AppText>
        {detail ? (
          <AppText variant="caption" color="textSecondary">
            {detail}
          </AppText>
        ) : null}
        {stacked ? valueText : null}
      </View>
      {stacked ? null : valueText}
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
  text: { flex: 1, gap: spacing.xxs, paddingVertical: spacing.xs },
  // At most half the row, so the label keeps room; long values wrap.
  value: { flexShrink: 1, maxWidth: '50%', textAlign: 'right' },
});
