import { Pressable, StyleSheet } from 'react-native';

import { iconSize, MIN_TOUCH_TARGET, opacity, useTheme, type ColorName } from '@/theme';

import { Icon, type IconName } from './Icon';

type IconButtonProps = {
  icon: IconName;
  /** Required: an icon-only button must say what it does (§2.5, §6). */
  accessibilityLabel: string;
  onPress: () => void;
  color?: ColorName;
  disabled?: boolean;
};

/** Icon-only button: 24 dp icon in a 48 × 48 dp touch area (§3.1). */
export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  color = 'textPrimary',
  disabled = false,
}: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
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
});
