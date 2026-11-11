import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import {
  iconSize,
  opacity,
  radius,
  size,
  spacing,
  useTheme,
  type ColorName,
  type ColorTokens,
} from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';

type ButtonProps = {
  label: string;
  onPress: () => void;
  /** Primary: one per screen. Secondary/ghost: alternative and low-emphasis actions (§3.1). */
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Shows a spinner instead of the label and disables the button. */
  loading?: boolean;
  /** Optional leading icon (decorative; the label is what TalkBack reads). */
  icon?: IconName;
};

type VariantStyle = {
  background: string;
  pressedBackground?: string;
  border?: string;
  text: ColorName;
};

function variantStyle(variant: ButtonVariant, colors: ColorTokens): VariantStyle {
  switch (variant) {
    case 'primary':
      return {
        background: colors.primary,
        pressedBackground: colors.primaryPressed,
        text: 'onPrimary',
      };
    case 'secondary':
      return { background: 'transparent', border: colors.primary, text: 'primary' };
    case 'ghost':
      return { background: 'transparent', text: 'primary' };
    case 'destructive':
      // onPrimary is white in the light theme and dark in the dark theme, so the label stays
      // readable on both error colours (D-48).
      return { background: colors.error, text: 'onPrimary' };
  }
}

/** Button in the four variants of §3.1, with pressed, disabled (40 %) and loading states. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
}: ButtonProps) {
  const { colors } = useTheme();
  const look = variantStyle(variant, colors);
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      focusable={!inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variant === 'ghost' ? styles.ghost : styles.filled,
        {
          backgroundColor:
            pressed && look.pressedBackground ? look.pressedBackground : look.background,
        },
        look.border ? { borderColor: look.border, borderWidth: 1 } : null,
        pressed && !look.pressedBackground ? styles.pressed : null,
        disabled ? styles.disabled : null,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors[look.text]} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={iconSize.tile} color={colors[look.text]} /> : null}
          <AppText variant="button" color={look.text}>
            {label}
          </AppText>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: size.buttonHeight,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  filled: { paddingHorizontal: spacing.xl },
  ghost: { paddingHorizontal: spacing.sm },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
});
