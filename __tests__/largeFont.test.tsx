import { screen } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';

import { renderApp } from '@/test/renderApp';

/**
 * Font size and layout (NFR-11, D-124): font scale 1 is the default size, 2 the largest Android
 * offers. Jest cannot measure what is clipped on screen, so these check the layout decisions that
 * prevent it; the look is checked on the phone.
 */
const mockWindow = { fontScale: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 800, scale: 2, fontScale: mockWindow.fontScale }),
}));

beforeEach(() => {
  mockWindow.fontScale = 1;
});

const TABS = ['Home', 'Transactions', 'Budgets', 'Reports', 'Settings'];

/** The row of category tiles that holds the named category. */
async function tileRow(name: string) {
  const tile = await screen.findByRole('button', { name });
  return tile.parent?.children ?? [];
}

describe('font size and layout (D-124)', () => {
  it('tab labels grow up to 1.5×, so "Transactions" fits its tab; TalkBack names unchanged', async () => {
    mockWindow.fontScale = 2;
    await renderApp({ initialUrl: '/' });

    for (const tab of TABS) {
      expect(screen.getByLabelText(new RegExp(`^${tab}, tab`))).toBeOnTheScreen();
      const labels = screen
        .getAllByText(tab)
        .filter((label) => label.props.maxFontSizeMultiplier !== undefined);
      expect(labels).toHaveLength(1);
      expect(labels[0]?.props.maxFontSizeMultiplier).toBe(1.5);
    }
  });

  it('the category grid has four columns at the default size', async () => {
    await renderApp({ initialUrl: '/transaction/new' });

    await expect(tileRow('Bills & Utilities')).resolves.toHaveLength(4);
  });

  it('at the largest size it has two columns, and names take up to three lines', async () => {
    mockWindow.fontScale = 2;
    await renderApp({ initialUrl: '/transaction/new' });

    await expect(tileRow('Bills & Utilities')).resolves.toHaveLength(2);
    expect(screen.getByText('Bills & Utilities').props.numberOfLines).toBe(3);
    expect(screen.getByText('Education').props.numberOfLines).toBe(3);
  });

  it('at the largest size a list row shows its value under the label', async () => {
    mockWindow.fontScale = 2;
    await renderApp({ initialUrl: '/settings' });

    const value = await screen.findByText('System');
    expect(StyleSheet.flatten(value.props.style).textAlign).toBeUndefined();
    expect(screen.getByRole('button', { name: 'Theme, System' })).toBeOnTheScreen();
  });

  it('at the default size the value stays beside the label', async () => {
    await renderApp({ initialUrl: '/settings' });

    const value = await screen.findByText('System');
    expect(StyleSheet.flatten(value.props.style).textAlign).toBe('right');
  });
});
