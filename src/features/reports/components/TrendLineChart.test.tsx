import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import type { LineChart } from 'react-native-gifted-charts';

import { darkColors, lightColors, ThemeProvider, typography } from '@/theme';

import { CHART_HEIGHT } from './ChartBars';
import { TrendLineChart } from './TrendLineChart';

/** Spending trend line (FR-REP-08, TC-REP-10, D-95). */

type LineChartProps = ComponentProps<typeof LineChart>;

// The real chart is drawn; the spy records its props so the values can be compared with the input.
const mockLineChartProps = jest.fn<void, [LineChartProps]>();
jest.mock('react-native-gifted-charts', () => {
  const actual = jest.requireActual<typeof import('react-native-gifted-charts')>(
    'react-native-gifted-charts',
  );
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return {
    ...actual,
    LineChart: (props: LineChartProps) => {
      mockLineChartProps(props);
      return createElement(actual.LineChart, props);
    },
  };
});

const mockScheme = jest.fn<'light' | 'dark', []>(() => 'light');
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockScheme(),
}));

// The chart library may start timers (label fades), which must not outlive the test.
jest.useFakeTimers();

afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  mockLineChartProps.mockClear();
  mockScheme.mockReturnValue('light');
});

const MONTHS = [
  { month: '2026-06', incomeMinor: 0, expenseMinor: 0 },
  { month: '2026-07', incomeMinor: 4000000, expenseMinor: 1240000 },
  { month: '2026-08', incomeMinor: 0, expenseMinor: 0 },
  { month: '2026-09', incomeMinor: 4000000, expenseMinor: 3100050 },
  { month: '2026-10', incomeMinor: 0, expenseMinor: 120000 },
  { month: '2026-11', incomeMinor: 5000000, expenseMinor: 3245000 },
];

/** The chart is drawn once its width is known. */
async function layOut(width = 300) {
  await fireEvent(screen.getByRole('image'), 'layout', { nativeEvent: { layout: { width } } });
}

const lastProps = (): LineChartProps => {
  const props = mockLineChartProps.mock.lastCall?.[0];
  if (!props) throw new Error('LineChart was not drawn');
  return props;
};

describe('TrendLineChart', () => {
  it('has one point per month equal to its expense total (TC-REP-10)', async () => {
    await render(<TrendLineChart series={MONTHS} />, { wrapper: ThemeProvider });
    await layOut();

    const data = lastProps().data ?? [];
    expect(data.map((point) => point.value)).toEqual(MONTHS.map((month) => month.expenseMinor));
    expect(data.map((point) => point.label)).toEqual(['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov']);
  });

  it('fits the six months in the measured width, without y-axis numbers or scrolling', async () => {
    await render(<TrendLineChart series={MONTHS} />, { wrapper: ThemeProvider });
    await layOut(300);

    const props = lastProps();
    expect(props.width).toBe(300);
    expect(props.height).toBe(CHART_HEIGHT);
    // Each point sits in the middle of a 50 dp slot: 25, 75, … 275.
    expect(props.spacing).toBe(50);
    expect(props.initialSpacing).toBe(25);
    expect(props.endSpacing).toBe(0);
    expect(props.hideYAxisText).toBe(true);
    expect(props.disableScroll).toBe(true);
    expect(props.isAnimated).toBeFalsy();
  });

  it('is not interactive: no tap handler, focus or pointer, and touches pass through (D-95)', async () => {
    await render(<TrendLineChart series={MONTHS} />, { wrapper: ThemeProvider });
    await layOut();

    const props = lastProps();
    expect(props.onPress).toBeUndefined();
    expect(props.focusEnabled).toBeFalsy();
    expect(props.pointerConfig).toBeUndefined();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    const wrapper = screen.root?.queryAll((node) => node.props.pointerEvents === 'none') ?? [];
    expect(wrapper.length).toBeGreaterThan(0);
  });

  it('is one element for TalkBack, read as the summary with every amount (N1)', async () => {
    await render(<TrendLineChart series={MONTHS} />, { wrapper: ThemeProvider });

    expect(
      screen.getByRole('image', {
        name:
          'Spending trend, June to November 2026. June Rs 0; July Rs 12,400; August Rs 0; ' +
          'September Rs 31,000.50; October Rs 1,200; November Rs 32,450.',
      }),
    ).toBeOnTheScreen();
  });

  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)('uses the expense and border tokens (%s theme)', async (scheme, colors) => {
    mockScheme.mockReturnValue(scheme);
    await render(<TrendLineChart series={MONTHS} />, { wrapper: ThemeProvider });
    await layOut();

    const props = lastProps();
    expect(props.color).toBe(colors.expense);
    expect(props.dataPointsColor).toBe(colors.expense);
    expect(props.rulesColor).toBe(colors.border);
    expect(props.xAxisColor).toBe(colors.border);
  });

  it('draws six months without expenses as a flat line on a fixed scale', async () => {
    const empty = MONTHS.map((month) => ({ ...month, expenseMinor: 0 }));
    await render(<TrendLineChart series={empty} />, { wrapper: ThemeProvider });
    await layOut();

    expect(lastProps().maxValue).toBe(4);
    expect(lastProps().data?.every((point) => point.value === 0)).toBe(true);
  });

  it('lets the library choose the scale when there are expenses', async () => {
    await render(<TrendLineChart series={MONTHS} />, { wrapper: ThemeProvider });
    await layOut();

    expect(lastProps().maxValue).toBeUndefined();
  });

  it('draws nothing until its width is known', async () => {
    await render(<TrendLineChart series={MONTHS} />, { wrapper: ThemeProvider });

    expect(mockLineChartProps).not.toHaveBeenCalled();
  });

  it.each([
    ['light', lightColors],
    ['dark', darkColors],
  ] as const)(
    'styles every month label once, as caption text (%s theme)',
    async (scheme, colors) => {
      mockScheme.mockReturnValue(scheme);
      await render(<TrendLineChart series={MONTHS} />, { wrapper: ThemeProvider });
      await layOut();

      const props = lastProps();
      expect(props.xAxisLabelTextStyle).toEqual([
        typography.caption,
        { color: colors.textSecondary },
      ]);
      for (const point of props.data ?? []) {
        expect(point.labelTextStyle).toBeUndefined();
      }
    },
  );

  // Regression (Phase 9): in development, React Native deep-freezes a host view's style, which
  // freezes the shared typography.caption; the library copies the data by writing a marker into
  // every nested object, so a style inside a data point threw "Cannot add new property
  // 'isActiveClone'". The points now hold only plain values.
  it('draws with a frozen caption style, and its points hold no objects', async () => {
    Object.freeze(typography.caption);
    await render(<TrendLineChart series={MONTHS} />, { wrapper: ThemeProvider });
    await layOut();

    for (const point of lastProps().data ?? []) {
      expect(Object.values(point).every((value) => typeof value !== 'object')).toBe(true);
    }
    expect(screen.getByText('Nov')).toBeOnTheScreen();
  });
});
