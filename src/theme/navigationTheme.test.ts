import { DarkTheme, DefaultTheme } from 'expo-router';

import { toNavigationTheme } from './navigationTheme';
import { getTheme } from './useTheme';

describe('toNavigationTheme', () => {
  it.each([
    ['light', DefaultTheme],
    ['dark', DarkTheme],
  ] as const)('maps the %s theme onto the matching navigation base theme', (scheme, base) => {
    const { colors } = getTheme(scheme);

    const result = toNavigationTheme(getTheme(scheme));

    expect(result.dark).toBe(base.dark);
    expect(result.fonts).toBe(base.fonts);
    expect(result.colors).toEqual({
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.textPrimary,
      border: colors.border,
      notification: colors.error,
    });
  });
});
