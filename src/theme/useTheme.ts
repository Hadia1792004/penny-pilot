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

/** The user's choice (D-11): follow the phone, or always light or dark. */
export type ThemePreference = 'system' | ColorScheme;

export type ThemePreferenceValue = {
  preference: ThemePreference;
  /** Applies a preference at once; saving it is the settings feature's job. */
  applyPreference: (preference: ThemePreference) => void;
};

export const ThemeContext = createContext<Theme | null>(null);
export const ThemePreferenceContext = createContext<ThemePreferenceValue | null>(null);

/** Active theme, provided by `ThemeProvider` at the root of the app. */
export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme() must be used inside <ThemeProvider>.');
  }
  return theme;
}

/** The active theme preference and a way to apply another one. */
export function useThemePreference(): ThemePreferenceValue {
  const value = useContext(ThemePreferenceContext);
  if (!value) {
    throw new Error('useThemePreference() must be used inside <ThemeProvider>.');
  }
  return value;
}
