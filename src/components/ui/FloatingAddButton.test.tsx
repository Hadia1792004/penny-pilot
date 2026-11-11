import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { lightColors, ThemeProvider } from '@/theme';

import { FloatingAddButton } from './FloatingAddButton';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

/** Minimal touch event for Pressable's responder handlers (what a real finger press sends). */
function touchEvent() {
  return {
    persist: () => {},
    currentTarget: { measure: () => {} },
    nativeEvent: { touches: [], changedTouches: [], pageX: 0, pageY: 0, timestamp: Date.now() },
  };
}

describe('FloatingAddButton', () => {
  const button = () => screen.getByRole('button', { name: 'Add transaction' });
  const background = () => StyleSheet.flatten(button().props.style).backgroundColor;

  it('is labelled for screen readers and meets the 48 dp touch target', async () => {
    await render(<FloatingAddButton />, { wrapper: ThemeProvider });

    const style = StyleSheet.flatten(button().props.style);
    expect(style.width).toBeGreaterThanOrEqual(48);
    expect(style.height).toBeGreaterThanOrEqual(48);
  });

  it('opens the Add Transaction modal', async () => {
    await render(<FloatingAddButton />, { wrapper: ThemeProvider });

    await fireEvent.press(button());

    expect(router.push).toHaveBeenCalledWith('/transaction/new');
  });

  it('uses the pressed primary colour while pressed', async () => {
    await render(<FloatingAddButton />, { wrapper: ThemeProvider });
    expect(background()).toBe(lightColors.primary);

    await fireEvent(button(), 'responderGrant', touchEvent());
    expect(background()).toBe(lightColors.primaryPressed);

    await fireEvent(button(), 'responderRelease', touchEvent());
    // Pressable keeps the pressed state for its minimum press duration (130 ms) after release.
    await waitFor(() => expect(background()).toBe(lightColors.primary));
  });
});
