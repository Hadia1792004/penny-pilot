import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, Sheet } from '@/components/ui';
import { iconSize, opacity, size, spacing, useTheme, type ThemePreference } from '@/theme';

/** Labels shown in Settings and in the sheet (UI_UX_AND_BRANDING.md §5.8). */
export const THEME_LABELS: Record<ThemePreference, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

/** The default first (D-11); System explains itself (D-91). */
const OPTIONS: readonly { value: ThemePreference; hint?: string }[] = [
  { value: 'system', hint: 'Follows your phone' },
  { value: 'light' },
  { value: 'dark' },
];

type ThemeSheetProps = {
  visible: boolean;
  selected: ThemePreference;
  /** Called with the chosen option; the sheet closes itself first. */
  onSelect: (preference: ThemePreference) => void;
  onClose: () => void;
};

/** Theme → Light / Dark / System as a radio list in a sheet (§5.8, FR-SET-01). */
export function ThemeSheet({ visible, selected, onSelect, onClose }: ThemeSheetProps) {
  const { colors } = useTheme();

  return (
    <Sheet visible={visible} title="Theme" onClose={onClose}>
      <View accessibilityRole="radiogroup">
        {OPTIONS.map(({ value, hint }) => {
          const checked = value === selected;
          const label = THEME_LABELS[value];
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              accessibilityLabel={hint ? `${label}, ${hint}` : label}
              onPress={() => {
                onClose();
                onSelect(value);
              }}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Icon
                name={checked ? 'radio-button-on' : 'radio-button-off'}
                size={iconSize.nav}
                color={checked ? colors.primary : colors.textSecondary}
              />
              <View style={styles.text}>
                <AppText>{label}</AppText>
                {hint ? (
                  <AppText variant="caption" color="textSecondary">
                    {hint}
                  </AppText>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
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
  text: { flex: 1 },
});
