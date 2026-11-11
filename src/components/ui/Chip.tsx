import { Pressable, StyleSheet } from 'react-native';

import { iconSize, MIN_TOUCH_TARGET, opacity, radius, spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

const CHIP_HEIGHT = MIN_TOUCH_TARGET - spacing.md;
// Extends the touch area of the 36 dp chip to 48 dp (§6).
const HIT_SLOP = (MIN_TOUCH_TARGET - CHIP_HEIGHT) / 2;

type ChipProps = {
  label: string;
  /** Selectable chip (filters): selected chips get a border and a checkmark, not only colour. */
  selected?: boolean;
  onPress?: () => void;
  /** Removable chip (active filter): shows a × and calls this when pressed. */
  onRemove?: () => void;
};

/** Small pill for filter choices and active filters (§3.2, §5.5). */
export function Chip({ label, selected = false, onPress, onRemove }: ChipProps) {
  const { colors } = useTheme();
  const removable = onRemove !== undefined;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={removable ? `Remove filter: ${label}` : label}
      accessibilityState={removable ? undefined : { selected }}
      hitSlop={HIT_SLOP}
      onPress={onRemove ?? onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.primarySoft : colors.surfaceAlt,
          borderColor: selected ? colors.primary : colors.border,
        },
        pressed && styles.pressed,
      ]}
    >
      {selected ? <Icon name="checkmark" size={iconSize.inline} color={colors.primary} /> : null}
      <AppText variant="label" color={selected ? 'textPrimary' : 'textSecondary'}>
        {label}
      </AppText>
      {removable ? <Icon name="close" size={iconSize.inline} color={colors.textSecondary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: CHIP_HEIGHT,
    borderRadius: radius.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  pressed: { opacity: opacity.pressed },
});
