import { Pressable, StyleSheet, View } from 'react-native';

import {
  iconSize,
  MIN_TOUCH_TARGET,
  opacity,
  radius,
  spacing,
  tabularNums,
  useTheme,
  type ColorName,
} from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

type IconButtonProps = {
  icon: IconName;
  /** Required: an icon-only button must say what it does (§2.5, §6). */
  accessibilityLabel: string;
  onPress: () => void;
  color?: ColorName;
  disabled?: boolean;
  /**
   * A count shown in a small badge, e.g. active filters (§5.5); nothing is shown for 0. TalkBack
   * hears it as part of the label: "Filter and sort, 2 active" (D-66).
   */
  badge?: number;
};

/** Icon-only button: 24 dp icon in a 48 × 48 dp touch area (§3.1). */
export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  color = 'textPrimary',
  disabled = false,
  badge = 0,
}: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge > 0 ? `${accessibilityLabel}, ${badge} active` : accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      focusable={!disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        pressed ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}
    >
      <Icon name={icon} size={iconSize.nav} color={colors[color]} />
      {badge > 0 ? (
        <View style={[styles.badge, { backgroundColor: colors.primary }]}>
          <AppText variant="caption" color="onPrimary" style={tabularNums}>
            {badge}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
  badge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    minWidth: iconSize.tile,
    height: iconSize.tile,
    borderRadius: radius.full,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
