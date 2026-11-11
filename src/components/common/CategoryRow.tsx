import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Icon, type IconName } from '@/components/ui/Icon';
import {
  iconSize,
  opacity,
  radius,
  size,
  spacing,
  useTheme,
  type CategoryColorToken,
} from '@/theme';

import { CategoryIcon } from './CategoryIcon';

type CategoryRowProps = {
  name: string;
  icon: IconName;
  color: CategoryColorToken;
  /** Shows the "Default" tag (§5.9). */
  isDefault?: boolean;
  onPress: () => void;
};

/** Row in Manage Categories: tile · name · "Default" tag · chevron (§5.9). */
export function CategoryRow({ name, icon, color, isDefault = false, onPress }: CategoryRowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isDefault ? `${name}, default category` : name}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <CategoryIcon icon={icon} color={color} />
      <AppText style={styles.name}>{name}</AppText>
      {isDefault ? (
        <View style={[styles.tag, { backgroundColor: colors.surfaceAlt }]}>
          <AppText variant="caption" color="textSecondary">
            Default
          </AppText>
        </View>
      ) : null}
      <Icon name="chevron-forward" size={iconSize.tile} color={colors.textMuted} />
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
  name: { flex: 1 },
  tag: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
});
