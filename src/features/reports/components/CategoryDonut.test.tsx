import { render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import type { PieChart } from 'react-native-gifted-charts';

import type { ReportCategory } from '@/features/reports/services/reportService';
import { darkCategoryColors, darkColors, lightCategoryColors, ThemeProvider } from '@/theme';

import { CategoryDonut } from './CategoryDonut';

/** Category donut (UI_UX_AND_BRANDING.md §5.7, FR-REP-05/06, TC-REP-05, TC-REP-09, D-87). */

type PieChartProps = ComponentProps<typeof PieChart>;

// The real chart is drawn; the spy records its props so the values can be compared with the input.
const mockPieChartProps = jest.fn<void, [PieChartProps]>();
jest.mock('react-native-gifted-charts', () => {
  const actual = jest.requireActual<typeof import('react-native-gifted-charts')>(
    'react-native-gifted-charts',
  );
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return {
    ...actual,
    PieChart: (props: PieChartProps) => {
      mockPieChartProps(props);
      return createElement(actual.PieChart, props);
    },
  };
});

const mockScheme = jest.fn<'light' | 'dark', []>(() => 'light');
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockScheme(),
}));

afterEach(() => {
  mockPieChartProps.mockClear();
  mockScheme.mockReturnValue('light');
});

const category = (
  categoryId: number,
  name: string,
  color: string,
  amountMinor: number,
  shareTenths: number,
): ReportCategory => ({
  categoryId,
  name,
  icon: 'pricetag-outline',
  color,
  archived: false,
  amountMinor,
  shareTenths,
});

// TC-REP-05: Food Rs 5,000, Transport Rs 3,000, Bills Rs 2,000.
const CATEGORIES = [
  category(1, 'Food', 'cat.orange', 500000, 500),
  category(2, 'Transportation', 'cat.blue', 300000, 300),
  category(3, 'Bills', 'cat.red', 200000, 200),
];

const lastProps = (): PieChartProps => {
  const props = mockPieChartProps.mock.lastCall?.[0];
  if (!props) throw new Error('PieChart was not drawn');
  return props;
};

describe('CategoryDonut', () => {
  it('draws one segment per category with its amount and colour (FR-REP-05, 06)', async () => {
    await render(<CategoryDonut expenseMinor={1000000} categories={CATEGORIES} />, {
      wrapper: ThemeProvider,
    });

    const { data, donut } = lastProps();
    expect(donut).toBe(true);
    expect(data.map((segment) => segment.value)).toEqual([500000, 300000, 200000]);
    expect(data.map((segment) => segment.color)).toEqual([
      lightCategoryColors['cat.orange'],
      lightCategoryColors['cat.blue'],
      lightCategoryColors['cat.red'],
    ]);
  });

  it('shows the total expenses in the centre', async () => {
    await render(<CategoryDonut expenseMinor={1000000} categories={CATEGORIES} />, {
      wrapper: ThemeProvider,
    });

    // The centre is inside the accessible chart, which TalkBack reads as the summary. The library
    // draws the inner circle twice in the same place, so each text can appear twice.
    const options = { includeHiddenElements: true };
    expect(screen.getAllByText('Total', options)[0]).toBeOnTheScreen();
    expect(screen.getAllByText('Rs 10,000', options)[0]).toBeOnTheScreen();
  });

  it('is read by TalkBack as the total and each share (TC-REP-05, TC-REP-09)', async () => {
    await render(<CategoryDonut expenseMinor={1000000} categories={CATEGORIES} />, {
      wrapper: ThemeProvider,
    });

    expect(
      screen.getByRole('image', {
        name:
          'Spending by category, total Rs 10,000. Food Rs 5,000, 50 percent; ' +
          'Transportation Rs 3,000, 30 percent; Bills Rs 2,000, 20 percent.',
      }),
    ).toBeOnTheScreen();
  });

  it('uses the neutral colour for an unknown stored colour (D-59)', async () => {
    await render(
      <CategoryDonut expenseMinor={100} categories={[category(1, 'Old', 'cat.gold', 100, 1000)]} />,
      { wrapper: ThemeProvider },
    );

    expect(lastProps().data[0]?.color).toBe(lightCategoryColors['cat.slate']);
    // A single category is a full ring without a separating line.
    expect(lastProps().strokeWidth).toBe(0);
  });

  it('uses the dark theme colours', async () => {
    mockScheme.mockReturnValue('dark');
    await render(<CategoryDonut expenseMinor={1000000} categories={CATEGORIES} />, {
      wrapper: ThemeProvider,
    });

    const props = lastProps();
    expect(props.data[0]?.color).toBe(darkCategoryColors['cat.orange']);
    expect(props.innerCircleColor).toBe(darkColors.surface);
  });

  it('draws nothing without categories', async () => {
    await render(<CategoryDonut expenseMinor={0} categories={[]} />, { wrapper: ThemeProvider });

    expect(screen.queryByRole('image')).toBeNull();
    expect(mockPieChartProps).not.toHaveBeenCalled();
  });
});
