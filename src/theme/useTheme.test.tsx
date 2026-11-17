import { act, render, renderHook, screen } from '@testing-library/react-native';
import { Appearance, StyleSheet, useColorScheme } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';

import { darkCategoryColors, darkColors, lightCategoryColors, lightColors } from './colors';
import { ThemeProvider } from './ThemeProvider';
import { getTheme, useTheme, useThemePreference } from './useTheme';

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

describe('theme preference (FR-SET-01, D-91)', () => {
  const useBoth = () => ({ theme: useTheme(), preference: useThemePreference() });

  it('starts as System and follows the phone', async () => {
    mockColorScheme.mockReturnValue('dark');
    const { result } = await renderHook(useBoth, { wrapper: ThemeProvider });

    expect(result.current.preference.preference).toBe('system');
    expect(result.current.theme).toBe(getTheme('dark'));
  });

  it.each([
    ['light', 'dark'],
    ['dark', 'light'],
  ] as const)('%s overrides the phone scheme %s', async (choice, phone) => {
    mockColorScheme.mockReturnValue(phone);
    const { result, rerender } = await renderHook(useBoth, { wrapper: ThemeProvider });

    await act(async () => {
      result.current.preference.applyPreference(choice);
    });
    expect(result.current.theme).toBe(getTheme(choice));

    // A later change of the phone's scheme does not matter while Light or Dark is chosen.
    mockColorScheme.mockReturnValue(choice);
    await rerender({});
    mockColorScheme.mockReturnValue(phone);
    await rerender({});
    expect(result.current.theme).toBe(getTheme(choice));
  });

  it('going back to System follows the phone again', async () => {
    mockColorScheme.mockReturnValue('light');
    const { result } = await renderHook(useBoth, { wrapper: ThemeProvider });

    await act(async () => {
      result.current.preference.applyPreference('dark');
    });
    await act(async () => {
      result.current.preference.applyPreference('system');
    });

    expect(result.current.preference.preference).toBe('system');
    expect(result.current.theme).toBe(getTheme('light'));
  });

  it("sets the app's native colour scheme too, and resets it for System", async () => {
    const setColorScheme = jest.spyOn(Appearance, 'setColorScheme');
    mockColorScheme.mockReturnValue('light');
    const { result } = await renderHook(useBoth, { wrapper: ThemeProvider });
    expect(setColorScheme).toHaveBeenLastCalledWith('auto');

    await act(async () => {
      result.current.preference.applyPreference('dark');
    });
    expect(setColorScheme).toHaveBeenLastCalledWith('dark');

    await act(async () => {
      result.current.preference.applyPreference('system');
    });
    expect(setColorScheme).toHaveBeenLastCalledWith('auto');
    setColorScheme.mockRestore();
  });

  it('useThemePreference throws a clear error outside ThemeProvider', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    await expect(renderHook(() => useThemePreference())).rejects.toThrow(
      'useThemePreference() must be used inside <ThemeProvider>.',
    );
    consoleError.mockRestore();
  });
});
