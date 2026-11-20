import { useFonts } from 'expo-font';
import { ThemeProvider as NavigationThemeProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AuthProvider } from '@/providers/AuthProvider';
import { DatabaseProvider } from '@/providers/DatabaseProvider';
import { DataVersionProvider } from '@/providers/DataVersionProvider';
import { OnboardingProvider, useOnboarding } from '@/providers/OnboardingProvider';
import { SyncProvider } from '@/providers/SyncProvider';
import { ThemeSettingProvider } from '@/providers/ThemeSettingProvider';
import { ToastProvider } from '@/providers/ToastProvider';
import { fontAssets, ThemeProvider, toNavigationTheme, typography, useTheme } from '@/theme';

// Keeps the tabs underneath any screen opened directly (e.g. a deep link to a modal),
// so Back always returns to the app instead of exiting.
export const unstable_settings = { anchor: '(tabs)' };

// Keep the native splash visible until the fonts, the database and the onboarding flag are
// ready (§5.1, APP_ARCHITECTURE.md §3.1).
SplashScreen.preventAutoHideAsync();

function hideSplash() {
  void SplashScreen.hideAsync();
}

/** On a database error its error view replaces the app at once; when ready, wait for onboarding. */
function hideSplashOnDatabaseError(status: 'ready' | 'error') {
  if (status === 'error') hideSplash();
}

/**
 * Root layout: loads the fonts, opens the database and reads the saved theme and the onboarding
 * flag (APP_ARCHITECTURE.md §3.1), then provides the theme, database and toasts to the whole app.
 */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  // If the fonts fail to load, continue with the platform font rather than block the app.
  const fontsReady = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (fontError && __DEV__) {
      console.error('Inter fonts failed to load; using the platform font.', fontError);
    }
  }, [fontError]);

  if (!fontsReady) {
    return null;
  }

  return (
    <ThemeProvider>
      <DatabaseProvider onSettled={hideSplashOnDatabaseError}>
        <ThemeSettingProvider>
          <OnboardingProvider onReady={hideSplash}>
            <DataVersionProvider>
              <AuthProvider>
                <SyncProvider>
                  <ToastProvider>
                    <RootStack />
                  </ToastProvider>
                </SyncProvider>
              </AuthProvider>
            </DataVersionProvider>
          </OnboardingProvider>
        </ThemeSettingProvider>
      </DatabaseProvider>
    </ThemeProvider>
  );
}

/**
 * Root stack: the tab navigator plus modal and pushed screens (UI_UX_AND_BRANDING.md §4). Until
 * Get Started is tapped only Welcome is reachable; afterwards Welcome is not (D-58), so a link to
 * it opens Home and Back never returns to it.
 */
function RootStack() {
  const theme = useTheme();
  const { complete } = useOnboarding();

  return (
    <NavigationThemeProvider value={toNavigationTheme(theme)}>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerTitleStyle: {
            fontSize: typography.title.fontSize,
            fontFamily: typography.title.fontFamily,
          },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Protected guard={complete} redirectTo="/welcome">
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
          <Stack.Screen name="account" options={{ title: 'Account' }} />
          <Stack.Screen name="account-delete" options={{ title: 'Delete account' }} />
          {/* Development only: the screen itself also redirects in a release build. */}
          <Stack.Screen name="diagnostics" options={{ title: 'Diagnostics' }} />
        </Stack.Protected>
        <Stack.Protected guard={!complete}>
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Screen name="+not-found" options={{ title: 'Not found' }} />
      </Stack>
    </NavigationThemeProvider>
  );
}
