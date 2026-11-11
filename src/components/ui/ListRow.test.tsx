import {
  fireEvent,
  isHiddenFromAccessibility,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { size, ThemeProvider } from '@/theme';

import { ListRow } from './ListRow';

/** Minimal touch event for Pressable's responder handlers (what a real finger press sends). */
function touchEvent() {
  return {
    persist: () => {},
    currentTarget: { measure: () => {} },
    nativeEvent: { touches: [], changedTouches: [], pageX: 0, pageY: 0, timestamp: Date.now() },
  };
}

describe('ListRow', () => {
  it('shows a read-only value without a button or chevron', async () => {
    await render(<ListRow icon="code-outline" label="Version" value="0.1.0" />, {
      wrapper: ThemeProvider,
    });

    expect(screen.getByText('Version')).toBeOnTheScreen();
    expect(screen.getByText('0.1.0')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
    // TalkBack reads the row as one item: "Version, 0.1.0".
    expect(screen.getByLabelText('Version, 0.1.0')).toBeOnTheScreen();
  });

  it.each([
    ['read-only', undefined],
    ['pressable', jest.fn()],
  ])('is at least 64 dp tall when %s (§2.3, D-43)', async (_kind, onPress) => {
    await render(<ListRow icon="code-outline" label="Version" onPress={onPress} />, {
      wrapper: ThemeProvider,
    });

    const row = screen.getByLabelText('Version');
    expect(StyleSheet.flatten(row.props.style).minHeight).toBe(size.listRowMinHeight);
    expect(size.listRowMinHeight).toBeGreaterThanOrEqual(64);
  });

  it('hides its decorative icons from TalkBack, so only the label is read (defect #10)', async () => {
    await render(
      <ListRow icon="pricetags-outline" label="Manage categories" onPress={jest.fn()} />,
      {
        wrapper: ThemeProvider,
      },
    );

    const row = screen.getByRole('button', { name: 'Manage categories' });
    const texts = within(row).getAllByText(/.+/, { includeHiddenElements: true });
    const icons = texts.filter((text) => text.props.children !== 'Manage categories');

    // The leading icon and the chevron.
    expect(icons).toHaveLength(2);
    for (const icon of icons) {
      expect(isHiddenFromAccessibility(icon)).toBe(true);
    }
    expect(isHiddenFromAccessibility(screen.getByText('Manage categories'))).toBe(false);
  });

  it('is a button that calls onPress', async () => {
    const onPress = jest.fn();
    await render(<ListRow icon="pricetags-outline" label="Manage categories" onPress={onPress} />, {
      wrapper: ThemeProvider,
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Manage categories' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('dims while pressed and restores on release', async () => {
    await render(
      <ListRow icon="pricetags-outline" label="Manage categories" onPress={jest.fn()} />,
      { wrapper: ThemeProvider },
    );
    const row = () => screen.getByRole('button', { name: 'Manage categories' });
    const opacity = () => StyleSheet.flatten(row().props.style).opacity;

    expect(opacity()).toBeUndefined();

    await fireEvent(row(), 'responderGrant', touchEvent());
    expect(opacity()).toBe(0.85);

    await fireEvent(row(), 'responderRelease', touchEvent());
    // Pressable keeps the pressed state for its minimum press duration (130 ms) after release.
    await waitFor(() => expect(opacity()).toBeUndefined());
  });
});
