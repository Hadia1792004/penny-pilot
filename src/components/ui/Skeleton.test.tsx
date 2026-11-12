import { render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { darkColors, lightColors, ThemeProvider } from '@/theme';

import { Skeleton } from './Skeleton';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(() => 'light'),
}));

const useColorScheme = jest.requireMock<{ default: jest.Mock }>(
  'react-native/Libraries/Utilities/useColorScheme',
).default;

describe('Skeleton (§3.5)', () => {
  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)(
    'is a surfaceAlt block in the %s theme, hidden from TalkBack',
    async (scheme, colors) => {
      useColorScheme.mockReturnValue(scheme);
      const view = await render(<Skeleton height={64} width={120} />, { wrapper: ThemeProvider });

      const block = view.root;
      expect(StyleSheet.flatten(block?.props.style)).toMatchObject({
        height: 64,
        width: 120,
        backgroundColor: colors.surfaceAlt,
      });
      expect(block?.props.importantForAccessibility).toBe('no-hide-descendants');
    },
  );

  it('fills the width by default', async () => {
    const view = await render(<Skeleton height={20} />, { wrapper: ThemeProvider });

    expect(StyleSheet.flatten(view.root?.props.style).width).toBe('100%');
  });
});
