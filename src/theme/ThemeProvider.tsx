import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';

import { getTheme, ThemeContext, ThemePreferenceContext, type ThemePreference } from './useTheme';

/**
 * Provides the active theme to `useTheme()` (APP_ARCHITECTURE.md §8). The preference starts as
 * System (D-11) until the saved one is applied after the database opens (D-91); System follows
 * the phone's colour scheme, Light and Dark override it.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, applyPreference] = useState<ThemePreference>('system');
  const systemScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const theme = getTheme(preference === 'system' ? systemScheme : preference);

  // Native screens such as the date picker follow the same choice (D-91).
  useEffect(() => {
    Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
  }, [preference]);

  const preferenceValue = useMemo(() => ({ preference, applyPreference }), [preference]);

  return (
    <ThemePreferenceContext.Provider value={preferenceValue}>
      <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
    </ThemePreferenceContext.Provider>
  );
}
