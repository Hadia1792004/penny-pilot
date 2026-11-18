import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { iconSize, radius, size, spacing, typography, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { IconButton } from './IconButton';

const RESTING_BORDER = 1;

type TextFieldProps = {
  /** Shown above the field; for the search variant it is the spoken label and placeholder. */
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  helperText?: string;
  /** Validation message. Replaces the helper text and shows the error border and icon. */
  error?: string;
  maxLength?: number;
  /** Shows "12/200" under the field. Needs `maxLength`. */
  showCounter?: boolean;
  /** `search`: leading search icon and a clear (×) button when not empty (§3.2). */
  variant?: 'default' | 'search';
  multiline?: boolean;
  /** An icon button at the end of the field, e.g. show/hide password (D-105). Needs a label. */
  trailingAction?: { icon: IconName; accessibilityLabel: string; onPress: () => void };
} & Pick<
  TextInputProps,
  'keyboardType' | 'autoCapitalize' | 'returnKeyType' | 'secureTextEntry' | 'autoComplete'
>;

/** Filled text input (§3.2) with focus and error states, helper text and an optional counter. */
export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  helperText,
  error,
  maxLength,
  showCounter = false,
  variant = 'default',
  multiline = false,
  trailingAction,
  ...inputProps
}: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const isSearch = variant === 'search';
  // A trailing button brings its own 48 dp touch area, so the field adds no right padding.
  const endsWithButton = isSearch || trailingAction !== undefined;

  const borderColor = error ? colors.error : focused ? colors.primary : colors.border;
  const borderWidth = error || focused ? size.focusBorder : RESTING_BORDER;
  const counter = showCounter && maxLength !== undefined ? `${value.length}/${maxLength}` : null;
  const footnote = error ?? helperText;

  return (
    <View style={styles.container}>
      {isSearch ? null : (
        <AppText variant="label" color="textSecondary">
          {label}
        </AppText>
      )}
      <View
        style={[
          styles.field,
          multiline && styles.multiline,
          {
            backgroundColor: colors.surfaceAlt,
            borderColor,
            borderWidth,
            // Keeps the text in place when the border thickens on focus or error.
            paddingLeft: spacing.md - (borderWidth - RESTING_BORDER),
            paddingRight: (endsWithButton ? 0 : spacing.md) - (borderWidth - RESTING_BORDER),
          },
        ]}
      >
        {isSearch ? <Icon name="search" size={iconSize.tile} color={colors.textMuted} /> : null}
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder ?? (isSearch ? label : undefined)}
          placeholderTextColor={colors.textMuted}
          maxLength={maxLength}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, typography.body, { color: colors.textPrimary }]}
          {...inputProps}
        />
        {isSearch && value !== '' ? (
          <IconButton
            icon="close-circle"
            accessibilityLabel={`Clear ${label.toLowerCase()}`}
            color="textMuted"
            onPress={() => onChangeText('')}
          />
        ) : null}
        {trailingAction ? (
          <IconButton
            icon={trailingAction.icon}
            accessibilityLabel={trailingAction.accessibilityLabel}
            color="textSecondary"
            onPress={trailingAction.onPress}
          />
        ) : null}
      </View>
      {footnote || counter ? (
        <View style={styles.footer}>
          {error ? (
            <Icon name="alert-circle-outline" size={iconSize.inline} color={colors.error} />
          ) : null}
          <AppText
            variant="caption"
            color={error ? 'error' : 'textSecondary'}
            style={styles.footnote}
            accessibilityLiveRegion={error ? 'polite' : 'none'}
          >
            {footnote ?? ''}
          </AppText>
          {counter ? (
            <AppText variant="caption" color="textSecondary">
              {counter}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  field: {
    minHeight: size.inputHeight,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  multiline: { alignItems: 'flex-start', paddingVertical: spacing.sm },
  input: { flex: 1, paddingVertical: spacing.sm },
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  footnote: { flex: 1 },
});
