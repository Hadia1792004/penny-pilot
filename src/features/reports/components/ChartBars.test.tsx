import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import type { BarChart } from 'react-native-gifted-charts';

import { darkColors, lightColors, ThemeProvider } from '@/theme';

import { DailyBarChart } from './DailyBarChart';
import { MonthBarChart } from './MonthBarChart';

/** Month and week bar charts (UI_UX_AND_BRANDING.md §5.7, FR-REP-03/04/06, TC-REP-09, D-87). */

type BarChartProps = ComponentProps<typeof BarChart>;

// The real chart is drawn; the spy records its props so the values can be compared with the input.
const mockBarChartProps = jest.fn<void, [BarChartProps]>();
jest.mock('react-native-gifted-charts', () => {
  const actual = jest.requireActual<typeof import('react-native-gifted-charts')>(
    'react-native-gifted-charts',
  );
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return {
    ...actual,
    BarChart: (props: BarChartProps) => {
      mockBarChartProps(props);
      return createElement(actual.BarChart, props);
    },
  };
});

const mockScheme = jest.fn<'light' | 'dark', []>(() => 'light');
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockScheme(),
}));

// The chart library fades its labels in on a timer, which must not outlive the test.
jest.useFakeTimers();

afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
  mockBarChartProps.mockClear();
  mockScheme.mockReturnValue('light');
});

const MONTHS = [
  { month: '2026-06', incomeMinor: 0, expenseMinor: 0 },
  { month: '2026-07', incomeMinor: 4000000, expenseMinor: 2500000 },
  { month: '2026-08', incomeMinor: 0, expenseMinor: 0 },
  { month: '2026-09', incomeMinor: 4000000, expenseMinor: 3100050 },
  { month: '2026-10', incomeMinor: 0, expenseMinor: 120000 },
  { month: '2026-11', incomeMinor: 5000000, expenseMinor: 3245000 },
];

const DAYS = ['09', '10', '11', '12', '13', '14', '15'].map((day, index) => ({
  date: `2026-11-${day}`,
  // Expenses on 3 days, 4 days at zero (TC-REP-04).
  expenseMinor: [150000, 0, 45050, 0, 0, 990000, 0][index] ?? 0,
}));

/** The chart is drawn once its width is known. */
async function layOut(width = 320) {
  await fireEvent(screen.getByRole('image'), 'layout', { nativeEvent: { layout: { width } } });
}

const lastProps = (): BarChartProps => {
  const props = mockBarChartProps.mock.lastCall?.[0];
  if (!props) throw new Error('BarChart was not drawn');
  return props;
};

/** Taps bar `index` the way the chart reports it. */
async function tapBar(index: number) {
  const { data, onPress } = lastProps();
  await act(async () => {
    onPress?.(data?.[index], index);
  });
}

const readout = (text: string | RegExp) => screen.getByText(text, { includeHiddenElements: true });

describe('MonthBarChart', () => {
  it('draws an income and an expense bar per month with the exact amounts (FR-REP-03, 06)', async () => {
    await render(<MonthBarChart series={MONTHS} />, { wrapper: ThemeProvider });
    await layOut();

    const data = lastProps().data ?? [];
    expect(data).toHaveLength(12);
    expect(data.map((bar) => bar.value)).toEqual(
      MONTHS.flatMap((month) => [month.incomeMinor, month.expenseMinor]),
    );
    expect(data.map((bar) => bar.frontColor)).toEqual(
      MONTHS.flatMap(() => [lightColors.income, lightColors.expense]),
    );
    expect(data.map((bar) => bar.label)).toEqual([
      'Jun',
      undefined,
      'Jul',
      undefined,
      'Aug',
      undefined,
      'Sep',
      undefined,
      'Oct',
      undefined,
      'Nov',
      undefined,
    ]);
  });

  it('fits all bars in the measured width without y-axis numbers', async () => {
    await render(<MonthBarChart series={MONTHS} />, { wrapper: ThemeProvider });
    await layOut(320);

    const props = lastProps();
    expect(props.width).toBe(320);
    expect(props.hideYAxisText).toBe(true);
    expect(props.disableScroll).toBe(true);
    // 6 groups × 3 bar widths, plus a 2 dp gap inside each group, fill the width exactly.
    const barWidth = props.barWidth ?? 0;
    expect(barWidth * 18 + 6 * 2).toBeCloseTo(320);
  });

  it('is one element for TalkBack, read as the summary (TC-REP-09)', async () => {
    await render(<MonthBarChart series={MONTHS} />, { wrapper: ThemeProvider });

    expect(
      screen.getByRole('image', {
        name: /^Income vs\. expenses, June to November 2026\. June: income Rs 0, expenses Rs 0; .*November: income Rs 50,000, expenses Rs 32,450\.$/,
      }),
    ).toBeOnTheScreen();
  });

  it('shows both amounts of the tapped month (§5.7 tooltip)', async () => {
    await render(<MonthBarChart series={MONTHS} />, { wrapper: ThemeProvider });
    await layOut();
    expect(readout('Tap a bar to see its amounts.')).toBeOnTheScreen();

    await tapBar(7); // September's expense bar
    expect(readout('September: income Rs 40,000, expenses Rs 31,000.50')).toBeOnTheScreen();

    await tapBar(10); // November's income bar
    expect(readout('November: income Rs 50,000, expenses Rs 32,450')).toBeOnTheScreen();
  });

  it('uses the dark theme colours', async () => {
    mockScheme.mockReturnValue('dark');
    await render(<MonthBarChart series={MONTHS} />, { wrapper: ThemeProvider });
    await layOut();

    const props = lastProps();
    expect(props.data?.[0]?.frontColor).toBe(darkColors.income);
    expect(props.data?.[1]?.frontColor).toBe(darkColors.expense);
    expect(props.rulesColor).toBe(darkColors.border);
  });
});

describe('DailyBarChart', () => {
  it('draws seven expense bars, Monday to Sunday, zero days included (FR-REP-04, TC-REP-04)', async () => {
    await render(<DailyBarChart monday="2026-11-09" series={DAYS} />, {
      wrapper: ThemeProvider,
    });
    await layOut();

    const data = lastProps().data ?? [];
    expect(data.map((bar) => bar.value)).toEqual([150000, 0, 45050, 0, 0, 990000, 0]);
    expect(data.filter((bar) => bar.value === 0)).toHaveLength(4);
    expect(data.map((bar) => bar.label)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(new Set(data.map((bar) => bar.frontColor))).toEqual(new Set([lightColors.expense]));
  });

  it('reads the week and every day for TalkBack (TC-REP-09)', async () => {
    await render(<DailyBarChart monday="2026-11-09" series={DAYS} />, {
      wrapper: ThemeProvider,
    });

    expect(
      screen.getByRole('image', {
        name:
          'Daily expenses, 9–15 Nov 2026. Monday Rs 1,500; Tuesday Rs 0; Wednesday Rs 450.50; ' +
          'Thursday Rs 0; Friday Rs 0; Saturday Rs 9,900; Sunday Rs 0.',
      }),
    ).toBeOnTheScreen();
  });

  it('shows the amount of the tapped day, also for a zero day', async () => {
    await render(<DailyBarChart monday="2026-11-09" series={DAYS} />, {
      wrapper: ThemeProvider,
    });
    await layOut();

    await tapBar(5);
    expect(readout('Saturday Rs 9,900')).toBeOnTheScreen();
    await tapBar(1);
    expect(readout('Tuesday Rs 0')).toBeOnTheScreen();
  });

  it('draws a week without expenses on a flat scale', async () => {
    const empty = DAYS.map((day) => ({ ...day, expenseMinor: 0 }));
    await render(<DailyBarChart monday="2026-11-09" series={empty} />, {
      wrapper: ThemeProvider,
    });
    await layOut();

    expect(lastProps().maxValue).toBe(4);
    expect(lastProps().data).toHaveLength(7);
  });
});
