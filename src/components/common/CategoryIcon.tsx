import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/Icon';
import {
  iconSize,
  opacity,
  radius,
  size,
  useTheme,
  withOpacity,
  type CategoryColorToken,
} from '@/theme';

type CategoryIconProps = {
  icon: IconName;
  color: CategoryColorToken;
};

/**
 * 40 × 40 dp category tile: icon in the category colour on a 15 % tint of it (§2.5).
 * Decorative — it is always shown next to the category name, which TalkBack reads (D-38).
 */
export function CategoryIcon({ icon, color }: CategoryIconProps) {
  const { categoryColors } = useTheme();
  const hex = categoryColors[color];
  return (
    <View
      style={[styles.tile, { backgroundColor: withOpacity(hex, opacity.categoryTint) }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Icon name={icon} size={iconSize.tile} color={hex} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: size.categoryTile,
    height: size.categoryTile,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
