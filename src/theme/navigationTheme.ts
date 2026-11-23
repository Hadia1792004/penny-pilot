import { DarkTheme, DefaultTheme, type Theme as NavigationTheme } from 'expo-router';

import { fontFamily } from './tokens';
import type { Theme } from './useTheme';

// Inter families carry their own weight, so fontWeight stays 'normal' (see tokens.ts).
const fonts: NavigationTheme['fonts'] = {
  regular: { fontFamily: fontFamily.regular, fontWeight: 'normal' },
  medium: { fontFamily: fontFamily.medium, fontWeight: 'normal' },
  bold: { fontFamily: fontFamily.semiBold, fontWeight: 'normal' },
  heavy: { fontFamily: fontFamily.bold, fontWeight: 'normal' },
};

/** Maps the colour tokens onto the navigation library's theme (headers, tab bar, backgrounds). */
export function toNavigationTheme({ scheme, colors }: Theme): NavigationTheme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    fonts,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.textPrimary,
      border: colors.border,
      notification: colors.error,
    },
  };
}
