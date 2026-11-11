import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { toNavigationTheme, typography, useTheme } from '@/theme';

// Keeps the tabs underneath any screen opened directly (e.g. a deep link to a modal),
// so Back always returns to the app instead of exiting.
export const unstable_settings = { anchor: '(tabs)' };

/** Root stack: the tab navigator plus modal and pushed screens (UI_UX_AND_BRANDING.md §4). */
export default function RootLayout() {
  const theme = useTheme();

  return (
    <ThemeProvider value={toNavigationTheme(theme)}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerTitleStyle: { fontSize: typography.title.fontSize, fontWeight: '600' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="transaction/new"
          options={{ title: 'New transaction', presentation: 'modal' }}
        />
        <Stack.Screen name="transaction/[id]" options={{ title: 'Edit transaction' }} />
        <Stack.Screen name="categories/index" options={{ title: 'Manage categories' }} />
        <Stack.Screen name="categories/new" options={{ title: 'New category' }} />
        <Stack.Screen name="categories/[id]" options={{ title: 'Edit category' }} />
        <Stack.Screen name="about" options={{ title: 'About Hisaab' }} />
        <Stack.Screen name="+not-found" options={{ title: 'Not found' }} />
      </Stack>
    </ThemeProvider>
  );
}
