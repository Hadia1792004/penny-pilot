import type { ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { getTheme, ThemeContext } from './useTheme';

/**
 * Provides the active theme to `useTheme()` (APP_ARCHITECTURE.md §8).
 * Follows the phone's colour scheme for now; the saved Light / Dark / System preference (D-11)
 * is added in Phase 7.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = getTheme(useColorScheme() === 'dark' ? 'dark' : 'light');
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}
