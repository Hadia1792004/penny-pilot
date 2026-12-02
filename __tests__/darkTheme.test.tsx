import { screen } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';

import { darkColors } from '@/theme';
import { renderApp } from '@/test/renderApp';

/** The whole app follows the phone's dark colour scheme (P1-09, automated part). */

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(() => 'dark'),
}));

// Rendering the full router is slow on a cold Jest cache.
jest.setTimeout(30_000);

const colorOf = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style).color;

describe('dark theme', () => {
  it('renders Home with the dark palette', async () => {
    await renderApp({ initialUrl: '/' });

    expect(colorOf('Penny-Pilot')).toBe(darkColors.textPrimary);
    expect(colorOf('Available balance')).toBe(darkColors.onPrimary);
    expect(StyleSheet.flatten(screen.getByLabelText('Add transaction').props.style)).toMatchObject({
      backgroundColor: darkColors.primary,
    });
  });

  it('renders stack screens with the dark palette', async () => {
    await renderApp({ initialUrl: '/about' });

    expect(colorOf('What Penny-Pilot does')).toBe(darkColors.textPrimary);
    expect(colorOf('Privacy policy')).toBe(darkColors.textPrimary);
    expect(colorOf('Opens in your browser')).toBe(darkColors.textSecondary);
  });
});
