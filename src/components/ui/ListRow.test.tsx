import {
  fireEvent,
  isHiddenFromAccessibility,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { touchEvent } from '@/test/press';
import { lightColors, opacity as opacityTokens, size, ThemeProvider } from '@/theme';

import { ListRow } from './ListRow';

/** The phone's font scale for each test: 1 is the default size, 2 the largest (D-124). */
const mockWindow = { fontScale: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 2, fontScale: mockWindow.fontScale }),
}));

beforeEach(() => {
  mockWindow.fontScale = 1;
});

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

  it('a long value keeps beside the label at the default size, at most half the row (D-124)', async () => {
    await render(
      <ListRow icon="sync-outline" label="Sync now" value="Synced 20 Nov 2026, 10:42" />,
      { wrapper: ThemeProvider },
    );

    const style = StyleSheet.flatten(screen.getByText('Synced 20 Nov 2026, 10:42').props.style);
    expect(style.flexShrink).toBe(1);
    expect(style.maxWidth).toBe('50%');
    expect(style.textAlign).toBe('right');
  });

  it('at the largest font size the value moves under the label (D-124)', async () => {
    mockWindow.fontScale = 2;
    await render(
      <ListRow icon="sync-outline" label="Sync now" value="Synced 20 Nov 2026, 10:42" />,
      { wrapper: ThemeProvider },
    );

    const value = screen.getByText('Synced 20 Nov 2026, 10:42');
    const style = StyleSheet.flatten(value.props.style);
    expect(style.textAlign).toBeUndefined();
    expect(style.maxWidth).toBeUndefined();
    // Under the label, in the same text column.
    expect(value.parent).toBe(screen.getByText('Sync now').parent);
    expect(screen.getByLabelText('Sync now, Synced 20 Nov 2026, 10:42')).toBeOnTheScreen();
  });

  it('shows a detail line under the label, read with it by TalkBack (D-124)', async () => {
    await render(
      <ListRow
        icon="person-circle-outline"
        label="Signed in as"
        detail="hadia@example.com"
        value="Not verified"
      />,
      { wrapper: ThemeProvider },
    );

    expect(screen.getByText('hadia@example.com')).toBeOnTheScreen();
    expect(StyleSheet.flatten(screen.getByText('hadia@example.com').props.style).color).toBe(
      lightColors.textSecondary,
    );
    expect(
      screen.getByLabelText('Signed in as, hadia@example.com, Not verified'),
    ).toBeOnTheScreen();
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

  it('a disabled row is dimmed, reported as disabled and ignores presses', async () => {
    const onPress = jest.fn();
    await render(
      <ListRow
        icon="mail-outline"
        label="Resend verification email"
        value="Resend in 45 s"
        onPress={onPress}
        disabled
      />,
      { wrapper: ThemeProvider },
    );
    const row = screen.getByRole('button', { name: 'Resend verification email, Resend in 45 s' });

    expect(row).toBeDisabled();
    expect(StyleSheet.flatten(row.props.style).opacity).toBe(opacityTokens.disabled);
    await fireEvent.press(row);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('shows a destructive row in the error colour', async () => {
    await render(
      <ListRow icon="trash-outline" label="Reset all data" destructive onPress={jest.fn()} />,
      { wrapper: ThemeProvider },
    );

    expect(StyleSheet.flatten(screen.getByText('Reset all data').props.style).color).toBe(
      lightColors.error,
    );
  });
});
