import { createContext, useContext } from 'react';

import {
  darkCategoryColors,
  darkColors,
  lightCategoryColors,
  lightColors,
  type CategoryColors,
  type ColorTokens,
} from './colors';

export type ColorScheme = 'light' | 'dark';

export type Theme = {
  scheme: ColorScheme;
  colors: ColorTokens;
  categoryColors: CategoryColors;
};

// One object per scheme, so the provider's value only changes when the scheme does.
const THEMES: Record<ColorScheme, Theme> = {
  light: { scheme: 'light', colors: lightColors, categoryColors: lightCategoryColors },
  dark: { scheme: 'dark', colors: darkColors, categoryColors: darkCategoryColors },
};

export function getTheme(scheme: ColorScheme): Theme {
  return THEMES[scheme];
}

export const ThemeContext = createContext<Theme | null>(null);

/** Active theme, provided by `ThemeProvider` at the root of the app. */
export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme() must be used inside <ThemeProvider>.');
  }
  return theme;
}
