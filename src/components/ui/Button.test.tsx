import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet, useColorScheme } from 'react-native';

import { touchEvent } from '@/test/press';
import { darkColors, lightColors, opacity, size, ThemeProvider } from '@/theme';

import { Button } from './Button';
import { IconButton } from './IconButton';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(() => 'light'),
}));

const button = (name: string) => screen.getByRole('button', { name });
const styleOf = (name: string) => StyleSheet.flatten(button(name).props.style);
const labelColor = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style).color;

describe('Button', () => {
  beforeEach(() => {
    jest.mocked(useColorScheme).mockReturnValue('light');
  });

  it('calls onPress and is at least 48 dp tall', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" onPress={onPress} />, { wrapper: ThemeProvider });

    await fireEvent.press(button('Save'));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(styleOf('Save').minHeight).toBe(size.buttonHeight);
  });

  it.each([
    ['primary', lightColors.primary, undefined, lightColors.onPrimary],
    ['secondary', 'transparent', lightColors.primary, lightColors.primary],
    ['ghost', 'transparent', undefined, lightColors.primary],
    ['destructive', lightColors.error, undefined, lightColors.onPrimary],
  ] as const)('%s variant colours (§3.1)', async (variant, background, border, text) => {
    await render(<Button label="Go" variant={variant} onPress={jest.fn()} />, {
      wrapper: ThemeProvider,
    });

    expect(styleOf('Go').backgroundColor).toBe(background);
    expect(styleOf('Go').borderColor).toBe(border);
    expect(labelColor('Go')).toBe(text);
  });

  it('keeps the destructive label readable in the dark theme (D-48)', async () => {
    jest.mocked(useColorScheme).mockReturnValue('dark');
    await render(<Button label="Delete" variant="destructive" onPress={jest.fn()} />, {
      wrapper: ThemeProvider,
    });

    expect(styleOf('Delete').backgroundColor).toBe(darkColors.error);
    expect(labelColor('Delete')).toBe(darkColors.onPrimary);
  });

  it('uses primaryPressed while a primary button is pressed', async () => {
    await render(<Button label="Save" onPress={jest.fn()} />, { wrapper: ThemeProvider });

    await fireEvent(button('Save'), 'responderGrant', touchEvent());
    expect(styleOf('Save').backgroundColor).toBe(lightColors.primaryPressed);

    await fireEvent(button('Save'), 'responderRelease', touchEvent());
    await waitFor(() => expect(styleOf('Save').backgroundColor).toBe(lightColors.primary));
  });

  it('dims other variants to 0.85 while pressed (§2.6)', async () => {
    await render(<Button label="Cancel" variant="secondary" onPress={jest.fn()} />, {
      wrapper: ThemeProvider,
    });

    await fireEvent(button('Cancel'), 'responderGrant', touchEvent());
    expect(styleOf('Cancel').opacity).toBe(opacity.pressed);
  });

  it('is 40 % opaque, announced as disabled and not pressable when disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" disabled onPress={onPress} />, { wrapper: ThemeProvider });

    await fireEvent.press(button('Save'));

    expect(onPress).not.toHaveBeenCalled();
    expect(styleOf('Save').opacity).toBe(opacity.disabled);
    expect(button('Save')).toBeDisabled();
    expect(button('Save').props.focusable).toBe(false);
  });

  it('shows a spinner instead of the label while loading, and cannot be pressed', async () => {
    const onPress = jest.fn();
    await render(<Button label="Save" loading onPress={onPress} />, { wrapper: ThemeProvider });

    await fireEvent.press(button('Save'));

    expect(onPress).not.toHaveBeenCalled();
    expect(screen.queryByText('Save')).toBeNull();
    expect(button('Save')).toBeBusy();
    expect(button('Save')).toBeDisabled();
    // Loading is not the faded disabled look.
    expect(styleOf('Save').opacity).toBeUndefined();
  });
});

describe('IconButton', () => {
  it('has a 48 × 48 dp touch area, a spoken label and calls onPress', async () => {
    const onPress = jest.fn();
    await render(<IconButton icon="close" accessibilityLabel="Close" onPress={onPress} />, {
      wrapper: ThemeProvider,
    });

    await fireEvent.press(button('Close'));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(styleOf('Close')).toMatchObject({ width: 48, height: 48 });
  });

  it('is disabled at 40 % opacity', async () => {
    const onPress = jest.fn();
    await render(
      <IconButton icon="trash-outline" accessibilityLabel="Delete" onPress={onPress} disabled />,
      {
        wrapper: ThemeProvider,
      },
    );

    await fireEvent.press(button('Delete'));

    expect(onPress).not.toHaveBeenCalled();
    expect(styleOf('Delete').opacity).toBe(opacity.disabled);
  });
});

describe('IconButton badge (§5.5, D-66)', () => {
  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)(
    'shows the count on primary in the %s theme and adds it to the label',
    async (scheme, colors) => {
      jest.mocked(useColorScheme).mockReturnValue(scheme);
      await render(
        <IconButton
          icon="options-outline"
          accessibilityLabel="Filter and sort"
          badge={2}
          onPress={jest.fn()}
        />,
        { wrapper: ThemeProvider },
      );

      expect(button('Filter and sort, 2 active')).toBeOnTheScreen();
      const count = screen.getByText('2');
      expect(labelColor('2')).toBe(colors.onPrimary);
      expect(StyleSheet.flatten(count.parent?.props.style).backgroundColor).toBe(colors.primary);
    },
  );

  it('shows no badge and a plain label for 0', async () => {
    jest.mocked(useColorScheme).mockReturnValue('light');
    await render(
      <IconButton
        icon="options-outline"
        accessibilityLabel="Filter and sort"
        onPress={jest.fn()}
      />,
      { wrapper: ThemeProvider },
    );

    expect(button('Filter and sort')).toBeOnTheScreen();
    expect(screen.queryByText('0')).toBeNull();
  });
});
