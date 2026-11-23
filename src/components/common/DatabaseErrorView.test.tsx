import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { AppProviders } from '@/test/providers';
import { darkColors, lightColors, MIN_TOUCH_TARGET } from '@/theme';

import { DATABASE_ERROR_MESSAGE, DatabaseErrorView } from './DatabaseErrorView';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(() => 'light'),
}));

const useColorScheme = jest.requireMock<{ default: jest.Mock }>(
  'react-native/Libraries/Utilities/useColorScheme',
).default;

describe('DatabaseErrorView (UI_UX_AND_BRANDING.md §5.1)', () => {
  it('shows the specified message, read by TalkBack as one alert', async () => {
    await render(<DatabaseErrorView onRetry={jest.fn()} />, { wrapper: AppProviders });

    expect(DATABASE_ERROR_MESSAGE).toBe(
      "Penny-Pilot couldn't open your data. Your data has not been changed or deleted. Tap Try again. If the problem continues, close and reopen the app.",
    );
    const alert = screen.getByRole('alert');
    expect(alert.props.accessible).toBe(true);
    expect(screen.getByText(DATABASE_ERROR_MESSAGE)).toBeOnTheScreen();
  });

  it('offers only Try again, at least 48 dp tall, and calls onRetry', async () => {
    const onRetry = jest.fn();
    await render(<DatabaseErrorView onRetry={onRetry} />, { wrapper: AppProviders });

    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);
    const tryAgain = screen.getByRole('button', { name: 'Try again' });
    expect(StyleSheet.flatten(tryAgain.props.style).minHeight).toBeGreaterThanOrEqual(
      MIN_TOUCH_TARGET,
    );

    await fireEvent.press(tryAgain);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows a busy, disabled button while retrying', async () => {
    const onRetry = jest.fn();
    await render(<DatabaseErrorView onRetry={onRetry} retrying />, { wrapper: AppProviders });

    const tryAgain = screen.getByRole('button', { name: 'Try again' });
    expect(tryAgain).toBeBusy();
    expect(tryAgain).toBeDisabled();
    await fireEvent.press(tryAgain);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('uses the %s theme background and text colours', async (scheme, colors) => {
    useColorScheme.mockReturnValue(scheme);
    await render(<DatabaseErrorView onRetry={jest.fn()} />, { wrapper: AppProviders });

    const message = screen.getByText(DATABASE_ERROR_MESSAGE);
    expect(StyleSheet.flatten(message.props.style).color).toBe(colors.textPrimary);
    const root = screen.getByRole('alert').parent;
    expect(StyleSheet.flatten(root?.props.style).backgroundColor).toBe(colors.background);
  });
});
