import { render, renderHook, screen } from '@testing-library/react-native';
import { StyleSheet, useColorScheme } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';

import { darkColors, lightColors } from './colors';
import { getTheme, useTheme } from './useTheme';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockColorScheme = jest.mocked(useColorScheme);

describe('getTheme', () => {
  it('returns the light palette for "light" and the dark palette for "dark"', () => {
    expect(getTheme('light')).toEqual({ scheme: 'light', colors: lightColors });
    expect(getTheme('dark')).toEqual({ scheme: 'dark', colors: darkColors });
  });
});

describe('useTheme', () => {
  it.each([
    ['dark', 'dark'],
    ['light', 'light'],
    // No preference reported by the phone: fall back to light.
    [null, 'light'],
  ] as const)('follows the phone colour scheme %p → %s', async (system, expected) => {
    mockColorScheme.mockReturnValue(system);

    const { result } = await renderHook(() => useTheme());

    expect(result.current).toEqual(getTheme(expected));
  });
});

describe('components in dark mode', () => {
  beforeEach(() => {
    mockColorScheme.mockReturnValue('dark');
  });

  it('AppText uses the dark text colour', async () => {
    await render(<AppText>Balance</AppText>);

    expect(StyleSheet.flatten(screen.getByText('Balance').props.style).color).toBe(
      darkColors.textPrimary,
    );
  });

  it('Card uses the dark surface and border colours', async () => {
    await render(<Card testID="card" />);

    const style = StyleSheet.flatten(screen.getByTestId('card').props.style);
    expect(style.backgroundColor).toBe(darkColors.surface);
    expect(style.borderColor).toBe(darkColors.border);
  });
});
