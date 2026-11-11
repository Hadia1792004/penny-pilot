import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing, useTheme } from '@/theme';

import { AppText } from './AppText';

type ScreenProps = {
  /** Large screen title. Omit on stack screens that already show a navigation header. */
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Rendered above the scroll view, e.g. the floating Add button. */
  overlay?: ReactNode;
};

/**
 * Standard screen layout: themed background, safe-area top inset (when the screen draws its
 * own title) and the horizontal padding from the design spec.
 */
export function Screen({ title, subtitle, children, overlay }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          title ? { paddingTop: insets.top + spacing.lg } : null,
        ]}
      >
        {title ? (
          <View style={styles.header}>
            <AppText variant="h1" accessibilityRole="header">
              {title}
            </AppText>
            {subtitle ? (
              <AppText variant="label" color="textSecondary">
                {subtitle}
              </AppText>
            ) : null}
          </View>
        ) : null}
        {children}
      </ScrollView>
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    // Leaves room for the floating Add button above the tab bar.
    paddingBottom: spacing.xxxl + spacing.xxl,
    gap: spacing.md,
  },
  header: { gap: spacing.xxs, marginBottom: spacing.sm },
});
