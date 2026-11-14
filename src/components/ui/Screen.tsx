import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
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
  /** Shown at the right of the title, e.g. the Transactions filter button. */
  headerAction?: ReactNode;
  /** Dashboard spacing: 20 dp side padding instead of 16 (§2.3). */
  dashboard?: boolean;
  /** Pinned below the scrolling content, e.g. a Save button that stays above the keyboard. */
  footer?: ReactNode;
  /** Pull to refresh (§5.3): called when the user pulls the content down. */
  onRefresh?: () => void;
  /** Shows the pull-to-refresh spinner while true. */
  refreshing?: boolean;
  /**
   * `false`: the content is not wrapped in a scroll view and fills the screen, so a long list
   * can scroll and virtualise itself (APP_ARCHITECTURE.md §9, Transactions). Default `true`.
   */
  scrollable?: boolean;
};

/**
 * Standard screen layout: themed background, safe-area top inset (when the screen draws its
 * own title) and the horizontal padding from the design spec.
 */
export function Screen({
  title,
  subtitle,
  children,
  overlay,
  headerAction,
  dashboard = false,
  footer,
  onRefresh,
  refreshing = false,
  scrollable = true,
}: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const contentStyle = [
    styles.content,
    dashboard ? styles.dashboard : null,
    title ? { paddingTop: insets.top + spacing.lg } : null,
    footer ? styles.withFooter : null,
  ];
  const header = title ? (
    <View style={styles.header}>
      <View style={styles.titles}>
        <AppText variant="h1" accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="label" color="textSecondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {headerAction}
    </View>
  ) : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {scrollable ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[colors.primary]}
                progressBackgroundColor={colors.surface}
              />
            ) : undefined
          }
          contentContainerStyle={contentStyle}
        >
          {header}
          {children}
        </ScrollView>
      ) : (
        // The list inside leaves its own room for the floating Add button.
        <View style={[contentStyle, styles.fixed]}>
          {header}
          {children}
        </View>
      )}
      {footer ? (
        <View
          style={[
            styles.footer,
            { borderTopColor: colors.border, paddingBottom: insets.bottom + spacing.md },
          ]}
        >
          {footer}
        </View>
      ) : null}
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
  fixed: { flex: 1, paddingBottom: 0 },
  dashboard: { paddingHorizontal: spacing.lg + spacing.xs },
  withFooter: { paddingBottom: spacing.lg },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  titles: { flex: 1, gap: spacing.xxs },
});
