import { DarkTheme, DefaultTheme } from 'expo-router';

import { toNavigationTheme } from './navigationTheme';
import { fontFamily } from './tokens';
import { getTheme } from './useTheme';

describe('toNavigationTheme', () => {
  it.each([
    ['light', DefaultTheme],
    ['dark', DarkTheme],
  ] as const)('maps the %s theme onto the matching navigation base theme', (scheme, base) => {
    const { colors } = getTheme(scheme);

    const result = toNavigationTheme(getTheme(scheme));

    expect(result.dark).toBe(base.dark);
    expect(result.colors).toEqual({
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.textPrimary,
      border: colors.border,
      notification: colors.error,
    });
  });

  it('uses the Inter family for each navigation font weight, with fontWeight left normal', () => {
    expect(toNavigationTheme(getTheme('light')).fonts).toEqual({
      regular: { fontFamily: fontFamily.regular, fontWeight: 'normal' },
      medium: { fontFamily: fontFamily.medium, fontWeight: 'normal' },
      bold: { fontFamily: fontFamily.semiBold, fontWeight: 'normal' },
      heavy: { fontFamily: fontFamily.bold, fontWeight: 'normal' },
    });
  });
});
