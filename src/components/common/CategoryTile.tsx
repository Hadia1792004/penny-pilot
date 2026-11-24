import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import type { IconName } from '@/components/ui/Icon';
import { opacity, radius, size, spacing, useTheme, type CategoryColorToken } from '@/theme';

import { CategoryIcon } from './CategoryIcon';

type CategoryTileProps = {
  name: string;
  icon: IconName;
  color: CategoryColorToken;
  selected?: boolean;
  onPress?: () => void;
};

/**
 * Category choice in a grid (§5.4): the category tile with its name underneath, so the colour is
 * never the only cue (D-38). Selection is shown with a border as well as a tint.
 */
export function CategoryTile({ name, icon, color, selected = false, onPress }: CategoryTileProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        {
          borderColor: selected ? colors.primary : 'transparent',
          backgroundColor: selected ? colors.primarySoft : 'transparent',
        },
        pressed && styles.pressed,
      ]}
    >
      <CategoryIcon icon={icon} color={color} />
      {/* Android otherwise splits a long name mid-word ("Transportat|ion"); hyphenate instead.
          Three lines, so a long name still fits at large font sizes (D-124). */}
      <AppText
        variant="caption"
        numberOfLines={3}
        android_hyphenationFrequency="normal"
        style={styles.name}
      >
        {name}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: size.listRowMinHeight,
    padding: spacing.xs,
    borderRadius: radius.md,
    borderWidth: size.focusBorder,
  },
  pressed: { opacity: opacity.pressed },
  name: { textAlign: 'center' },
});
