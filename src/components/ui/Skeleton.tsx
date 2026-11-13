import { StyleSheet, View, type DimensionValue } from 'react-native';

import { radius, useTheme } from '@/theme';

type SkeletonProps = {
  /** Height of the block in dp. */
  height: number;
  width?: DimensionValue;
};

/**
 * Loading placeholder (UI_UX_AND_BRANDING.md §3.5): a block in `surfaceAlt` shown instead of
 * figures that are not loaded yet, so the screen is never blank and never shows wrong numbers.
 * Decorative: the screen announces "Loading" once for the whole area.
 */
export function Skeleton({ height, width = '100%' }: SkeletonProps) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.block, { height, width, backgroundColor: colors.surfaceAlt }]}
    />
  );
}

const styles = StyleSheet.create({
  block: { borderRadius: radius.md },
});
