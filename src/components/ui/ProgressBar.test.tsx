import { render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, StyleSheet, useColorScheme } from 'react-native';

import { darkColors, duration, lightColors, size, ThemeProvider } from '@/theme';

import { ProgressBar } from './ProgressBar';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(() => 'light'),
}));

const bar = () => screen.getByRole('progressbar');
const fillStyle = () => StyleSheet.flatten(screen.getByTestId('progress-fill').props.style);

describe('ProgressBar', () => {
  beforeEach(() => {
    jest.mocked(useColorScheme).mockReturnValue('light');
    // Most tests check the final state, so the fill is set without animating.
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('is an 8 dp progress bar announcing the percentage used', async () => {
    await render(
      <ProgressBar progress={0.85} status="warning" accessibilityLabel="Budget used" />,
      {
        wrapper: ThemeProvider,
      },
    );

    expect(bar()).toHaveAccessibleName('Budget used');
    expect(bar().props.accessibilityValue).toEqual({ min: 0, max: 100, now: 85 });
    expect(StyleSheet.flatten(bar().props.style)).toMatchObject({
      height: size.progressBar,
      backgroundColor: lightColors.surfaceAlt,
    });
  });

  it.each([
    ['onTrack', 'income'],
    ['warning', 'warning'],
    ['limitReached', 'error'],
    ['overBudget', 'error'],
  ] as const)('fills in the %s status colour (%s)', async (status, color) => {
    await render(<ProgressBar progress={0.5} status={status} accessibilityLabel="Used" />, {
      wrapper: ThemeProvider,
    });

    expect(fillStyle().backgroundColor).toBe(lightColors[color]);
  });

  it('uses the dark palette in the dark theme', async () => {
    jest.mocked(useColorScheme).mockReturnValue('dark');
    await render(<ProgressBar progress={0.5} status="warning" accessibilityLabel="Used" />, {
      wrapper: ThemeProvider,
    });

    expect(fillStyle().backgroundColor).toBe(darkColors.warning);
    expect(StyleSheet.flatten(bar().props.style).backgroundColor).toBe(darkColors.surfaceAlt);
  });

  it('animates the fill once, within 300 ms (§2.6)', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const timing = jest.spyOn(Animated, 'timing');
    await render(<ProgressBar progress={0.6} status="onTrack" accessibilityLabel="Used" />, {
      wrapper: ThemeProvider,
    });

    await waitFor(() => expect(timing).toHaveBeenCalledTimes(1));
    expect(timing.mock.calls[0]?.[1]).toMatchObject({
      toValue: 0.6,
      duration: duration.progressFillMs,
    });
    await waitFor(() => expect(fillStyle().width).toBe('60%'));
  });

  it('skips the animation when "Remove animations" is on', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    await render(<ProgressBar progress={0.6} status="onTrack" accessibilityLabel="Used" />, {
      wrapper: ThemeProvider,
    });

    await waitFor(() => expect(fillStyle().width).toBe('60%'));
    expect(timing).not.toHaveBeenCalled();
  });

  it.each([
    [1.5, 100],
    [-0.2, 0],
  ])('clamps %p to %d %% (over budget shows a full bar)', async (progress, percent) => {
    await render(
      <ProgressBar progress={progress} status="overBudget" accessibilityLabel="Used" />,
      {
        wrapper: ThemeProvider,
      },
    );

    expect(bar().props.accessibilityValue.now).toBe(percent);
    await waitFor(() => expect(fillStyle().width).toBe(`${percent}%`));
  });
});
