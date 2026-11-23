import { fireEvent, render, screen } from '@testing-library/react-native';
import { BackHandler, StyleSheet } from 'react-native';

import { AppProviders } from '@/test/providers';
import { darkColors, lightColors } from '@/theme';

import { PROFILE_STATUS_MESSAGES, ProfileStatusView } from './ProfileStatusView';

/** The view shown while a profile's database opens or cannot be shown (D-122). */

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(() => 'light'),
}));

const useColorScheme = jest.requireMock<{ default: jest.Mock }>(
  'react-native/Libraries/Utilities/useColorScheme',
).default;

const colorOf = (text: string) =>
  StyleSheet.flatten(screen.getByText(text).props.style).color as string;

afterEach(() => {
  jest.restoreAllMocks();
  useColorScheme.mockReturnValue('light');
});

describe('ProfileStatusView', () => {
  it('loading: announces "Opening your data…" and offers no action', async () => {
    await render(<ProfileStatusView status="loading" onRetry={jest.fn()} />, {
      wrapper: AppProviders,
    });

    expect(screen.getByRole('progressbar', { name: 'Opening your data…' })).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('loading: Android Back does nothing (there is no screen to return to)', async () => {
    const add = jest.spyOn(BackHandler, 'addEventListener');
    await render(<ProfileStatusView status="loading" />, { wrapper: AppProviders });

    const handler = add.mock.calls[0]?.[1];
    expect(add.mock.calls[0]?.[0]).toBe('hardwareBackPress');
    expect((handler as () => boolean | null | undefined)()).toBe(true);
  });

  it('does not block Back once loading is over', async () => {
    const add = jest.spyOn(BackHandler, 'addEventListener');
    await render(<ProfileStatusView status="error" onRetry={jest.fn()} />, {
      wrapper: AppProviders,
    });

    expect(add).not.toHaveBeenCalled();
  });

  it.each(['error', 'deleted', 'wrongOwner'] as const)(
    '%s: says so in words, with Try again and Log out',
    async (status) => {
      const onRetry = jest.fn();
      const onLogOut = jest.fn();
      await render(<ProfileStatusView status={status} onRetry={onRetry} onLogOut={onLogOut} />, {
        wrapper: AppProviders,
      });

      expect(screen.getByRole('alert')).toHaveTextContent(PROFILE_STATUS_MESSAGES[status]);
      await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));
      expect(onRetry).toHaveBeenCalledTimes(1);
      expect(onLogOut).toHaveBeenCalledTimes(1);
    },
  );

  it('offers Log out only when given (no account signed in)', async () => {
    await render(<ProfileStatusView status="error" onRetry={jest.fn()} />, {
      wrapper: AppProviders,
    });

    expect(screen.queryByRole('button', { name: 'Log out' })).toBeNull();
  });

  describe.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('in the %s theme', (scheme, colors) => {
    beforeEach(() => {
      useColorScheme.mockReturnValue(scheme);
    });

    it('loading: theme background, secondary text and a primary spinner', async () => {
      await render(<ProfileStatusView status="loading" />, { wrapper: AppProviders });

      expect(colorOf(PROFILE_STATUS_MESSAGES.loading)).toBe(colors.textSecondary);
      const progress = screen.getByRole('progressbar');
      // The spinner is the host element that carries a colour, next to the text.
      const spinner = progress.children.find(
        (child) => typeof child !== 'string' && child.props.color !== undefined,
      );
      expect(typeof spinner === 'object' ? spinner.props.color : null).toBe(colors.primary);
      const root = progress.parent;
      expect(StyleSheet.flatten(root?.props.style).backgroundColor).toBe(colors.background);
    });

    it.each(['error', 'deleted', 'wrongOwner'] as const)(
      '%s: theme background and primary text',
      async (status) => {
        await render(
          <ProfileStatusView status={status} onRetry={jest.fn()} onLogOut={jest.fn()} />,
          { wrapper: AppProviders },
        );

        expect(colorOf(PROFILE_STATUS_MESSAGES[status])).toBe(colors.textPrimary);
        const root = screen.getByRole('alert').parent;
        expect(StyleSheet.flatten(root?.props.style).backgroundColor).toBe(colors.background);
      },
    );
  });
});
