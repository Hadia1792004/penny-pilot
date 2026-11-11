import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { elevation, iconSize, radius, size, spacing, useTheme } from '@/theme';

/** Floating Add button (§3.1): opens the Add Transaction modal. */
export function FloatingAddButton() {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add transaction"
      onPress={() => router.push('/transaction/new')}
      style={({ pressed }) => [
        styles.fab,
        { backgroundColor: pressed ? colors.primaryPressed : colors.primary },
      ]}
    >
      <Ionicons name="add" size={iconSize.nav + spacing.xs} color={colors.onPrimary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: size.fab,
    height: size.fab,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: elevation.fab,
  },
});
