import { render, renderHook, screen } from '@testing-library/react-native';
import { StyleSheet, useColorScheme } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';

import { darkCategoryColors, darkColors, lightCategoryColors, lightColors } from './colors';
import { ThemeProvider } from './ThemeProvider';
import { getTheme, useTheme } from './useTheme';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockColorScheme = jest.mocked(useColorScheme);

describe('getTheme', () => {
  it('returns the light and dark palettes, including category colours', () => {
    expect(getTheme('light')).toEqual({
      scheme: 'light',
      colors: lightColors,
      categoryColors: lightCategoryColors,
    });
    expect(getTheme('dark')).toEqual({
      scheme: 'dark',
      colors: darkColors,
      categoryColors: darkCategoryColors,
    });
  });

  it('returns the same object each time, so the provider value only changes with the scheme', () => {
    expect(getTheme('light')).toBe(getTheme('light'));
    expect(getTheme('dark')).toBe(getTheme('dark'));
  });
});

describe('useTheme', () => {
  it('throws a clear error outside ThemeProvider', async () => {
    // React logs the thrown render error; keep the test output clean.
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    await expect(renderHook(() => useTheme())).rejects.toThrow(
      'useTheme() must be used inside <ThemeProvider>.',
    );
    consoleError.mockRestore();
  });
});

describe('ThemeProvider', () => {
  it.each([
    ['dark', 'dark'],
    ['light', 'light'],
    // No preference reported by the phone: fall back to light.
    [null, 'light'],
  ] as const)('follows the phone colour scheme %p → %s', async (system, expected) => {
    mockColorScheme.mockReturnValue(system);

    const { result } = await renderHook(() => useTheme(), { wrapper: ThemeProvider });

    expect(result.current).toBe(getTheme(expected));
  });

  it('switches theme when the phone changes colour scheme', async () => {
    mockColorScheme.mockReturnValue('light');
    const { result, rerender } = await renderHook(() => useTheme(), { wrapper: ThemeProvider });
    expect(result.current.scheme).toBe('light');

    mockColorScheme.mockReturnValue('dark');
    await rerender({});

    expect(result.current).toBe(getTheme('dark'));
  });
});

describe('components in dark mode', () => {
  beforeEach(() => {
    mockColorScheme.mockReturnValue('dark');
  });

  it('AppText uses the dark text colour', async () => {
    await render(<AppText>Balance</AppText>, { wrapper: ThemeProvider });

    expect(StyleSheet.flatten(screen.getByText('Balance').props.style).color).toBe(
      darkColors.textPrimary,
    );
  });

  it('Card uses the dark surface and border colours', async () => {
    await render(<Card testID="card" />, { wrapper: ThemeProvider });

    const style = StyleSheet.flatten(screen.getByTestId('card').props.style);
    expect(style.backgroundColor).toBe(darkColors.surface);
    expect(style.borderColor).toBe(darkColors.border);
  });
});
