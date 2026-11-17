import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet, useColorScheme } from 'react-native';

import { darkColors, lightColors } from '@/theme';
import { AppProviders } from '@/test/providers';

import { ThemeSheet } from './ThemeSheet';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(() => 'light'),
}));

const mockColorScheme = jest.mocked(useColorScheme);

/** The radio-list theme sheet (UI_UX_AND_BRANDING.md §5.8, FR-SET-01, D-91). */
describe('ThemeSheet', () => {
  const renderSheet = (selected: 'system' | 'light' | 'dark' = 'system') => {
    const onSelect = jest.fn();
    const onClose = jest.fn();
    return render(
      <ThemeSheet visible selected={selected} onSelect={onSelect} onClose={onClose} />,
      { wrapper: AppProviders },
    ).then(() => ({ onSelect, onClose }));
  };

  it('lists System, Light and Dark as radio buttons, System first with its hint', async () => {
    await renderSheet();

    expect(screen.getByRole('header', { name: 'Theme' })).toBeOnTheScreen();
    const radios = screen.getAllByRole('radio');
    expect(radios.map((radio) => radio.props.accessibilityLabel)).toEqual([
      'System, Follows your phone',
      'Light',
      'Dark',
    ]);
    expect(screen.getByText('Follows your phone')).toBeOnTheScreen();
  });

  it('marks only the selected option as checked', async () => {
    await renderSheet('dark');

    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Light' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'System, Follows your phone' })).not.toBeChecked();
  });

  it('closes and reports the chosen option', async () => {
    const { onSelect, onClose } = await renderSheet();

    await act(async () => {
      await fireEvent.press(screen.getByRole('radio', { name: 'Light' }));
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('light');
  });

  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)(
    'draws the checked radio in the primary colour (%s theme)',
    async (scheme, colors) => {
      mockColorScheme.mockReturnValue(scheme);
      await renderSheet('light');

      // The icon is the radio's only text besides its label.
      const iconColor = (name: string, label: string) => {
        const texts = within(screen.getByRole('radio', { name })).getAllByText(/.+/, {
          includeHiddenElements: true,
        });
        const icon = texts.find((text) => text.props.children !== label);
        return StyleSheet.flatten(icon?.props.style).color;
      };
      expect(iconColor('Light', 'Light')).toBe(colors.primary);
      expect(iconColor('Dark', 'Dark')).toBe(colors.textSecondary);
    },
  );
});
