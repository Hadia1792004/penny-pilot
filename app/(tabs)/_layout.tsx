import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Platform, useWindowDimensions, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui';
import { TAB_LABEL_MAX_FONT_SCALE, tabBarContentHeight } from '@/lib/fontScale';
import { iconSize, typography, useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Outline icon when inactive, filled when active (§2.5, §4.1). */
function tabIcon(outline: IconName, filled: IconName) {
  function TabIcon({ focused }: { focused: boolean }) {
    const { colors } = useTheme();
    return (
      <Ionicons
        name={focused ? filled : outline}
        size={iconSize.nav}
        color={focused ? colors.primary : colors.textMuted}
      />
    );
  }
  return TabIcon;
}

/**
 * Tab label (§4.1): grows with the font size up to 1.5×, where "Transactions" still fits its tab
 * (D-124); TalkBack reads the tab's name as before.
 */
function TabLabel({ color, children }: { color: ColorValue; children: string }) {
  return (
    <AppText
      variant="label"
      numberOfLines={1}
      maxFontSizeMultiplier={TAB_LABEL_MAX_FONT_SCALE}
      style={{ color }}
    >
      {children}
    </AppText>
  );
}

const TAB_COUNT = 5;

/**
 * The navigator names a tab "Home, tab, 1 of 5" only for a text label, and only on iOS; with the
 * label component above it would not, so the same name is given here. Android (TalkBack) reads
 * the label as before.
 */
function tabAccessibilityLabel(title: string, index: number): string | undefined {
  return Platform.OS === 'ios' ? `${title}, tab, ${index + 1} of ${TAB_COUNT}` : undefined;
}

/** The five bottom tabs from decision D-04. */
export default function TabLayout() {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // The navigator's own height is fixed; at large font sizes the label would be cut off (D-124).
  const height =
    tabBarContentHeight(fontScale, iconSize.nav, typography.label.lineHeight) + insets.bottom;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height },
        tabBarLabel: TabLabel,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarAccessibilityLabel: tabAccessibilityLabel('Home', 0),
          tabBarIcon: tabIcon('home-outline', 'home'),
        }}
      />
      <Tabs.Screen
        name="transactions"
        options={{
          title: 'Transactions',
          tabBarAccessibilityLabel: tabAccessibilityLabel('Transactions', 1),
          tabBarIcon: tabIcon('list-outline', 'list'),
        }}
      />
      <Tabs.Screen
        name="budgets"
        options={{
          title: 'Budgets',
          tabBarAccessibilityLabel: tabAccessibilityLabel('Budgets', 2),
          tabBarIcon: tabIcon('pie-chart-outline', 'pie-chart'),
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'Reports',
          tabBarAccessibilityLabel: tabAccessibilityLabel('Reports', 3),
          tabBarIcon: tabIcon('bar-chart-outline', 'bar-chart'),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarAccessibilityLabel: tabAccessibilityLabel('Settings', 4),
          tabBarIcon: tabIcon('settings-outline', 'settings'),
        }}
      />
    </Tabs>
  );
}
