import { useColorScheme } from 'react-native';

import { darkColors, lightColors, type ColorTokens } from './colors';

export type ColorScheme = 'light' | 'dark';

export type Theme = {
  scheme: ColorScheme;
  colors: ColorTokens;
};

export function getTheme(scheme: ColorScheme): Theme {
  return { scheme, colors: scheme === 'dark' ? darkColors : lightColors };
}

/**
 * Active theme. Follows the phone's colour scheme for now; the saved
 * Light / Dark / System preference (D-11) is added with ThemeProvider in Phase 7.
 */
export function useTheme(): Theme {
  return getTheme(useColorScheme() === 'dark' ? 'dark' : 'light');
}
